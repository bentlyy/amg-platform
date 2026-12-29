import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPlatformApp } from '../src/app.js';
import { register } from '../src/auth/service.js';
import { verifySessionToken } from '../src/domain/sessions.js';
import { grantPlatformAdmin, revokePlatformAdmin } from '../src/domain/platform-admin.js';
import { authorize, exchangeCode, introspectToken } from '../src/sso/service.js';
import { ensureSsoClient, findSsoClient } from '../src/sso/registry.js';
import { grantSubscription } from '../src/domain/subscriptions.js';
import { findProductBySlug, listProducts, upsertProduct } from '../src/domain/products.js';
import { getCoreDb } from '../src/db/index.js';

const centerUrl='https://admin.amgdeveloper.cl';
const centerSecret=randomBytes(48).toString('base64url');
const url='https://inventario.amgdeveloper.cl';
let app: ReturnType<typeof createPlatformApp>;
let admin: Awaited<ReturnType<typeof register>>, normal: Awaited<ReturnType<typeof register>>;
const clientId='control-center';
function state(dest:string,secret:string) {
 const payload=randomBytes(18).toString('base64url')+'.'+Buffer.from(dest).toString('base64url');
 return payload+'.'+createHmac('sha256',secret).update(payload).digest('hex').slice(0,32);
}
function session(user: typeof admin) { const s=verifySessionToken(user.token); if(!s.ok)throw Error('invalid fixture session');return s; }
function exchange(user:typeof admin,id:string,callback:string,secret:string,s?:string) {
 const out=authorize({clientId:id,redirectUri:callback,session:session(user),state:s});
 expect(out.kind).toBe('redirect');
 if(out.kind!=='redirect')throw Error('Denied: '+out.kind);
 return exchangeCode({code:new URL(out.location).searchParams.get('code')!,clientId:id,clientSecret:secret,redirectUri:callback}).access_token;
}

beforeAll(async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({ok:true}),{status:200})));
 process.env.AMG_CONTROL_CENTER_URL=centerUrl;
 process.env.AMG_CONTROL_CENTER_SECRET=centerSecret;
 app=createPlatformApp();
 upsertProduct({slug:'inventario',name:'Inventario',description:'',price:0,billingPeriod:'monthly',status:'active',appUrl:url,sortOrder:1});
 ensureSsoClient('inventario',{redirectUris:[url+'/auth/callback']});
 admin=await register({name:'Operador',email:'operador@example.test',password:'Fixture-Password123!',organizationName:'Interna',organizationSlug:'amg-platform-ops-test'});
 normal=await register({name:'<script>normal</script>',email:'normal@example.test',password:'Fixture-Password123!',organizationName:'Cliente',organizationSlug:'cliente-test'});
 grantPlatformAdmin(admin.user.id,admin.organization.id);
 grantSubscription({organizationId:normal.organization.id,productId:findProductBySlug('inventario')!.id,days:30,provider:'manual'});
 // fixture grants a regular subscription too, proving that admin status alone does not elevate an ordinary launch
 grantSubscription({organizationId:admin.organization.id,productId:findProductBySlug('inventario')!.id,days:30,provider:'manual'});
});
afterAll(()=>vi.unstubAllGlobals());
describe('Control Center',()=>{
 let centerToken:string; let productToken:string;
 const productSecret=()=>findSsoClient('inventario')!.secret;
 it('does not put the private client in catalog or organization subscriptions', async()=>{
  expect(findSsoClient(clientId)?.status).toBe('active');
  expect(listProducts({includeInactive:true}).some(p=>p.slug===clientId)).toBe(false);
  expect(authorize({clientId,session:session(normal),redirectUri:centerUrl+'/auth/callback'})).toMatchObject({kind:'error',status:403});
  expect(await request(app).get('/api/control-center/overview').then(r=>r.status)).toBe(401);
  expect((await request(app).get('/api/control-center/registry')).status).toBe(401);
 });
 it('issues a private token and returns actual global data only for this audience',async()=>{
  centerToken=exchange(admin,clientId,centerUrl+'/auth/callback',centerSecret);
  const r=await request(app).get('/api/control-center/overview').set('Authorization','Bearer '+centerToken);
  expect(r.status).toBe(200);
  expect(r.headers['cache-control']).toContain('no-store');
  expect(r.body.products).toHaveLength(12);
  expect(r.body.organizations.some((o:any)=>o.slug==='cliente-test')).toBe(true);
  expect(r.body.organizations.find((o:any)=>o.slug==='amg-platform-ops-test').kind).toBe('internal');
  expect(r.body.users.every((u:any)=>!('password_hash' in u)&&!('email' in u))).toBe(true);
  expect(JSON.stringify(r.body)).not.toContain(centerSecret);
 });
 it('only returns the requested section and rejects unauthorized/private unknown sections',async()=>{
  const header='Bearer '+centerToken;
  const users=await request(app).get('/api/control-center/overview?section=users').set('Authorization',header);
  expect(users.status).toBe(200);
  expect(users.body.users.length).toBeGreaterThan(0);
  for(const key of ['products','organizations','subscriptions','payments','audit']) expect(users.body[key]).toEqual([]);
  const overview=await request(app).get('/api/control-center/overview?section=overview').set('Authorization',header);
  expect(overview.body.products).toHaveLength(12);
  expect(overview.body.users).toEqual([]);
  expect((await request(app).get('/api/control-center/overview?section=unknown').set('Authorization',header)).status).toBe(400);
  expect((await request(app).get('/api/control-center/overview?section=users')).status).toBe(401);

  const registry=await request(app).get('/api/control-center/registry').set('Authorization',header);
  expect(registry.status).toBe(200);
  expect(registry.body.products).toHaveLength(12);
  const vit=registry.body.products.find((p:any)=>p.slug==='vitaria');
  expect(vit?.name).toBe('Vitaria');
  expect(vit?.contractVersionPreferred).toBe(2);
  expect(vit?.capabilities).toContain('summary');
 });
 it('ordinary admin account product login is NOT a platform admin token',async()=>{
  productToken=exchange(admin,'inventario',url+'/auth/callback',productSecret(),state('/',productSecret()));
  expect(introspectToken(productToken,'inventario',productSecret()).platform_admin).toBe(false);
  expect((await request(app).get('/api/control-center/overview').set('Authorization','Bearer '+productToken)).status).toBe(403);
  expect(authorize({clientId:'inventario',session:session(admin),redirectUri:url+'/auth/callback',state:state('/super-admin',productSecret())})).toMatchObject({kind:'error',status:403});
 });
  it('retires product admin SSO and the launch bridge',async()=>{
   const s=state('/super-admin',productSecret());
   expect(authorize({clientId:'inventario',session:session(admin),redirectUri:url+'/auth/callback',state:s})).toMatchObject({kind:'error',status:403});
   expect(authorize({clientId:'inventario',session:session(normal),redirectUri:url+'/auth/callback',state:s})).toMatchObject({kind:'error',status:403});
   productToken=exchange(admin,'inventario',url+'/auth/callback',productSecret());
   expect(introspectToken(productToken,'inventario',productSecret()).platform_admin).toBe(false);
   expect((await request(app).post('/api/control-center/launch/inventario').set('Authorization','Bearer '+centerToken)).status).toBe(404);
  });
  it('registry y overview salen del manifiesto: producto 13 solo por config, filtros y paginación reales',async()=>{
   const canonical = JSON.parse(readFileSync(fileURLToPath(new URL('../../../config/integrations.json', import.meta.url)),'utf8'));
   canonical.integrations.push({...canonical.integrations[0],productId:'fixture13',slug:'fixture13',installationId:'fixture13-demo',environment:'demo',name:'Sistema 13',category:'Prueba',originRef:'env:CC_FIXTURE13_URL'});
   const dir = mkdtempSync(join(tmpdir(),'amg-cc-platform-'));
   const path = join(dir,'integrations.json');
   writeFileSync(path,JSON.stringify(canonical),'utf8');
   process.env.CONTROL_CENTER_INTEGRATIONS_FILE = path;
   try {
    const header = 'Bearer '+centerToken;
    const registry = await request(app).get('/api/control-center/registry').set('Authorization',header);
    expect(registry.status).toBe(200);
    expect(registry.body.products).toHaveLength(13);
    expect(registry.body.products.find((p:any)=>p.slug==='fixture13')).toMatchObject({name:'Sistema 13',category:'Prueba',contractVersionPreferred:2});
    const first = await request(app).get('/api/control-center/overview?section=organizations&limit=1').set('Authorization',header);
    expect(first.body.organizations).toHaveLength(1);
    expect(first.body.pagination.organizations).toMatchObject({q:'',limit:1,offset:0,total:2,nextCursor:'1'});
    const second = await request(app).get('/api/control-center/overview?section=organizations&limit=1&cursor=1').set('Authorization',header);
    expect(second.body.organizations[0].slug).not.toBe(first.body.organizations[0].slug);
    const filtered = await request(app).get('/api/control-center/overview?section=organizations&q=cliente-test').set('Authorization',header);
    expect(filtered.body.organizations.every((o:any)=>o.slug==='cliente-test')).toBe(true);
    expect(filtered.body.pagination.organizations.total).toBe(1);
    const kinds = Object.fromEntries(first.body.organizationKinds.map((k:any)=>[k.kind,k.total]));
    expect(kinds.customer).toBeGreaterThanOrEqual(1);
    expect(kinds.internal).toBeGreaterThanOrEqual(1);
    const products = await request(app).get('/api/control-center/overview?section=products&q=fixture13&limit=1').set('Authorization',header);
    expect(products.body.products).toHaveLength(1);
    expect(products.body.products[0].slug).toBe('fixture13');
   } finally { delete process.env.CONTROL_CENTER_INTEGRATIONS_FILE; rmSync(dir,{recursive:true,force:true}); }
  });
  it('authorizes real central writes with fresh credentials; protects internal operators and handles stale state',async()=>{
    const auth='Bearer '+centerToken;
    const body={action:'organization.status',target:normal.organization.id,expected:'active',status:'suspended',reason:'Fixture verification',password:'Fixture-Password123!',confirm:'CONFIRMAR '+normal.organization.id};
    const post=(data:unknown,header=auth)=>request(app).post('/api/control-center/management').set('Authorization',header).send(data);
    expect((await post({...body,password:'wrong'})).status).toBe(403);
    expect((await post({...body,target:admin.organization.id,confirm:'CONFIRMAR '+admin.organization.id})).status).toBe(409);
    expect((await post(body)).status).toBe(200);
    expect(getCoreDb().sqlite.prepare('SELECT status FROM organizations WHERE id=?').get(normal.organization.id)).toMatchObject({status:'suspended'});
    expect((await post(body)).status).toBe(409);
    expect((await post({...body,expected:'suspended',status:'active'})).status).toBe(200);
    expect(getCoreDb().sqlite.prepare('SELECT status FROM organizations WHERE id=?').get(normal.organization.id)).toMatchObject({status:'active'});
    expect((await post(body,'Bearer '+productToken)).status).toBe(403);
  });
  it('legacy v4 token loses privileged scope and revocation denies center and product',async()=>{
  getCoreDb().sqlite.prepare('UPDATE platform_admin_tokens SET scope_version=0 WHERE user_id=?').run(admin.user.id);
  expect(introspectToken(centerToken,clientId,centerSecret).active).toBe(false);
  centerToken=exchange(admin,clientId,centerUrl+'/auth/callback',centerSecret);
  revokePlatformAdmin(admin.user.id);
  expect((await request(app).get('/api/control-center/overview').set('Authorization','Bearer '+centerToken)).status).toBe(403);
 });
});


