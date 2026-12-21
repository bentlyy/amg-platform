import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import { createControlCenter } from '../../src/server.mjs';
import { recordIncidentTransition } from '../../src/db/store.mjs';

const publicCore='https://auth.amgdeveloper.cl';
const appUrl='https://admin.amgdeveloper.cl';
const secret=randomBytes(48).toString('base64url');
const token=jwt.sign({org_id:'org_fixture',org_slug:'fixture',org_name:'Fixture',role:'owner',email:'operator@example.test',name:'Fixture Operator',product:'control-center',scope:'product:access',sid:'sid_fixture'},secret,{issuer:publicCore,audience:'control-center',subject:'usr_fixture',expiresIn:900});
const fixtureData={metrics:{activeOrganizations:1,activeUsers:1,activeSessions:1,totalOrganizations:1,totalUsers:1,totalSubscriptions:0},operator:'Fixture Operator',generatedAt:new Date().toISOString(),mode:'demo',products:[{slug:'inventario',name:'Inventario',category:'Suite',catalogStatus:'active',ssoStatus:'active',activeSubscriptions:0,runtime:{state:'not_measured',checkedAt:null}}],users:[],organizations:[],subscriptions:[],payments:[],audit:[],listLimit:100};
const registryData={generatedAt:new Date().toISOString(),products:[{productId:'p1',slug:'inventario',name:'Inventario',category:'Suite',catalogStatus:'active',ssoStatus:'active',contractVersionPreferred:2,capabilities:['summary','organizations']}]};

async function listen(server){ await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); return 'http://127.0.0.1:'+server.address().port; }
function getCookies(response){ return response.headers.getSetCookie(); }
function sessionCookie(response,name){ const item=getCookies(response).find(x=>x.startsWith(name+'=')); assert(item,'Expected cookie '+name); return item.split(';')[0]; }
function close(server){ return new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve())); }

test('admin flow: public authorize, internal token/introspection, BFF sections, no legacy launch and secure logout',async()=>{
 let privileged=true;
 const calls=[];
 const core=createServer(async(req,res)=>{
  calls.push(req.method+' '+req.url);
  for await(const _ of req) {}
  res.setHeader('content-type','application/json');
  if(req.url==='/api/sso/token'){res.end(JSON.stringify({access_token:token}));return;}
  if(req.url==='/api/sso/introspect'){res.end(JSON.stringify({active:true,platform_admin:privileged,user_id:'usr_fixture',organization_id:'org_fixture',organization_slug:'fixture',organization_name:'Fixture',role:'owner',email:'operator@example.test',name:'Fixture Operator',product:'control-center',session_id:'sid_fixture'}));return;}
  if(req.url?.startsWith('/api/control-center/overview?section=')){res.end(JSON.stringify(fixtureData));return;}
   if(req.url==='/api/control-center/registry'){res.end(JSON.stringify(registryData));return;}
   res.statusCode=404;res.end('{}');
 });
 const internalCore=await listen(core);
 const app=createControlCenter({NODE_ENV:'production',CORE_URL:publicCore,CORE_INTERNAL_URL:internalCore,APP_URL:appUrl,AMG_SSO_CLIENT_SECRET:secret,CONTROL_CENTER_DB_PATH:':memory:'});
 const server=createServer(app);
 try {
  const url=await listen(server);
  const req=(path,init={})=>fetch(url+path,{redirect:'manual',...init});
  const init=await req('/dashboard?section=products');
  assert.equal(init.status,302);
  const authorize=new URL(init.headers.get('location'));
  assert.equal(authorize.origin,publicCore);
  assert.equal(authorize.searchParams.get('redirect_uri'),appUrl+'/auth/callback');
  const state=authorize.searchParams.get('state');
  const stateCookie=sessionCookie(init,'__Host-amg_cc_oauth_state');
  const callback=await req('/auth/callback?code=fixture-code&state='+encodeURIComponent(state),{headers:{cookie:stateCookie}});
  assert.equal(callback.status,302);
  assert.equal(callback.headers.get('location'),'/dashboard?section=products');
  const cookie=sessionCookie(callback,'__Host-amg_cc');
  assert(getCookies(callback).some(x=>x.startsWith('__Host-amg_cc=')&&/Secure/i.test(x)&&/HttpOnly/i.test(x)));
  assert(calls.includes('POST /api/sso/token'));
  const home=await req('/',{headers:{cookie}}); assert.equal(home.headers.get('location'),'/dashboard');
  const users=await req('/dashboard?section=users',{headers:{cookie}}); assert.equal(users.status,200); assert(calls.includes('GET /api/control-center/overview?section=users'));
  const products=await req('/dashboard?section=products',{headers:{cookie}}); assert.equal(products.status,200);
  assert(calls.includes('GET /api/control-center/registry'));
  const html=await products.text();
  assert.match(html,/href="\/systems\/inventario"/);
  assert.doesNotMatch(html,/action="\/launch\/inventario"/);
  const csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1] || (html.match(/csrf=([^"&]+)/)?.[1]);
   // Use CSRF from system page.
   const systemPage=await req('/systems/inventario',{headers:{cookie}});
  assert.equal(systemPage.status,200);
  const sysHtml=await systemPage.text();
  const csrf2=sysHtml.match(/name="csrf" value="([^"]+)"/)?.[1]; assert(csrf2);
  const form=new URLSearchParams({csrf:csrf2});
  const denied=await req('/systems/inventario/refresh',{method:'POST',headers:{cookie,origin:'https://untrusted.example.test'},body:form}); assert.equal(denied.status,403);
  const refresh=await req('/systems/inventario/refresh',{method:'POST',headers:{cookie,origin:appUrl},body:form}); assert.equal(refresh.status,303);
   const legacy=await req('/launch/inventario',{method:'POST',headers:{cookie,origin:appUrl},body:form}); assert.equal(legacy.status,404);

  privileged=false;
  const forbidden=await req('/dashboard?section=users',{headers:{cookie}}); assert.equal(forbidden.status,403);
  const logout=await req('/auth/logout',{headers:{cookie}}); assert.equal(logout.status,302);
  assert(getCookies(logout).some(x=>x.startsWith('__Host-amg_cc=')&&/Secure/i.test(x)&&/Expires=/i.test(x)));
 } finally { await close(server); await close(core); app._controlCenterStore?.close?.(); }
});

test('v2 action endpoint validates CSRF, confirmation, step-up, idempotency and audit',async()=>{
 const mfaSecret='0123456789abcdef0123456789abcdef';
 const core=createServer(async(req,res)=>{
  for await(const _ of req) {}
  res.setHeader('content-type','application/json');
  if(req.url==='/api/sso/token'){res.end(JSON.stringify({access_token:token}));return;}
  if(req.url==='/api/sso/introspect'){res.end(JSON.stringify({active:true,platform_admin:true,user_id:'usr_fixture',organization_id:'org_fixture',organization_slug:'fixture',organization_name:'Fixture',role:'owner',email:'operator@example.test',name:'Fixture Operator',product:'control-center',session_id:'sid_fixture'}));return;}
  if(req.url?.startsWith('/api/control-center/overview?section=')){res.end(JSON.stringify(fixtureData));return;}
  if(req.url==='/api/control-center/registry'){res.end(JSON.stringify(registryData));return;}
  res.statusCode=404;res.end('{}');
 });
 const internalCore=await listen(core);
 const app=createControlCenter({NODE_ENV:'production',CORE_URL:publicCore,CORE_INTERNAL_URL:internalCore,APP_URL:appUrl,AMG_SSO_CLIENT_SECRET:secret,CONTROL_CENTER_MFA_MODE:'stepup',CONTROL_CENTER_MFA_SECRET:mfaSecret,CONTROL_CENTER_DB_PATH:':memory:'});
 const server=createServer(app);
 try {
  const url=await listen(server);
  const req=(path,init={})=>fetch(url+path,{redirect:'manual',...init});
  const init=await req('/dashboard');
  const authorize=new URL(init.headers.get('location'));
  const state=authorize.searchParams.get('state');
  const stateCookie=sessionCookie(init,'__Host-amg_cc_oauth_state');
  const callback=await req('/auth/callback?code=fixture-code&state='+encodeURIComponent(state),{headers:{cookie:stateCookie}});
  const cookie=sessionCookie(callback,'__Host-amg_cc');
  const sysHtml=await (await req('/systems/inventario',{headers:{cookie}})).text();
  const csrf=sysHtml.match(/name="csrf" value="([^"]+)"/)?.[1]; assert(csrf);
  assert.match(sysHtml,/Administrar/);
  assert.match(sysHtml,/action="\/api\/control-center\/v2\/actions\/collector.refresh"/);

  recordIncidentTransition(app._controlCenterStore.db,{integration_key:'inventario::inventario-default',at:new Date().toISOString(),state:'down',message:'sin health'});
  const payload=Buffer.from(['usr_fixture',String(Date.now()+60000),'incident.acknowledge','inventario'].join('|')).toString('base64url');
  const stepup=payload+'.'+createHmac('sha256',mfaSecret).update(payload).digest('hex');
  const body=new URLSearchParams({csrf,target:'inventario',idempotencyKey:'http-ack-00001',confirm:'CONFIRMAR incident.acknowledge inventario',reason:'revisión autorizada'});
  const headers={cookie,'content-type':'application/x-www-form-urlencoded'};

  const denied=await req('/api/control-center/v2/actions/incident.acknowledge',{method:'POST',headers:{...headers,origin:'https://untrusted.example.test'},body});
  assert.equal(denied.status,403);

  const ok=await req('/api/control-center/v2/actions/incident.acknowledge',{method:'POST',headers:{...headers,origin:appUrl,'x-amg-stepup':stepup},body});
  assert.equal(ok.status,200);
  const result=await ok.json();
  assert.equal(result.status,'ok');
  assert.equal(result.actionId,'incident.acknowledge');

  const replay=await req('/api/control-center/v2/actions/incident.acknowledge',{method:'POST',headers:{...headers,origin:appUrl,'x-amg-stepup':stepup},body});
  assert.equal(replay.status,200);
  assert.equal((await replay.json()).status,'replayed');

  const audits=await app._controlCenterStore.audits(10);
  assert(audits.some(a=>a.action==='incident.acknowledge'&&a.status==='ok'));
  assert(audits.some(a=>a.action==='incident.acknowledge'&&a.status==='replayed'));
  assert.doesNotMatch(JSON.stringify(audits),/x-amg-stepup|usr_fixture\|/);
  } finally { await close(server); await close(core); app._controlCenterStore?.close?.(); }
});

test('fixture #13: se integra por manifest sin tocar router/UI',async()=>{
  const dir = mkdtempSync(join(tmpdir(), 'amg-cc-fixture13-'));
  const manifestPath = join(dir, 'integrations.json');
  const configPath = resolve(fileURLToPath(new URL('../../../../config/integrations.json', import.meta.url)));
  const canonical = JSON.parse(readFileSync(configPath,'utf8'));
  canonical.integrations.push({
    productId:'fixture13', slug:'fixture13', installationId:'fixture13-demo', environment:'demo', enabled:true,
    adapterKind:'generic', contractVersion:2, capabilities:['summary'], name:'Sistema 13', category:'Prueba',
    originRef:'env:CC_FIXTURE13_URL', secretRef:'env:CC_FIXTURE13_METRICS_SECRET', healthPath:'/health',
    metricsPath:'/api/control-center/v1/summary', v2BasePath:'/api/control-center/v2',
    metrics:[{key:'records.total',unit:'count',period:'all_time',label:'Registros'}],
    actions:[]
  });
  writeFileSync(manifestPath, JSON.stringify(canonical), 'utf8');
  const core=createServer(async(req,res)=>{
    for await(const _ of req) {}
    res.setHeader('content-type','application/json');
    if(req.url==='/api/sso/token'){res.end(JSON.stringify({access_token:token}));return;}
    if(req.url==='/api/sso/introspect'){res.end(JSON.stringify({active:true,platform_admin:true,user_id:'usr_fixture',organization_id:'org_fixture',organization_slug:'fixture',organization_name:'Fixture',role:'owner',email:'operator@example.test',name:'Fixture Operator',product:'control-center',session_id:'sid_fixture'}));return;}
    if(req.url?.startsWith('/api/control-center/overview?section=')){res.end(JSON.stringify({...fixtureData, products:[...fixtureData.products,{slug:'fixture13',name:'Sistema 13',category:'Prueba',catalogStatus:'active',ssoStatus:'active',activeSubscriptions:0,runtime:{state:'not_measured',checkedAt:null}}]}));return;}
    if(req.url==='/api/control-center/registry'){res.end(JSON.stringify({version:2,generatedAt:new Date().toISOString(),products:[...registryData.products,{slug:'fixture13',name:'Sistema 13',category:'Prueba',catalogStatus:'active',ssoStatus:'active'}]}));return;}
    res.statusCode=404;res.end('{}');
  });
  const internalCore=await listen(core);
  const app=createControlCenter({NODE_ENV:'production',CORE_URL:publicCore,CORE_INTERNAL_URL:internalCore,APP_URL:appUrl,AMG_SSO_CLIENT_SECRET:secret,CONTROL_CENTER_DB_PATH:':memory:',CONTROL_CENTER_INTEGRATIONS_FILE:manifestPath,CC_FIXTURE13_URL:'http://localhost:39999'});
  const server=createServer(app);
  try {
    const url=await listen(server);
    const req=(path,init={})=>fetch(url+path,{redirect:'manual',...init});
    const init=await req('/dashboard');
    const authorize=new URL(init.headers.get('location'));
    const state=authorize.searchParams.get('state');
    const stateCookie=sessionCookie(init,'__Host-amg_cc_oauth_state');
    const callback=await req('/auth/callback?code=fixture-code&state='+encodeURIComponent(state),{headers:{cookie:stateCookie}});
    const cookie=sessionCookie(callback,'__Host-amg_cc');
    const dashboard=await (await req('/dashboard?section=products',{headers:{cookie}})).text();
    assert.match(dashboard,/Sistema 13/);
    assert.match(dashboard,/href="\/systems\/fixture13"/);
    const system=await req('/systems/fixture13',{headers:{cookie}});
    assert.equal(system.status,200);
    const uiDashboard=await (await req('/api/control-center/ui/dashboard?section=products',{headers:{cookie}})).json();
    assert(uiDashboard.products.some(p=>p.slug==='fixture13'));
    const uiSystem=await req('/api/control-center/ui/systems/fixture13',{headers:{cookie}});
    assert.equal(uiSystem.status,200);
    assert.equal((await uiSystem.json()).product.slug,'fixture13');
  } finally { await close(server); await close(core); app._controlCenterStore?.close?.(); rmSync(dir,{recursive:true,force:true}); }
});

test('UI React: endpoints JSON y shell comparten el BFF autorizado sin secretos',async()=>{
  const core=createServer(async(req,res)=>{
    for await(const _ of req) {}
    res.setHeader('content-type','application/json');
    if(req.url==='/api/sso/token'){res.end(JSON.stringify({access_token:token}));return;}
    if(req.url==='/api/sso/introspect'){res.end(JSON.stringify({active:true,platform_admin:true,user_id:'usr_fixture',organization_id:'org_fixture',organization_slug:'fixture',organization_name:'Fixture',role:'owner',email:'operator@example.test',name:'Fixture Operator',product:'control-center',session_id:'sid_fixture'}));return;}
    if(req.url?.startsWith('/api/control-center/overview?section=')){res.end(JSON.stringify(fixtureData));return;}
    if(req.url==='/api/control-center/registry'){res.end(JSON.stringify(registryData));return;}
    res.statusCode=404;res.end('{}');
  });
  const internalCore=await listen(core);
  const app=createControlCenter({NODE_ENV:'production',CORE_URL:publicCore,CORE_INTERNAL_URL:internalCore,APP_URL:appUrl,AMG_SSO_CLIENT_SECRET:secret,CONTROL_CENTER_DB_PATH:':memory:'});
  const server=createServer(app);
  try {
    const url=await listen(server);
    const req=(path,init={})=>fetch(url+path,{redirect:'manual',...init});
    const init=await req('/ui/dashboard');
    const authorize=new URL(init.headers.get('location'));
    const state=authorize.searchParams.get('state');
    const stateCookie=sessionCookie(init,'__Host-amg_cc_oauth_state');
    const callback=await req('/auth/callback?code=fixture-code&state='+encodeURIComponent(state),{headers:{cookie:stateCookie}});
    const cookie=sessionCookie(callback,'__Host-amg_cc');
    const dashboard=await req('/api/control-center/ui/dashboard?section=products',{headers:{cookie}});
    assert.equal(dashboard.status,200);
    assert.match(dashboard.headers.get('content-security-policy'),/script-src 'self'/);
    const dashboardJson=await dashboard.json();
    assert.equal(dashboardJson.products[0].slug,'inventario');
    assert.equal(typeof dashboardJson.ui.csrf,'string');
    assert(dashboardJson.ui.csrf.length>20);
    assert.equal(Object.hasOwn(dashboardJson.ui,'clientSecret'),false);
    const system=await req('/api/control-center/ui/systems/inventario',{headers:{cookie}});
    assert.equal(system.status,200);
    const systemJson=await system.json();
    assert.equal(systemJson.product.slug,'inventario');
    assert(Array.isArray(systemJson.actions));
    assert.equal(typeof systemJson.ui.csrf,'string');
    const missing=await req('/api/control-center/ui/systems/no-registrado',{headers:{cookie}});
    assert.equal(missing.status,404);
    const indexPath=resolve(process.cwd(),'apps/control-center/public/ui/index.html');
    if(existsSync(indexPath)){
      const built=readFileSync(indexPath,'utf8');
      const shell=await req('/ui/dashboard?section=products',{headers:{cookie}});
      assert.equal(shell.status,200);
      const html=await shell.text();
      assert.match(html,/data-page="dashboard"/);
      assert.match(html,/src="\/ui\/assets\//);
      assert.equal(html.includes(built.match(/src="([^"]+)"/)?.[1]||'__none__'),true);
      const systemShell=await (await req('/ui/systems/inventario',{headers:{cookie}})).text();
      assert.match(systemShell,/data-page="system"/);
      assert.match(systemShell,/data-slug="inventario"/);
    }
  } finally { await close(server); await close(core); app._controlCenterStore?.close?.(); }
});

