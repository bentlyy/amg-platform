import { createHash } from 'node:crypto';
import { managementSecret, signedManagementPath } from './management.mjs';

export const reportCatalog=Object.freeze({
 vitaria: Object.freeze({
  overview:{title:'Resumen ejecutivo',group:'Análisis'},
  top:{title:'Clínicas destacadas',group:'Análisis',metric:true,currency:true},
  growth:{title:'Crecimiento',group:'Análisis',months:true},
  revenue:{title:'Ingresos de suscripción',group:'Finanzas',months:true},
  churn:{title:'Retención y bajas',group:'Finanzas',months:true},
  health:{title:'Salud de las clínicas',group:'Análisis',tenant:true},
  operations:{title:'Operaciones',group:'Análisis',months:true},
  comparison:{title:'Comparación de clínicas',group:'Análisis'},
  occupancy:{title:'Ocupación',group:'Análisis'},
  activity:{title:'Actividad',group:'Análisis'},
  alerts:{title:'Alertas',group:'Análisis'},
  billing:{title:'Cobros y facturación',group:'Finanzas',tenant:true,search:true},
  clinics:{title:'Clínicas y archivo',group:'Gestión',search:true},
  'clinic-detail':{title:'Detalle de clínica',group:'Gestión',tenant:true,requiredTenant:true},
  'clinic-growth':{title:'Evolución de clínica',group:'Análisis',tenant:true,requiredTenant:true,months:true},
  'clinic-health':{title:'Detalle de salud',group:'Análisis',tenant:true,requiredTenant:true},
  'local-users':{title:'Usuarios de clínicas',group:'Gestión',tenant:true,search:true,role:true},
  specialties:{title:'Especialidades',group:'Gestión',tenant:true,search:true},
  audit:{title:'Auditoría Vitaria',group:'Seguridad',tenant:true,search:true},
  notifications:{title:'Notificaciones',group:'Seguridad',tenant:true},
  plans:{title:'Planes y suscripciones locales',group:'Finanzas',tenant:true},
 }),
});
export function reportParams(slug,report,query={}){
 const def=reportCatalog[slug]?.[report];if(!def||!Object.hasOwn(reportCatalog,slug)||!Object.hasOwn(reportCatalog[slug],report))return null;
 const p={report,cursor:/^\d{1,7}$/.test(String(query.cursor||''))?Number(query.cursor):0};
 if(def.tenant&&typeof query.tenant==='string'&&/^[a-zA-Z0-9_.-]{1,120}$/.test(query.tenant))p.tenant=query.tenant;
 if(def.requiredTenant&&!p.tenant)return null;
 if(def.search&&typeof query.q==='string')p.q=query.q.trim().slice(0,100);
 if(def.role&&typeof query.role==='string'&&['admin','doctor','lab_technician','patient','guest','user'].includes(query.role))p.role=query.role;
 if(def.months)p.months=[3,6,12,24].includes(Number(query.months))?Number(query.months):12;
 if(def.metric)p.metric=['bookings','users','doctors','revenue'].includes(query.metric)?query.metric:'bookings';
 if(def.currency)p.currency=/^[A-Z]{3}$/.test(query.currency||'')?query.currency:'CLP';
 return p;
}

export async function readProductReport({slug,report,params,integration,env,actorUserId,fetcher=fetch}){
 if(!Object.hasOwn(reportCatalog,slug)||!Object.hasOwn(reportCatalog[slug],report)||!params||params.report!==report||!integration?.enabled||!integration.origin||integration.slug!==slug)throw new Error('Informe no disponible.');
 const secret=managementSecret(slug,env);if(secret.length<32)throw new Error('Secreto de gestión individual requerido.');
 const payload={...params,actorUserId,installationId:integration.installationId,environment:integration.environment};
 const path=(integration.v2BasePath||'/api/control-center/v2')+'/actions/read.report';
 const response=await fetcher(integration.origin+signedManagementPath(slug,secret,path,payload),{method:'POST',headers:{accept:'application/json','content-type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!response.ok)throw new Error('El producto no pudo generar el informe.');
 const result=await response.json();
 if(result?.ok!==true||result.report!==report||result.product!==slug||result.installationId!==integration.installationId||result.environment!==integration.environment||!Array.isArray(result.blocks)||result.blocks.length>15)throw new Error('Respuesta de informe inválida.');
 for(const b of result.blocks){
  if(typeof b.title!=='string'||!Array.isArray(b.columns)||b.columns.length>32||!b.columns.every(c=>typeof c.key==='string'&&typeof c.label==='string')||!Array.isArray(b.rows)||b.rows.length>100)throw new Error('Bloque inválido.');
  if(!b.rows.every(r=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.values(r).every(v=>v===null||['string','boolean','number'].includes(typeof v))))throw new Error('Fila inválida.');
 }
 return result;
}

export function alertFingerprint(row){
 return createHash('sha256').update(JSON.stringify([row.tenant_id,row.type,row.severity,row.message])).digest('hex');
}
