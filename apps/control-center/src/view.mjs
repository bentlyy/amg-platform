const e = x => String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Number.isFinite(Number(x))&&x!==null?Number(x).toLocaleString('es-CL'):'—';
const date=x=>{if(!x)return '—';const d=new Date(x);return isNaN(+d)?'—':d.toLocaleString('es-CL',{timeZone:'America/Santiago',dateStyle:'short',timeStyle:'short'});};
const states={active:'Activo',inactive:'Inactivo',disabled:'Deshabilitado',missing:'No registrado',suspended:'Suspendido',pending:'Pendiente',expired:'Vencido',cancelled:'Cancelado',paid:'Pagado',confirmed:'Confirmado',failed:'Fallido',refunded:'Reembolsado',customer:'Cliente',demo:'Demo',internal:'Interna',operator:'Operador',user:'Usuario',up:'En línea',degraded:'Degradado',down:'Caído',not_configured:'Sin configurar',not_measured:'Pendiente de medición',unavailable:'No disponible',fresh:'Fresco',stale:'Obsoleto',ok:'Correcto',skipped:'Omitido',queued:'En cola',requested:'Solicitado'};
const pill=x=>'<span class="pill '+(['active','paid','confirmed','up','fresh','ok'].includes(x)?'ok':['missing','disabled','suspended','failed','expired','down','degraded','unavailable','stale'].includes(x)?'bad':'')+'">'+e(states[x]??x)+'</span>';
const summary=x=>{const s=x?.runtime?.summary;if(!s)return '<span class="muted">'+(x?.runtime?.summaryError==='not_configured'?'Métricas sin configurar':'Sin métricas')+'</span>';return Object.entries(s).slice(0,6).map(([k,v])=>'<small>'+e(k)+': <strong>'+e(n(v))+'</strong></small>').join(' ');};
const runtime=p=>{const r=p.runtime;const badge=r?.freshness==='stale'?pill('stale'):pill(r?.state??'not_measured');return badge+'<small>'+e(r?.freshness==='stale'&&r?.dataCheckedAt?'Último dato válido '+date(r.dataCheckedAt):r?.checkedAt?'Chequeado '+date(r.checkedAt):(r?.refreshing?'Midiendo…':'Sin medición'))+'</small>'+(r?.freshness==='fresh'?'<small>Fresco</small>':'')+(r?.latencyMs!=null?'<small>'+e(n(r.latencyMs))+' ms</small>':'')+(r?.version?'<small>contrato v'+e(r.version)+'</small>':'');};
const link=(section,label,active)=>'<a href="/dashboard?section='+section+'" class="nav-item '+(section===active?'selected':'')+'"'+(section===active?' aria-current="page"':'')+'>'+e(label)+'</a>';
const brand='<div class="brand"><span class="brand-mark">A</span><div><strong>AMG</strong><small>Control Center</small></div></div>';
const shell=(title,body)=>'<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+e(title)+' · AMG Control Center</title><link rel="stylesheet" href="/assets/styles.css"></head><body>'+body+'</body></html>';
export function renderReactShell(indexHtml,{page='dashboard',section='overview',slug='',csrf='',coreUrl=''}={}) {
  const attrs='id="root" data-page="'+e(page)+'" data-section="'+e(section)+'" data-slug="'+e(slug)+'" data-csrf="'+e(csrf)+'" data-core-url="'+e(coreUrl)+'"';
  return String(indexHtml).replace('<div id="root"></div>','<div '+attrs+'></div>');
}
export function renderEntry(coreUrl) { return shell('Acceso privado','<main class="entry"><section class="entry-card">'+brand+'<p class="eyebrow">ÁREA PRIVADA</p><h1>Tu plataforma,<br>en un solo lugar.</h1><p>Supervisa sistemas, organizaciones y actividad de AMG desde una cuenta operadora autorizada.</p><a class="button primary" href="/dashboard">Ingresar como operador <span>→</span></a><a class="subtle" href="/auth/logout">Entrar con otra cuenta</a><p class="entry-foot">Acceso exclusivo de administración. No disponible para cuentas demo.</p></section></main>'); }
export function renderError(title,message) {return shell(title,'<main class="entry"><section class="entry-card">'+brand+'<h1>'+e(title)+'</h1><p>'+e(message)+'</p><a class="button primary" href="/dashboard">Volver al panel</a><a class="subtle" href="/">Acceso privado</a><a class="subtle" href="/auth/logout">Cerrar sesión central y cambiar de cuenta</a></section></main>');}
const titles={overview:'Vista general',products:'Sistemas',organizations:'Organizaciones',users:'Usuarios',subscriptions:'Suscripciones',payments:'Pagos',audit:'Auditoría',operations:'Operación'};
const descriptions={overview:'Estado central, integraciones y actividad agregada de productos.',products:'Estado real, contrato, suscripciones y métricas agregadas por sistema.',organizations:'Organizaciones registradas en AMG Core.',users:'Cuentas centrales y pertenencias.',subscriptions:'Contratos registrados en Core.',payments:'Importes registrados en Core (sin demo/internas).',audit:'Actividad reciente registrada en AMG Core.',operations:'Estado de integraciones, snapshots y salud de recolección.'};
function table(headers, rows, empty='Sin registros disponibles.') { return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td class="empty" colspan="'+headers.length+'">'+e(empty)+'</td></tr>')+'</tbody></table></div>'; }
function metric(label,value,detail) {return '<article class="metric"><p>'+e(label)+'</p><strong>'+e(n(value))+'</strong><small>'+e(detail)+'</small></article>';}
function productsTable(items) {
  return table(['Sistema','Categoría','Estado','Catálogo','SSO','Suscripciones activas','Datos del producto','Ficha'],items.map(p=>['<strong>'+e(p.name)+'</strong><small>'+e(p.slug)+'</small>',e(p.category),runtime(p),pill(p.catalogStatus),pill(p.ssoStatus),n(p.activeSubscriptions),summary(p),'<a class="subtle" href="/systems/'+e(p.slug)+'">Abrir ficha →</a>']));
}
function auditTable(items) { return table(['Fecha','Acción','Actor','Organización','Destino'],items.map(a=>[e(date(a.created_at)),e(a.action),e(a.actor),e(a.organization),e(a.target)])); }
function search(section,q,limit){return '<form class="search" method="get" action="/dashboard"><input type="hidden" name="section" value="'+e(section)+'"><label for="q" class="sr-only">Buscar</label><input id="q" name="q" placeholder="Filtrar registros visibles" value="'+e(q)+'"><label for="limit" class="sr-only">Filas por página</label><select id="limit" name="limit">'+[25,50,100,200].map(v=>'<option value="'+v+'"'+(String(limit)===String(v)?' selected':'')+'>'+v+'</option>').join('')+'</select><button class="button secondary">Buscar</button>'+(q?'<a class="subtle" href="/dashboard?section='+e(section)+'">Limpiar</a>':'')+'</form>';}
function pager(section,q,page,limit){
  if(!page) return '';
  const l=Number(limit)||50, offset=Number(page.offset)||0, total=Number(page.total)||0;
  const to=(cursor,label)=>'<a class="subtle" href="/dashboard?section='+e(section)+(q?'&amp;q='+e(encodeURIComponent(q)):'')+'&amp;limit='+e(l)+(cursor!==null?'&amp;cursor='+e(cursor):'')+'">'+label+'</a>';
  return '<div class="pager"><small>Mostrando '+e(offset+1)+'–'+e(Math.min(offset+l,total))+' de '+e(n(total))+'</small>'+(offset>0?to(String(Math.max(0,offset-l)),'← Anterior'):'<span class="muted">← Anterior</span>')+(page.nextCursor?to(page.nextCursor,'Siguiente →'):'<span class="muted">Siguiente →</span>')+'</div>';
}
const panel=(title,body,foot='',extra='')=>'<section class="panel"><header class="panel-heading"><h2>'+e(title)+'</h2>'+extra+'</header>'+body+(foot?'<p class="panel-note">'+e(foot)+'</p>':'')+'</section>';
const cellValue=v=>v===null||v===undefined||v===''?'<span class="muted">—</span>':(typeof v==='number'?e(n(v)):e(v));
function sectionBlockBody(block){
  const columns=Array.isArray(block.columns)?block.columns:[];
  if(block.kind==='trend') return table(['Fecha','Valor','Unidad'],(Array.isArray(block.series)?block.series:[]).slice(-14).map(p=>[e(p.date||'-'),p.value===null||p.value===undefined?'<span class="muted">sin medición</span>':e(n(p.value)),e(p.unit||'count')]),'Sin serie disponible.');
  if(block.kind==='table') return table(columns.map(c=>c.label||c.key),(Array.isArray(block.rows)?block.rows:[]).slice(0,100).map(r=>columns.map(c=>cellValue(r?.[c.key]))),'Sin filas disponibles.');
  if(block.kind==='distribution') return table(['Categoría','Valor','Unidad'],(Array.isArray(block.items)?block.items:[]).map(i=>[e(i.label||'-'),i.value===null||i.value===undefined?'<span class="muted">sin medición</span>':e(n(i.value)),e(i.unit||'count')]),'Sin distribución disponible.');
  if(block.kind==='health') return '<div class="facts"><div><span>Estado</span><strong>'+pill(block.status||'unknown')+'</strong></div>'+(block.message?'<div><span>Detalle</span><strong>'+e(block.message)+'</strong></div>':'')+'</div>';
  return '<p class="muted">Bloque no renderizable.</p>';
}
function sectionPanels(sections){
  return (Array.isArray(sections)?sections:[]).map(s=>{
    const blocks=Array.isArray(s.blocks)?s.blocks:[];
    const kpis=blocks.filter(b=>b.kind==='kpi');
    const others=blocks.filter(b=>b.kind!=='kpi');
    const body=(kpis.length?'<div class="metric-grid">'+kpis.map(b=>metric(b.label||b.metricKey||b.id,b.value,(b.unit||'count')+' · '+(b.period||'snapshot'))).join('')+'</div>':'')
      +others.map(b=>panel(b.title||b.id,sectionBlockBody(b),b.description||b.note||'','<span class="pill">'+e(b.coverage||'measured')+'</span>')).join('');
    return '<a id="section-'+e(s.sectionId)+'"></a>'+panel(s.title||s.sectionId,body,s.description||s.note||'','<span class="pill">'+e(s.coverage||'partial')+'</span>');
  }).join('');
}


export function renderDashboard(data,{section='overview',q='',cursor='',limit=50,csrf='',coreUrl=''}) {
 const m=data.metrics||{}; const products=data.products||[]; const matches=rows=>q?rows.filter(row=>Object.values(row).join(' ').toLocaleLowerCase('es').includes(q.toLocaleLowerCase('es'))):rows;
 const limitNum=Number(limit)||50;
 const pageKey={products:'products',organizations:'organizations',users:'users',subscriptions:'subscriptions',audit:'audit'}[section];
 const page=pageKey?(data.pagination||{})[pageKey]:null;
 const countConfigured=products.filter(p=>p.catalogStatus==='active').length;
 const online=products.filter(p=>p.runtime?.state==='up').length;
 const measured=products.filter(p=>p.runtime?.checkedAt).length;
 let content='';
 if(section==='overview') {
   content='<div class="metric-grid">'+metric('Sistemas configurados',countConfigured,'En línea: '+(measured?online:'—')+' / '+measured+' medidos')+metric('Organizaciones activas',m.activeOrganizations,'Sin demo ni cuentas internas')+metric('Usuarios activos',m.activeUsers,'Cuentas del Core')+metric('Sesiones vigentes',m.activeSessions,'Sesiones centrales no vencidas')+'</div>';
   content+='<div class="overview-grid">'+panel('Sistemas', '<div class="system-list">'+products.slice(0,6).map(p=>'<div class="system-row"><span class="system-mark">'+e(p.name.slice(0,2).toUpperCase())+'</span><div><strong>'+e(p.name)+'</strong><small>'+e(p.category)+'</small><small>'+summary(p)+'</small></div>'+runtime(p)+'<a class="subtle" href="/systems/'+e(p.slug)+'">Ficha</a></div>').join('')+'</div>','Datos agregados por adapter/snapshot. No se navega a paneles admin de producto.','<a class="subtle" href="/dashboard?section=products">Ver todos →</a>')+panel('Operación central','<div class="facts"><div><span>Organizaciones registradas</span><strong>'+n(m.totalOrganizations)+'</strong></div><div><span>Usuarios registrados</span><strong>'+n(m.totalUsers)+'</strong></div><div><span>Suscripciones registradas</span><strong>'+n(m.totalSubscriptions)+'</strong></div><div><span>Modo del Core</span>'+pill(data.mode==='demo'?'demo':'active')+'</div></div>','Core = identidad/comercial. Productos = operación local.')+'</div>';
       const kinds=Object.fromEntries((data.organizationKinds||[]).map(k=>[k.kind,k.total]));
    content+=panel('Clasificación de organizaciones',table(['Clasificación','Organizaciones'],[['Demo',n(kinds.demo??0)],['Interna',n(kinds.internal??0)],['Cliente',n(kinds.customer??0)]]),'Demo e interna no cuentan como clientes ni ventas.');
    content+=panel('Actividad reciente',auditTable((data.audit||[]).slice(0,8)),'Eventos del Core.','<a class="subtle" href="/dashboard?section=audit">Ver auditoría →</a>');
  } else if(section==='products') {
     content=panel('Sistemas registrados',productsTable(matches(products)),'Estado medido por /health y contrato v1/v2; filtro y paginación aplicados en Core/BFF. Sin navegación a paneles admin antiguos.',search(section,q,limitNum))+pager(section,q,page,limitNum);
  } else if(section==='organizations') {
    content=panel('Organizaciones',table(['Nombre','Identificador','Clasificación','Estado','Miembros','Creada'],matches(data.organizations||[]).map(o=>['<strong>'+e(o.name)+'</strong>',e(o.slug),pill(o.kind),pill(o.status),n(o.members),e(date(o.created_at))])),'Clasificación Core: demo / interna / cliente. Filtro y paginación en servidor.',search(section,q,limitNum))+pager(section,q,page,limitNum);
  } else if(section==='users') {
    content=panel('Usuarios',table(['Nombre','Tipo','Estado','Organizaciones','Creado'],matches(data.users||[]).map(u=>['<strong>'+e(u.name)+'</strong>',pill(u.kind),pill(u.status),n(u.memberships),e(date(u.created_at))])),'Sin correos ni credenciales. Filtro y paginación en servidor.',search(section,q,limitNum))+pager(section,q,page,limitNum);
  } else if(section==='subscriptions') {
    content=panel('Suscripciones',table(['Organización','Producto','Clasificación','Estado registrado','Fin de período'],matches(data.subscriptions||[]).map(s=>[e(s.organization),e(s.product),pill(s.kind),pill(s.status),e(date(s.current_period_end))])),'Registro comercial Core. Filtro y paginación en servidor.',search(section,q,limitNum))+pager(section,q,page,limitNum);
 } else if(section==='payments') {
   content=panel('Pagos por moneda y estado',table(['Moneda','Estado registrado','Pagos','Importe acumulado'],(data.payments||[]).map(p=>[e(p.currency),pill(p.status),n(p.total),e(p.currency)+' '+n(p.amount)])),'Datos registrados, no conciliación bancaria.');
 } else if(section==='audit') {
    content=panel('Auditoría central',auditTable(matches(data.audit||[])),'Eventos del Core con filtro y paginación en servidor.',search(section,q,limitNum))+pager(section,q,page,limitNum);
 } else if(section==='operations') {
   const ints = data.integrations||[];
    content=panel('Integraciones y recolección',table(['Sistema','Instalación','Entorno','Último chequeo','Estado','Frescura','Latencia','Origen'],ints.map(i=>[e(i.slug),e(i.installation_id),e(i.environment||'—'),e(date(i.last_checked_at)),pill(i.last_status||'not_measured'),pill(i.freshness||'not_measured'),i.last_latency_ms!=null?e(n(i.last_latency_ms))+' ms':'—',e(i.origin||'sin origen')])),'Collector local con snapshots en SQLite. Errores no bloquean la UI.');
    const st=(data.collector||{}).stats||{};
    content+=panel('Observabilidad del collector','<div class="facts"><div><span>Última corrida</span><strong>'+e(date(st.lastRun?.finished_at))+'</strong></div><div><span>Éxitos / fallos / omitidos</span><strong>'+e(n(st.ok))+' / '+e(n(st.failed))+' / '+e(n(st.skipped))+'</strong></div><div><span>Frescos / obsoletos / sin medir</span><strong>'+e(n(st.fresh))+' / '+e(n(st.stale))+' / '+e(n(st.unmeasured))+'</strong></div><div><span>Duración media</span><strong>'+e(n(st.avgDurationMs))+' ms</strong></div><div><span>Próximo reintento</span><strong>'+e(date(st.nextRetryAt))+'</strong></div><div><span>Brechas registradas</span><strong>'+e(n((data.collector||{}).gaps?.length||0))+'</strong></div></div>'+table(['Corrida','Tipo','Inicio','Fin','Total','OK','Fallos','Omitidos','Duración'],(data.collector?.runs||[]).map(r=>[e(r.id.slice(0,8)),e(r.kind),e(date(r.started_at)),e(date(r.finished_at)),n(r.total),n(r.ok),n(r.failed),n(r.skipped),e(n(r.duration_ms))+' ms']),'Sin corridas registradas.'),'Backoff+jitter, lock por instalación y dedupe de snapshots. Una app lenta no bloquea la navegación.');
   content+=panel('Notas operativas','<div class="facts"><div><span>DB snapshots</span><strong>'+e((data.collector||{}).dbPath||'—')+'</strong></div><div><span>Intervalo</span><strong>'+e(n((data.collector||{}).pollMs||0))+' ms</strong></div><div><span>Modo</span>'+pill(data.mode==='demo'?'demo':'active')+'</div></div>','No se exponen credenciales ni se copian bases de negocio.');
   content+=panel('Incidentes de integracion', table(['Apertura','Cierre','Severidad','Sistema','Mensaje'], (data.incidents||[]).map(i=>[e(date(i.opened_at)),e(date(i.closed_at)),e(i.severity),e(i.integration_key),e(i.message)]), 'Sin incidentes abiertos/cerrados.'), 'Transiciones derivadas de health/collector.');
   content+=panel('Auditoria operativa (Control Center)', table(['Fecha','Accion','Actor','Destino','Estado'], (data.commandAudit||[]).map(a=>[e(date(a.created_at)),e(a.action),e(a.actor_name||a.actor_user_id||'-'),e(a.target||'-'),pill(a.status||'ok')]), 'Sin acciones registradas.'), 'Acciones del BFF/collector (no reemplaza auditoria Core).');
 }
 const sidebar='<aside class="sidebar">'+brand+'<nav aria-label="Navegación administrativa"><p class="nav-label">PLATAFORMA</p>'+link('overview',titles.overview,section)+link('products',titles.products,section)+link('operations',titles.operations,section)+'<p class="nav-label">GESTIÓN CENTRAL</p><a class="nav-item" href="/management/organizations">Administrar plataforma</a>'+['organizations','users','subscriptions','payments'].map(s=>link(s,titles[s],section)).join('')+'<p class="nav-label">SEGURIDAD</p>'+link('audit',titles.audit,section)+'</nav><div class="sidebar-bottom"><a class="nav-item" href="'+e(coreUrl)+'/mi-cuenta">AMG Auth ↗</a><a class="nav-item logout" href="/auth/logout">Cerrar sesión</a><small>AMG · Administración privada</small></div></aside>';
 return shell(titles[section],'<div class="layout">'+sidebar+'<main class="main"><header class="topbar"><div><span class="eyebrow">CENTRO DE OPERACIONES</span><h1>'+e(titles[section])+'</h1><p>'+e(descriptions[section])+'</p></div><div class="profile"><span class="private-dot"></span><div><strong>'+e(data.operator)+'</strong><small>Operador autorizado</small></div></div></header><div class="statusbar"><span><i></i> Datos consultados</span><span>'+e(date(data.generatedAt))+'</span><a class="subtle" href="/dashboard?section='+e(section)+(q?'&amp;q='+e(encodeURIComponent(q)):'')+'">Actualizar ↻</a></div>'+(data.mode==='demo'?'<p class="notice">Core en modo demostración. No interpretar altas demo como clientes o ventas reales.</p>':'')+content+'<footer>AMG Control Center · Datos agregados y operaciones autorizadas</footer></main></div>');
}

export function renderSystem({product, states, series, rollups, coverage = [], actions = [], actionState = null, idempotencyKey = '', operator, generatedAt, mode, csrf, coreUrl}) {
  const s = product.runtime?.summary || {};
  const rows = Object.entries(s).map(([k,v])=>['<strong>'+e(k)+'</strong>', v===null?'<span class="muted">sin medición</span>':e(n(v))]);
  const catalog = (product.integration&&Array.isArray(product.integration.metrics)&&product.integration.metrics.length)
    ? product.integration.metrics
    : ((product.runtime&&product.runtime.v2&&product.runtime.v2.metricCatalog)||[]);
  const coverageRows = catalog.map(m=>[e(m.label||m.key),e(m.key),e(m.unit)+' / '+e(m.period),e(m.coverage||'measured'),Object.prototype.hasOwnProperty.call(s,m.key)?(s[m.key]===null?'<span class="muted">sin medición</span>':e(n(s[m.key]))):'<span class="muted">sin medición</span>']);
  const usage = (product.runtime&&product.runtime.usage) || (product.runtime&&product.runtime.v2&&product.runtime.v2.usage) || null;
  const usageRows = (usage && Array.isArray(usage.series) ? usage.series : []).slice(-14).map(p=>[e(p.date||'-'), p.value===null||p.value===undefined?'<span class="muted">sin medición</span>':e(n(p.value)), e(p.unit||'count')]);
  const ccSections = (product.runtime&&Array.isArray(product.runtime.sections)&&product.runtime.sections.length) ? product.runtime.sections : ((product.runtime&&product.runtime.v2&&Array.isArray(product.runtime.v2.sections))?product.runtime.v2.sections:[]);
  const sectionNav = ccSections.map(s=>'<a class="nav-item" href="#section-'+e(s.sectionId)+'">'+e(s.title||s.sectionId)+'</a>').join('');
 const stateRows = (states||[]).map(r=>[e(r.installation_id), e(r.environment||'—'), pill(r.last_status||'not_measured'), e(date(r.last_checked_at)), e(r.last_error||'—')]);
   const actionBanner = actionState?.message ? '<p class="notice"><strong>Acción '+e(actionState.action||'-')+':</strong> '+e(actionState.status||'error')+' — '+e(actionState.message)+'</p>' : '';
  const actionCards = (Array.isArray(actions) ? actions : []).map(a=>{
    const key = String(idempotencyKey||'')+'-'+a.id;
    const reason = '<label class="field"><span>Motivo operativo</span><input name="reason" maxlength="300" placeholder="Sin datos clínicos ni secretos"></label>';
    const confirm = a.confirmation
      ? '<label class="field"><span>Confirmación</span><input name="confirm" maxlength="200" required placeholder="CONFIRMAR '+e(a.id)+' '+e(product.slug)+'"></label>'
      : '';
    return '<article class="action-card"><header><h3>'+e(a.label||a.id)+'</h3>'+pill(a.risk==='write'?'queued':'fresh')+'</header>'+(a.description?'<p>'+e(a.description)+'</p>':'')+'<small>Capability '+e(a.capability)+' · rol '+e(a.requiredRole||'operator')+' · '+(a.confirmation?'confirmación obligatoria':'sin confirmación')+'</small><form method="post" action="/api/control-center/v2/actions/'+e(a.id)+'"><input type="hidden" name="csrf" value="'+e(csrf)+'"><input type="hidden" name="target" value="'+e(product.slug)+'"><input type="hidden" name="format" value="form"><input type="hidden" name="idempotencyKey" value="'+e(key)+'">'+reason+confirm+'<button class="button secondary" type="submit">Ejecutar</button></form></article>';
  }).join('');
  const body = '<div class="layout"><aside class="sidebar">'+brand+'<nav aria-label="Navegación administrativa"><p class="nav-label">SISTEMA</p><a class="nav-item selected" href="/systems/'+e(product.slug)+'">Resumen</a>'+sectionNav+'<a class="nav-item" href="/systems/'+e(product.slug)+'#administrar">Administrar</a><a class="nav-item" href="/dashboard?section=products">← Todos los sistemas</a></nav><div class="sidebar-bottom"><a class="nav-item" href="'+e(coreUrl)+'/mi-cuenta">AMG Auth ↗</a><a class="nav-item logout" href="/auth/logout">Cerrar sesión</a><small>AMG · Administración privada</small></div></aside><main class="main"><header class="topbar"><div><span class="eyebrow">FICHA DE SISTEMA</span><h1>'+e(product.name||product.slug)+'</h1><p>Datos agregados y estado técnico. Sin navegación a panel admin antiguo.</p></div><div class="profile"><span class="private-dot"></span><div><strong>'+e(operator)+'</strong><small>Operador autorizado</small></div></div></header><div class="statusbar"><span><i></i> Control Center</span><span>'+e(date(generatedAt))+'</span><a class="subtle" href="/systems/'+e(product.slug)+'">Actualizar ↻</a></div>'
  + (mode==='demo'?'<p class="notice">Core en modo demostración.</p>':'')
  + actionBanner
 + '<div class="metric-grid">'+metric('Estado', (states&&states[0]?.last_status)||product.runtime?.state||'not_measured','Último chequeo '+date(product.runtime?.checkedAt))+metric('Contrato', product.runtime?.version?('v'+product.runtime.version):'—','v2 preferido, v1 compat')+metric('Métricas', rows.length,'Agregadas; null=no medido')+metric('Instalación', (product.integration&&product.integration.installationId)||'—',(product.integration&&product.integration.environment)||'—')+'</div>'
  + panel('Métricas agregadas', table(['Métrica','Valor'], rows, 'Sin métricas disponibles.'), 'Cero = medido en cero. Ausencia/null = no medido/no aplica.')
  + (catalog.length?panel('Cobertura de métricas declaradas', table(['Métrica','Clave','Unidad / periodo','Cobertura','Último valor'], coverageRows, 'Sin catálogo de métricas en el manifiesto.'), 'Inventario declarado en config/integrations.json; no se deriva de nombres de tablas.'):'')
  + ((Array.isArray(coverage)&&coverage.length)?panel('Cobertura observada por métrica (ventana)',table(['Métrica','Muestras','Medidas','Cobertura','Mín','Máx','Promedio','Último','Ventana'],coverage.slice(0,30).map(c=>[e(c.key),n(c.samples),n(c.measured),e(Math.round(Number(c.coverageRatio||0)*100)+'%'),c.min_value!=null?e(n(c.min_value)):'—',c.max_value!=null?e(n(c.max_value)):'—',c.avg_value!=null?e(n(c.avg_value)):'—',c.value===null||c.value===undefined?'<span class="muted">sin medición</span>':e(n(c.value)),e(c.window_start?date(c.window_start)+' → '+date(c.window_end):c.period||'snapshot')]),'Sin observaciones en la ventana.'),'Cobertura = muestras medidas / muestras capturadas. Null nunca se convierte en cero.'):'')
  + ((usage)?panel('Uso / actividad (serie)', '<div class="facts"><div><span>Cobertura</span><strong>'+e(usage.coverage||'unknown')+'</strong></div><div><span>Ventana</span><strong>'+e(usage.window||'-')+'</strong></div><div><span>Generado</span><strong>'+e(date(usage.generatedAt))+'</strong></div></div>'+table(['Fecha','Valor','Unidad'], usageRows, 'Sin serie de uso.'), (usage.note?e(usage.note):'Serie agregada por adapter; null/ausencia = no medido.')):'')
  + sectionPanels(ccSections)

  + panel('Capacidades y contrato', '<div class="facts"><div><span>Capacidades</span><strong>'+e((product.capabilities||[]).join(', ')||'summary')+'</strong></div><div><span>Origen</span><strong>'+e((product.integration&&product.integration.origin)||'-')+'</strong></div><div><span>SSO / Catalogo</span><strong>'+e((product.ssoStatus||'-')+' / '+(product.catalogStatus||'-'))+'</strong></div><div><span>Acciones</span><strong>'+e(String((Array.isArray(actions)?actions:[]).length))+'</strong></div></div>', 'Registry Core + snapshots CC. Sin acceso admin heredado.')
 + panel('Estado de integración', table(['Instalación','Entorno','Estado','Último chequeo','Error'], stateRows, 'Sin estado registrado.'), 'La disponibilidad se mide por adapter/health; no por visitas de usuario.')
 + ((product.runtime&&Array.isArray(product.runtime.organizations)&&product.runtime.organizations.length)?panel('Organizaciones (agregado)', table(['Organizacion local','Core org','Estado','Actividad','Metricas'], product.runtime.organizations.slice(0,50).map(o=>[e(o.localOrgId||'-'),e(o.coreOrgId||'pendiente'),pill(o.status||'unknown'),e(date(o.lastBusinessActivityAt)), e(o.metrics?Object.entries(o.metrics).slice(0,4).map(([k,v])=>k+': '+n(v)).join(' | '):'-')])),'Datos agregados. Sin PII ni payloads de negocio.'):'')
 + ((Array.isArray(series)&&series.length)?panel('Historial de snapshots', table(['Captura','Estado','Latencia','Metricas'], series.slice(-10).reverse().map(r=>[e(date(r.captured_at)),pill(r.status||'not_measured'), r.latency_ms!=null?e(n(r.latency_ms))+' ms':'-', e(r.summary?Object.keys(r.summary).length+' claves':'-')])), 'Serie local reciente (SQLite).'):'')
 + ((Array.isArray(rollups)&&rollups.length)?panel('Actividad/uso por organizacion (rollup)', table(['Captura','Org local','Estado','Metricas'], rollups.slice(0,30).map(r=>[e(date(r.captured_at)),e(r.local_org_id),pill(r.status||'unknown'),e(r.metrics?Object.entries(r.metrics).slice(0,4).map(([k,v])=>k+': '+n(v)).join(' | '):'-')])), 'Rollup local derivado de snapshots/contrato v2; no payload de negocio.'):'')
  + '<a id="administrar"></a>'
  + panel('Administrar', actionCards || '<p class="muted">No hay acciones habilitadas para este sistema.</p>', 'Solo comandos enumerados, con permisos específicos, confirmación cuando aplica, idempotencia y auditoría. Ningún proxy genérico ni SQL arbitrario.'+(product.slug==='vitaria'?' Vitaria: solo administración comercial agregada; sin historia clínica individual.':''), '<span class="pill">Fase 3</span>')
 + '<footer>AMG Control Center · Ficha interna de sistema</footer></main></div>';
 return shell((product.name||product.slug)+' · Sistema', body.replace('<main class="main">','<main class="main">'+(product.slug==='vitaria'?'<p><a class="button secondary" href="/reports/vitaria/overview">Informes avanzados</a></p>':'')+(['vitaria','taller'].includes(product.slug)?'<p><a class="button secondary" href="/management/'+e(product.slug)+'">Gestión del sistema</a></p>':'')));
}





/** SSR management is deliberately shared by the SSR dashboard and React UI. */
export function renderManagement({scope,scopes,rows=[],page=null,csrf,coreUrl,selected=null,products=[],notice='',error=false,freshness='',local=false,configured=true}){
 const url='/management/'+encodeURIComponent(scope);
 const tabs=Object.entries(scopes).map(([key,label])=>'<a class="nav-item'+(key===scope?' selected':'')+'" href="/management/'+e(encodeURIComponent(key))+'">'+e(label)+'</a>').join('');
 const hidden=(name,value)=>'<input type="hidden" name="'+e(name)+'" value="'+e(value)+'">';
 const choose=(row,action,label)=>'<a class="subtle" href="'+e(url)+'?action='+e(encodeURIComponent(action))+'&amp;target='+e(encodeURIComponent(String(row.id??row.localOrgId)))+(page?.offset?'&amp;cursor='+e(page.offset):'')+'">'+e(label)+'</a>';
 const controls=row=>{
  if(scope==='organizations'&&row.kind==='customer')return (['active','suspended'].includes(row.status)?choose(row,'organization.status',row.status==='active'?'Suspender':'Reactivar'):'')+(row.status==='active'?' · '+choose(row,'subscription.grant','Dar acceso')+' · '+choose(row,'organization.invite-admin','Invitar admin'):'');
  if(scope==='users'&&row.kind!=='operator')return (['active','suspended'].includes(row.status)?choose(row,'user.status',row.status==='active'?'Suspender':'Reactivar')+' · ':'')+choose(row,'user.revoke-sessions','Cerrar sesiones');
  if(scope==='subscriptions'&&row.kind==='customer'&&row.status==='active'&&row.provider==='manual')return choose(row,'subscription.cancel','Cancelar acceso manual');
  if(scope==='vitaria-onboarding')return configured?'<a class="subtle" href="/management/vitaria-onboarding/review/'+e(encodeURIComponent(row.id))+'">Revisar</a>'+ (row.status==='pending'?' · '+choose(row,'product.onboarding.approve','Aprobar')+' · '+choose(row,'product.onboarding.reject','Rechazar'):''):'—';
  if(scope==='vitaria'&&configured&&['active','inactive'].includes(row.status))return '<a class="subtle" href="/reports/vitaria/clinic-detail?tenant='+e(encodeURIComponent(row.localOrgId))+'">Ficha</a> · '+choose(row,'product.organization.status',row.status==='active'?'Desactivar':'Activar')+(!row.coreOrgId?' · '+choose(row,'product.organization.link','Vincular a Core'):'');
  if(local&&configured&&['active','inactive'].includes(row.status))return choose(row,'product.organization.status',row.status==='active'?'Desactivar':'Activar')+(scope==='vitaria'&&!row.coreOrgId?' · '+choose(row,'product.organization.link','Vincular a Core'):'');
  return '<span class="muted">—</span>';
 };
 let body='';
 if(notice)body+='<p class="notice" role="status">'+e(notice)+'</p>';
 if(local)body+='<p class="panel-note">Estado de la última lectura del producto: '+e(freshness||'sin medición')+'. La operación se valida contra el estado real del producto. No se edita información de negocio.</p>';
 if(local&&!configured)body+='<p class="notice">No se pudo consultar el producto ahora. Comprueba el origen, secreto individual y estado del servicio antes de cambiar datos.</p>';
 if(selected){
   const {action,target,row}=selected;
   const targetEntry=action==='organization.create'?'<label>Slug de organización <input name="target" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="40"></label>':action==='product.organization.provision'?'<label>ID de la nueva clínica <input name="target" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="120"></label>':hidden('target',target);
   const needsCore=action==='product.organization.link'||action==='product.organization.provision';
   const coreField=needsCore?'<label>ID de organización Core <input name="coreOrgId" required maxlength="160" placeholder="org_..."></label>':local&&row?.coreOrgId?hidden('coreOrgId',row.coreOrgId):'';
   const stateField=action.endsWith('.status')?hidden('expected',row.status)+hidden('status',local?(row.status==='active'?'inactive':'active'):(row.status==='active'?'suspended':'active')):'';
   const grant=action==='subscription.grant'?'<label>Producto <select name="product" required>'+products.filter(p=>p.slug!=='control-center'&&p.catalogStatus==='active').map(p=>'<option value="'+e(p.slug)+'">'+e(p.name)+'</option>').join('')+'</select></label><label>Días de acceso manual <input type="number" name="days" value="30" min="1" max="365" required></label><p class="panel-note">No registra ningún pago ni altera suscripciones de terceros.</p>':'';
   const setup=action==='organization.invite-admin'?'<label>Correo del administrador <input type="email" name="email" required maxlength="254"></label>':action==='organization.create'?'<label>Nombre de organización <input name="name" required maxlength="255"></label><label>ID usuario propietario existente <input name="ownerUserId" required maxlength="160"></label>':action==='product.organization.provision'?'<label>Dominio (opcional) <input name="domain" maxlength="253"></label><label>Idioma <select name="locale"><option value="es">Español</option><option value="en">Inglés</option><option value="pt">Portugués</option><option value="fr">Francés</option></select></label><label>Zona horaria IANA <input name="timezone" value="America/Santiago" required></label><label>Código del plan local <input name="planCode" value="free" required maxlength="50"></label><label>Días de acceso manual <input name="duration" type="number" value="365" min="1" max="365" required></label><a class="subtle" href="/reports/vitaria/plans">Consultar catálogo de planes</a>':'';
   const note=action==='organization.invite-admin'?'El Core crea la membresía o envía la invitación estándar. No se crea una contraseña local.':action==='organization.create'?'Se asigna como propietario a una cuenta de cliente existente. No se crea una contraseña.':action.startsWith('product.onboarding.')?'Confirma que revisaste los datos y documentos desde el apartado Revisar. No se guardan copias en el Centro.':action==='product.organization.provision'?'Se crea una clínica vinculada a una organización Core existente. No se crea ninguna contraseña local.':action==='user.revoke-sessions'?'Se revocarán las sesiones del usuario.':action==='subscription.cancel'?'Se cancela el acceso manual de Core, no un cargo externo.':'Revisa el objetivo antes de confirmar.';
   const form='<form class="management-form" method="post" action="'+e(url)+'">'+hidden('csrf',csrf)+hidden('action',action)+targetEntry+stateField+coreField+grant+setup+
     '<p>'+e(note)+'</p><label>Motivo (sin datos sensibles) <input name="reason" required minlength="5" maxlength="250"></label><label>Tu contraseña de AMG <input type="password" name="password" required maxlength="200" autocomplete="current-password"></label><label>Confirmación <input name="confirm" required maxlength="200" placeholder="'+e(target?'CONFIRMAR '+target:'CONFIRMAR identificador')+'"></label><button class="button primary" type="submit">Confirmar operación</button><a class="subtle" href="'+e(url)+'">Cancelar</a></form>';
   body+=panel('Confirmar '+(row?.name||target||'nueva clínica'),form);
 }
 if(scope==='organizations')body+='<p><a class="button secondary" href="'+url+'?action=organization.create">Crear organización</a></p>';
 if(scope==='vitaria')body+='<p class="report-links"><a class="button secondary" href="/reports/vitaria/overview">Informes de Vitaria</a> <a class="button secondary" href="/reports/vitaria/clinics">Clínicas y archivo</a></p>';
 if(scope==='vitaria'&&configured)body+='<p><a class="button secondary" href="'+url+'?action=product.organization.provision">Vincular nueva clínica a Core</a></p>';
 let headers, data;
 if(scope==='vitaria-onboarding'){headers=['Solicitud','Clínica','Estado','Completitud (%)','Documentos','Gestión'];data=rows.map(row=>[e(row.id),e(row.tenant_id),pill(row.status),n(row.completeness_pct),n(row.documents),controls(row)]);}
 else if(local){headers=['Nombre / ID local','ID Core','Estado','Gestión'];data=rows.map(row=>[e(row.name||row.localOrgId)+'<small>'+e(row.localOrgId)+'</small>',e(row.coreOrgId),pill(row.status),controls(row)]);}
 else if(scope==='organizations'){headers=['Nombre','ID Core','Tipo','Estado','Gestión'];data=rows.map(row=>[e(row.name),e(row.id),e(row.kind),pill(row.status),controls(row)]);}
 else if(scope==='users'){headers=['Nombre','ID Core','Tipo','Estado','Gestión'];data=rows.map(row=>[e(row.name),e(row.id),e(row.kind),pill(row.status),controls(row)]);}
 else {headers=['Organización','Producto','Estado','Proveedor','Gestión'];data=rows.map(row=>[e(row.organization),e(row.product),pill(row.status),e(row.provider),controls(row)]);}
 body+=panel(scopes[scope],table(headers,data),'Solo operaciones explícitamente habilitadas. Las cuentas internas y de demostración se conservan.');
 if(page){const next=page.nextCursor;const offset=Number(page.offset)||0;body+='<p class="pager">'+(offset?'<a class="subtle" href="'+url+'?cursor='+Math.max(0,offset-50)+'">← Anterior</a>':'')+'<small>'+e(page.total)+' registros</small>'+(next?'<a class="subtle" href="'+url+'?cursor='+e(encodeURIComponent(next))+'">Siguiente →</a>':'')+'</p>';}
 const sidebar='<aside class="sidebar">'+brand+'<nav aria-label="Gestión"><a class="nav-item" href="/dashboard">Vista general</a><a class="nav-item" href="/dashboard?section=products">Sistemas</a><p class="nav-label">GESTIÓN CENTRAL</p>'+tabs+'</nav><div class="sidebar-bottom"><a class="nav-item" href="/auth/logout">Cerrar sesión</a></div></aside>';
 return shell('Gestión · '+scopes[scope],'<div class="layout">'+sidebar+'<main class="main"><header class="topbar"><div><span class="eyebrow">GESTIÓN CENTRAL</span><h1>'+e(scopes[scope])+'</h1><p>Administración privada de la plataforma</p></div></header>'+body+'</main></div>');
}

export function renderOnboardingReview({application:a,documents}){
 const fields={tenant_id:'Clínica',status:'Estado',company_name:'Empresa',legal_name:'Razón social',tax_id:'Identificación tributaria',country:'País',region:'Región',city:'Ciudad',address:'Dirección',postal_code:'Código postal',phone:'Teléfono empresa',website:'Web',license_number:'Licencia',legal_entity_type:'Tipo de entidad',legal_representative_name:'Representante legal',legal_representative_email:'Correo representante',specialties:'Especialidades declaradas',doctor_count:'Número de médicos',operating_hours:'Horario declarado',admin_name:'Responsable',admin_email:'Correo',admin_phone:'Teléfono',plan_code:'Plan',completeness_pct:'Completitud (%)',missing_fields:'Campos pendientes',rejection_reason:'Motivo de rechazo',reviewed_at:'Revisada',reviewed_by_core:'Operador',review_reason_core:'Motivo de revisión'};
 const base='/management/vitaria-onboarding/review/'+e(encodeURIComponent(a.id));
 const facts='<div class="facts">'+Object.entries(fields).map(([key,label])=>'<div><span>'+e(label)+'</span><strong>'+e(a[key]&&typeof a[key]==='object'&&!Array.isArray(a[key])?JSON.stringify(a[key]):a[key])+'</strong></div>').join('')+'</div>';
 const docs=table(['Categoría','Archivo','Tamaño (bytes)','Descarga'],documents.slice(0,100).filter(d=>/^\d{1,9}$/.test(String(d.id))).map(d=>[e(d.category),e(d.original_name),n(d.size_bytes),'<a class="subtle" href="'+base+'/documents/'+e(d.id)+'">Descargar</a>']),'Sin documentos.');
 return shell('Revisión de solicitud','<main class="main"><p><a class="subtle" href="/management/vitaria-onboarding">Volver a solicitudes</a></p><h1>Solicitud '+e(a.id)+'</h1><p class="panel-note">Información administrativa consultada directamente en Vitaria. No se incorpora a los snapshots.</p>'+panel('Datos de incorporación',facts)+panel('Documentos',docs)+'</main>');
}

export function renderProductReport({slug,report,catalog,params,result,csrf,query={},parent=null,notice=''}){
 const def=catalog[report], url='/reports/'+encodeURIComponent(slug)+'/'+encodeURIComponent(report);
 const hidden=(name,value)=>'<input type="hidden" name="'+e(name)+'" value="'+e(value??'')+'">';
 const val=v=>e(v??'');
 const input=(name,label,value='',extra='')=>'<label>'+e(label)+'<input name="'+e(name)+'" value="'+val(value)+'" '+extra+'></label>';
 const select=(name,label,values,value)=>'<label>'+e(label)+'<select name="'+e(name)+'">'+values.map(([v,l])=>'<option value="'+e(v)+'"'+(String(value)===String(v)?' selected':'')+'>'+e(l)+'</option>').join('')+'</select></label>';
 const urlParams=(patch={},base=params)=>{const p=new URLSearchParams();for(const [k,v] of Object.entries({...base,...patch}))if(k!=='report'&&v!==undefined&&v!==null&&String(v)!=='')p.set(k,String(v));return p.toString();};
 const link=(r,label,tenant)=>'<a class="subtle" href="/reports/'+e(slug)+'/'+e(r)+(tenant?'?tenant='+e(encodeURIComponent(tenant)):'')+'">'+e(label)+'</a>';
 const act=(action,target,label)=>'<a class="subtle" href="'+e(url+'?'+urlParams({action,target}))+'">'+e(label)+'</a>';
 const tabs=Object.entries(catalog).filter(([,v])=>!v.requiredTenant).map(([k,v])=>'<a class="nav-item'+(report===k?' selected':'')+'" href="/reports/'+e(slug)+'/'+e(k)+'">'+e(v.title)+'</a>').join('');
 const side='<aside class="sidebar">'+brand+'<nav><a class="nav-item" href="/dashboard">Vista general</a><a class="nav-item" href="/systems/'+e(slug)+'">Ficha de sistema</a><a class="nav-item" href="/management/'+e(slug)+'">Gestión central</a><p class="nav-label">INFORMES '+e(slug.toUpperCase())+'</p>'+tabs+'</nav><div class="sidebar-bottom"><a class="nav-item" href="/auth/logout">Cerrar sesión</a></div></aside>';
 let body=notice?'<p class="notice" role="status">'+e(notice)+'</p>':'';
 let filters='';
 if(def.tenant)filters+=input('tenant','ID clínica',params?.tenant||'',def.requiredTenant?'required maxlength="120"':'maxlength="120"');
 if(def.search)filters+=input('q','Buscar',params?.q||'','maxlength="100"');
 if(def.role)filters+=select('role','Rol',[['','Todos'],['admin','Admin'],['doctor','Médico'],['lab_technician','Laboratorio'],['patient','Paciente'],['user','Usuario'],['guest','Invitado']],params?.role||'');
 if(def.months)filters+=select('months','Periodo',[[3,'3 meses'],[6,'6 meses'],[12,'12 meses'],[24,'24 meses']],params?.months||12);
 if(def.metric)filters+=select('metric','Indicador',[['bookings','Citas'],['users','Usuarios'],['doctors','Médicos'],['revenue','Ingresos']],params?.metric||'bookings');
 if(def.currency)filters+=input('currency','Moneda para ingresos',params?.currency||'CLP','maxlength="3" pattern="[A-Z]{3}"');
 if(filters)body+='<form class="management-form report-filters" method="get" action="'+e(url)+'">'+filters+'<button class="button secondary">Consultar</button></form>';
 if(!result){body+='<p class="notice">Selecciona una clínica o verifica la conexión y configuración del producto. No se utilizan datos de ejemplo.</p>';return shell(def.title,'<div class="layout">'+side+'<main class="main"><header class="topbar"><div><h1>'+e(def.title)+'</h1></div></header>'+body+'</main></div>');}
 const rows=result.blocks.flatMap(b=>b.rows);
 const requested=typeof query.action==='string'?query.action:'', target=typeof query.target==='string'?query.target:'';
 const candidate=rows.find(r=>String(r.id)===target);
 let selected=null, scope='', fields='', tip='';
 const protectedRow=t=>!t||['default','amg-demo'].includes(t);
 if(report==='clinic-detail'&&candidate&&!protectedRow(candidate.id)){
   if(!candidate.deleted_at&&['product.organization.update','product.organization.archive','product.organization.status'].includes(requested)||candidate.deleted_at&&requested==='product.organization.restore'){
    selected=candidate;scope='vitaria';
    fields+=hidden('revision',candidate.updated_at);
    if(requested==='product.organization.update')fields+=input('name','Nombre',candidate.name,'required maxlength="255"')+input('domain','Dominio',candidate.domain,'required maxlength="253"')+select('locale','Idioma',[['es','Español'],['en','Inglés'],['pt','Portugués'],['fr','Francés']],candidate.locale)+input('timezone','Zona horaria IANA',candidate.timezone,'required')+input('company','Marca',candidate.company)+input('email_from_name','Nombre remitente',candidate.email_from_name)+input('email_from_address','Correo remitente',candidate.email_from_address,'type="email"');
    if(requested==='product.organization.status')fields+=hidden('expected',candidate.active?'active':'inactive')+hidden('status',candidate.active?'inactive':'active');
    if(requested==='product.organization.archive')tip='Archivará la clínica y revocará sus sesiones. No elimina registros ni cuentas; puede restaurarse como inactiva.';
    if(requested==='product.organization.restore')tip='Restaurará la clínica como inactiva. Su activación posterior es una decisión independiente.';
   }
 }
 if(report==='local-users'&&candidate&&!protectedRow(candidate.tenant_id)&&requested==='product.user.status'&&['active','inactive'].includes(candidate.status)){
   selected=candidate;scope='vitaria-users';fields+=hidden('expected',candidate.status)+hidden('status',candidate.status==='active'?'inactive':'active');tip='Controla el acceso local a esta clínica sin cambiar las membresías Core del usuario.';
 }
 if(report==='specialties'&&['product.specialty.create','product.specialty.update','product.specialty.delete'].includes(requested)){
   if(requested==='product.specialty.create'&&parent&&target===params.tenant&&!protectedRow(parent.id)&&!parent.deleted_at)selected={id:parent.id,tenant_id:parent.id,coreOrgId:parent.coreOrgId};
   else if(candidate&&requested!=='product.specialty.create'&&!protectedRow(candidate.tenant_id))selected=candidate;
   if(selected){scope='vitaria-specialties';if(requested!=='product.specialty.create')fields+=hidden('revision',selected.revision);
    if(requested!=='product.specialty.delete')fields+=input('name','Nombre',selected.name,'required maxlength="200"')+input('icon','Icono',selected.icon||'🩺','maxlength="10"')+'<label>Descripción<textarea name="description" maxlength="2000">'+val(selected.description)+'</textarea></label>'+input('department','Departamento',selected.department,'maxlength="200"')+input('color','Color',selected.color||'#1976D2','pattern="#[0-9a-fA-F]{6}"')+'<label>Prestaciones (una por línea)<textarea name="procedures" maxlength="8000">'+val(selected.procedures)+'</textarea></label>';
    else tip='Solo se puede eliminar una especialidad sin médicos asociados.';
   }
 }
 if(report==='plans'&&['product.subscription.grant','product.subscription.cancel'].includes(requested)){
   if(requested==='product.subscription.grant'&&parent&&target===params.tenant&&!protectedRow(parent.id)&&parent.active&&!parent.deleted_at)selected={id:parent.id,tenant_id:parent.id,coreOrgId:parent.coreOrgId};
   else if(requested==='product.subscription.cancel'&&candidate&&candidate.manual===true&&candidate.external===false&&!protectedRow(candidate.tenant_id))selected=candidate;
   if(selected){scope='vitaria-plans';
    if(requested==='product.subscription.grant')fields+=select('planCode','Plan',result.blocks[0].rows.filter(r=>r.active===true).map(r=>[r.code,r.name]),'free')+input('duration','Días de acceso','365','type="number" min="1" max="365" required');tip='Solo accesos manuales. No registra cobros ni reemplaza suscripciones de proveedores externos.';
   }
 }
 if(selected){
   fields+=hidden('csrf',csrf)+hidden('action',requested)+hidden('target',target)+hidden('returnReport',report)+hidden('tenant',selected.tenant_id||selected.id)+hidden('coreOrgId',selected.coreOrgId);
   body+=panel('Confirmar operación', '<form class="management-form" method="post" action="/management/'+e(scope)+'">'+fields+(tip?'<p>'+e(tip)+'</p>':'')+input('reason','Motivo','','required minlength="5" maxlength="250"')+input('password','Contraseña de AMG','','type="password" required maxlength="200" autocomplete="current-password"')+input('confirm','Escribe CONFIRMAR '+target,'','required maxlength="200"')+'<button class="button primary">Confirmar</button><a class="subtle" href="'+e(url+'?'+urlParams())+'">Cancelar</a></form>');
 }
 if(report==='clinic-detail'&&rows[0]){
   const r=rows[0]; const nav=[link('clinic-growth','Evolución',r.id),link('clinic-health','Salud',r.id),link('billing','Cobros',r.id),link('local-users','Usuarios',r.id),link('specialties','Especialidades',r.id),link('plans','Planes',r.id),link('audit','Auditoría',r.id)];
   if(!protectedRow(r.id)){
    if(r.deleted_at)nav.push(act('product.organization.restore',r.id,'Restaurar'));
    else nav.push(act('product.organization.update',r.id,'Editar'),act('product.organization.status',r.id,r.active?'Desactivar':'Activar'),act('product.organization.archive',r.id,'Archivar'));
   }
   body+=panel('Acciones y detalle','<p class="report-links">'+nav.join(' · ')+'</p>');
 }
 if(report==='specialties'&&parent&&!parent.deleted_at&&!protectedRow(parent.id))body+='<p>'+act('product.specialty.create',parent.id,'Crear especialidad en '+parent.id)+'</p>';
 if(report==='plans'&&parent&&parent.active&&!parent.deleted_at&&!protectedRow(parent.id))body+='<p>'+act('product.subscription.grant',parent.id,'Conceder acceso manual')+'</p>';
 if(report==='notifications')body+='<p>'+link('alerts','Abrir alertas operativas y marcar como revisadas')+'</p>';
 const ackForm=(key,label)=>'<form method="post" action="/reports/vitaria/alerts/ack" class="report-ack">'+hidden('csrf',csrf)+hidden('alertKey',key)+hidden('cursor',params.cursor||0)+'<button class="button secondary">'+e(label)+'</button></form>';
 if(report==='alerts'&&rows.length)body+=ackForm('all','Marcar las alertas de esta página como revisadas');
 const clinicLinks=new Set(['clinics','top','health','comparison','activity','occupancy','billing','alerts']);
 for(const b of result.blocks){
   if(report==='clinic-detail'&&b.rows.length===1){
     const r=b.rows[0];body+=panel(b.title,'<div class="facts">'+b.columns.map(c=>'<div><span>'+e(c.label)+'</span><strong>'+e(typeof r[c.key]==='boolean'?(r[c.key]?'Sí':'No'):r[c.key])+'</strong></div>').join('')+'</div>');continue;
   }
   const cells=b.rows.map(r=>{
    const out=b.columns.filter(c=>c.key!=='revision').map(c=>typeof r[c.key]==='boolean'?(r[c.key]?'Sí':'No'):e(r[c.key]));
    let actions='';
    if(clinicLinks.has(report)&&(r.id||r.tenant_id))actions=link('clinic-detail','Ver clínica',r.id||r.tenant_id);
    if(report==='alerts'&&r.alertKey)actions+=(r.acknowledgedAt?' · Revisada '+e(date(r.acknowledgedAt)):ackForm(r.alertKey,'Marcar revisada'));
    if(report==='local-users'&&!protectedRow(r.tenant_id))actions=act('product.user.status',r.id,r.status==='active'?'Desactivar':'Activar');
    if(report==='specialties'&&!protectedRow(r.tenant_id))actions=act('product.specialty.update',r.id,'Editar')+' · '+act('product.specialty.delete',r.id,'Eliminar');
    if(report==='plans'&&r.manual===true&&r.external===false&&r.status==='active')actions=act('product.subscription.cancel',r.id,'Cancelar manual');
    if(clinicLinks.has(report)||['local-users','specialties','plans'].includes(report))out.push(actions||'—');
    return out;
   });
   const headers=b.columns.filter(c=>c.key!=='revision').map(c=>c.label);
   if(clinicLinks.has(report)||['local-users','specialties','plans'].includes(report))headers.push('Gestión');
   body+=panel(b.title,table(headers,cells),result.note||'');
 }
 if(result.page){const pg=result.page;body+='<p class="pager">'+(pg.offset>0?'<a class="subtle" href="'+e(url+'?'+urlParams({cursor:Math.max(0,pg.offset-50)}))+'">← Anterior</a>':'')+'<small>'+e(pg.total)+' registros</small>'+(pg.nextCursor?'<a class="subtle" href="'+e(url+'?'+urlParams({cursor:pg.nextCursor}))+'">Siguiente →</a>':'')+'</p>';}
 return shell(def.title,'<div class="layout">'+side+'<main class="main"><header class="topbar"><div><span class="eyebrow">'+e(slug.toUpperCase())+' · CONTROL CENTER</span><h1>'+e(def.title)+'</h1><p>Consulta privada en tiempo real del sistema</p></div></header>'+body+'</main></div>');
}
