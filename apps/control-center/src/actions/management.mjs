import { createHash, createHmac, randomUUID } from 'node:crypto';
import { resolveSecret } from '../integrations.mjs';
import { parseOrganizationsV2, parseSectionV2 } from '../../../../packages/control-center-contract/src/index.mjs';

// The same page and dispatch work for every Core product. Local mutation adapters
// must be explicitly enabled and implemented; no arbitrary URLs, proxy or SQL.
export const localManagement = Object.freeze({vitaria:{label:'Vitaria · clínicas',link:true,provision:true},taller:{label:'TallerPro · talleres'},'vitaria-onboarding':{label:'Vitaria · solicitudes de alta',slug:'vitaria'},'vitaria-users':{label:'Vitaria · usuarios locales',slug:'vitaria',report:'local-users'},'vitaria-specialties':{label:'Vitaria · especialidades',slug:'vitaria',report:'specialties'},'vitaria-plans':{label:'Vitaria · planes locales',slug:'vitaria',report:'plans'}});
export const managementScopes=Object.freeze({organizations:'Organizaciones',users:'Usuarios',subscriptions:'Suscripciones',...Object.fromEntries(Object.entries(localManagement).map(([k,v])=>[k,v.label]))});
const actionsByScope=Object.freeze({
  organizations:['organization.create','organization.invite-admin','organization.status','subscription.grant'],
  users:['user.status','user.revoke-sessions'],
  subscriptions:['subscription.cancel'],
  vitaria:['product.organization.status','product.organization.link','product.organization.provision','product.organization.update','product.organization.archive','product.organization.restore'],
  'vitaria-users':['product.user.status'],
  'vitaria-specialties':['product.specialty.create','product.specialty.update','product.specialty.delete'],
  'vitaria-plans':['product.subscription.grant','product.subscription.cancel'],
  taller:['product.organization.status'],
  'vitaria-onboarding':['product.onboarding.approve','product.onboarding.reject'],
});
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(x);
export function allowedManagement(scope,action){return actionsByScope[scope]?.includes(action)===true;}
export function managementRequest(scope,body){
  if(!allowedManagement(scope,body?.action)||!validId(body?.target)||typeof body.password!=='string'||body.password.length>200||typeof body.reason!=='string'||typeof body.confirm!=='string')return null;
  if(body.confirm!=='CONFIRMAR '+body.target||body.reason.trim().length<5||body.reason.length>250)return null;
  const result={action:body.action,target:body.target,password:body.password,reason:body.reason.trim(),confirm:body.confirm};
  for(const key of ['expected','status','coreOrgId','days','tenant','name','ownerUserId','revision','data','email'])if(typeof body[key]==='string'&&body[key])result[key]=body[key];
  // Constrain structured fields to the form for this operation. No arbitrary proxy.
  const copy=(keys)=>Object.fromEntries(keys.filter(k=>typeof body[k]==='string').map(k=>[k,body[k]]));
  if(body.action==='product.organization.update')result.data=JSON.stringify(copy(['name','domain','locale','timezone','company','email_from_name','email_from_address']));
  if(body.action==='product.organization.provision'||body.action==='product.subscription.grant'){
    const data=copy(body.action.endsWith('.provision')?['domain','locale','timezone','planCode','duration']:['planCode','duration']);
    if(data.domain==='')delete data.domain;
    result.data=JSON.stringify(data);
  }
  if(['product.specialty.create','product.specialty.update'].includes(body.action)){
    const data=copy(['name','description','icon','department','color']);
    data.procedures=typeof body.procedures==='string'?body.procedures.split(/\r?\n/).map(v=>v.trim()).filter(Boolean):[];
    result.data=JSON.stringify(data);
  }
  if(result.data&&result.data.length>12000)return null;
  if(body.action!=='organization.create'){delete result.name;delete result.ownerUserId;}
  if(localManagement[scope])result.product=localManagement[scope].slug||scope;
  else if(body.action==='subscription.grant'&&typeof body.product==='string')result.product=body.product;
  return result;
}
export function managementSecret(slug,env=process.env){return String(env['CC_'+slug.toUpperCase().replace(/[^A-Z0-9]/g,'_')+'_MANAGEMENT_SECRET']||'').trim();}
export function signedManagementPath(slug,secret,path,payload){
  const canonical=Object.fromEntries(Object.keys(payload).sort().map(k=>[k,payload[k]]));
  const ts=String(Math.floor(Date.now()/1000)), nonce=randomUUID().replaceAll('-','').slice(0,24);
  const bodySha256=createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  const sig=createHmac('sha256',secret).update(`${slug}.${ts}.${nonce}.${bodySha256}.${path}`).digest('base64url');
  return path+'?'+new URLSearchParams({ts,nonce,bodySha256,sig}).toString();
}
export async function dispatchLocalManagement({approval,scope,actorUserId,integration,env,fetcher=fetch}){
  const slug=localManagement[scope]?.slug||scope;
  if(!localManagement[scope]||approval?.authorized!==true||approval.product!==slug||!allowedManagement(scope,approval.operation)||!validId(approval.target)||!integration?.enabled||!integration.origin)throw new Error('Gestión local no configurada.');
  const secret=managementSecret(slug,env);
  if(secret.length<32)throw new Error('Se requiere secreto individual de integración.');
  const payload={operation:approval.operation,target:approval.target,actorUserId};
  if(integration.installationId)payload.installationId=integration.installationId;
  if(integration.environment)payload.environment=integration.environment;
  for(const key of ['status','expected','coreOrgId','organizationName','reason','tenant','revision','data'])if(typeof approval[key]==='string')payload[key]=approval[key];
  const path=(integration.v2BasePath||'/api/control-center/v2')+'/actions/manage.organization';
  const response=await fetcher(integration.origin+signedManagementPath(slug,secret,path,payload),{
    method:'POST',headers:{accept:'application/json','content-type':'application/json','cache-control':'no-store'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(8000),redirect:'error'
  });
  if(!response.ok){const err=new Error('El producto no confirmó la operación.');err.status=response.status;throw err;}
  const result=await response.json();
  if(result?.ok!==true||result.target!==payload.target||result.operation!==payload.operation)throw new Error('Confirmación inválida del producto.');
  return result;
}

export async function readLocalManagementPage({scope,integration,env,cursor=0,fetcher=fetch}){
  const slug=localManagement[scope]?.slug||scope,secret=resolveSecret(integration,env)||String(env.AMG_CONTROL_CENTER_METRICS_SECRET||'');
  if(!localManagement[scope]||integration?.enabled!==true||!integration.origin||secret.length<32)throw new Error('No configurado');
  const onboarding=scope==='vitaria-onboarding';
  const path=(integration.v2BasePath||'/api/control-center/v2')+(onboarding?'/sections/onboarding':'/organizations');
  const ts=String(Math.floor(Date.now()/1000)),nonce=randomUUID().replaceAll('-','').slice(0,24);
  const sig=createHmac('sha256',secret).update(`${slug}.${ts}.${nonce}.${path}`).digest('base64url');
  const response=await fetcher(integration.origin+path+'?'+new URLSearchParams({ts,nonce,sig,cursor:String(cursor),limit:'50'}),{headers:{accept:'application/json'},signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!response.ok)throw new Error('No disponible');
  const raw=await response.json();
  const parsed=onboarding?parseSectionV2(raw):parseOrganizationsV2(raw);
  if(!parsed||parsed.product!==slug||(integration.installationId&&raw.installationId!==integration.installationId)||(integration.environment&&raw.environment!==integration.environment))throw new Error('Contrato inválido');
  const rows=onboarding?parsed.blocks.find(b=>b.id==='onboarding-queue')?.rows:parsed.items;
  if(!Array.isArray(rows))throw new Error('Página inválida');
  const meta=onboarding?raw.pagination:parsed;
  return {rows:rows.slice(0,50),page:{offset:Number(cursor)||0,total:Number.isSafeInteger(meta?.total)?meta.total:null,nextCursor:typeof meta?.nextCursor==='string'&&/^\d{1,9}$/.test(meta.nextCursor)?meta.nextCursor:null}};
}

export async function readOnboardingReview({target,documentId,actorUserId,integration,env,fetcher=fetch}){
  if(!/^\d{1,9}$/.test(target)||(documentId!==undefined&&!/^\d{1,9}$/.test(documentId))||!integration?.enabled||!integration.origin)throw new Error('Solicitud no disponible.');
  const secret=managementSecret('vitaria',env);
  if(secret.length<32)throw new Error('Se requiere secreto individual.');
  const payload={target,actorUserId,installationId:integration.installationId,environment:integration.environment};
  if(documentId!==undefined)payload.documentId=documentId;
  const path=(integration.v2BasePath||'/api/control-center/v2')+'/actions/review.onboarding';
  const response=await fetcher(integration.origin+signedManagementPath('vitaria',secret,path,payload),{method:'POST',headers:{'content-type':'application/json',accept:documentId?'application/octet-stream':'application/json','cache-control':'no-store'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!response.ok)throw new Error('No disponible.');
  if(documentId){
    const length=Number(response.headers.get('content-length')||0);
    if(length>10*1024*1024||!response.body)throw new Error('Documento demasiado grande.');
    const reader=response.body.getReader();let total=0;const chunks=[];
    try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>10*1024*1024)throw new Error('Documento demasiado grande.');chunks.push(Buffer.from(value));}}
    finally{await reader.cancel().catch(()=>{});}
    const extension=(response.headers.get('content-disposition')||'').match(/\.(pdf|docx?|xlsx?|png|jpe?g|gif|webp|svg|txt)(?:[";]|$)/i)?.[1]?.toLowerCase()||'bin';
    return {buffer:Buffer.concat(chunks),extension};
  }
  const result=await response.json();
  if(result?.ok!==true||result.target!==target||String(result.application?.id)!==target||!Array.isArray(result.documents))throw new Error('Respuesta inválida.');
  return result;
}
