"use client";

import { useState } from "react";
import { ArrowUpRight, ArrowLeft, Search, CalendarDays, PanelsTopLeft, ClipboardList, Boxes, FileText, UsersRound, Monitor, ListChecks, Wallet, Wrench, RadioTower, HeartPulse, LogOut, LayoutGrid, Clock, type LucideIcon } from "lucide-react";

type Product = { id: string; name: string; description: string; category: string; available: boolean; permitted: boolean };
const icons: Record<string, LucideIcon> = {
  taller: Wrench, agrobot: RadioTower, vitaria: HeartPulse,
  citas: CalendarDays, espacios: PanelsTopLeft, solicitudes: ClipboardList, inventario: Boxes,
  cotizaciones: FileText, crm: UsersRound, activos: Monitor, checklists: ListChecks, pagos: Wallet,
};

function ProductCard({ product }: { product: Product }) {
  const Icon = icons[product.id] || LayoutGrid;
  const active = product.available && product.permitted;
  const content = <>
    <div className="workspace-app-top">
      <span className={`workspace-app-icon icon-${product.id}`}><Icon size={25} strokeWidth={1.65} aria-hidden="true" /></span>
      {active ? <ArrowUpRight className="workspace-app-arrow" size={19} aria-hidden="true" /> : <Clock size={17} className="text-outline" aria-hidden="true" />}
    </div>
    <h3>{product.name}</h3>
    <p>{product.description}</p>
    <span className="workspace-app-action">{active ? "Abrir sistema" : !product.available ? "No configurada" : "Sin acceso"}</span>
  </>;
  return active
    ? <a className="workspace-app" href={`/hub/open/${product.id}`} aria-label={`Abrir ${product.name}`}>{content}</a>
    : <article className="workspace-app workspace-app-disabled">{content}</article>;
}

export default function Workspace({ products, notice }: { products: Product[]; notice?: string }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const normalized = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const filtered = products.filter(p =>
    normalized(p.name + " " + p.description).includes(normalized(query.trim())) &&
    (category === "all" || (category === "suite" ? p.category === "Suite" : p.category !== "Suite")),
  );
  const featured = filtered.filter(p => p.category !== "Suite");
  const suite = filtered.filter(p => p.category === "Suite");
  return <>
    <header className="amg-header">
      <div className="amg-header-inner">
        <a href="/hub" className="amg-brand">AMG.<small>WORKSPACE</small></a>
        <div className="amg-actions">
          {/* Full load is intentional: never reuse a cached anonymous RSC payload. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="workspace-back" href="/"><ArrowLeft size={15} aria-hidden="true" /> Portafolio</a>
          <a href="/auth/logout" className="amg-button"><LogOut size={15} aria-hidden="true" /> Salir</a>
        </div>
      </div>
    </header>
    <main className="workspace-shell">
      <div className="workspace-intro">
        <div>
          <p className="workspace-eyebrow"><span /> Sesión iniciada</p>
          <h1>Mis aplicaciones</h1>
          <p className="workspace-description">Explora los proyectos y herramientas de AMG desde un solo lugar.</p>
        </div>
        <span className="workspace-count"><LayoutGrid size={20} aria-hidden="true" /><strong>{products.filter(p => p.available && p.permitted).length}</strong> aplicaciones habilitadas</span>
      </div>
      {notice && <p role="status" className="workspace-notice">{notice}</p>}
      <div className="workspace-toolbar">
        <div className="workspace-filters" aria-label="Filtrar aplicaciones">
          {[["all","Todas"],["featured","Proyectos"],["suite","AMG Suite"]].map(([id,label]) =>
            <button key={id} type="button" aria-pressed={category === id} className={category === id ? "selected" : ""} onClick={() => setCategory(id)}>{label}</button>
          )}
        </div>
        <label className="workspace-search">
          <Search size={19} aria-hidden="true" />
          <input aria-label="Buscar aplicaciones" placeholder="Buscar aplicación…" type="search" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
      </div>
      {!filtered.length && <p className="workspace-notice">No encontramos aplicaciones con esos filtros.</p>}
      {featured.length > 0 && <section className="workspace-section">
        <div className="workspace-section-title"><h2>Proyectos destacados</h2><span>{featured.length}</span></div>
        <div className="workspace-grid workspace-featured">{featured.map(product => <ProductCard key={product.id} product={product} />)}</div>
      </section>}
      {suite.length > 0 && <section className="workspace-section">
        <div className="workspace-section-title"><h2>AMG Suite</h2><span>{suite.length}</span></div>
        <div className="workspace-grid">{suite.map(product => <ProductCard key={product.id} product={product} />)}</div>
      </section>}
    </main>
  </>;
}
