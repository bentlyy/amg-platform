import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { fileURLToPath } from 'node:url';
import { createPlatformApp } from '../src/app.js';
import { platformConfig } from '../src/config.js';
import { seedCatalog } from '../src/seed.js';

let app: Express;
const staticDir = fileURLToPath(new URL('../../../apps/landing/public', import.meta.url));

beforeAll(() => {
  seedCatalog();
  app = createPlatformApp({ staticDir });
});

describe('SEO de las fichas de producto', () => {
  it('sirve cada ficha con título, descripción y canónico reales', async () => {
    for (const slug of ['citas', 'taller', 'vitaria']) {
      const res = await request(app).get(`/productos/${slug}`).expect(200);
      expect(res.text).not.toContain('__SEO_');
      expect(res.text).toContain(`<link rel="canonical" href="${platformConfig.coreUrl}/productos/${slug}">`);
      expect(res.text).toContain('<meta name="robots" content="index, follow, max-image-preview:large">');
      expect(res.text).not.toContain('noindex');
    }
  });

  it('no indexa la plantilla vacía', async () => {
    await request(app).get('/producto.html').expect(301);
  });
});
