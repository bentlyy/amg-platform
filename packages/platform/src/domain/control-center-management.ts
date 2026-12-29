import { z } from 'zod';
import { getCoreDb } from '../db/index.js';
import { AppError } from '../shared/http.js';
import { verifyPassword } from '../auth/passwords.js';
import { recordAudit } from './audit.js';
import { hasPlatformAdmin } from './platform-admin.js';
import { currentSubscription, grantSubscription, cancelSubscription } from './subscriptions.js';
import { findProductBySlug } from './products.js';
import { createOrganization, findOrganizationBySlug } from './organizations.js';
import { createMembership } from './memberships.js';
import { inviteMember } from './invitations.js';

const id = z.string().min(1).max(160).regex(/^[a-zA-Z0-9_.:-]+$/);
export const managementInput = z.object({
  action: z.enum(['organization.create','organization.invite-admin','organization.status','user.status','user.revoke-sessions','subscription.grant','subscription.cancel','product.organization.status','product.organization.link','product.organization.provision','product.organization.update','product.organization.archive','product.organization.restore','product.user.status','product.specialty.create','product.specialty.update','product.specialty.delete','product.subscription.grant','product.subscription.cancel','product.onboarding.approve','product.onboarding.reject']),
  target: id,
  expected: z.enum(['active','suspended','inactive']).optional(),
  status: z.enum(['active','suspended','inactive']).optional(),
  product: id.optional(),
  coreOrgId: id.optional(),
  tenant: id.optional(),
  name: z.string().trim().min(1).max(255).optional(),
  ownerUserId: id.optional(),
  email: z.string().email().max(254).optional(),
  revision: z.string().max(80).optional(),
  data: z.string().max(12000).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
  reason: z.string().trim().min(5).max(250),
  password: z.string().min(1).max(200),
  confirm: z.string().max(200),
}).strict();
type Input = z.infer<typeof managementInput>;
type Actor = {userId:string;orgId:string;sessionId:string};
type StatusRow = {id:string;status:string;slug?:string;name?:string;kind?:string};

function requireCustomerOrganization(id: string): StatusRow {
  const s = getCoreDb().sqlite;
  const row = s.prepare(`SELECT o.id,o.name,o.slug,o.status, CASE
    WHEN o.slug=? OR o.slug LIKE 'amg-platform-ops-%' OR EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id) THEN 'protected'
    ELSE 'customer' END AS kind FROM organizations o WHERE o.id=?`).get(process.env.DEMO_ORG_SLUG || 'amg-demo',id) as StatusRow|undefined;
  if (!row) throw new AppError(404,'Organización no encontrada.');
  if (row.kind !== 'customer') throw new AppError(409,'La organización demo o interna se administra por su flujo protegido.');
  return row;
}
function isProtectedDemoAccount(userId: string): boolean {
  return Boolean(getCoreDb().sqlite.prepare('SELECT 1 FROM users WHERE id=? AND lower(email)=?')
    .get(userId,(process.env.DEMO_EMAIL || 'demo@amgdeveloper.cl').trim().toLowerCase()));
}
function assertStatus(input:Input, actual:string, allowed:string[]) {
  if (!input.expected || !input.status || !allowed.includes(input.status) || !allowed.includes(actual) || actual!==input.expected || actual===input.status) {
    throw new AppError(409,'El estado cambió o la transición no está permitida. Actualiza la vista.');
  }
}
export async function executeManagement(actor: Actor, data: unknown) {
  const parsed=managementInput.safeParse(data);
  if (!parsed.success) throw new AppError(400,'Solicitud de gestión inválida.');
  const input=parsed.data;
  if (input.confirm !== 'CONFIRMAR '+input.target) throw new AppError(400,'Confirmación incorrecta.');
  const s=getCoreDb().sqlite;
  const account=s.prepare("SELECT password_hash FROM users WHERE id=? AND status='active'").get(actor.userId) as {password_hash:string}|undefined;
  if (!account || !await verifyPassword(input.password,account.password_hash)) {
    recordAudit({actorUserId:actor.userId,organizationId:actor.orgId,action:'control_center.management.denied',target:input.target,metadata:{operation:input.action}});
    throw new AppError(403,'No se pudo confirmar la identidad del operador.');
  }
  if (!hasPlatformAdmin(actor.userId,actor.orgId) || !s.prepare("SELECT 1 FROM sessions WHERE id=? AND user_id=? AND active_organization_id=? AND status='active' AND revoked_at IS NULL AND expires_at>?").get(actor.sessionId,actor.userId,actor.orgId,new Date().toISOString())) throw new AppError(403,'Sesión de operación revocada.');
  const audit=(target:string,metadata:Record<string,unknown>={})=>recordAudit({actorUserId:actor.userId,organizationId:actor.orgId,action:'control_center.'+input.action,target,metadata:{reason:input.reason,...metadata}});
  const now=new Date().toISOString();
  if(input.action==='organization.invite-admin'){
    const org=requireCustomerOrganization(input.target);
    if(org.status!=='active'||!input.email)throw new AppError(400,'Organización activa y correo requeridos.');
    const email=input.email.trim().toLowerCase();
    if(email===(process.env.DEMO_EMAIL || 'demo@amgdeveloper.cl').trim().toLowerCase() || s.prepare('SELECT 1 FROM platform_admins a JOIN users u ON u.id=a.user_id WHERE lower(u.email)=?').get(email))throw new AppError(409,'Los operadores no se vinculan por esta vía.');
    const invitation=await inviteMember({organizationId:org.id,invitedBy:actor.userId,email,role:'admin'});
    audit(org.id,{invitationId:invitation.invitationId,status:invitation.status});
    return {ok:true,authorized:false,operation:input.action,target:input.target};
  }
  // Product changes are authorized here, then signed and dispatched by the private CC BFF.
  // No token or password is returned to the browser or sent to the product.
  if (input.action.startsWith('product.')) {
    if (!input.product || !['vitaria','taller'].includes(input.product)) throw new AppError(400,'Adaptador de gestión no disponible.');
    if (input.action==='product.organization.status') {
      if (!['active','inactive'].includes(input.expected||'') || !['active','inactive'].includes(input.status||'') || input.expected===input.status) throw new AppError(400,'Transición inválida.');
    } else if (['product.organization.update','product.organization.archive','product.organization.restore','product.user.status','product.specialty.create','product.specialty.update','product.specialty.delete','product.subscription.grant','product.subscription.cancel'].includes(input.action)) {
      if(input.product!=='vitaria')throw new AppError(400,'Operación de Vitaria inválida.');
      if(input.action==='product.user.status'&&(!input.tenant||!['active','inactive'].includes(input.expected||'')||!['active','inactive'].includes(input.status||'')||input.expected===input.status))throw new AppError(400,'Transición de usuario inválida.');
      if((input.action.startsWith('product.specialty.')||input.action.startsWith('product.subscription.'))&&!input.tenant)throw new AppError(400,'Clínica requerida.');
    } else if(input.action.startsWith('product.onboarding.')) {
      if(input.product!=='vitaria'||!/^\d{1,9}$/.test(input.target))throw new AppError(400,'Solicitud de alta inválida.');
    } else {
      if (input.product!=='vitaria' || !input.coreOrgId) throw new AppError(400,'Vinculación no disponible.');
      const org=requireCustomerOrganization(input.coreOrgId);
      if (org.status!=='active') throw new AppError(409,'La organización Core debe estar activa.');
    }
    // Only data needed for the local adapter; no personal or billing information.
    const org=input.coreOrgId?requireCustomerOrganization(input.coreOrgId):null;
    audit(input.product+':'+input.target,{phase:'authorized'});
    return {ok:true,authorized:true,operation:input.action,target:input.target,product:input.product,status:input.status,expected:input.expected,coreOrgId:org?.id,organizationName:org?.name,tenant:input.tenant,revision:input.revision,data:input.data,reason:input.reason};
  }
  return s.transaction(()=>{
    switch(input.action) {
      case 'organization.create': {
        if(!input.name||!input.ownerUserId||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(input.target)||input.target.length>40||input.target=== (process.env.DEMO_ORG_SLUG||'amg-demo')||input.target.startsWith('amg-platform-ops-')||findOrganizationBySlug(input.target))throw new AppError(409,'Nombre, slug u organización no disponible.');
        if(!s.prepare("SELECT 1 FROM users WHERE id=? AND status='active'").get(input.ownerUserId)||s.prepare('SELECT 1 FROM platform_admins WHERE user_id=?').get(input.ownerUserId)||isProtectedDemoAccount(input.ownerUserId))throw new AppError(409,'El propietario debe ser una cuenta activa de cliente.');
        const org=createOrganization({name:input.name,slug:input.target});
        createMembership({organizationId:org.id,userId:input.ownerUserId,role:'owner'});
        audit(org.id,{ownerUserId:input.ownerUserId,slug:org.slug});
        break;
      }
      case 'organization.status': {
        const row=requireCustomerOrganization(input.target); assertStatus(input,row.status,['active','suspended']);
        s.prepare('UPDATE organizations SET status=?,updated_at=? WHERE id=?').run(input.status,now,row.id);
        if(input.status==='suspended')s.prepare("UPDATE sessions SET status='revoked',revoked_at=? WHERE active_organization_id=? AND revoked_at IS NULL").run(now,row.id);
        audit(row.id,{before:row.status,after:input.status}); break;
      }
      case 'user.status':
      case 'user.revoke-sessions': {
        const row=s.prepare('SELECT id,status FROM users WHERE id=?').get(input.target) as StatusRow|undefined;
        if (!row) throw new AppError(404,'Usuario no encontrado.');
        if (row.id===actor.userId || s.prepare('SELECT 1 FROM platform_admins WHERE user_id=?').get(row.id) || isProtectedDemoAccount(row.id)) throw new AppError(409,'No se modifican operadores ni la cuenta demo compartida desde el panel.');
        if(input.action==='user.status') {
          assertStatus(input,row.status,['active','suspended']);
          s.prepare('UPDATE users SET status=?,updated_at=? WHERE id=?').run(input.status,now,row.id);
        }
        if(input.status==='suspended'||input.action==='user.revoke-sessions')s.prepare("UPDATE sessions SET status='revoked',revoked_at=? WHERE user_id=? AND revoked_at IS NULL").run(now,row.id);
        audit(row.id,{before:row.status,after:input.status}); break;
      }
      case 'subscription.grant': {
        const org=requireCustomerOrganization(input.target);
        if(org.status!=='active'||!input.product||!input.days)throw new AppError(400,'Organización, producto y plazo requeridos.');
        const product=findProductBySlug(input.product);
        if(!product||product.status!=='active'||input.product==='control-center')throw new AppError(400,'Producto no disponible.');
        const previous=currentSubscription(org.id,product.id);
        if(previous?.status==='active'&&(!previous.current_period_end||Date.parse(previous.current_period_end)>Date.now()))throw new AppError(409,'Ya existe una suscripción activa.');
        if(previous && previous.provider!=='manual')throw new AppError(409,'La suscripción existente depende de su proveedor de pago.');
        const result=grantSubscription({organizationId:org.id,productId:product.id,days:input.days,provider:'manual'});
        audit(result.subscription.id,{organizationId:org.id,product:input.product,days:input.days}); break;
      }
      case 'subscription.cancel': {
        const row=s.prepare('SELECT id,organization_id,provider,status FROM subscriptions WHERE id=?').get(input.target) as {id:string;organization_id:string;provider:string;status:string}|undefined;
        if(!row)throw new AppError(404,'Suscripción no encontrada.');
        requireCustomerOrganization(row.organization_id);
        if(row.provider!=='manual'||row.status!=='active')throw new AppError(409,'Solo accesos manuales y activos se cancelan aquí; no se modifica el cobro de terceros.');
        cancelSubscription(row.id); audit(row.id,{before:row.status,after:'cancelled'}); break;
      }
      default: throw new AppError(400,'Acción inválida.');
    }
    return {ok:true,authorized:false,operation:input.action,target:input.target};
  })();
}
