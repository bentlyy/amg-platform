// Ejecutar una sola vez en el Core existente, no como tarea de arranque.
import { getCoreDb, findOrganizationBySlug, findUserByEmail, findMembership, requireProductBySlug, createSubscription } from '@amg/platform';
const org = findOrganizationBySlug(process.env.DEMO_ORG_SLUG || 'amg-demo');
const user = findUserByEmail(process.env.DEMO_EMAIL || 'demo@amgdeveloper.cl');
if (!org || org.status !== 'active' || !user || !findMembership(user.id, org.id)) throw Error('No coincide la membresía existente.');
const slugs = 'portafolio agrobot vitaria taller citas espacios solicitudes inventario cotizaciones crm activos checklists pagos'.split(' ');
getCoreDb().sqlite.transaction(() => {
  for (const slug of slugs) {
    const p = requireProductBySlug(slug);
    if (p.status !== 'active') throw Error('Producto no activo: ' + slug);
    createSubscription({ organizationId: org.id, productId: p.id, provider: 'manual', status: 'active', activate: true });
  }
})();
console.log('Catálogo asignado: 12 productos y el hub.');
