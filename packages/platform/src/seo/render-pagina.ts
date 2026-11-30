import { CATALOG } from '../seed.js';
import { esc, jsonLd } from './render.js';
import type { PaginaSeo } from './paginas.js';

const WHATSAPP = 'https://wa.me/56953818617';

export function renderIndiceBlog(paginas: PaginaSeo[], baseUrl: string): string {
  const articulos = paginas
    .filter((pagina) => pagina.tipo === 'blog')
    .map((pagina) =>
      `<article class="card"><h2><a href="${esc(pagina.ruta)}">${esc(pagina.h1)}</a></h2>`
      + `<p class="small mute">${esc(pagina.fecha ?? '')}</p>`
      + `<p class="soft">${esc(pagina.descripcion)}</p>`
      + `<a class="btn btn--ghost btn--sm" href="${esc(pagina.ruta)}">Leer el artículo</a></article>`,
    )
    .join('');

  return [
    '<div class="stack"><h1>Blog de AMG</h1>',
    '<p class="soft">Guías cortas sobre problemas reales de talleres, clínicas, locales y equipos que trabajan con turnos. Cada artículo termina en una demostración que puedes probar.</p></div>',
    `<section class="stack mt-lg"><div class="grid grid--2">${articulos}</div></section>`,
    jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${baseUrl}/` },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${baseUrl}/blog` },
          ],
        },
        { '@type': 'Blog', name: 'Blog de AMG', url: `${baseUrl}/blog` },
      ],
    }),
  ].join('\n');
}

export function renderPaginaSeo(pagina: PaginaSeo, canonical: string, baseUrl: string): string {
  const esBlog = pagina.tipo === 'blog';
  const categoria = esBlog ? 'Blog' : 'Soluciones';
  const rutaCategoria = esBlog ? '/blog' : '/soluciones';
  const relacionados = pagina.productos
    .map((slug) => CATALOG.find((p) => p.slug === slug))
    .filter((p): p is (typeof CATALOG)[number] => Boolean(p));

  const migas = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: categoria, item: `${baseUrl}${rutaCategoria}` },
      { '@type': 'ListItem', position: 3, name: pagina.h1, item: canonical },
    ],
  };

  const preguntas = {
    '@type': 'FAQPage',
    mainEntity: pagina.faq.map((item) => ({
      '@type': 'Question',
      name: item.pregunta,
      acceptedAnswer: { '@type': 'Answer', text: item.respuesta },
    })),
  };

  const principal = esBlog
    ? {
        '@type': 'Article',
        headline: pagina.h1,
        description: pagina.descripcion,
        datePublished: pagina.fecha,
        dateModified: pagina.fecha,
        author: { '@type': 'Organization', name: 'AMG', url: baseUrl },
        publisher: { '@type': 'Organization', name: 'AMG', url: baseUrl },
        mainEntityOfPage: canonical,
      }
    : {
        '@type': 'WebPage',
        name: pagina.h1,
        description: pagina.descripcion,
        url: canonical,
      };

  const mensaje = encodeURIComponent(`Hola AMG, quiero ver una demo de ${pagina.h1}`);
  const secciones = pagina.secciones.map((seccion) =>
    `<section class="stack mt-lg"><h2>${esc(seccion.titulo)}</h2><p class="soft">${esc(seccion.texto)}</p></section>`,
  );
  const faq = pagina.faq.map((item) =>
    `<div class="card"><h3>${esc(item.pregunta)}</h3><p class="soft">${esc(item.respuesta)}</p></div>`,
  );
  const links = relacionados.map((producto) =>
    `<a class="btn btn--ghost btn--sm" href="/productos/${esc(producto.slug)}">${esc(producto.name)}</a>`,
  );

  return [
    `<nav class="small mute" aria-label="Ruta de navegación"><a href="/">Inicio</a> / <a href="${rutaCategoria}">${categoria}</a> / ${esc(pagina.h1)}</nav>`,
    `<div class="stack"><h1>${esc(pagina.h1)}</h1>`,
    esBlog && pagina.fecha ? `<p class="small mute">Publicado el ${esc(pagina.fecha)}</p>` : '',
    `<p class="soft">${esc(pagina.intro)}</p></div>`,
    ...secciones,
    `<section class="stack mt-lg"><h2>Herramientas AMG relacionadas</h2><div class="row">${links.join('')}</div></section>`,
    `<section class="stack mt-lg"><h2>Preguntas frecuentes</h2><div class="grid grid--2">${faq.join('')}</div></section>`,
    `<section class="card mt-lg"><h2>Verlo en acción</h2><p class="soft">Pide una demostración interactiva con datos de ejemplo y cuéntanos cómo funciona tu negocio.</p>`,
    `<a class="btn" href="${WHATSAPP}?text=${mensaje}">Escríbenos por WhatsApp</a></section>`,
    jsonLd({ '@context': 'https://schema.org', '@graph': [migas, preguntas, principal] }),
  ].filter(Boolean).join('\n');
}
