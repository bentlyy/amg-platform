// Smoke test de acceso: Node >= 20, después de desplegar. El primer SSO puede crear la cuenta local. No muestra claves,
// cookies, URLs con códigos ni respuestas con datos personales.
const adminMode = process.argv.includes("--admin");
const core = "https://auth.amgdeveloper.cl";
const portfolio = "https://portafolio.amgdeveloper.cl";
const center = "https://admin.amgdeveloper.cl";
const apps = [
  ["vitaria", "https://demo-vitaria.amgdeveloper.cl", "/api/auth/inicio"],
  ["taller", "https://demo-taller.amgdeveloper.cl", "/api/auth/inicio"],
  ["agrobot", "https://agrobot.amgdeveloper.cl", "/api/auth/me"],
  ...["citas","espacios","solicitudes","inventario","cotizaciones","crm","activos","checklists","pagos"].map(id => [id, `https://demo-${id}.amgdeveloper.cl`, "/api/me"]),
];
const origins = new Set([core, portfolio, center, ...apps.map(a => a[1])]);
const email = process.env.AMG_TEST_EMAIL;
const password = process.env.AMG_TEST_PASSWORD;
if (!email || !password) {
  console.error("Define AMG_TEST_EMAIL y AMG_TEST_PASSWORD para una cuenta demo dedicada a la prueba.");
  process.exit(2);
}
const jar = new Map();
let failed = 0;
function check(condition, description) {
  if (!condition) { failed++; console.error("FAIL " + description); }
  else console.log("OK   " + description);
  return condition;
}
async function request(input, options = {}) {
  const url = new URL(input);
  if (!origins.has(url.origin)) throw new Error("Destino no autorizado");
  const cookies = jar.get(url.origin) || new Map();
  const res = await fetch(url, {
    ...options, redirect: "manual", signal: AbortSignal.timeout(30000),
    headers: { accept: "text/html", ...(cookies.size ? { cookie: [...cookies].map(([k,v]) => k + "=" + v).join("; ") } : {}), ...options.headers },
  });
  for (const value of res.headers.getSetCookie()) {
    const [pair,...attributes] = value.split(";");
    const i = pair.indexOf("=");
    if (i < 1) continue;
    const name = pair.slice(0,i).trim(), contents = pair.slice(i+1);
    const dead = attributes.some(a => /^\s*max-age=0\s*$/i.test(a) || (/^\s*expires=/i.test(a) && Date.parse(a.trim().slice(8)) <= Date.now()));
    if (dead || !contents) cookies.delete(name); else cookies.set(name, contents);
  }
  jar.set(url.origin, cookies);
  return res;
}
async function follow(input) {
  let url = input;
  for (let i=0;i<12;i++) {
    const res = await request(url);
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      url = new URL(location,url).toString();
    } else return res;
  }
  throw new Error("Demasiadas redirecciones");
}
async function json(input) {
  const res = await request(input,{headers:{accept:"application/json"}});
  const body = await res.json().catch(() => null);
  return {status:res.status, body};
}
async function signedIn(expected) {
  const session = await json(portfolio + "/api/session");
  return check(session.status === 200 && session.body?.signedIn === expected, "Portafolio: sesión " + (expected ? "activa" : "cerrada"));
}
let centralLoggedIn = false;
try {
  await signedIn(false);
  const protectedHub = await request(portfolio + "/hub");
  check([302,303,307,308].includes(protectedHub.status), "Workspace protegido sin sesión");
  await protectedHub.body?.cancel();
  const login = await request(core + "/api/auth/login", {method:"POST",headers:{accept:"application/json","content-type":"application/json"},body:JSON.stringify({email,password})});
  centralLoggedIn = login.ok;
  await login.body?.cancel();
  if (!check(centralLoggedIn, "Login central")) throw new Error("No se pudo iniciar sesión");
  if (adminMode) {
    const dashboard = await follow(center + "/dashboard");
    const dashboardHtml = await dashboard.text();
    const csrf = dashboardHtml.match(/name="csrf" value="([a-f0-9]+)"/)?.[1];
    const noLegacyLaunch = !dashboardHtml.includes('/launch/') && !dashboardHtml.includes('Abrir panel');
    if (!check(dashboard.ok && Boolean(csrf), "Control Center: sesión operadora (si Cloudflare Access exige MFA, realizar manualmente)")) throw Error("Control Center no disponible");
    check(noLegacyLaunch, "Control Center: sin puente launch legacy en UI");
    for (const [id, origin] of apps) {
      try {
        const launch = await request(center + "/launch/" + id, {method:"POST", headers:{origin:center,"content-type":"application/x-www-form-urlencoded"}, body:"csrf=" + csrf});
        check(launch.status === 404, id + ": puente launch retirado");
        await launch.body?.cancel();
        const adminEntry = await request(origin + "/auth/admin", {headers:{accept:"text/html"}});
        check([401,403,404].includes(adminEntry.status), id + ": /auth/admin retirado");
        await adminEntry.body?.cancel();
        if (id !== "vitaria") {
          const superAdmin = await request(origin + "/super-admin", {headers:{accept:"text/html"}});
          check([401,403,404].includes(superAdmin.status), id + ": /super-admin retirado");
          await superAdmin.body?.cancel();
        }
      } catch { check(false, id + ": no se pudo comprobar retiro admin"); }
    }
  } else {
  const hub=await follow(portfolio+"/hub");
  check(hub.ok && new URL(hub.url).pathname==="/hub","Acceso autenticado a Workspace");
  await hub.body?.cancel();
  await signedIn(true);
  const home=await follow(portfolio+"/");
  check(home.ok && (await home.text()).includes('href="/hub"'),"Portada contiene enlace al Workspace (texto dinámico: check-demo-browser.py)");
  for (const [id, origin, endpoint] of apps) {
    try {
      const opened = await follow(portfolio + "/hub/open/" + id);
      const reached = opened.ok && new URL(opened.url).origin === origin;
      await opened.body?.cancel();
      const me = await json(origin + endpoint);
      const authenticated = me.status === 200 && Boolean(
        id === "agrobot" ? me.body?.authenticated : ["taller","vitaria"].includes(id) ? me.body?.usuario && me.body?.organizacion : me.body?.product === id && me.body?.organization?.id
      );
      check(reached && authenticated, id + ": callback y API de identidad");
    } catch { check(false, id + ": no completó el flujo SSO"); }
  }
  }
  // Cierre directo de la sesión central: las cookies de los productos y del
  // portafolio quedan intactas en el jar para comprobar que ya no sirven.
  const logout = await request(core + "/api/auth/logout", {method:"POST",headers:{accept:"application/json"}});
  check(logout.ok,"Cierre central");
  await logout.body?.cancel();
  centralLoggedIn = !logout.ok;
  if(adminMode) { const cc=await request(center+"/dashboard");check([302,303,307,308,401,403].includes(cc.status),"Control Center: sesión revocada");await cc.body?.cancel(); } else await signedIn(false);
  for (const [id,origin,endpoint] of apps) {
    try {
      if(adminMode) {
        const res=await request(origin+"/",{headers:{accept:"text/html"}});
        check([302,303,307,308,401,403].includes(res.status), id + ": sesión revocada");
        await res.body?.cancel();
      } else {
        const me = await json(origin+endpoint); check(me.status === 401 || me.status === 403, id + ": sesión revocada");
      }
    } catch { check(false,id + ": no se pudo comprobar revocación"); }
  }
} catch { check(false, "No se completó la prueba general; revisar acceso, Cloudflare y logs de contenedores"); }
finally {
  if (centralLoggedIn) {
    try { const res = await request(core + "/api/auth/logout", {method:"POST"}); await res.body?.cancel(); } catch {}
  }
}
console.log(failed ? `Resultado: ${failed} comprobaciones fallaron` : "Resultado: todas las comprobaciones superadas");
process.exitCode = failed ? 1 : 0;
