// Read-only deployment acceptance check. NEVER invoked implicitly during build.
// Run after deployment: node ops/verify-integrations.mjs --online --env-file .env.hub
// Uses the same registry, HMAC signer/read path and response contracts as Control Center.
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createHmac, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadIntegrations, resolveSecret } from '../apps/control-center/src/integrations.mjs';
import { probeIntegration } from '../apps/control-center/src/collector/probe.mjs';
import { parseSummaryV2 } from '../packages/control-center-contract/src/index.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=async (url,fetcher=fetch)=>{
 const res=await fetcher(url,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{accept:'application/json','cache-control':'no-cache'}});
 return {status:res.status,ok:res.ok,body:await res.json().catch(()=>null)};
};
const signed=(i,key,path)=>{
 const ts=String(Math.floor(Date.now()/1000)),nonce=randomBytes(12).toString('base64url');
 const sig=createHmac('sha256',key).update(i.slug+'.'+ts+'.'+nonce+'.'+path).digest('base64url');
 return i.origin+path+'?'+new URLSearchParams({ts,nonce,sig});
};
export async function verifyProduct(i,env,fetcher=fetch) {
 const key=resolveSecret(i,env)||env.AMG_CONTROL_CENTER_METRICS_SECRET||'';
 if(!i.origin)return {slug:i.slug,ok:false,issues:['origen ausente o inválido']};
 if(key.length<32)return {slug:i.slug,ok:false,issues:['secreto de métricas ausente o débil']};
 const issues=[];
 const base=i.v2BasePath;
 try{
  const unauthorized=await json(i.origin+base+'/summary',fetcher);
  if(![401,403].includes(unauthorized.status))issues.push('summary sin firma no denegado');
  const h=await json(signed(i,key,base+'/health'),fetcher);
  if(!h.ok||h.body?.product!==i.slug||!['ok','up'].includes(h.body?.status))issues.push('health firmado no válido');
  const summary=await json(signed(i,key,base+'/summary'),fetcher);
  const s=summary.ok?parseSummaryV2(summary.body):null;
  if(!s||s.product!==i.slug||s.installationId!==i.installationId||s.environment!==i.environment||s.status!=='ok')issues.push('summary v2/identidad no válida');
  const runtime=await probeIntegration(i,key,fetcher);
  if(runtime.state!=='up'||runtime.version!==2||runtime.summaryError)issues.push('collector: '+(runtime.summaryError||runtime.state));
  for(const m of i.metrics||[])if(!s?.metrics?.some(x=>x.key===m.key))issues.push('métrica ausente '+m.key);
  if(['vitaria','taller'].includes(i.slug)){
   const w=env['CC_'+i.slug.toUpperCase()+'_MANAGEMENT_SECRET']||'';
   if(w.length<32||w===key)issues.push('secreto de gestión no configurado o no independiente');
   // Validate denial, not mutations; valid write secret and DB action tested in staging separately.
   const path=base+'/actions/manage.organization';
   const denied=await fetcher(i.origin+path,{method:'POST',headers:{'content-type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(![401,403].includes(denied.status))issues.push('gestión sin firma no denegada');
   await denied.body?.cancel();
  }
 }catch{issues.push('no se pudo completar la comunicación');}
 return {slug:i.slug,ok:issues.length===0,issues};
}
async function main(){
 const args=process.argv.slice(2),i=args.indexOf('--env-file');
 if(!args.includes('--online')||i<0||!args[i+1]){
  console.error('Uso: node ops/verify-integrations.mjs --online --env-file .env.hub (consultas de solo lectura, denegaciones sin firma).');
  process.exitCode=2;return;
 }
 let env;
 try{env={...parseEnv(readFileSync(resolve(root,args[i+1]),'utf8').replace(/^\uFEFF/,'')),...process.env};}catch{console.error('No se pudo leer el archivo de entorno. No se imprimen credenciales.');process.exitCode=2;return;}
 // Match the actual Compose defaults rather than maintaining another product list.
 const compose=readFileSync(resolve(root,'docker-compose.control-center.yml'),'utf8');
 const defaults=compose.match(/PRODUCT_PROBE_ORIGINS: \$\{PRODUCT_PROBE_ORIGINS:-([^}\r\n]+)\}/)?.[1];
 env.PRODUCT_PROBE_ORIGINS=env.PRODUCT_PROBE_ORIGINS||defaults||'';
 env.CONTROL_CENTER_ALLOW_HOST_HTTP='1';
 delete env.AMG_CONTROL_CENTER_PRODUCTS; // final acceptance checks every enabled integration
 const integrations=loadIntegrations(env).filter(x=>x.enabled).map(x=>({...x,origin:x.origin.replace('http://host.docker.internal:','http://127.0.0.1:')}));
 if(!integrations.length){console.error('No hay integraciones habilitadas.');process.exitCode=1;return;}
 let failed=0;
 for(const item of integrations){
  const out=await verifyProduct(item,env);
  console.log(out.ok?'OK   '+out.slug:'FAIL '+out.slug+' — '+out.issues.join('; ')); if(!out.ok)failed++;
 }
 const publicChecks=[
   ['Core',env.VERIFY_CORE_ORIGIN||'http://127.0.0.1:3108','/health'],
   ['Control Center',env.VERIFY_CC_ORIGIN||'http://127.0.0.1:3110','/health'],
   ['Portafolio favicon',env.VERIFY_PORTFOLIO_ORIGIN||'http://127.0.0.1:3001','/favicon.png'],
 ];
 for(const [name,origin,path] of publicChecks){
  try{const r=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(10000)});const ok=r.ok;await r.body?.cancel();console.log((ok?'OK   ':'FAIL ')+name);if(!ok)failed++;}
  catch{console.log('FAIL '+name+' — sin conexión');failed++;}
 }
 console.log(failed?('Resultado: '+failed+' comprobaciones fallidas. No dar por aceptado el despliegue.'):'Resultado: lecturas firmadas y protección de endpoints comprobadas. Ejecutar también prueba SSO y escrituras de staging.');
 process.exitCode=failed?1:0;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
