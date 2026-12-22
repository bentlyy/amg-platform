import assert from "node:assert/strict";
const base = new URL(process.argv[2] || "http://localhost:3001");
const canonicalOrigin = "https://portafolio.amgdeveloper.cl";
const paths = ["/","/proyectos/amg-suite","/proyectos/vitaria","/proyectos/agrobot-alert","/proyectos/tallerpro","/proyectos/transporte","/proyectos/transportes-don-alfonso"];
const fetchPath = (path) => fetch(new URL(path,base), {redirect:"manual",signal:AbortSignal.timeout(20000)});
const check = (name,fn) => Promise.resolve().then(fn).then(()=>console.log("OK",name)).catch(e=>{console.error("FAIL",name,e.message);process.exitCode=1;});
const attr=(tag,name)=>tag.match(new RegExp('(?:^|\\s)'+name+'=["\\\']([^"\\\']*)["\\\']','i'))?.[1];
const tags=(html,name)=>[...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(m=>m[0]);
const titles = new Set();
const bodies = new Map();
for (const path of paths) await check(path, async()=>{
  const r=await fetchPath(path);assert.equal(r.status,200);
  const html=await r.text();bodies.set(path,html);
  const title=html.match(/<title>(.*?)<\/title>/is)?.[1];assert.ok(title);assert.ok(!titles.has(title));titles.add(title);
  const canonical=tags(html,"link").filter(t=>attr(t,"rel")==="canonical");assert.equal(canonical.length,1);
  assert.equal(new URL(attr(canonical[0],"href")).href,canonicalOrigin+path);
  const metas=tags(html,"meta");
  const meta=(name,prop="name")=>attr(metas.find(t=>attr(t,prop)===name)||"","content");
  assert.ok(meta("description"));assert.match(meta("robots")||"",/\bindex\b/);assert.doesNotMatch(meta("robots")||"",/noindex/i);
  assert.equal(new URL(meta("og:url","property")).href,canonicalOrigin+path);assert.ok(meta("og:title","property"));
  const og=meta("og:image","property");assert.ok(og);
  const image=await fetchPath(new URL(og,canonicalOrigin).pathname);assert.equal(image.status,200);
  assert.equal((html.match(/<h1\b/gi)||[]).length,1);
  const schemas=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gis)];
  assert.ok(schemas.length);for(const s of schemas)JSON.parse(s[1]);
  assert.ok(!/noindex/i.test(r.headers.get("x-robots-tag")||""));
});
await check("sitemap: 7 URLs exactas, públicas y canónicas",async()=>{
  const r=await fetchPath("/sitemap.xml");assert.equal(r.status,200);const xml=await r.text();
  const locations=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
  assert.deepEqual(locations.sort(),paths.map(x=>canonicalOrigin+x).sort());
});
await check("robots.txt declara sitemap",async()=>{
  const r=await fetchPath("/robots.txt");assert.equal(r.status,200);assert.match(await r.text(),/Sitemap:\s*https:\/\/portafolio\.amgdeveloper\.cl\/sitemap\.xml/);
});
await check("enlaces rastreables de inicio a seis estudios",async()=>{
  const html=bodies.get("/");assert.ok(html);
  for(const path of paths.slice(1))assert.ok(tags(html,"a").some(t=>attr(t,"href")===path),path);
});
await check("404 estudio inexistente",async()=>{
  const r=await fetchPath("/proyectos/seo-no-existe");assert.equal(r.status,404);
});
for(const path of ["/hub","/hub/open/vitaria","/hub/open/taller","/hub/open/agrobot"]){
  await check("acceso sin sesión "+path,async()=>{
    const r=await fetchPath(path);assert.ok([302,303,307,308].includes(r.status));assert.match(r.headers.get("location")||"",/\/auth\/login\?returnTo=/);
    assert.match(r.headers.get("x-robots-tag")||"",/noindex/i);assert.match(r.headers.get("cache-control")||"",/no-store/i);
  });
}
await check("sesión anónima & no caché",async()=>{
  const r=await fetchPath("/api/session");assert.equal(r.status,200);assert.deepEqual(await r.json(),{signedIn:false});assert.match(r.headers.get("x-robots-tag")||"",/noindex/i);assert.match(r.headers.get("cache-control")||"",/no-store/i);
});
