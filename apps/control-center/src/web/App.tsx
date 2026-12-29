import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Action, ContractSection, DashboardData, Product, SectionBlock, SystemData, UiMeta } from './types';

const sectionTitles: Record<string, string> = {
  overview: 'Vista general',
  products: 'Sistemas',
  organizations: 'Organizaciones',
  users: 'Usuarios',
  subscriptions: 'Suscripciones',
  payments: 'Pagos',
  audit: 'Auditoría',
  operations: 'Operación',
};
const sectionDescriptions: Record<string, string> = {
  overview: 'Estado central, integraciones y actividad agregada de productos.',
  products: 'Estado real, contrato, suscripciones y métricas agregadas por sistema.',
  organizations: 'Organizaciones registradas en AMG Core.',
  users: 'Cuentas centrales y pertenencias.',
  subscriptions: 'Contratos registrados en Core.',
  payments: 'Importes registrados en Core (sin demo/internas).',
  audit: 'Actividad reciente registrada en AMG Core.',
  operations: 'Estado de integraciones, snapshots y salud de recolección.',
};
const stateLabels: Record<string, string> = {
  active: 'Activo', inactive: 'Inactivo', disabled: 'Deshabilitado', missing: 'No registrado',
  suspended: 'Suspendido', pending: 'Pendiente', expired: 'Vencido', cancelled: 'Cancelado',
  paid: 'Pagado', confirmed: 'Confirmado', failed: 'Fallido', refunded: 'Reembolsado',
  customer: 'Cliente', demo: 'Demo', internal: 'Interna', operator: 'Operador', user: 'Usuario',
  up: 'En línea', degraded: 'Degradado', down: 'Caído', not_configured: 'Sin configurar',
  not_measured: 'Pendiente de medición', unavailable: 'No disponible', fresh: 'Fresco',
  stale: 'Obsoleto', ok: 'Correcto', skipped: 'Omitido', queued: 'En cola', requested: 'Solicitado',
  unknown: 'Desconocido', partial: 'Parcial', measured: 'Medido', not_available: 'No disponible',
};
const okStates = new Set(['active', 'paid', 'confirmed', 'up', 'fresh', 'ok', 'measured']);
const badStates = new Set(['missing', 'disabled', 'suspended', 'failed', 'expired', 'down', 'degraded', 'unavailable', 'stale']);

function param(name: string, fallback: string): string {
  return new URLSearchParams(window.location.search).get(name) ?? fallback;
}
function bootstrap(): UiMeta {
  const d = document.getElementById('root')?.dataset;
  return {
    csrf: d?.csrf ?? '',
    coreUrl: d?.coreUrl ?? '',
    page: d?.page ?? 'dashboard',
    section: d?.section ?? param('section', 'overview'),
    slug: d?.slug ?? '',
    q: param('q', ''),
    cursor: param('cursor', ''),
    limit: param('limit', '50'),
  };
}
function text(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'sin medición';
  if (typeof value === 'number') return new Intl.NumberFormat('es-CL').format(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
function date(value: unknown): string {
  if (!value) return '—';
  const parsed = new Date(String(value));
  return Number.isNaN(+parsed) ? '—' : new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' }).format(parsed);
}
function stateText(value: unknown): string {
  const key = String(value ?? 'unknown');
  return stateLabels[key] ?? key;
}
function Pill({ value }: { value?: unknown }) {
  const key = String(value ?? 'unknown');
  const tone = okStates.has(key) ? ' ok' : badStates.has(key) ? ' bad' : '';
  return <span className={`pill${tone}`}>{stateText(value)}</span>;
}
function Metric({ label, value, detail }: { label: string; value: unknown; detail?: string }) {
  return <article className="metric"><p>{label}</p><strong>{text(value)}</strong>{detail ? <small>{detail}</small> : null}</article>;
}
function MetricGrid({ items }: { items: Array<{ label: string; value: unknown; detail?: string }> }) {
  return <div className="metric-grid">{items.map(item => <Metric key={item.label} {...item} />)}</div>;
}
function Facts({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return <div className="facts">{items.map(item => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>;
}
function Panel({ title, action, children, note }: { title: string; action?: ReactNode; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="panel">
      <header className="panel-heading"><h2>{title}</h2>{action}</header>
      {children}
      {note ? <p className="panel-note">{note}</p> : null}
    </section>
  );
}
function DataTable({ headers, rows, empty = 'Sin registros disponibles.' }: { headers: string[]; rows: ReactNode[][]; empty?: string }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>) : <tr><td className="empty" colSpan={headers.length}>{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
function SearchForm({ section, q, limit }: { section: string; q: string; limit: string }) {
  return (
    <form className="search" method="get" action="/ui/dashboard">
      <input type="hidden" name="section" value={section} />
      <label className="sr-only" htmlFor="cc-q">Buscar</label>
      <input id="cc-q" name="q" placeholder="Filtrar registros visibles" defaultValue={q} maxLength={100} />
      <label className="sr-only" htmlFor="cc-limit">Filas por página</label>
      <select id="cc-limit" name="limit" defaultValue={limit || '50'}>
        {[25, 50, 100, 200].map(value => <option key={value} value={value}>{value}</option>)}
      </select>
      <button className="button secondary" type="submit">Buscar</button>
      {q ? <a className="subtle" href={`/ui/dashboard?section=${encodeURIComponent(section)}`}>Limpiar</a> : null}
    </form>
  );
}
function Brand() {
  return <div className="brand"><span className="brand-mark">A</span><div><strong>AMG</strong><small>Control Center</small></div></div>;
}
function DashboardNav({ active }: { active: string }) {
  const item = (section: string) => <a className={`nav-item${section === active ? ' selected' : ''}`} href={`/ui/dashboard?section=${encodeURIComponent(section)}`} aria-current={section === active ? 'page' : undefined}>{sectionTitles[section]}</a>;
  return (
    <nav aria-label="Navegación administrativa">
      <p className="nav-label">PLATAFORMA</p>{item('overview')}{item('products')}{item('operations')}
      <p className="nav-label">GESTIÓN CENTRAL</p>{['organizations', 'users', 'subscriptions', 'payments'].map(item)}
      <p className="nav-label">SEGURIDAD</p>{item('audit')}
    </nav>
  );
}
function SystemNav({ slug }: { slug: string }) {
  return (
    <nav aria-label="Navegación de sistema">
      <p className="nav-label">SISTEMA</p>
      <a className="nav-item selected" href={`/ui/systems/${encodeURIComponent(slug)}`}>Resumen</a>
      <a className="nav-item" href="#administrar">Administrar</a>
      <a className="nav-item" href="/ui/dashboard?section=products">â† Todos los sistemas</a>
    </nav>
  );
}
function Shell({ title, eyebrow, description, operator, generatedAt, coreUrl, refresh, nav, children }: { title: string; eyebrow: string; description: string; operator: string; generatedAt?: string; coreUrl: string; refresh: string; nav: ReactNode; children: ReactNode }) {
  return (
    <div className="layout">
      <aside className="sidebar"><Brand />{nav}<div className="sidebar-bottom"><a className="nav-item" href="/management/organizations">Administrar plataforma</a><a className="nav-item" href={`${coreUrl}/mi-cuenta`}>AMG Auth ↗</a><a className="nav-item logout" href="/auth/logout">Cerrar sesión</a><small>AMG · Administración privada</small></div></aside>
      <main className="main">
        <header className="topbar"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div><div className="profile"><span className="private-dot" /><div><strong>{operator || 'Operador autorizado'}</strong><small>Operador autorizado</small></div></div></header>
        <div className="statusbar"><span><i /> Datos consultados</span><span>{date(generatedAt)}</span><a className="subtle" href={refresh}>Actualizar ↻</a></div>
        {children}
        <footer>AMG Control Center · Datos agregados y operaciones autorizadas</footer>
      </main>
    </div>
  );
}
function Loading({ error }: { error?: string }) {
  if (error) return <p className="notice" role="alert">{error}</p>;
  return <p className="notice" role="status">Consultando datos autorizados…</p>;
}
function summaryText(product: Product): string {
  const summary = product.runtime?.summary;
  if (!summary) return 'Sin métricas';
  return Object.entries(summary).slice(0, 6).map(([key, value]) => `${key}: ${text(value)}`).join(' · ');
}
function productsTable(products: Product[]) {
  return (
    <DataTable
      headers={['Sistema', 'Categoría', 'Estado', 'Catálogo', 'SSO', 'Suscripciones activas', 'Datos del producto', 'Ficha']}
      rows={products.map(product => [
        <><strong>{product.name ?? product.slug}</strong><small>{product.slug}</small></>,
        text(product.category),
        <Pill value={product.runtime?.state ?? 'not_measured'} />,
        <Pill value={product.catalogStatus} />,
        <Pill value={product.ssoStatus} />,
        text(product.activeSubscriptions),
        <small>{summaryText(product)}</small>,
        <a className="subtle" href={`/ui/systems/${encodeURIComponent(product.slug)}`}>Abrir ficha →</a>,
      ])}
      empty="Sin sistemas disponibles."
    />
  );
}
type PageInfo = { offset?: number; total?: number; nextCursor?: string | number | null };
function pager(section: string, q: string, page: PageInfo, limit: string) {
  const offset = Number(page?.offset ?? 0);
  const total = Number(page?.total ?? 0);
  const next = page?.nextCursor;
  const build = (cursor: string) => `/ui/dashboard?section=${encodeURIComponent(section)}${q ? `&q=${encodeURIComponent(q)}` : ''}&limit=${encodeURIComponent(limit)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
  return (
    <div className="pager">
      <small>Mostrando {offset + 1}–{Math.min(offset + Number(limit) || 50, total)} de {text(total)}</small>
      {offset > 0 ? <a className="subtle" href={build(String(Math.max(0, offset - (Number(limit) || 50))))}>â† Anterior</a> : <span className="muted">â† Anterior</span>}
      {next ? <a className="subtle" href={build(String(next))}>Siguiente →</a> : <span className="muted">Siguiente →</span>}
    </div>
  );
}
function DashboardView({ meta }: { meta: UiMeta }) {
  const section = sectionTitles[meta.section ?? 'overview'] ? meta.section ?? 'overview' : 'overview';
  const query = new URLSearchParams({ section, q: meta.q ?? '', cursor: meta.cursor ?? '', limit: meta.limit ?? '50' }).toString();
  const { data, error, loading } = useResource<DashboardData>(`/api/control-center/ui/dashboard?${query}`);
  const refresh = `/ui/dashboard?section=${encodeURIComponent(section)}${meta.q ? `&q=${encodeURIComponent(meta.q)}` : ''}`;
  const listSection = ['products', 'organizations', 'users', 'subscriptions', 'audit'].includes(section);
  return (
    <Shell title={sectionTitles[section]} eyebrow="CENTRO DE OPERACIONES" description={sectionDescriptions[section]} operator={data?.operator ?? ''} generatedAt={data?.generatedAt} coreUrl={meta.coreUrl} refresh={refresh} nav={<DashboardNav active={section} />}>
      {loading ? <Loading /> : null}
      {error ? <Loading error={error} /> : null}
      {data ? <DashboardContent data={data} section={section} meta={meta} listSection={listSection} /> : null}
    </Shell>
  );
}
function DashboardContent({ data, section, meta, listSection }: { data: DashboardData; section: string; meta: UiMeta; listSection: boolean }) {
  const products = data.products ?? [];
  const pageKey = section === 'products' ? 'products' : section;
  const page = data.pagination?.[pageKey];
  if (section === 'overview') {
    const metrics = data.metrics ?? {};
    const kinds = Object.fromEntries((data.organizationKinds ?? []).map(item => [item.kind ?? 'unknown', item.total ?? 0]));
    return (
      <>
        {data.mode === 'demo' ? <p className="notice">Core en modo demostración. No interpretar altas demo como clientes o ventas reales.</p> : null}
        <MetricGrid items={[
          { label: 'Sistemas configurados', value: products.filter(product => product.catalogStatus === 'active').length, detail: 'Según registro de Core' },
          { label: 'Organizaciones activas', value: metrics.activeOrganizations, detail: 'Sin demo ni cuentas internas' },
          { label: 'Usuarios activos', value: metrics.activeUsers, detail: 'Cuentas del Core' },
          { label: 'Sesiones vigentes', value: metrics.activeSessions, detail: 'Sesiones centrales no vencidas' },
        ]} />
        <div className="overview-grid">
          <Panel title="Sistemas" action={<a className="subtle" href="/ui/dashboard?section=products">Ver todos →</a>} note="Datos agregados por adapter/snapshot. No se navega a paneles admin de producto.">
            <div className="system-list">{products.slice(0, 6).map(product => <div className="system-row" key={product.slug}><span className="system-mark">{product.name?.slice(0, 2).toUpperCase() ?? product.slug.slice(0, 2).toUpperCase()}</span><div><strong>{product.name ?? product.slug}</strong><small>{text(product.category)}</small><small>{summaryText(product)}</small></div><Pill value={product.runtime?.state ?? 'not_measured'} /><a className="subtle" href={`/ui/systems/${encodeURIComponent(product.slug)}`}>Ficha</a></div>)}</div>
          </Panel>
          <Panel title="Operación central" note="Core = identidad/comercial. Productos = operación local.">
            <Facts items={[
              { label: 'Organizaciones registradas', value: text(metrics.totalOrganizations) },
              { label: 'Usuarios registrados', value: text(metrics.totalUsers) },
              { label: 'Suscripciones registradas', value: text(metrics.totalSubscriptions) },
              { label: 'Modo del Core', value: <Pill value={data.mode === 'demo' ? 'demo' : 'active'} /> },
            ]} />
          </Panel>
        </div>
        <Panel title="Clasificación de organizaciones" note="Demo e interna no cuentan como clientes ni ventas reales.">
          <DataTable headers={['Clasificación', 'Organizaciones']} rows={[['Demo', text(kinds.demo ?? 0)], ['Interna', text(kinds.internal ?? 0)], ['Cliente', text(kinds.customer ?? 0)]]} />
        </Panel>
        <Panel title="Vínculo de organizaciones en productos" note="Dedupe por Core org/local org en snapshots de productos. No fusiona por nombre/email.">
          <Facts items={[{ label: 'Vinculadas a Core', value: text(data.linkage?.linked ?? null) }, { label: 'Pendientes de vincular', value: text(data.linkage?.unlinked ?? null) }, { label: 'Únicas observadas', value: text(data.linkage?.unique ?? null) }, { label: 'Fuente', value: text(data.linkage?.source ?? 'runtime') }]} />
        </Panel>
        <Panel title="Actividad reciente" action={<a className="subtle" href="/ui/dashboard?section=audit">Ver auditoría →</a>} note="Eventos del Core.">
          <DataTable headers={['Fecha', 'Acción', 'Actor', 'Organización', 'Destino']} rows={(data.audit ?? []).slice(0, 8).map(row => [date(row.created_at), text(row.action), text(row.actor), text(row.organization), text(row.target)])} />
        </Panel>
      </>
    );
  }
  if (section === 'products') {
    return <Panel title="Sistemas registrados" action={<SearchForm section={section} q={meta.q ?? ''} limit={meta.limit ?? '50'} />} note="Estado medido por /health y contrato v1/v2; filtro y paginación aplicados en Core/BFF. Sin navegación a paneles admin antiguos.">{productsTable(products)}{page ? pager(section, meta.q ?? '', page, meta.limit ?? '50') : null}</Panel>;
  }
  if (['organizations', 'users', 'subscriptions', 'audit'].includes(section)) {
    const columns: Record<string, string[]> = {
      organizations: ['Nombre', 'Identificador', 'Clasificación', 'Estado', 'Miembros', 'Creada'],
      users: ['Nombre', 'Tipo', 'Estado', 'Organizaciones', 'Creado'],
      subscriptions: ['Organización', 'Producto', 'Clasificación', 'Estado registrado', 'Fin de período'],
      audit: ['Fecha', 'Acción', 'Actor', 'Organización', 'Destino'],
    };
    const rows: Record<string, Array<Record<string, unknown>>> = {
      organizations: data.organizations ?? [],
      users: data.users ?? [],
      subscriptions: data.subscriptions ?? [],
      audit: data.audit ?? [],
    };
    const render: Record<string, (row: Record<string, unknown>) => ReactNode[]> = {
      organizations: row => [<strong>{text(row.name)}</strong>, text(row.slug), <Pill value={row.kind} />, <Pill value={row.status} />, text(row.members), date(row.created_at)],
      users: row => [<strong>{text(row.name)}</strong>, <Pill value={row.kind} />, <Pill value={row.status} />, text(row.memberships), date(row.created_at)],
      subscriptions: row => [text(row.organization), text(row.product), <Pill value={row.kind} />, <Pill value={row.status} />, date(row.current_period_end)],
      audit: row => [date(row.created_at), text(row.action), text(row.actor), text(row.organization), text(row.target)],
    };
    return <Panel title={sectionTitles[section]} action={<SearchForm section={section} q={meta.q ?? ''} limit={meta.limit ?? '50'} />} note="Filtro y paginación en servidor. Sin correos, credenciales ni datos clínicos."><DataTable headers={columns[section]} rows={rows[section].map(render[section])} />{page ? pager(section, meta.q ?? '', page, meta.limit ?? '50') : null}</Panel>;
  }
  if (section === 'payments') {
    return <Panel title="Pagos por moneda y estado" note="Datos registrados, no conciliación bancaria."><DataTable headers={['Moneda', 'Estado registrado', 'Pagos', 'Importe acumulado']} rows={(data.payments ?? []).map(row => [text(row.currency), <Pill value={row.status} />, text(row.total), `${text(row.currency)} ${text(row.amount)}`])} /></Panel>;
  }
  const ints = data.integrations ?? [];
  const stats = data.collector?.stats ?? {};
  return (
    <>
      <Panel title="Integraciones y recolección" note="Collector local con snapshots en SQLite. Errores no bloquean la UI.">
        <DataTable headers={['Sistema', 'Instalación', 'Entorno', 'Último chequeo', 'Estado', 'Frescura', 'Latencia', 'Origen']} rows={ints.map(row => [text(row.slug), text(row.installation_id), text(row.environment), date(row.last_checked_at), <Pill value={row.last_status} />, <Pill value={row.freshness} />, row.last_latency_ms == null ? '—' : `${text(row.last_latency_ms)} ms`, text(row.origin)]) } />
      </Panel>
      <Panel title="Observabilidad del collector" note="Backoff+jitter, lock por instalación y dedupe de snapshots. Una app lenta no bloquea la navegación.">
        <Facts items={[
          { label: 'Última corrida', value: date((stats.lastRun as Record<string, unknown> | undefined)?.finished_at) },
          { label: 'Éxitos / fallos / omitidos', value: `${text(stats.ok)} / ${text(stats.failed)} / ${text(stats.skipped)}` },
          { label: 'Frescos / obsoletos / sin medir', value: `${text(stats.fresh)} / ${text(stats.stale)} / ${text(stats.unmeasured)}` },
          { label: 'Duración media', value: `${text(stats.avgDurationMs)} ms` },
          { label: 'Próximo reintento', value: date(stats.nextRetryAt) },
          { label: 'Brechas registradas', value: text(data.collector?.gaps?.length ?? 0) },
        ]} />
        <DataTable headers={['Corrida', 'Tipo', 'Inicio', 'Fin', 'Total', 'OK', 'Fallos', 'Omitidos', 'Duración']} rows={(data.collector?.runs ?? []).map(row => [text(String(row.id ?? '').slice(0, 8)), text(row.kind), date(row.started_at), date(row.finished_at), text(row.total), text(row.ok), text(row.failed), text(row.skipped), `${text(row.duration_ms)} ms`])} empty="Sin corridas registradas." />
      </Panel>
      <Panel title="Incidentes de integración" note="Transiciones derivadas de health/collector."><DataTable headers={['Apertura', 'Cierre', 'Severidad', 'Sistema', 'Mensaje']} rows={(data.incidents ?? []).map(row => [date(row.opened_at), date(row.closed_at), text(row.severity), text(row.integration_key), text(row.message)])} empty="Sin incidentes abiertos/cerrados." /></Panel>
      <Panel title="Auditoría operativa (Control Center)" note="Acciones del BFF/collector (no reemplaza auditoría Core)."><DataTable headers={['Fecha', 'Acción', 'Actor', 'Destino', 'Estado']} rows={(data.commandAudit ?? []).map(row => [date(row.created_at), text(row.action), text(row.actor_name ?? row.actor_user_id), text(row.target), <Pill value={row.status} />])} empty="Sin acciones registradas." /></Panel>
    </>
  );
}
function TrendChart({ block }: { block: SectionBlock }) {
  const points = (block.series ?? []).filter(point => typeof point.value === 'number' && Number.isFinite(point.value)) as Array<{ date?: string; value: number; unit?: string }>;
  if (!points.length) return <p className="muted">Sin serie disponible.</p>;
  const values = points.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const line = points.map((point, index) => `${(index / Math.max(1, points.length - 1)) * 100},${28 - ((point.value - min) / span) * 24}`).join(' ');
  return (
    <>
      <svg className="sparkline" viewBox="0 0 100 30" role="img" aria-label={`Tendencia de ${block.title ?? block.label ?? block.id ?? 'métrica'} entre ${text(min)} y ${text(max)}`} preserveAspectRatio="none">
        <title>{`Tendencia entre ${text(min)} y ${text(max)}`}</title>
        <polyline points={line} fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <DataTable headers={['Fecha', 'Valor', 'Unidad']} rows={points.slice(-14).map(point => [date(point.date), text(point.value), text(point.unit ?? 'count')])} empty="Sin serie disponible." />
    </>
  );
}
function DistributionBars({ block }: { block: SectionBlock }) {
  const items = (block.items ?? []).filter(item => typeof item.value === 'number' && Number.isFinite(item.value)) as Array<{ label?: string; value: number; unit?: string }>;
  if (!items.length) return <p className="muted">Sin distribución disponible.</p>;
  const max = Math.max(...items.map(item => item.value)) || 1;
  return (
    <>
      <div className="distribution-list">{items.map(item => <div className="distribution-item" key={`${item.label ?? 'item'}-${item.value}`}><span>{text(item.label)}</span><progress value={item.value} max={max} aria-label={`${text(item.label)}: ${text(item.value)} ${text(item.unit ?? 'count')}`} /><strong>{text(item.value)} {text(item.unit ?? 'count')}</strong></div>)}</div>
      <DataTable headers={['Categoría', 'Valor', 'Unidad']} rows={items.map(item => [text(item.label), text(item.value), text(item.unit ?? 'count')])} />
    </>
  );
}
function BlockPanel({ block }: { block: SectionBlock }) {
  const title = block.title ?? block.label ?? block.metricKey ?? block.id ?? 'Bloque';
  let content: ReactNode;
  if (block.kind === 'trend') content = <TrendChart block={block} />;
  else if (block.kind === 'distribution') content = <DistributionBars block={block} />;
  else if (block.kind === 'table') content = <DataTable headers={(block.columns ?? []).map(column => column.label ?? column.key)} rows={(block.rows ?? []).slice(0, 100).map(row => (block.columns ?? []).map(column => text(row[column.key])))} empty="Sin filas disponibles." />;
  else if (block.kind === 'health') content = <Facts items={[{ label: 'Estado', value: <Pill value={block.status} /> }, ...(block.message ? [{ label: 'Detalle', value: text(block.message) }] : [])]} />;
  else content = <p className="muted">Bloque no renderizable.</p>;
  return <Panel title={title} action={<span className="pill">{stateText(block.coverage ?? 'measured')}</span>} note={block.description ?? block.note}>{content}</Panel>;
}
function ContractSections({ sections }: { sections: ContractSection[] }) {
  if (!sections.length) return null;
  return (
    <>
      <nav className="section-nav" aria-label="Secciones del sistema">{sections.map(section => <a className="nav-item" key={section.sectionId} href={`#section-${encodeURIComponent(section.sectionId)}`}>{section.title ?? section.sectionId}</a>)}</nav>
      {sections.map(section => {
        const blocks = section.blocks ?? [];
        const kpis = blocks.filter(block => block.kind === 'kpi');
        return (
          <section className="contract-section" id={`section-${encodeURIComponent(section.sectionId)}`} key={section.sectionId}>
            <Panel title={section.title ?? section.sectionId} action={<span className="pill">{stateText(section.coverage ?? 'partial')}</span>} note={section.description ?? section.note}>
              {kpis.length ? <MetricGrid items={kpis.map(block => ({ label: block.label ?? block.metricKey ?? block.id ?? 'Métrica', value: block.value, detail: `${text(block.unit ?? 'count')} · ${text(block.period ?? 'snapshot')}` }))} /> : null}
              {blocks.filter(block => block.kind !== 'kpi').map((block, index) => <BlockPanel key={`${block.id ?? block.kind}-${index}`} block={block} />)}
            </Panel>
          </section>
        );
      })}
    </>
  );
}
function ActionCards({ actions, product, meta, idempotencyKey, actionState }: { actions: Action[]; product: Product; meta: UiMeta; idempotencyKey?: string; actionState?: SystemData['actionState'] }) {
  return (
    <Panel title="Administrar" note="Solo comandos enumerados, con permisos específicos, confirmación cuando aplica, idempotencia y auditoría. Ningún proxy genérico ni SQL arbitrario.">
      {actionState?.message ? <p className="notice"><strong>Acción {actionState.action ?? '-'}:</strong> {actionState.status ?? 'error'} — {actionState.message}</p> : null}
      <div className="action-grid" id="administrar">
        {actions.map(action => (
          <article className="action-card" key={action.id}>
            <header><h3>{action.label ?? action.id}</h3><Pill value={action.risk === 'write' ? 'queued' : 'fresh'} /></header>
            {action.description ? <p>{action.description}</p> : null}
            <small>Capability {text(action.capability)} · rol {text(action.requiredRole ?? 'operator')} · {action.confirmation ? 'confirmación obligatoria' : 'sin confirmación'}</small>
            <form method="post" action={`/api/control-center/v2/actions/${encodeURIComponent(action.id)}`}>
              <input type="hidden" name="csrf" value={meta.csrf} />
              <input type="hidden" name="target" value={product.slug} />
              <input type="hidden" name="format" value="form" />
              <input type="hidden" name="idempotencyKey" value={`${idempotencyKey ?? ''}-${action.id}`} />
              <label className="field"><span>Motivo operativo</span><input name="reason" maxLength={300} placeholder="Sin datos clínicos ni secretos" /></label>
              {action.confirmation ? <label className="field"><span>Confirmación</span><input name="confirm" maxLength={200} required placeholder={`CONFIRMAR ${action.id} ${product.slug}`} /></label> : null}
              <button className="button secondary" type="submit">Ejecutar</button>
            </form>
          </article>
        ))}
      </div>
    </Panel>
  );
}
function SystemView({ meta }: { meta: UiMeta }) {
  const slug = meta.slug ?? '';
  const { data, error, loading } = useResource<SystemData>(`/api/control-center/ui/systems/${encodeURIComponent(slug)}`);
  const product = data?.product;
  const sections = product?.runtime?.sections ?? product?.runtime?.v2?.sections ?? [];
  const summary = Object.entries(product?.runtime?.summary ?? {});
  const usage = product?.runtime?.usage ?? product?.runtime?.v2?.usage;
  const catalog = product?.integration?.metrics ?? product?.runtime?.v2?.metricCatalog ?? [];
  const refresh = `/ui/systems/${encodeURIComponent(slug)}`;
  return (
    <Shell title={product?.name ?? slug} eyebrow="FICHA DE SISTEMA" description="Datos agregados y estado técnico. Sin navegación a panel admin antiguo." operator={data?.operator ?? ''} generatedAt={data?.generatedAt} coreUrl={meta.coreUrl} refresh={refresh} nav={<SystemNav slug={slug} />}>
      {loading ? <Loading /> : null}
      {error ? <Loading error={error} /> : null}
      {data && product ? (
        <>
          {data.mode === 'demo' ? <p className="notice">Core en modo demostración.</p> : null}
          {data.ui.coreDown ? <p className="notice" role="status">Core no disponible: se muestran snapshots locales, sin valores inventados.</p> : null}
          {['vitaria','taller'].includes(product.slug) ? <a className="button secondary" href={`/management/${product.slug}`}>Gestión del sistema</a> : null}
          {product.slug === 'vitaria' ? <a className="button secondary" href="/reports/vitaria/overview">Informes avanzados</a> : null}
          {product.runtime?.freshness === 'stale' ? <p className="notice" role="status">Datos desactualizados. Último snapshot válido: {date(product.runtime?.dataCheckedAt)}.</p> : null}
          <MetricGrid items={[
            { label: 'Estado', value: stateText(data.states?.[0]?.last_status ?? product.runtime?.state ?? 'not_measured'), detail: `Último chequeo ${date(product.runtime?.checkedAt)}` },
            { label: 'Contrato', value: product.runtime?.version ? `v${product.runtime.version}` : '—', detail: 'v2 preferido, v1 compat' },
            { label: 'Métricas', value: summary.length, detail: 'Agregadas; null = no medido' },
            { label: 'Instalación', value: text(product.integration?.installationId), detail: text(product.integration?.environment) },
          ]} />
          <Panel title="Métricas agregadas" note="Cero = medido en cero. Ausencia/null = no medido/no aplica."><DataTable headers={['Métrica', 'Valor']} rows={summary.map(([key, value]) => [<strong>{key}</strong>, text(value)])} empty="Sin métricas disponibles." /></Panel>
          {catalog.length ? <Panel title="Cobertura de métricas declaradas" note="Inventario declarado en config/integrations.json; no se deriva de nombres de tablas."><DataTable headers={['Métrica', 'Clave', 'Unidad / periodo', 'Cobertura', 'Último valor']} rows={catalog.map(row => [text(row.label), text(row.key), `${text(row.unit)} / ${text(row.period)}`, <Pill value={row.coverage} />, row.key && Object.prototype.hasOwnProperty.call(product.runtime?.summary ?? {}, String(row.key)) ? text((product.runtime?.summary ?? {})[String(row.key)]) : 'sin medición'])} /></Panel> : null}
          {data.coverage?.length ? <Panel title="Cobertura observada por métrica" note="Cobertura = muestras medidas / muestras capturadas. Null nunca se convierte en cero."><DataTable headers={['Métrica', 'Muestras', 'Medidas', 'Cobertura', 'Mín', 'Máx', 'Promedio', 'Último', 'Ventana']} rows={data.coverage.slice(0, 30).map(row => [text(row.key), text(row.samples), text(row.measured), `${Math.round(Number(row.coverageRatio ?? 0) * 100)}%`, text(row.min_value), text(row.max_value), text(row.avg_value), text(row.value), row.window_start ? `${date(row.window_start)} → ${date(row.window_end)}` : text(row.period)])} /></Panel> : null}
          {usage ? <Panel title="Uso / actividad (serie)" note={usage.note ?? 'Serie agregada por adapter; null/ausencia = no medido.'}><Facts items={[{ label: 'Cobertura', value: <Pill value={usage.coverage} /> }, { label: 'Ventana', value: text(usage.window) }, { label: 'Generado', value: date(usage.generatedAt) }]} /><TrendChart block={{ id: 'usage', kind: 'trend', series: usage.series }} /></Panel> : null}
          <ContractSections sections={sections} />
                    <Panel title="Capacidades y contrato" note="Registry Core + snapshots CC. Sin acceso admin heredado."><Facts items={[{ label: 'Capacidades', value: text((product.capabilities ?? []).join(', ') || 'summary') }, { label: 'Origen', value: text(product.integration?.origin) }, { label: 'SSO / Catálogo', value: `${text(product.ssoStatus)} / ${text(product.catalogStatus)}` }, { label: 'Acciones', value: text((data.actions ?? []).length) }]} /></Panel>
          <Panel title="Vínculo de organizaciones" note="Muestra observada (hasta 200 filas por sistema), sin fusionar por nombre o email."><Facts items={[{ label: 'Vinculadas a Core', value: text(data.linkage?.linked ?? null) }, { label: 'Pendientes de vincular', value: text(data.linkage?.unlinked ?? null) }, { label: 'Únicas observadas', value: text(data.linkage?.unique ?? null) }, { label: 'Fuente', value: text(data.linkage?.source ?? 'runtime') }]} /></Panel>
          <Panel title="Estado de integración" note="La disponibilidad se mide por adapter/health; no por visitas de usuario."><DataTable headers={['Instalación', 'Entorno', 'Estado', 'Último chequeo', 'Error']} rows={(data.states ?? []).map(row => [text(row.installation_id), text(row.environment), <Pill value={row.last_status} />, date(row.last_checked_at), text(row.last_error)])} empty="Sin estado registrado." /></Panel>
          {product.runtime?.organizations?.length ? <Panel title="Organizaciones (agregado)" note={`Datos agregados. Se muestran hasta 50 filas, de ${text(product.runtime?.organizationPage?.total ?? null)} reportadas.`}><DataTable headers={['Org local', 'Core org', 'Estado', 'Actividad', 'Métricas']} rows={product.runtime.organizations.slice(0, 50).map(row => [text(row.localOrgId), text(row.coreOrgId), <Pill value={row.status} />, date(row.lastBusinessActivityAt), text(row.metrics)])} /></Panel> : null}
          {data.series?.length ? <Panel title="Historial de snapshots" note="Serie local reciente (SQLite)."><DataTable headers={['Captura', 'Estado', 'Latencia', 'Métricas']} rows={data.series.slice(-10).reverse().map(row => [date(row.captured_at), <Pill value={row.status} />, row.latency_ms == null ? '—' : `${text(row.latency_ms)} ms`, row.summary ? `${Object.keys(row.summary as object).length} claves` : '—'])} /></Panel> : null}
          <ActionCards actions={data.actions ?? []} product={product} meta={meta} idempotencyKey={data.idempotencyKey} actionState={data.actionState} />
        </>
      ) : null}
    </Shell>
  );
}
function useResource<T>(url: string) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: '', loading: true });
  useEffect(() => {
    const controller = new AbortController();
    setState({ data: null, error: '', loading: true });
    fetch(url, { headers: { accept: 'application/json' }, signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(`No fue posible consultar datos (${response.status}).`);
        return await response.json() as T;
      })
      .then(data => setState({ data, error: '', loading: false }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setState({ data: null, error: 'No fue posible consultar datos autorizados. Los datos no se han sustituido por valores ficticios.', loading: false });
      });
    return () => controller.abort();
  }, [url]);
  return state;
}
export default function App() {
  const meta = bootstrap();
  return meta.page === 'system' && meta.slug ? <SystemView meta={meta} /> : <DashboardView meta={meta} />;
}


