import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash,createHmac } from 'node:crypto';
import { managementRequest, readLocalManagementPage, dispatchLocalManagement } from '../src/actions/management.mjs';
import { renderManagement } from '../src/view.mjs';

const metrics='r'.repeat(40),write='w'.repeat(40);
const integration={slug:'vitaria',enabled:true,origin:'https://example.test',secretRef:'env:CC_VITARIA_METRICS_SECRET'};
const env={CC_VITARIA_METRICS_SECRET:metrics, CC_VITARIA_MANAGEMENT_SECRET:write};
test('management request rejects arbitrary actions, scopes and confirmation; never accepts arbitrary outbound origin',()=>{
 const request={action:'product.organization.status',target:'clinic-a',password:'fixture-not-real',reason:'operator test',confirm:'CONFIRMAR clinic-a',expected:'active',status:'inactive',product:'agrobot',origin:'https://not-allowed.test'};
 assert.equal(managementRequest('agrobot',request),null);
 assert.equal(managementRequest('vitaria',{...request,confirm:'wrong'}),null);
 assert.equal(managementRequest('users',request),null);
 const parsed=managementRequest('vitaria',request);
 assert.equal(parsed.product,'vitaria');
 assert.equal(parsed.origin,undefined);
});
test('local action verifies target, per-installation write key and signature; sends no password',async()=>{
 const approval={authorized:true,product:'vitaria',operation:'product.organization.status',target:'clinic-a',expected:'active',status:'inactive',password:'not-transmitted'};
 let calls=0;
 const fetcher=async(url,init)=>{
  calls++;
  const u=new URL(url);const body=JSON.parse(init.body);
  assert.equal(u.origin,integration.origin);
  assert.equal(u.pathname,'/api/control-center/v2/actions/manage.organization');
  assert.equal(body.password,undefined);
  assert.equal(body.actorUserId,'operator-1');
  const data=Object.fromEntries(Object.keys(body).sort().map(k=>[k,body[k]]));
  const hash=createHash('sha256').update(JSON.stringify(data)).digest('hex');
  assert.equal(hash,u.searchParams.get('bodySha256'));
  const expected=createHmac('sha256',write).update(['vitaria',u.searchParams.get('ts'),u.searchParams.get('nonce'),hash,u.pathname].join('.')).digest('base64url');
  assert.equal(u.searchParams.get('sig'),expected);
  return new Response(JSON.stringify({ok:true,target:body.target,operation:body.operation}));
 };
 const options={approval,scope:'vitaria',actorUserId:'operator-1',integration,env,fetcher};
 await assert.rejects(()=>dispatchLocalManagement({...options,env:{CC_VITARIA_METRICS_SECRET:metrics}}));
 await assert.rejects(()=>dispatchLocalManagement({...options,approval:{...approval,authorized:false}}));
 assert.equal(calls,0);
 assert.equal((await dispatchLocalManagement(options)).ok,true);
 assert.equal(calls,1);
});
test('local management uses live paginated read and rejects a different product',async()=>{
 const fetcher=async url=>{
  const u=new URL(url);
  assert.equal(u.searchParams.get('cursor'),'50');
  assert.equal(u.searchParams.get('limit'),'50');
  assert.equal(u.searchParams.get('sig'),createHmac('sha256',metrics).update(['vitaria',u.searchParams.get('ts'),u.searchParams.get('nonce'),u.pathname].join('.')).digest('base64url'));
  return new Response(JSON.stringify({version:2,product:'vitaria',items:[{localOrgId:'clinic-b',coreOrgId:null,status:'active'}],total:101,offset:50,limit:50,nextCursor:'100'}));
 };
 const out=await readLocalManagementPage({scope:'vitaria',integration,env,cursor:50,fetcher});
 assert.equal(out.rows[0].localOrgId,'clinic-b');
 assert.equal(out.page.nextCursor,'100');
 await assert.rejects(()=>readLocalManagementPage({scope:'vitaria',integration,env,fetcher:async()=>new Response(JSON.stringify({version:2,product:'taller',items:[]}))}));
});
test('management renders protected rows without mutation and escapes untrusted names',()=>{
 const html=renderManagement({scope:'organizations',scopes:{organizations:'Organizaciones'},rows:[{id:'org_demo',name:'<script>bad</script>',kind:'demo',status:'active'},{id:'org_real',name:'Acme',kind:'customer',status:'active'}],page:{offset:50,total:101,nextCursor:'100'},csrf:'fixture',coreUrl:'https://example.test'});
 assert.doesNotMatch(html,/target=org_demo/);
 assert.match(html,/target=org_real&amp;cursor=50/);
 assert.doesNotMatch(html,/<script>bad/);
});

test('local management rejects the wrong environment or installation',async()=>{
 const installed={...integration,installationId:'vitaria-default',environment:'demo'};
 const fixture={version:2,product:'vitaria',installationId:'vitaria-default',environment:'production',items:[],total:0};
 await assert.rejects(()=>readLocalManagementPage({scope:'vitaria',integration:installed,env,fetcher:async()=>new Response(JSON.stringify(fixture))}));
 const result=await readLocalManagementPage({scope:'vitaria',integration:installed,env,fetcher:async()=>new Response(JSON.stringify({...fixture,environment:'demo'}))});
 assert.deepEqual(result.rows,[]);
});
test('onboarding review is on-demand, bound to specific application and signed with individual management key',async()=>{
 const {readOnboardingReview}=await import('../src/actions/management.mjs');
 const installed={...integration,installationId:'vitaria-default',environment:'demo'};
 const fetcher=async(url,init)=>{
  const u=new URL(url), body=JSON.parse(init.body);
  assert.equal(body.installationId,'vitaria-default');assert.equal(body.environment,'demo');
  assert.equal(u.pathname,'/api/control-center/v2/actions/review.onboarding');
  assert.equal(body.target,'42');assert.equal(body.actorUserId,'admin');
  const expected=createHmac('sha256',write).update(['vitaria',u.searchParams.get('ts'),u.searchParams.get('nonce'),u.searchParams.get('bodySha256'),u.pathname].join('.')).digest('base64url');
  assert.equal(u.searchParams.get('sig'),expected);
  if(body.documentId)return new Response('fixture',{headers:{'content-disposition':'attachment; filename="example.pdf"'}});
  return new Response(JSON.stringify({ok:true,target:'42',application:{id:'42'},documents:[]}));
 };
 const opts={target:'42',actorUserId:'admin',integration:installed,env,fetcher};
 assert.equal((await readOnboardingReview(opts)).application.id,'42');
 assert.equal((await readOnboardingReview({...opts,documentId:'9'})).extension,'pdf');
 await assert.rejects(()=>readOnboardingReview({...opts,documentId:'../bad'}));
});
