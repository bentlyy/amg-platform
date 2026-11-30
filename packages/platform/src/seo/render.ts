import type { Product } from '../domain/products.js';
import { CATALOG } from '../seed.js';
import type { FichaProducto } from './fichas-producto.js';

const WHATSAPP = 'https://wa.me/56953818617';

export function esc(valor: string): string {
  return valor.replace(/[&<>"']/g, (caracter) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter] ?? caracter
  ));
}

export function jsonLd(datos: unknown): string {
  const texto = JSON.stringify(datos)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  return `<script type="application/ld+json">${texto}</script>`;
}

function precio(producto: Product): string {
  const formatear = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: producto.currency || 'CLP',
    maximumFractionDigits: 0,
  });
  return `${formatear.format(producto.price)}/mes`;
}

function tarjetas(titulos: Array<{ titulo: string; texto: string }>): string {
  return `<div class="grid grid--2">${titulos.map((item) =>
    `<div class="card"><h3>${esc(item.titulo)}</h3><p class="soft">${esc(item.texto)}</p></div>`,
  ).join('')}</div>`;
}

export function renderFichaProducto(
  producto: Product,
  ficha: FichaProducto,
  canonical: string,
  baseUrl: string,
): string {
  const nombre = producto.name;
  const relacionados = ficha.relacionados
    .map((slug) => CATALOG.find((p) => p.slug === slug))
    .filter((p): p is (typeof CATALOG)[number] => Boolean(p));

  const migas = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${baseUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Productos', item: `${baseUrl}/productos` },
      { '@type': 'ListItem', position: 3, name: nombre, item: canonical },
    ],
  };

  const preguntas = {
    '@type': 'FAQPage',
    mainEntity: ficha.faq.map((item) => ({
      '@type': 'Question',
      name: item.pregunta,
      acceptedAnswer: { '@type': 'Answer', text: item.respuesta },
    })),
  };

  const aplicacion = {
    '@type': 'SoftwareApplication',
    name: nombre,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description: ficha.resumen,
    offers: {
      '@type': 'Offer',
      price: producto.price,
      priceCurrency: producto.currency || 'CLP',
      description: `${precio(producto)} por organización`,
    },
  };

  const mensaje = encodeURIComponent(`Hola AMG, quiero ver una demostración de ${nombre}`);
  const demo = producto.app_url || `${baseUrl}/sistemas`;
  const contenido = [
    `<nav class="small mute" aria-label="Ruta de navegación"><a href="/">Inicio</a> / <a href="/productos">Productos</a> / ${esc(nombre)}</nav>`,
    `<div class="stack"><h1>${esc(nombre)}</h1><p class="soft">${esc(ficha.resumen)}</p>`,
    `<p class="small mute">Plan desde ${esc(precio(producto))} · Sin tarjeta de crédito · Datos aislados por organización</p></div>`,
    `<section class="stack mt-lg"><h2>¿Para quién es ${esc(nombre)}?</h2><p class="soft">${esc(ficha.publico)}</p></section>`,
    `<section class="stack mt-lg"><h2>Problemas que resuelve</h2>${tarjetas(ficha.problemas)}</section>`,
    `<section class="stack mt-lg"><h2>Cómo funciona</h2>${tarjetas(ficha.funcionamiento)}</section>`,
    `<section class="stack mt-lg"><h2>Un caso de uso real</h2><p class="soft">${esc(ficha.caso)}</p></section>`,
    `<section class="stack mt-lg"><h2>Preguntas frecuentes</h2>${tarjetas(ficha.faq.map((f) => ({ titulo: f.pregunta, texto: f.respuesta })))}</section>`,
    `<section class="card mt-lg"><h2>Ver ${esc(nombre)} en acción</h2><p class="soft">Pide una demostración interactiva con datos de ejemplo y cuéntanos cómo funciona tu negocio.</p>`,
    `<div class="row"><a class="btn" href="${WHATSAPP}?text=${mensaje}">Escríbenos por WhatsApp</a>`,
    `<a class="btn btn--ghost" href="${esc(demo)}">Abrir la herramienta</a></div></section>`,
    relacionados.length
      ? `<section class="stack mt-lg"><h2>Herramientas relacionadas</h2><div class="row">${relacionados.map((p) =>
          `<a class="btn btn--ghost btn--sm" href="/productos/${esc(p.slug)}">${esc(p.name)}</a>`,
        ).join('')}</div></section>`
      : '',
    jsonLd({ '@context': 'https://schema.org', '@graph': [migas, preguntas, aplicacion] }),
  ].join('\n');

  return contenido;
}
