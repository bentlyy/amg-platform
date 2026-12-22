import type { Metadata } from "next";
import { projects, type ProjectId } from "@/components/portfolio/project-data";

export const SITE = "https://portafolio.amgdeveloper.cl";
export const COMPANY = "https://amgdeveloper.cl";
export const PERSON = "Alejandro Muñoz Garay";
export const PERSON_ID = SITE + "/#person";
export const SITE_ID = SITE + "/#website";
const artwork = { url: "/images/portfolio/original-art.webp", width: 1448, height: 1086, alt: "Composición abstracta del portafolio de Alejandro Muñoz Garay" };

export const projectSlugs = {
  suite: "amg-suite",
  vitaria: "vitaria",
  agro: "agrobot-alert",
  taller: "tallerpro",
  trans: "transporte",
} as const satisfies Record<ProjectId, string>;

export const projectPath = (id: ProjectId) => "/proyectos/" + projectSlugs[id];

type Study = {
  slug: string; title: string; subtitle: string; description: string; problem: string;
  work: readonly string[]; decision: string; status: string; images: readonly string[];
  repo?: string; demo?: string; related: string; relatedLabel: string;
  technologies: readonly string[]; external?: { url: string; label: string };
};

const details = {
  suite: {
    description: "Estudio de caso de AMG Suite: nueve aplicaciones empresariales modulares, identidad centralizada, Node.js, TypeScript y persistencia aislada.",
    status: "Proyecto propio. La disponibilidad de cada herramienta depende de la configuración y los permisos de la cuenta.",
    technologies: ["Node.js", "TypeScript", "SQLite", "SSO"],
    related: "/sistemas", relatedLabel: "Soluciones de gestión de AMG",
  },
  vitaria: {
    description: "Arquitectura de Vitaria, prototipo de gestión clínica multi-tenant con React, TypeScript, Express, PostgreSQL y autenticación.",
    status: "Prototipo propio. No se afirma certificación sanitaria, uso por clínicas ni resultados clínicos.",
    technologies: ["React", "TypeScript", "Express", "PostgreSQL", "2FA"],
    related: "/sistemas/vitaria", relatedLabel: "Información comercial de Vitaria",
  },
  agro: {
    description: "AgroBot Alert: proyecto de telemetría agrícola con sensores, mapas Leaflet, visualización de datos y alertas por correo y WhatsApp.",
    status: "Proyecto de desarrollo IoT. El acceso a la demostración depende de la disponibilidad y los permisos.",
    technologies: ["Node.js", "React", "Leaflet", "IoT"],
    related: "/soluciones/integraciones", relatedLabel: "Integración de sistemas y APIs",
  },
  taller: {
    description: "TallerPro: caso técnico de gestión de talleres mecánicos con arquitectura hexagonal, Node.js, Prisma y PostgreSQL.",
    status: "Proyecto propio. No se atribuyen resultados ni métricas comerciales a clientes.",
    technologies: ["Node.js", "Prisma", "PostgreSQL", "Prometheus", "Grafana"],
    related: "/sistemas/taller-mecanico", relatedLabel: "Software para talleres mecánicos",
  },
  trans: {
    description: "Proyecto TMS para gestión logística, flota, viajes y seguimiento geográfico con React, Leaflet, PostGIS y WebSocket.",
    status: "Proyecto de gestión de transporte, distinto del sitio web corporativo Transportes Don Alfonso.",
    technologies: ["React", "Leaflet", "PostGIS", "WebSocket"],
    related: "/soluciones/sistemas-web", relatedLabel: "Desarrollo de sistemas web",
  },
} as const satisfies Record<ProjectId, Pick<Study,"description"|"status"|"technologies"|"related"|"relatedLabel">>;

export const studies: readonly Study[] = [
  ...(Object.keys(projects) as ProjectId[]).map(id => ({ ...projects[id], ...details[id], slug: projectSlugs[id] })),
  {
    slug: "transportes-don-alfonso",
    title: "Transportes Don Alfonso",
    subtitle: "Sitio corporativo para transporte internacional.",
    description: "Caso de desarrollo del sitio corporativo de Transportes Don Alfonso: servicios de transporte internacional, cobertura, contacto y estructura SEO.",
    problem: "Presentar los servicios de transporte, su cobertura geográfica y canales de contacto de manera clara y accesible.",
    work: ["Sitio informativo con navegación y contenido de servicios.", "Presentación de carga completa, consolidada y refrigerada, junto con cobertura internacional.", "Estructura rastreable, sitemap y canales de contacto."],
    decision: "Separar la información de servicios, cobertura y contacto ayuda a los visitantes a encontrar la información relevante y facilita el rastreo del contenido.",
    status: "Proyecto de sitio corporativo. No se publican métricas de tráfico ni resultados comerciales no verificados.",
    technologies: ["Desarrollo web", "SEO técnico"],
    images: [],
    external: { url: "https://transportesdonalfonso.cl/", label: "Visitar sitio corporativo" },
    related: "/soluciones/sistemas-web", relatedLabel: "Desarrollo de sitios y sistemas web",
  },
];

export const findStudy = (slug: string) => studies.find(study => study.slug === slug);
export const publicPaths = ["/", ...studies.map(study => "/proyectos/" + study.slug)];
const sizes: Record<string, [number, number]> = {
  "/images/portfolio/vitaria.jpg": [1862,826],
  "/images/portfolio/6b3f5bebfa042cd1.jpg": [1851,882],
  "/images/portfolio/agrobot.jpg": [1881,931],
  "/images/portfolio/tallerpro.jpg": [1895,743],
  "/images/portfolio/transporte.jpg": [1885,875],
};
export const imageSize = (src: string) => sizes[src];
export function socialImage(study?: Study) {
  const url = study?.images[0];
  if (!url) return artwork;
  const [width,height] = sizes[url];
  return {url,width,height,alt: "Captura de " + study.title};
}

export function publicMetadata(title: string, description: string, pathname: string, study?: Study): Metadata {
  const url = SITE + pathname;
  const image = socialImage(study);
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    openGraph: { title, description, url, siteName: "Portafolio · AMG", locale: "es_CL", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export function homeSchema() {
  return {"@context":"https://schema.org","@graph":[
    {"@type":"WebSite","@id":SITE_ID,url:SITE+"/",name:"Portafolio de Alejandro Muñoz Garay",inLanguage:"es-CL",publisher:{"@id":PERSON_ID}},
    {"@type":"Person","@id":PERSON_ID,name:PERSON,url:SITE+"/",jobTitle:"Ingeniero Civil en Informática · Full Stack Developer",sameAs:["https://github.com/bentlyy","https://linkedin.com/in/alejandro-munoz-garay-668324347"],worksFor:{"@type":"Organization",name:"AMG",url:COMPANY+"/"}},
    {"@type":"ProfilePage","@id":SITE+"/#profile",url:SITE+"/",name:"Portafolio profesional de Alejandro Muñoz Garay",mainEntity:{"@id":PERSON_ID},isPartOf:{"@id":SITE_ID},inLanguage:"es-CL"},
    {"@type":"ItemList",name:"Proyectos seleccionados",itemListElement:studies.map((study,i)=>({"@type":"ListItem",position:i+1,name:study.title,url:SITE+"/proyectos/"+study.slug}))},
  ]};
}

export function studySchema(study: Study) {
  const url = SITE+"/proyectos/"+study.slug;
  return {"@context":"https://schema.org","@graph":[
    {"@type":"CreativeWork","@id":url+"#case",url,name:study.title,description:study.description,author:{"@type":"Person","@id":PERSON_ID,name:PERSON,url:SITE+"/"},inLanguage:"es-CL",...(study.images.length?{image:study.images.map(src=>SITE+src)}:{})},
    {"@type":"WebPage","@id":url+"#page",url,name:study.title,description:study.description,inLanguage:"es-CL",mainEntity:{"@id":url+"#case"},isPartOf:{"@id":SITE_ID}},
    {"@type":"BreadcrumbList",itemListElement:[
      {"@type":"ListItem",position:1,name:"Inicio",item:SITE+"/"},
      {"@type":"ListItem",position:2,name:study.title,item:url},
    ]},
  ]};
}
