// Cross-repository suite: run with the Vitaria checkout under projects/clinica-salud-vital.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { reportCatalog,reportParams,readProductReport,alertFingerprint } from '../src/actions/reports.mjs';
import { managementRequest,signedManagementPath,dispatchLocalManagement } from '../src/actions/management.mjs';
import { renderProductReport } from '../src/view.mjs';

const require=createRequire(import.meta.url);
const src=resolve(import.meta.dirname,'../../../projects/clinica-salud-vital/src/sso');
const fixture={id:'clinic-a',name:'Clínica A',domain:'clinic-a.example.test',active:true,sso_org_id:'org_a',coreOrgId:'org_a',updated_at:new Date('2026-12-01T00:00:00.000Z'),deleted_at:null,locale:'es',timezone:'America/Santiago'};
function harness({clinic=fixture,provider=null,doctor=false,specialtyVersion='version1',userActive=true}={}){
 const calls=[];
 const query=async(sql,args=[])=>{
  calls.push({sql,args});
  if(sql.includes('AS total_tenants,')&&sql.includes('AS cancellation_rate_30d'))return {rows:[{total_tenants:1,active_tenants:1}]};
  if(sql.includes('SELECT COUNT(*)::int AS n FROM ('))return {rows:[{n:1}]};
  if(sql.includes('SELECT id,active,sso_org_id,deleted_at,updated_at FROM tenants'))return {rows:[clinic]};
  if(sql.includes('SELECT id,sso_org_id,deleted_at FROM tenants'))return {rows:[clinic]};
  if(sql.includes('SELECT id,active,role FROM users'))return {rows:[{id:12,active:userActive,role:'doctor'}]};
  if(sql.includes('SELECT id,name,md5(jsonb_build_array'))return {rows:[{id:15,name:'Medicina',revision:specialtyVersion}]};
  if(sql.includes('SELECT 1 FROM doctors'))return {rows:doctor?[{id:1}]:[]};
  if(sql.includes('SELECT id FROM plans'))return {rows:[{id:1}]};
  if(sql.includes('SELECT s.id,s.metadata,s.mercadopago'))return {rows:provider?[provider]:[]};
  if(sql.includes('SELECT id,tenant_id FROM tenant_onboarding'))return {rows:[{id:42,tenant_id:clinic.id}]};
  if(sql.includes('FROM tenants t WHERE t.id=$1'))return {rows:[{...clinic,total_users:2}]};
  if(sql.includes('WITH tenant_activity AS'))return {rows:[{id:clinic.id,name:clinic.name,score_activity:20,score_trend:20,score_patients:20,score_cancellation:20,score_modules:10}]};
  if(sql.includes('SELECT')&&!sql.startsWith('UPDATE')&&!sql.startsWith('INSERT'))return {rows:[]};
  return {rows:[],rowCount:1};
 };
 const pool={query,connect:async()=>({query,release(){calls.push({sql:'RELEASE'});}})};
 const cache=new Map();
 function load(name){
  if(cache.has(name))return cache.get(name);
  const path=resolve(src,name+'.ts');const content=readFileSync(path,'utf8');
  const out=ts.transpileModule(content,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},fileName:path}).outputText;
  const m={exports:{}};cache.set(name,m.exports);
  const importModule=x=>{
   if(x==='../shared/db.js')return {superAdminPool:pool};
   if(x==='../shared/multi-tenant.service.js')return {tenantService:{loadFromDB:async()=>{}}};
   if(x==='../utils/errors.js')return {NotFoundError:Error};
   if(x==='../utils/error-codes.js')return {E:{SA_TENANT_NOT_FOUND:'Tenant not found'}};
   if(x==='./controlCenterAnalytics.js')return load('controlCenterAnalytics');
   return require(x);
  };
  new Function('require','module','exports',out)(importModule,m,m.exports);cache.set(name,m.exports);return m.exports;
 }
 return {load,calls};
}
const env={CC_VITARIA_MANAGEMENT_SECRET:'w'.repeat(48)};
const integration={slug:'vitaria',enabled:true,origin:'https://vitaria.example.test',installationId:'vitaria-default',environment:'demo'};
const base={installationId:'vitaria-default',environment:'demo',actorUserId:'operator',coreOrgId:'org_a',target:'clinic-a',reason:'test administrative action'};
test('all registered Vitaria reports execute the actual adapter and validate their response contract',async()=>{
 const {load}=harness();const {readControlCenterReport}=load('controlCenterReports');
 const {verifyControlCenterRequest}=load('controlCenterMetrics');
 for(const report of Object.keys(reportCatalog.vitaria)){
  const params=reportParams('vitaria',report,{tenant:'clinic-a'});
  const result=await readProductReport({slug:'vitaria',report,params,integration,env,actorUserId:'operator',fetcher:async(url,init)=>{
   const u=new URL(url),payload=JSON.parse(init.body);
   assert(verifyControlCenterRequest(Object.fromEntries(u.searchParams),'vitaria',env.CC_VITARIA_MANAGEMENT_SECRET,u.pathname,'read.report',payload));
   assert.equal(payload.report,report);
   const r=await readControlCenterReport(payload);assert.equal(r.status,200,report);
   return new Response(JSON.stringify(r.body),{status:r.status});
  }});
  assert.equal(result.report,report);assert(result.blocks.length>0,report);
 }
});
test('report registration, role filters and installation identity are strict',async()=>{
 assert.equal(reportParams('vitaria','arbitrary',{}),null);assert.equal(reportParams('vitaria','clinic-detail',{}),null);
 assert.equal(reportParams('vitaria','local-users',{tenant:'a',role:'superadmin'}).role,undefined);
 const {load}=harness();const {readControlCenterReport}=load('controlCenterReports');
 assert.equal((await readControlCenterReport({...base,report:'overview',environment:'production'})).status,400); // extraneous write fields rejected
 const params=reportParams('vitaria','overview',{});
 await assert.rejects(()=>readProductReport({slug:'vitaria',report:'overview',params,integration,env,actorUserId:'operator',fetcher:async()=>new Response(JSON.stringify({ok:true,report:'overview',product:'vitaria',installationId:'wrong',environment:'demo',blocks:[]}))}));
});
test('clinic updates, archive and restore, account suspension, specialties and local plan changes commit atomically',async()=>{
 const scenarios=[
  {operation:'product.organization.update',revision:fixture.updated_at.toISOString(),data:JSON.stringify({name:'Clínica Nueva',domain:'clinic-new.example.test'}),check:'UPDATE tenants SET name='},
  {operation:'product.organization.archive',revision:fixture.updated_at.toISOString(),check:'UPDATE tenants SET active=false,deleted_at=NOW()'},
  {operation:'product.organization.restore',revision:fixture.updated_at.toISOString(),clinic:{...fixture,deleted_at:new Date(),active:false},check:'UPDATE tenants SET active=false,deleted_at=NULL'},
  {operation:'product.user.status',target:'12',tenant:'clinic-a',expected:'active',status:'inactive',check:'UPDATE users SET active='},
  {operation:'product.specialty.create',tenant:'clinic-a',data:JSON.stringify({name:'Medicina'}),check:'INSERT INTO specialties'},
  {operation:'product.specialty.update',target:'15',tenant:'clinic-a',revision:'version1',data:JSON.stringify({name:'Medicina general'}),check:'UPDATE doctors SET specialty'},
  {operation:'product.specialty.delete',target:'15',tenant:'clinic-a',revision:'version1',check:'DELETE FROM specialties'},
  {operation:'product.subscription.grant',tenant:'clinic-a',data:JSON.stringify({planCode:'free',duration:30}),check:'INSERT INTO subscriptions'},
  {operation:'product.subscription.cancel',tenant:'clinic-a',target:'12',check:'UPDATE subscriptions SET status='},
  {operation:'product.organization.provision',target:'new-clinic',organizationName:'Nueva Clínica',data:JSON.stringify({planCode:'free',duration:30}),check:'INSERT INTO tenants'},
  {operation:'product.organization.link',check:'UPDATE tenants SET sso_org_id='},
  {operation:'product.organization.status',expected:'active',status:'inactive',check:'UPDATE tenants SET active='},
  {operation:'product.onboarding.approve',target:'42',check:'UPDATE tenant_onboarding'},
  {operation:'product.onboarding.reject',target:'42',check:'UPDATE tenant_onboarding'}
 ];
 for(const {check,clinic,...operation} of scenarios){
  const {load,calls}=harness({clinic:clinic||fixture});
  const {manageClinic}=load('controlCenterManagement');
  const result=await manageClinic({...base,...operation});
  assert.equal(result.status,200,operation.operation);
  assert(calls.some(x=>x.sql.includes(check)),operation.operation);
  assert(calls.some(x=>x.sql.includes('INSERT INTO control_center_management_audit')));
  assert(calls.some(x=>x.sql==='COMMIT'));
  if(operation.operation==='product.organization.archive')assert(!calls.some(x=>x.sql.startsWith('DELETE FROM')));
 }
});
test('product mutations reject stale data, cross-tenant binding, protected demo, provider payments and assigned specialties',async()=>{
 const inputs=[
  [{...base,operation:'product.organization.update',revision:'stale',data:'{"name":"Wrong"}'},{}],
  [{...base,operation:'product.organization.status',coreOrgId:'other',expected:'active',status:'inactive'},{}],
  [{...base,operation:'product.organization.archive',target:'amg-demo',revision:fixture.updated_at.toISOString()},{}],
  [{...base,operation:'product.specialty.delete',target:'15',tenant:'clinic-a',revision:'version1'},{doctor:true}],
  [{...base,operation:'product.subscription.grant',tenant:'clinic-a',data:'{"planCode":"free","duration":30}'},{provider:{id:7,mercadopago_payment_id:'external',metadata:{source:'amg-control-center'}}}],
  [{...base,operation:'product.organization.update',revision:fixture.updated_at.toISOString(),data:'{"arbitrary_sql":"DROP TABLE tenants"}'},{}]
 ];
 for(const [payload,opts] of inputs){
  const {load,calls}=harness(opts);const result=await load('controlCenterManagement').manageClinic(payload);
  assert([400,409].includes(result.status),payload.operation);assert(!calls.some(x=>x.sql==='COMMIT'));assert(calls.some(x=>x.sql==='ROLLBACK'));
 }
});
test('report page escapes operator-controlled values, includes actionable forms and routes remain internal',()=>{
 const result={blocks:[{title:'Ficha',columns:[{key:'name',label:'Nombre'}],rows:[{...fixture,updated_at:fixture.updated_at.toISOString(),name:'<script>alert(1)</script>'}]}]};
 const html=renderProductReport({slug:'vitaria',report:'clinic-detail',catalog:reportCatalog.vitaria,params:{tenant:'clinic-a'},result,csrf:'token',query:{action:'product.organization.update',target:'clinic-a'}});
 assert.match(html,/action="\/management\/vitaria"/);assert.match(html,/name="revision"/);assert.match(html,/name="password"/);assert.doesNotMatch(html,/<script>alert/);assert.match(html,/&lt;script&gt;/);
 const payload=managementRequest('vitaria',{action:'product.organization.update',target:'clinic-a',password:'fixture',reason:'test reason',confirm:'CONFIRMAR clinic-a',name:'Clinica B',domain:'clinic-b.example.test',revision:fixture.updated_at.toISOString(),sql:'not accepted'});
 assert.equal(JSON.parse(payload.data).name,'Clinica B');assert.equal(JSON.parse(payload.data).sql,undefined);
});
test('alert acknowledgment key changes with severity and message, but not UI state',()=>{
 const alert={tenant_id:'clinic-a',type:'inactivity',severity:'high',message:'7 días sin actividad'};
 assert.equal(alertFingerprint(alert),alertFingerprint({...alert,acknowledgedAt:'now'}));
 assert.notEqual(alertFingerprint(alert),alertFingerprint({...alert,severity:'critical'}));
});
test('HMAC read/write requests accept one nonce only and reject modified bodies',()=>{
 const {load}=harness(),{verifyControlCenterRequest}=load('controlCenterMetrics');
 const path='/api/control-center/v2/actions/read.report',secret=env.CC_VITARIA_MANAGEMENT_SECRET;
 const payload={...reportParams('vitaria','overview',{}),actorUserId:'operator',installationId:'vitaria-default',environment:'demo'};
 const signed=new URL(integration.origin+signedManagementPath('vitaria',secret,path,payload));
 const params=Object.fromEntries(signed.searchParams);
 assert(!verifyControlCenterRequest(params,'vitaria',secret,path,'read.report',{...payload,report:'billing'}));
 assert(verifyControlCenterRequest(params,'vitaria',secret,path,'read.report',payload));
 assert(!verifyControlCenterRequest(params,'vitaria',secret,path,'read.report',payload));
});
