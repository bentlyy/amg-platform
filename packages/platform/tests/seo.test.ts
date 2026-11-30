import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { fileURLToPath } from 'node:url';
import { createPlatformApp } from '../src/app.js';
import { platformConfig } from '../src/config.js';
import { CATALOG, seedCatalog } from '../src/seed.js';
import { PAGINAS_SEO } from '../src/seo/paginas.js';

let app: Express;
const staticDir = fileURLToPath(new URL('../../../apps/landing/public', import.meta.url));

beforeAll(() => {
  seedCatalog();
  app = createPlatformApp({ staticDir });
});

describe('SEO de las fichas de producto', () => {
  it('sirve cada ficha con título, descripción y canónico reales', async () => {
    for (const { slug } of CATALOG) {
      const res = await request(app).get(`/productos/${slug}`).expect(200);
      expect(res.text).not.toContain('__SEO_');
      expect(res.text).toContain(`<link rel="canonical" href="${platformConfig.coreUrl}/productos/${slug}">`);
      expect(res.text).toContain('<meta name="robots" content="index, follow, max-image-preview:large">');
      expect(res.text).not.toContain('noindex');
      expect(res.text).toContain('Problemas que resuelve');
      expect(res.text).toContain('Preguntas frecuentes');
      expect(res.text).toContain('"@type":"FAQPage"');
      const palabras = res.text.replace(/<[^>]*>/g, ' ').split(/\s+/).filter((p) => /[a-záéíóúñ]/.test(p));
      expect(palabras.length, `${slug} tiene contenido demasiado fino`).toBeGreaterThan(400);
    }
  });

  it('no indexa la plantilla vacía', async () => {
    await request(app).get('/producto.html').expect(301);
    await request(app).get('/pagina-seo.html').expect(301);
  });
});

describe('páginas long-tail y blog', () => {
  it('sirve todas las guías y artículos con metadatos reales', async () => {
    for (const pagina of PAGINAS_SEO) {
      const res = await request(app).get(pagina.ruta).expect(200);
      expect(res.text).not.toContain('__SEO_');
      expect(res.text).toContain(`<title>${pagina.titulo}</title>`);
      expect(res.text).toContain(`<link rel="canonical" href="${platformConfig.coreUrl}${pagina.ruta}">`);
      expect(res.text).toContain('"@type":"FAQPage"');
      const palabras = res.text.replace(/<[^>]*>/g, ' ').split(/\s+/).filter((p) => /[a-záéíóúñ]/.test(p));
      expect(palabras.length, `${pagina.ruta} tiene contenido demasiado fino`).toBeGreaterThan(300);
    }
  });

  it('publica un índice de blog con enlaces a los artículos', async () => {
    const res = await request(app).get('/blog').expect(200);
    expect(res.text).not.toContain('__SEO_');
    for (const pagina of PAGINAS_SEO.filter((p) => p.tipo === 'blog')) {
      expect(res.text).toContain(`href="${pagina.ruta}"`);
    }
  });
});
