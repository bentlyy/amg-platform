import "../../portfolio.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/portfolio/SiteHeader";
import PortfolioFooter from "@/components/portfolio/PortfolioFooter";
import JsonLd from "@/components/portfolio/JsonLd";
import { COMPANY, studies, findStudy, imageSize, publicMetadata, studySchema } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return studies.map(({slug})=>({slug}));
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const study = findStudy((await params).slug);
  if (!study) return { title: "Proyecto no encontrado", robots: {index:false,follow:false} };
  return publicMetadata(study.title+" | Estudio de caso · Alejandro Muñoz Garay",study.description,"/proyectos/"+study.slug,study);
}

export default async function StudyPage({ params }: Props) {
  const study = findStudy((await params).slug);
  if (!study) notFound();
  return <div className="portfolio-root">
    <JsonLd data={studySchema(study)} />
    <SiteHeader isHome={false} />
    <main className="wrap case-page" id="inicio">
      <nav className="case-crumb" aria-label="Ruta de navegación">
        <Link href="/">Inicio</Link><span aria-hidden="true">/</span><Link href="/#proyectos">Proyectos</Link><span aria-hidden="true">/</span><span aria-current="page">{study.title}</span>
      </nav>
      <article>
        <header className="case-hero">
          <div className="meta">Estudio de caso · Portafolio AMG</div>
          <h1>{study.title}</h1>
          <p>{study.subtitle}</p>
          <div className="chips">{study.technologies.map(t=><span key={t} className="chip">{t}</span>)}</div>
        </header>
        <div className="case-layout">
          <div className="case-sections">
            <section><h2>Problema</h2><p>{study.problem}</p></section>
            <section><h2>Implementación</h2><ul>{study.work.map(item=><li key={item}>{item}</li>)}</ul></section>
            <section><h2>Decisión de arquitectura</h2><p>{study.decision}</p></section>
            <section><h2>Estado del proyecto</h2><p>{study.status}</p></section>
          </div>
          <aside className="case-aside">
            <h2>Explorar proyecto</h2>
            {study.repo&&<a href={study.repo} className="btn" target="_blank" rel="noopener noreferrer">Repositorio ↗</a>}
            {study.demo&&<a href={study.demo} className="btn primary" target={study.demo.startsWith("/")?undefined:"_blank"} rel={study.demo.startsWith("/")?undefined:"noopener noreferrer"}>Abrir aplicación ↗</a>}
            {study.external&&<a href={study.external.url} className="btn primary" target="_blank" rel="noopener noreferrer">{study.external.label} ↗</a>}
            {study.demo&&<p>El acceso a las aplicaciones puede requerir una cuenta y permisos.</p>}
            <a className="text-link" href={COMPANY+study.related}>{study.relatedLabel} ↗</a>
          </aside>
        </div>
        {study.images.length>0&&<section className="case-gallery"><h2>Capturas del proyecto</h2><div>{study.images.map((src,i)=>{
          const size=imageSize(src);
          return <a href={src} key={src} target="_blank" rel="noopener noreferrer" aria-label={`Abrir captura ${i+1} de ${study.title}`}><img src={src} width={size?.[0]} height={size?.[1]} alt={`Captura ${i+1} del proyecto ${study.title}`} loading="lazy" decoding="async" /></a>;
        })}</div></section>}
      </article>
      <section className="case-related"><h2>Otros proyectos</h2><div>{studies.filter(x=>x.slug!==study.slug).map(x=><a className="text-link" key={x.slug} href={"/proyectos/"+x.slug}>{x.title} ↗</a>)}</div></section>
      <div className="hero-actions"><Link className="btn" href="/#proyectos">← Volver a proyectos</Link><a className="btn primary" href={COMPANY+"/solicitar-proyecto"}>Conversemos sobre tu proyecto ↗</a></div>
    </main>
    <PortfolioFooter isHome={false} />
  </div>;
}
