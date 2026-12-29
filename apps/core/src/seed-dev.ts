import { getCoreDb, seedCatalog, upsertProduct, ensureSsoClient, createUser, findUserByEmail, hashPassword, createOrganization, findOrganizationBySlug, createMembership, findMembership, createSubscription, requireProductBySlug, hasActiveSubscription } from "@amg/platform";


function requiredSecret(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name} en el entorno privado del Core`);
  return value;
}

const hubUrl = process.env.AMG_HUB_URL || "http://localhost:3001";

// Render is a separate deployment: never overwrite its key with a public dev default.
const vitariaUrl = (process.env.VITARIA_URL || "http://localhost:3063").replace(/\/+$/, "");
const vitariaLocal = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(vitariaUrl).hostname);
const vitariaSecret = requiredSecret("AMG_SSO_VITARIA_SECRET");
if (!vitariaLocal && (vitariaSecret.length < 32 || vitariaSecret.startsWith("dev-"))) {
  throw new Error("Vitaria pública requiere AMG_SSO_VITARIA_SECRET (mínimo 32 caracteres, no secreto de desarrollo).");
}
const demoClients = [
  { slug: process.env.AMG_SSO_CLIENT_ID || "portafolio", name: "Portafolio AMG", appUrl: hubUrl, secret: requiredSecret("AMG_SSO_CLIENT_SECRET") },
  { slug: "agrobot", name: "AgroBot Alert", appUrl: process.env.AGROBOT_URL || "http://localhost:3053", secret: requiredSecret("AMG_SSO_AGROBOT_SECRET") },
  { slug: "taller", name: "Taller Mecánico", appUrl: process.env.TALLER_URL || "http://localhost:3043", secret: requiredSecret("AMG_SSO_TALLER_SECRET") },
  { slug: "vitaria", name: "Clínica Salud Vital", appUrl: vitariaUrl, secret: vitariaSecret, callbackPath: "/api/auth/callback" },
  { slug: "citas", name: "SaaS Mini - Citas", appUrl: process.env.SAAS_CITAS_URL || "http://localhost:3100", secret: requiredSecret("AMG_SSO_CITAS_SECRET") },
  { slug: "espacios", name: "SaaS Mini - Espacios", appUrl: process.env.SAAS_ESPACIOS_URL || "http://localhost:3101", secret: requiredSecret("AMG_SSO_ESPACIOS_SECRET") },
  { slug: "solicitudes", name: "SaaS Mini - Solicitudes", appUrl: process.env.SAAS_SOLICITUDES_URL || "http://localhost:3102", secret: requiredSecret("AMG_SSO_SOLICITUDES_SECRET") },
  { slug: "inventario", name: "SaaS Mini - Inventario", appUrl: process.env.SAAS_INVENTARIO_URL || "http://localhost:3103", secret: requiredSecret("AMG_SSO_INVENTARIO_SECRET") },
  { slug: "cotizaciones", name: "SaaS Mini - Cotizaciones", appUrl: process.env.SAAS_COTIZACIONES_URL || "http://localhost:3104", secret: requiredSecret("AMG_SSO_COTIZACIONES_SECRET") },
  { slug: "crm", name: "SaaS Mini - CRM", appUrl: process.env.SAAS_CRM_URL || "http://localhost:3105", secret: requiredSecret("AMG_SSO_CRM_SECRET") },
  { slug: "activos", name: "SaaS Mini - Activos", appUrl: process.env.SAAS_ACTIVOS_URL || "http://localhost:3106", secret: requiredSecret("AMG_SSO_ACTIVOS_SECRET") },
  { slug: "checklists", name: "SaaS Mini - Checklists", appUrl: process.env.SAAS_CHECKLISTS_URL || "http://localhost:3107", secret: requiredSecret("AMG_SSO_CHECKLISTS_SECRET") },
  { slug: "pagos", name: "SaaS Mini - Pagos", appUrl: process.env.SAAS_PAGOS_URL || "http://localhost:3109", secret: requiredSecret("AMG_SSO_PAGOS_SECRET") },
];

async function main() {
  const { db, sqlite } = getCoreDb() as any;
  seedCatalog();
  const clientId = demoClients[0].slug;
  const now = new Date().toISOString();

  upsertProduct({
    slug: clientId,
    name: "Portafolio AMG",
    description: "Hub privado de proyectos y demos AMG.",
    tagline: "Acceso a los proyectos AMG",
    price: 0,
    billingPeriod: "monthly",
    status: "active",
    appUrl: hubUrl,
    sortOrder: 0,
  });
  upsertProduct({
    slug: "agrobot",
    name: "AgroBot Alert",
    description: "Monitoreo y alertas operativas para el agro.",
    tagline: "Sensores, reglas y avisos en un solo lugar",
    price: 0,
    billingPeriod: "monthly",
    status: "active",
    appUrl: process.env.AGROBOT_URL || "http://localhost:3053",
    sortOrder: -10,
  });


  for (const client of demoClients) {
    const callbackPath = client.callbackPath || "/auth/callback";
    ensureSsoClient(client.slug, { name: client.name, redirectUris: [`${client.appUrl}${callbackPath}`] });
    sqlite.prepare("UPDATE sso_clients SET secret = ?, updated_at = ? WHERE client_id = ?").run(client.secret, now, client.slug);
    sqlite.prepare("UPDATE products SET app_url = ?, updated_at = ? WHERE slug = ?").run(client.appUrl, now, client.slug);
  }

  const email = process.env.DEMO_EMAIL || "demo@amgdeveloper.cl";
  const password = process.env.DEMO_PASSWORD;
  const orgSlug = process.env.DEMO_ORG_SLUG || "amg-demo";
  let org = findOrganizationBySlug(orgSlug);
  const newFixture = !org;
  let user = findUserByEmail(email);
  if (!user) {
    if (!password) throw new Error('Configura DEMO_PASSWORD en el entorno privado para crear el usuario demo');
    user = createUser({ name: "Usuario Demo", email, passwordHash: await hashPassword(password), emailVerifiedAt: new Date().toISOString() });
  }
  if (!org) org = createOrganization({ name: "AMG Demo", slug: orgSlug });
  if (!findMembership(user.id, org.id)) createMembership({ userId: user.id, organizationId: org.id, role: "owner" });
  if (newFixture) for (const client of demoClients) {
      const p = requireProductBySlug(client.slug);
      if (!hasActiveSubscription(org.id, client.slug)) createSubscription({ organizationId: org.id, productId: p.id, status: "active", activate: true });
  }
  console.log("seed-dev ok", { email, org: org.slug, clients: demoClients.map((c) => c.slug) });
}
main().catch((e)=>{ console.error(e); process.exit(1); });
