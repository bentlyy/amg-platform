import './setupEnv';
import { expect, it } from 'vitest';

it('una suscripción manual abre solo la organización titular, incluso con el antiguo flag', async () => {
  process.env.DEMO_MODE = 'true';
  try {
    const { seedCatalog } = await import('../src/seed.js');
    const { createOrganization } = await import('../src/domain/organizations.js');
    const { createSubscription, productAccess, cancelSubscription } = await import('../src/domain/subscriptions.js');
    const product = seedCatalog().find(p => p.slug === 'vitaria')!;
    const demo = createOrganization({ name: 'AMG de prueba' });
    const other = createOrganization({ name: 'Otra organización' });
    const sub = createSubscription({ organizationId: demo.id, productId: product.id, status: 'active', activate: true });
    expect(productAccess(demo.id, product.slug).allowed).toBe(true);
    expect(productAccess(other.id, product.slug).reason).toBe('sin-suscripcion');
    cancelSubscription(sub.id);
    expect(productAccess(demo.id, product.slug).allowed).toBe(false);
  } finally { delete process.env.DEMO_MODE; }
});
