import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { executeManagement } from '../domain/control-center-management.js';
import { getCoreDb } from '../db/index.js';
import { AppError, asyncHandler } from '../shared/http.js';
import { findSsoClient } from '../sso/registry.js';
import { introspectToken } from '../sso/service.js';
import { CONTROL_CENTER } from '../domain/control-center.js';
import { findProductBySlug } from '../domain/products.js';
import { platformConfig } from '../config.js';
import { getProductRuntimes } from '../domain/product-runtime.js';
import { controlCenterIntegrations, controlCenterSlugs } from '../domain/control-center-registry.js';
import { assertContract, type RegistryV2 } from '../../../control-center-contract/src/index.mjs';

export const controlCenterRouter = Router();
controlCenterRouter.use((_req,res,next) => {res.set('Cache-Control','private, no-store');next();});
/** Only a real, online introspected token issued for the internal audience. No Core cookies or product tokens accepted. */
function operator(header: string | undefined) {
  const token = header?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
  const client = findSsoClient(CONTROL_CENTER);
  if (!token || token.length > 12000 || !client || client.status !== 'active') throw new AppError(401,'Sesión privada requerida');
  const info = introspectToken(token,CONTROL_CENTER,client.secret);
  if (!info.active || !info.platform_admin || !info.user_id || !info.organization_id || !info.session_id) throw new AppError(403,'Acceso privado no autorizado');
  return {userId:info.user_id,orgId:info.organization_id,sessionId:info.session_id,name:info.name ?? 'Administrador'};
}

function manifestBySlug() {
  return new Map(controlCenterIntegrations().map((i) => [i.slug, i] as const));
}
function productView(slug: string, counts?: {total:number;active:number|null}, runtime?: unknown) {
  const p = findProductBySlug(slug);
  const client = findSsoClient(slug);
  const entry = manifestBySlug().get(slug);
  return {
    slug,
    name: p?.name ?? entry?.name ?? slug,
    category: entry?.category ?? 'AMG Suite',
    catalogStatus: p?.status ?? 'missing',
    ssoStatus: client?.status ?? 'missing',
    contractVersionPreferred: 2,
    capabilities: [...(entry?.capabilities ?? ['summary' as const])],
    environment: entry?.environment,
    subscriptions: counts?.total ?? 0,
    activeSubscriptions: counts?.active ?? 0,
    runtime,
  };
}
function clamp(value: number, min: number, max: number, fallback: number) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : fallback;
}
function paging(req: {query: Record<string, unknown>}) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0,100) : '';
  const limit = clamp(Number(req.query.limit), 1, 200, 50);
  const offset = clamp(Number(req.query.cursor), 0, 1_000_000, 0);
  return {q, limit, offset, pattern: `%${q}%`};
}
function pageOf<T>(items: T[], p: ReturnType<typeof paging>) {
  return {items: items.slice(p.offset, p.offset + p.limit), total: items.length, nextCursor: p.offset + p.limit < items.length ? String(p.offset + p.limit) : null};
}
function pagination(q: string, limit: number, offset: number, total: number) {
  return {q, limit, offset, total, nextCursor: offset + limit < total ? String(offset + limit) : null};
}

controlCenterRouter.get('/overview',asyncHandler(async(req,res)=>{
  const actor = operator(req.get('authorization'));
  const s = getCoreDb().sqlite;
  const now = new Date().toISOString();
  const demo = process.env.DEMO_ORG_SLUG || 'amg-demo';
  const p = paging(req as unknown as {query:Record<string,unknown>});
  // Existing API clients without section retain the complete response.
  // The BFF requests just what the current view needs.
  const section = req.query.section === undefined ? 'all' : req.query.section;
  const allowed = ['all','overview','products','organizations','users','subscriptions','payments','audit'];
  if (typeof section !== 'string' || !allowed.includes(section)) throw new AppError(400,'Sección no válida');
  const includes = (...sections: string[]) => section === 'all' || sections.includes(section);
  const withProducts = includes('overview','products');
  // v2: Control Center collects product runtime via local adapters/snapshots.
  // Keep legacy on-demand probing only when explicitly requested.
  const slugs = controlCenterSlugs();
  const runtimes = withProducts && req.query.runtime === '1' ? getProductRuntimes(slugs) : {};
  const countsByProduct = withProducts ? new Map((s.prepare(`SELECT p.slug, count(*) total,
      sum(CASE WHEN x.status='active' AND (x.current_period_end IS NULL OR x.current_period_end > ?) THEN 1 ELSE 0 END) active
      FROM subscriptions x JOIN products p ON p.id=x.product_id JOIN organizations o ON o.id=x.organization_id
      WHERE o.slug<>? AND NOT EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id)
        AND o.slug NOT LIKE 'amg-platform-ops-%' GROUP BY p.slug`).all(now,demo) as Array<{slug:string;total:number;active:number|null}>).map(row=>[row.slug,row] as const)) : new Map<string,{total:number;active:number|null}>();
  let products = withProducts ? slugs.map(slug => productView(slug, countsByProduct.get(slug), runtimes[slug])) : [];
  const productsPage = withProducts ? pageOf(products.filter(product => !p.q || [product.slug,product.name,product.category].join(' ').toLocaleLowerCase('es').includes(p.q.toLocaleLowerCase('es'))), p) : {items:[],total:0,nextCursor:null};
  products = productsPage.items;
  // Explicit column projections. No credentials, clinical data, IPs, payment references or arbitrary metadata.
  const orgWhere = `WHERE (?='' OR o.name LIKE ? OR o.slug LIKE ?)`;
  const organizations = includes('organizations') ? s.prepare(`SELECT o.id,o.name,o.slug,o.status,o.created_at,
    CASE WHEN o.slug=? THEN 'demo' WHEN o.slug LIKE 'amg-platform-ops-%' OR EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id) THEN 'internal' ELSE 'customer' END kind,
    (SELECT count(*) FROM memberships m WHERE m.organization_id=o.id) members
    FROM organizations o ${orgWhere} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`).all(demo,p.pattern,p.pattern,p.pattern,p.limit,p.offset) : [];
  const orgTotal = includes('organizations') ? (s.prepare(`SELECT count(*) total FROM organizations o ${orgWhere}`).get(p.pattern,p.pattern,p.pattern) as {total:number}).total : 0;
  const users = includes('users') ? s.prepare(`SELECT u.id,u.name,u.status,u.created_at,
    CASE WHEN EXISTS(SELECT 1 FROM platform_admins a WHERE a.user_id=u.id) THEN 'operator' ELSE 'user' END kind,
    (SELECT count(*) FROM memberships m WHERE m.user_id=u.id) memberships
    FROM users u WHERE (?='' OR u.name LIKE ?) ORDER BY u.created_at DESC LIMIT ? OFFSET ?`).all(p.pattern,p.pattern,p.limit,p.offset) : [];
  const userTotal = includes('users') ? (s.prepare(`SELECT count(*) total FROM users u WHERE (?='' OR u.name LIKE ?)`).get(p.pattern,p.pattern) as {total:number}).total : 0;
  const subWhere = `WHERE (?='' OR o.name LIKE ? OR p.name LIKE ?)`;
  const subscriptions = includes('subscriptions') ? s.prepare(`SELECT x.id,o.name organization,p.name product,x.status,x.provider,x.current_period_end,x.created_at,
    CASE WHEN o.slug=? THEN 'demo' WHEN o.slug LIKE 'amg-platform-ops-%' OR EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id) THEN 'internal' ELSE 'customer' END kind
    FROM subscriptions x JOIN products p ON p.id=x.product_id JOIN organizations o ON o.id=x.organization_id ${subWhere}
    ORDER BY x.created_at DESC LIMIT ? OFFSET ?`).all(demo,p.pattern,p.pattern,p.pattern,p.limit,p.offset) : [];
  const subTotal = includes('subscriptions') ? (s.prepare(`SELECT count(*) total FROM subscriptions x JOIN products p ON p.id=x.product_id JOIN organizations o ON o.id=x.organization_id ${subWhere}`).get(p.pattern,p.pattern,p.pattern) as {total:number}).total : 0;
  const payments = includes('payments') ? s.prepare(`SELECT p.currency,p.status,count(*) total,sum(p.amount) amount
    FROM payments p JOIN organizations o ON o.id=p.organization_id WHERE o.slug<>? AND o.slug NOT LIKE 'amg-platform-ops-%' AND NOT EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id)
    GROUP BY p.currency,p.status ORDER BY p.currency,p.status`).all(demo) : [];
  const auditWhere = `WHERE (?='' OR l.action LIKE ? OR coalesce(l.target,'') LIKE ? OR coalesce(u.name,'') LIKE ?)`;
  const audit = includes('overview','audit') ? s.prepare(`SELECT l.action,l.target,l.created_at,coalesce(u.name,'Sistema') actor,coalesce(o.name,'—') organization
    FROM audit_log l LEFT JOIN users u ON u.id=l.actor_user_id LEFT JOIN organizations o ON o.id=l.organization_id ${auditWhere}
    ORDER BY l.created_at DESC LIMIT ? OFFSET ?`).all(p.pattern,p.pattern,p.pattern,p.pattern,p.limit,p.offset) : [];
  const auditTotal = includes('overview','audit') ? (s.prepare(`SELECT count(*) total FROM audit_log l LEFT JOIN users u ON u.id=l.actor_user_id ${auditWhere}`).get(p.pattern,p.pattern,p.pattern,p.pattern) as {total:number}).total : 0;
  const metrics = s.prepare(`SELECT
    (SELECT count(*) FROM organizations o WHERE o.status='active' AND o.slug<>? AND o.slug NOT LIKE 'amg-platform-ops-%' AND NOT EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id)) activeOrganizations,
    (SELECT count(*) FROM users WHERE status='active') activeUsers,
    (SELECT count(*) FROM sessions WHERE status='active' AND revoked_at IS NULL AND expires_at>?) activeSessions,
    (SELECT count(*) FROM organizations) totalOrganizations,
    (SELECT count(*) FROM users) totalUsers,
    (SELECT count(*) FROM subscriptions) totalSubscriptions`).get(demo,now);
  const organizationKinds = s.prepare(`SELECT CASE WHEN o.slug=? THEN 'demo' WHEN o.slug LIKE 'amg-platform-ops-%' OR EXISTS(SELECT 1 FROM platform_admins a WHERE a.organization_id=o.id) THEN 'internal' ELSE 'customer' END kind, count(*) total
    FROM organizations o GROUP BY kind ORDER BY kind`).all(demo);
  res.json({
    generatedAt:now,operator:actor.name,mode:platformConfig.demoMode?'demo':'production',metrics,
    products,organizations,users,subscriptions,payments,audit,organizationKinds,
    listLimit:p.limit,
    pagination:{
      products:pagination(p.q,p.limit,p.offset,productsPage.total),
      organizations:pagination(p.q,p.limit,p.offset,orgTotal),
      users:pagination(p.q,p.limit,p.offset,userTotal),
      subscriptions:pagination(p.q,p.limit,p.offset,subTotal),
      audit:pagination(p.q,p.limit,p.offset,auditTotal),
    },
  });
}));

controlCenterRouter.get('/registry',asyncHandler(async(req,res)=>{
  operator(req.get('authorization'));
  const payload: RegistryV2 = {
    generatedAt:new Date().toISOString(),
    products:controlCenterSlugs().map(slug => {
      const p = findProductBySlug(slug);
      const client = findSsoClient(slug);
      const entry = manifestBySlug().get(slug);
      return {
        productId: p?.id ?? null,
        slug,
        name: p?.name ?? entry?.name ?? slug,
        category: entry?.category ?? 'AMG Suite',
        catalogStatus: p?.status ?? 'missing',
        ssoStatus: client?.status ?? 'missing',
        contractVersionPreferred: 2 as const,
        capabilities: [...(entry?.capabilities ?? ['summary' as const])],
        environment: entry?.environment,
      };
    }),
  };
  res.json(assertContract<RegistryV2>('registry', payload));
}));

// Private BFF only: online audience-bound authorization, fresh password, bounded input,
// rate limit and explicit transitions. Never return the password or accept a product token.
const managementLimiter=rateLimit({windowMs:5*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Demasiados intentos de gestión.'}});
controlCenterRouter.post('/management',managementLimiter,asyncHandler(async(req,res)=>{
  const actor=operator(req.get('authorization'));
  const result=await executeManagement(actor,req.body);
  res.json(result);
}));
