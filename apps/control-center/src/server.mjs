import express from 'express';
import { loadConfig, mountAmgAuth } from '@bentlyy/auth-client';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { renderDashboard, renderEntry, renderError, renderReactShell, renderSystem } from './view.mjs';
import { loadIntegrations, integrationKey } from './integrations.mjs';
import { createControlCenterStore } from './collector/store.mjs';
import { CommandError, createCommandService } from './actions/commands.mjs';

const assets = fileURLToPath(new URL('../public/', import.meta.url));
const uiDir = fileURLToPath(new URL('../public/ui/', import.meta.url));
const sections = new Set(['overview','products','organizations','users','subscriptions','payments','audit','operations']);
function cookie(req,name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key,...value] = part.trim().split('=');
    if(key===name) { try { return decodeURIComponent(value.join('=')); } catch { return ''; } }
  }
  return '';
}
function csrfToken(session,secret) { return createHmac('sha256',secret).update('control-center-action:'+session).digest('hex'); }
function equal(a,b) { if(typeof a!=='string'||typeof b!=='string')return false;const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb); }

export function createControlCenter(env=process.env, fetcher=fetch) {
  const config=loadConfig({...env,AMG_SSO_CLIENT_ID:'control-center',AMG_SSO_INTROSPECT:'1',AMG_SESSION_COOKIE: env.AMG_SESSION_COOKIE ?? (env.NODE_ENV==='production'?'__Host-amg_cc':'amg_cc'),AMG_SESSION_DAYS:'1',AMG_CALLBACK_PATH:'/auth/callback'},'control-center');
  const appOrigin = new URL(config.productUrl).origin;
  if (config.clientSecret.length<43 || (config.isProd && !appOrigin.startsWith('https://'))) throw new Error('Control Center requiere secreto independiente y HTTPS en producción.');
  const internalCore=(env.CORE_INTERNAL_URL || config.coreUrl).replace(/\/+$/,'');
  const integrations = loadIntegrations(env);
  const dbPath = env.CONTROL_CENTER_DB_PATH || resolve(process.cwd(), 'data/control-center.sqlite');
  const store = createControlCenterStore({
    dbPath, integrations, secret: env.AMG_CONTROL_CENTER_METRICS_SECRET || '', fetcher,
    intervalMs: Number(env.CONTROL_CENTER_POLL_MS || 60000),
    concurrency: Number(env.CONTROL_CENTER_CONCURRENCY || 4),
    staleAfterMs: Number(env.CONTROL_CENTER_STALE_MS || 180000),
  });
  const commands = createCommandService({ store, env, integrations, fetcher });

  let uiIndex='';
  try { uiIndex = readFileSync(resolve(uiDir,'index.html'),'utf8'); } catch {}
  const app=express();
  app.disable('x-powered-by');
  app.use((_req,res,next)=>{
    res.set({
      'Cache-Control':'private, no-store',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
      'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
      'X-Robots-Tag':'noindex, nofollow'
    });
    if(config.isProd) res.set('Strict-Transport-Security','max-age=31536000');
    next();
  });
  app.get('/health',(_req,res)=>{
    const s=store.stats();
    res.json({ok:true,service:'amg-control-center',integrations:integrations.length,collector:{lastRunAt:s.lastRun?.finished_at||null,stale:s.stale,unmeasured:s.unmeasured,pendingRetries:s.pendingRetries}});
  });
  app.get('/robots.txt',(_req,res)=>res.type('text').send('User-agent: *\nDisallow: /\n'));
  app.use('/assets',express.static(assets,{index:false,dotfiles:'deny'}));
  app.use('/ui',express.static(uiDir,{index:false,dotfiles:'deny'}));
  app.use(express.urlencoded({extended:false,limit:'4kb'}));
  app.use(express.json({limit:'4kb'}));
  app.get('/',(req,res)=>{
    if(cookie(req,config.sessionCookie)) return res.redirect(302,'/dashboard');
    res.type('html').send(renderEntry(config.coreUrl));
  });
  app.use(mountAmgAuth(config,{productName:'AMG Control Center',publicPaths:[],renderCallbackError:(_req,res,status,message)=>{
    res.status(status).type('html').send(renderError('No pudimos iniciar sesión',message));
  },renderError:(_req,res,reason)=>{
    res.status(reason==='core-caido'?503:401).type('html').send(renderError(reason==='core-caido'?'Core no disponible':'Sesión no disponible','Vuelve a iniciar sesión desde el acceso privado.'));
  }}));
  app.use((req,res,next)=>{
    if(req.amg?.platformAdmin!==true) return res.status(403).type('html').send(renderError('Acceso privado','La cuenta actual no tiene permiso de operador.'));
    next();
  });

  async function core(req,path,method='GET') {
    const token=cookie(req,config.sessionCookie);
    const response=await fetcher(internalCore+'/api/control-center'+path,{
      method,headers:{authorization:'Bearer '+token,accept:'application/json'},signal:AbortSignal.timeout(8000),redirect:'error'
    });
    if(!response.ok) { const err=new Error('Solicitud no disponible'); err.status=response.status; throw err; }
    return response.json();
  }
  function failure(res,err) {
    const status=[401,403,409].includes(err?.status)?err.status:503;
    return res.status(status).type('html').send(renderError(status===409?'Conflicto':status===503?'Servicio no disponible':'Acceso no autorizado',status===409?'La operación no está disponible.':status===503?'No fue posible consultar Core o snapshots. Los datos no se han sustituido por valores ficticios.':'Vuelve a iniciar sesión con la cuenta operadora.'));
  }
  function commandRedirect(res, target, action, status, message) {
    const query = new URLSearchParams({ action: String(action || ''), status: String(status || ''), message: String(message || '').slice(0, 300) });
    return res.redirect(303, '/systems/' + encodeURIComponent(target) + '?' + query.toString());
  }
  function commandDenied(req, res) {
    const target = String(req.body?.target || '');
    if (String(req.body?.format || '') === 'form') return commandRedirect(res, target, req.params?.actionId || '', 'error', 'Solicitud no autorizada.');
    return res.status(403).json({ error: 'forbidden', message: 'Solicitud no autorizada.' });
  }
  function withRuntime(products){
    return products.map(p=>({ ...p, runtime: store.getRuntime(p.slug), integration: integrations.find(i=>i.slug===p.slug)||null }));
  }
  function dashboardParams(req){
    return {
      section: typeof req.query.section==='string'&&sections.has(req.query.section)?req.query.section:'overview',
      q: typeof req.query.q==='string'?req.query.q.trim().slice(0,100):'',
      cursor: /^\d{1,9}$/.test(String(req.query.cursor||''))?String(req.query.cursor):'',
      limit: /^\d{1,3}$/.test(String(req.query.limit||''))?String(Math.min(200,Math.max(1,Number(req.query.limit)))):'',
    };
  }
  function jsonFailure(res,err){
    const status=[401,403,409].includes(err?.status)?err.status:503;
    return res.status(status).json({error:status===409?'conflict':status===503?'unavailable':'forbidden',message:status===503?'No fue posible consultar Core o snapshots. Los datos no se han sustituido por valores ficticios.':'Solicitud no autorizada.'});
  }
  async function dashboardPayload(req){
    const view=dashboardParams(req);
    const listQuery=new URLSearchParams({section:view.section==='operations'?'overview':view.section});
    if(view.q) listQuery.set('q',view.q);
    if(view.cursor) listQuery.set('cursor',view.cursor);
    if(view.limit) listQuery.set('limit',view.limit);
    const data=await core(req,'/overview?'+listQuery.toString());
    let registry=null; try { registry = await core(req,'/registry'); } catch {}
    const regBySlug = new Map((registry?.products||[]).map(p=>[p.slug,p]));
    const baseProducts = (data.products||integrations.map(i=>({slug:i.slug,name:i.slug,category:'Sistema',catalogStatus:'unknown',ssoStatus:'unknown',activeSubscriptions:null,subscriptions:null}))).map(p=>({ ...p, ...(regBySlug.get(p.slug)||{}) }));
    for (const [slug, rp] of regBySlug) { if(!baseProducts.some(p=>p.slug===slug)) baseProducts.push({slug,name:rp.name||slug,category:rp.category||'Sistema',catalogStatus:rp.catalogStatus||'missing',ssoStatus:rp.ssoStatus||'missing',activeSubscriptions:null,subscriptions:null,...rp}); }
    data.products = withRuntime(baseProducts);
    const seenOrgs = new Set();
    let linkedOrgs = 0, unlinkedOrgs = 0;
    for (const p of data.products) {
      for (const row of dedupeOrganizations(p.runtime?.organizations || [])) {
        const key = orgKey(row);
        if (!key || seenOrgs.has(key)) continue;
        seenOrgs.add(key);
        if (String(row?.coreOrgId || '').trim()) linkedOrgs++; else unlinkedOrgs++;
      }
    }
    data.linkage = { linked: linkedOrgs, unlinked: unlinkedOrgs, unique: linkedOrgs + unlinkedOrgs, source: 'runtime' };
    data.registry = registry;
    const states = store.getStates();
    const byKey = new Map(states.map(s=>[s.integration_key,s]));
    data.integrations = integrations.map(i=>byKey.get(integrationKey(i)) || ({integration_key:integrationKey(i),slug:i.slug,installation_id:i.installationId,environment:i.environment||null,last_checked_at:null,last_status:i.origin?'not_measured':'not_configured',last_error:null,last_latency_ms:null,origin:i.origin||null}));
    data.commandAudit = store.audits(30);
    data.incidents = store.incidents(30);
    data.collector = {dbPath, pollMs:Number(env.CONTROL_CENTER_POLL_MS||60000), stats:store.stats(), runs:store.runs(10), gaps:store.gaps(5)};
    return {data,view};
  }
  function dedupeBy(items, keyFn) {
    const seen = new Set();
    const out = [];
    for (const item of Array.isArray(items) ? items : []) {
      const key = String(keyFn(item) || '').trim();
      if (!key) { out.push(item); continue; }
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }
  function orgKey(row) {
    const core = String(row?.coreOrgId || row?.core_org_id || '').trim();
    if (core) return `core:${core}`;
    const local = String(row?.localOrgId || row?.local_org_id || row?.id || row?.organizationId || '').trim();
    return local ? `local:${local}` : '';
  }
  function dedupeOrganizations(items) {
    return dedupeBy(items, orgKey);
  }
  function systemPayload(req,slug){
    const integration = integrations.find(i=>i.slug===slug);
    if(!integration) return null;
    const states = store.getStates().filter(s=>s.slug===slug);
    const series = store.series(slug, 20);
    const rollups = dedupeOrganizations(store.orgRollups(slug, 200)).slice(0, 50);
    const coverage = store.metricCoverage(slug, {windowMs:Number(env.CONTROL_CENTER_COVERAGE_WINDOW_MS||86400000)});
    const actionState = {
      action: typeof req.query.action === 'string' ? req.query.action.slice(0, 80) : '',
      status: typeof req.query.status === 'string' ? req.query.status.slice(0, 20) : '',
      message: typeof req.query.message === 'string' ? req.query.message.slice(0, 300) : '',
    };
    const options = { actions: integration.actions || [], actionState, idempotencyKey: randomUUID() };
    return {integration,states,series,rollups,coverage,options};
  }
  function linkageSummary(product, rollups) {
    const rows = Array.isArray(product?.runtime?.organizations) ? product.runtime.organizations : [];
    const seen = new Set();
    let linked = 0;
    let unlinked = 0;
    for (const row of rows) {
      const local = String(row?.localOrgId || row?.id || row?.organizationId || '').trim();
      const core = String(row?.coreOrgId || '').trim();
      const key = core ? `core:${core}` : (local ? `local:${local}` : '');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (core) linked++; else if (local) unlinked++;
    }
    if (!rows.length) {
      for (const row of Array.isArray(rollups) ? rollups : []) {
        const local = String(row?.local_org_id || '').trim();
        if (!local || seen.has(`local:${local}`)) continue;
        seen.add(`local:${local}`);
        unlinked++;
      }
    }
    return { linked, unlinked, unique: linked + unlinked, source: rows.length ? 'runtime' : 'rollups' };
  }
  async function systemData(req,slug){
    const parts=systemPayload(req,slug);
    if(!parts) return null;
    try {
      const data=await core(req,'/overview?section=products');
      let registry=null; try { registry = await core(req,'/registry'); } catch {}
      const reg = (registry?.products||[]).find(p=>p.slug===slug);
      const base = (data.products||[]).find(p=>p.slug===slug) || {slug,name:reg?.name||slug,category:reg?.category||'Sistema',catalogStatus:reg?.catalogStatus||'unknown',ssoStatus:reg?.ssoStatus||'unknown',activeSubscriptions:null,subscriptions:null};
      const product = withRuntime([{...base, ...(reg||{})}]).find(p=>p.slug===slug);
      if (product?.runtime?.organizations) product.runtime.organizations = dedupeOrganizations(product.runtime.organizations);
      const linkage = linkageSummary(product, parts.rollups);
      return {data:{product,...parts,...parts.options,linkage,operator:data.operator,generatedAt:data.generatedAt,mode:data.mode},coreDown:false};
    } catch {
      const product = {slug,name:parts.integration.slug,category:'Sistema',catalogStatus:'unknown',ssoStatus:'unknown',activeSubscriptions:null,runtime:store.getRuntime(slug),integration:parts.integration};
      if (product?.runtime?.organizations) product.runtime.organizations = dedupeOrganizations(product.runtime.organizations);
      const linkage = linkageSummary(product, parts.rollups);
      return {data:{product,...parts,...parts.options,linkage,operator:req.amg?.name||'Operador',generatedAt:new Date().toISOString(),mode:'degraded'},coreDown:true};
    }
  }
  function uiAuth(req){
    return {csrf:csrfToken(cookie(req,config.sessionCookie),config.clientSecret),coreUrl:config.coreUrl};
  }

  app.get('/api/control-center/ui/dashboard',async(req,res)=>{
    try {
      const {data,view}=await dashboardPayload(req);
      res.json({...data,ui:{...view,...uiAuth(req)}});
    } catch(err) { jsonFailure(res,err); }
  });
  app.get('/api/control-center/ui/systems/:slug',async(req,res)=>{
    const result=await systemData(req,req.params.slug);
    if(!result) return res.status(404).json({error:'not-found',message:'El sistema no está registrado en el Control Center.'});
    res.json({...result.data,ui:{slug:req.params.slug,...uiAuth(req),coreDown:result.coreDown}});
  });
  app.get('/ui/dashboard',(req,res)=>{
    if(!uiIndex) { const view=dashboardParams(req); return res.redirect(302,'/dashboard?'+new URLSearchParams(view).toString()); }
    const view=dashboardParams(req);
    res.type('html').send(renderReactShell(uiIndex,{page:'dashboard',section:view.section,...uiAuth(req)}));
  });
  app.get('/ui/systems/:slug',(req,res)=>{
    const slug=req.params.slug;
    if(!integrations.some(i=>i.slug===slug)) return res.status(404).type('html').send(renderError('Sistema no encontrado','El sistema no está registrado en el Control Center.'));
    if(!uiIndex) return res.redirect(302,'/systems/'+encodeURIComponent(slug));
    res.type('html').send(renderReactShell(uiIndex,{page:'system',slug,...uiAuth(req)}));
  });

  app.get('/dashboard',async(req,res)=>{
    try {
      const {data,view}=await dashboardPayload(req);
      res.type('html').send(renderDashboard(data,{...view,...uiAuth(req)}));
    } catch(err) { failure(res,err); }
  });

  app.get('/systems/:slug',async(req,res)=>{
    const result=await systemData(req,req.params.slug);
    if(!result) return res.status(404).type('html').send(renderError('Sistema no encontrado','El sistema no está registrado en el Control Center.'));
    const {product,states,series,rollups,coverage,actions,actionState,idempotencyKey,operator,generatedAt,mode}=result.data;
    res.status(200).type('html').send(renderSystem({product,states,series,rollups,coverage,actions,actionState,idempotencyKey,operator,generatedAt,mode,...uiAuth(req)}));
  });

  app.post('/api/control-center/v2/actions/:actionId',async(req,res)=>{
    const validRequest = req.get('origin') === appOrigin &&
      equal(req.body?.csrf, csrfToken(cookie(req,config.sessionCookie),config.clientSecret));
    if (!validRequest) return commandDenied(req, res);
    const target = String(req.body?.target || '');
    const asForm = String(req.body?.format || '') === 'form';
    const actor = {
      userId: req.amg?.userId || '',
      organizationId: req.amg?.organizationId || '',
      role: req.amg?.role || 'member',
      platformAdmin: req.amg?.platformAdmin === true,
      name: req.amg?.name || '',
    };
    try {
      const result = await commands.execute({ actionId: req.params.actionId, target, body: req.body, headers: req.headers, actor });
      if (asForm) return commandRedirect(res, target, result.actionId, result.status, result.message);
      return res.json(result);
    } catch (err) {
      const code = err instanceof CommandError ? err.code : 'internal-error';
      const status = err instanceof CommandError ? err.status : 503;
      const message = err instanceof CommandError ? err.message : 'No fue posible ejecutar la acción.';
      if (asForm) return commandRedirect(res, target, req.params.actionId, 'error', message);
      return res.status(status).json({ error: code, message });
    }
  });


  app.post('/systems/:slug/refresh',async(req,res)=>{
    if(req.get('origin')!==appOrigin || !equal(req.body?.csrf,csrfToken(cookie(req,config.sessionCookie),config.clientSecret))) return res.status(403).type('html').send(renderError('Solicitud no autorizada','Recarga desde el panel.'));
    const slug=req.params.slug; if(!integrations.some(i=>i.slug===slug)) return res.status(404).type('html').send(renderError('Sistema no encontrado','El sistema no está registrado.'));
    const actor={actorUserId:req.amg?.userId,actorName:req.amg?.name,action:'collector.refresh',target:slug};
    store.audit({...actor,status:'requested'});
    void store.probeOne(slug)
      .then(out=>store.audit({...actor,status:out?.status==='failed'?'error':'ok',detail:{status:out?.status||'skipped',reason:out?.reason||null}}))
      .catch(e=>store.audit({...actor,status:'error',detail:{message:String(e?.message||e)}}));
    res.redirect(303,'/systems/'+encodeURIComponent(slug));
  });

  app.use((_req,res)=>res.status(404).type('html').send(renderError('Página no encontrada','Regresa al panel de administración.')));
  app.use((_err,_req,res,_next)=>res.status(400).type('html').send(renderError('Solicitud inválida','Vuelve al panel e inténtalo de nuevo.')));
  app._controlCenterStore = store;
  app.startCollector = () => {
    const mode=String(env.CONTROL_CENTER_COLLECTOR_MODE||'embedded').toLowerCase();
    if(mode==='embedded' && String(env.NODE_ENV||'').toLowerCase()!=='test') {
      store.prune();
      store.collector.start();
      const pruneMs = Math.max(300000, Number(env.CONTROL_CENTER_PRUNE_MS || 3600000));
      const pruneTimer = setInterval(() => { try { store.prune(); } catch {} }, pruneMs);
      pruneTimer.unref?.();
      app._controlCenterPruneTimer = pruneTimer;
    }
    return store.collector;
  };
  app.stopCollector = () => { try { store.collector.stop(); } catch {} try { if (app._controlCenterPruneTimer) clearInterval(app._controlCenterPruneTimer); } catch {} };
  app.stopCollector = () => { try { store.collector.stop(); } catch {} };
  return app;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const port=Number(process.env.PORT||3110);
  const app = createControlCenter();
  app.startCollector();
  app.listen(port,'127.0.0.1',()=>console.log('AMG Control Center escuchando en '+port));
}










