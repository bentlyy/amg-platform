import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { buildLoginUrl, exchangeCode, introspect, isSafeReturnTo, loadConfig, verifyIdentity, type AmgIdentity } from "@bentlyy/auth-client";

const STATE_COOKIE = "amg_oauth_state";

export function getAmgConfig() {
  const cfg = loadConfig(process.env, "portafolio");
  const browser = (process.env.CORE_PUBLIC_URL || cfg.coreUrl).replace(/\/+$/, "");
  const internal = (process.env.CORE_INTERNAL_URL || browser).replace(/\/+$/, "");
  return { ...cfg, coreUrl: browser, internalCoreUrl: internal };
}

function signState(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex").slice(0, 32);
}

export async function beginLogin(returnTo = "/") {
  const config = getAmgConfig();
  const dest = isSafeReturnTo(returnTo) ? returnTo : "/";
  const nonce = randomBytes(18).toString("base64url");
  const encoded = Buffer.from(dest, "utf8").toString("base64url");
  const payload = `${nonce}.${encoded}`;
  const state = `${payload}.${signState(payload, config.clientSecret)}`;
  const jar = await cookies();
  jar.set(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/", maxAge: 600 });
  redirect(buildLoginUrl(config, dest, state));
}

export async function completeLogin(code: string, state?: string) {
  const config = getAmgConfig();
  const jar = await cookies();
  const cookieState = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);
  if (!cookieState || !state || cookieState !== state) {
    return { ok: false as const, reason: "Estado de acceso inválido o vencido", status: 400 };
  }
  const [nonce, encoded, sig, ...rest] = state.split(".");
  const expected = signState(`${nonce}.${encoded}`, config.clientSecret);
  if (!nonce || !encoded || !sig || rest.length || sig.length !== expected.length ||
      !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { ok: false as const, reason: "Estado de acceso inválido", status: 400 };
  }
  const decoded = Buffer.from(encoded, "base64url").toString("utf8");
  const returnTo = isSafeReturnTo(decoded) ? decoded : "/hub";
  const coreFetch: typeof fetch = (input, init) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    return fetch(raw.replace(config.coreUrl, config.internalCoreUrl), { ...init, cache: "no-store" });
  };
  const exchanged = await exchangeCode(
    code,
    config,
    `${config.productUrl}${config.callbackPath}`,
    coreFetch,
  );
  if (!exchanged.ok) return { ok: false as const, reason: exchanged.reason, status: exchanged.status ?? 400 };
  jar.set(config.sessionCookie, exchanged.accessToken, {
    httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/",
    maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
  });
  return { ok: true as const, returnTo };
}

export async function getIdentity(): Promise<AmgIdentity | null> {
  const jar = await cookies();
  const token = jar.get(process.env.AMG_SESSION_COOKIE ?? "app_session")?.value;
  if (!token) return null;
  const config = getAmgConfig();
  const verified = verifyIdentity(token, config);
  if (!verified.ok) { return null; }
  if (config.introspect) {
    const active = await introspect(token, { ...config, coreUrl: config.internalCoreUrl }, (input, init) => fetch(input, { ...init, cache: "no-store" }));
    if (!active.ok || !active.active || !active.identity) { return null; }
    return active.identity;
  }
  return verified.identity;
}

export async function logout() {
  const config = getAmgConfig();
  const jar = await cookies();
  jar.delete(config.sessionCookie);
  const dest = `${config.productUrl}/`;
  redirect(
    `${config.coreUrl}/api/sso/logout?client_id=${encodeURIComponent(config.clientId)}&post_logout_redirect_uri=${encodeURIComponent(dest)}`,
  );
}
