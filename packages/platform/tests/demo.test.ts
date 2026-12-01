import './setupEnv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * MODO DEMO
 * =========
 *
 * El dia del lanzamiento los 11 sistemas son demos gratis: un usuario se
 * registra, entra y abre cualquiera, sin contratar nada. Lo que se prueba aca es
 * exactamente eso y nada mas: acceso concedido SIN fila de suscripcion, las apps
 * contadas como activas en "Mis aplicaciones" y los enlaces apuntando a los
 * subdominios `demo-*`.
 *
 * El flag se prende por entorno ANTES de importar los modulos del Core, porque
 * `platformConfig` se congela al cargarse. En los demas tests queda en false: el
 * flujo de cobro no se toca.
 */
describe('modo demo', () => {
  let demo: {
    productAccess: typeof import('../src/domain/subscriptions.js')['productAccess'];
    organizationProductCatalog: typeof import('../src/domain/subscriptions.js')['organizationProductCatalog'];
    organizationToolList: typeof import('../src/domain/subscriptions.js')['organizationToolList'];
    organizationId: string;
    findProductBySlug: typeof import('../src/domain/products.js')['findProductBySlug'];
  };

  beforeAll(async () => {
    process.env.DEMO_MODE = 'true';
    // El `.env` local declara `CORE_LOCAL_APPS` (puertos de desarrollo). Esta
    // prueba modela PRODUCCION: la navegacion tiene que salir de `app_url`.
    // dotenv no pisa una variable ya definida, ni siquiera vacia.
    process.env.CORE_LOCAL_APPS = '';

    const { seedCatalog } = await import('../src/seed.js');
    const { createOrganization } = await import('../src/domain/organizations.js');
    const subscriptions = await import('../src/domain/subscriptions.js');
    const products = await import('../src/domain/products.js');

    seedCatalog();
    const organization = createOrganization({ name: 'Organizacion Demo' });

    demo = {
      productAccess: subscriptions.productAccess,
      organizationProductCatalog: subscriptions.organizationProductCatalog,
      organizationToolList: subscriptions.organizationToolList,
      organizationId: organization.id,
      findProductBySlug: products.findProductBySlug,
    };
  });

  // El flag es global y `process.env` puede sobrevivir a este archivo: dejarlo
  // prendido haria que los tests de cobro vieran acceso sin pagar.
  afterAll(() => {
    process.env.DEMO_MODE = 'false';
  });

  it('concede acceso sin suscripcion y ensena la subscripcion como ausente', () => {
    const state = demo.productAccess(demo.organizationId, 'espacios');
    expect(state.allowed).toBe(true);
    expect(state.reason).toBe('ok');
    expect(state.subscription).toBeUndefined();
  });

  it('cuenta todas las apps como activas en Mis aplicaciones', () => {
    const catalog = demo.organizationProductCatalog(demo.organizationId);
    expect(catalog).toHaveLength(11);
    for (const entry of catalog) {
      expect(entry.state.allowed, entry.product.slug).toBe(true);
      expect(entry.contracted, entry.product.slug).toBe(true);
    }
  });

  it('apunta cada herramienta a su subdominio demo', () => {
    const tools = demo.organizationToolList(demo.organizationId);
    expect(tools).toHaveLength(11);
    for (const tool of tools) {
      expect(tool.url).toBe(`https://demo-${tool.slug}.amgdeveloper.cl`);
    }
  });

  it('siembra app_url con el host demo, que es de donde sale el callback SSO', () => {
    expect(demo.findProductBySlug('citas')?.app_url).toBe('https://demo-citas.amgdeveloper.cl');
  });
});
