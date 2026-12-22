import type { Request, RequestHandler, Response } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { AmgErrorReason, AmgResolvedConfig } from './config.js';
import { exchangeCode, introspect, verifyIdentity, type AmgIdentity } from './identity.js';
import { buildLoginUrl, describeReason, isSafeReturnTo, redirectUriFor } from './login.js';
import { errorPage } from './page.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Identidad del usuario en ESTE producto, ya validada por el Core. */
      amg?: AmgIdentity;
    }
  }
}

const ROLE_RANK: Record<string, number> = { member: 1, admin: 2, owner: 3 };

export interface MountOptions {
  /** Rutas públicas del producto (health, /auth/*, webhooks). Sin sesión no entran. */
  publicPaths?: (string | RegExp)[];
  /** Páginas de error propias del producto, si el default no alcanza. */
  renderError?: (req: Request, res: Response, reason: AmgErrorReason) => void;
  /** Optional callback error view, e.g. CSP-compatible private dashboard. */
  renderCallbackError?: (req: Request, res: Response, status: number, message: string) => void;
  /** Nombre para los títulos de error. */
  productName?: string;
}

const PREFIX = '[amg]';

function matches(patterns: (string | RegExp)[], path: string): boolean {
  return patterns.some((p) => (typeof p === 'string' ? path === p || path.startsWith(`${p}/`) : p.test(path)));
}

function readCookie(req: Request, name: string): string | undefined {
  const raw = (req as Request & { cookies?: Record<string, string> }).cookies?.[name];
  if (typeof raw === 'string' && raw) return raw;
  // Respaldo para productos que no montan cookie-parser.
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) { try { return decodeURIComponent(rest.join('=')); } catch { return undefined; } }
  }
  return undefined;
}

function setSessionCookie(res: Response, config: AmgResolvedConfig, token: string): void {
  res.cookie?.(config.sessionCookie, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
  });
}

function clearSessionCookie(res: Response, config: AmgResolvedConfig): void {
  res.clearCookie?.(config.sessionCookie, { httpOnly:true, secure:config.isProd, sameSite:'lax', path:'/' });
}

function stateCookieName(config: AmgResolvedConfig): string {
  return `${config.sessionCookie}_oauth_state`;
}

function stateSignature(config: AmgResolvedConfig, payload: string): string {
  return createHmac('sha256', config.clientSecret).update(payload).digest('hex').slice(0, 32);
}

export function issueOAuthState(res: Response, config: AmgResolvedConfig, returnTo?: string): string {
  const dest = isSafeReturnTo(returnTo) && returnTo.length <= 200 ? returnTo : '/';
  const nonce = randomBytes(18).toString('base64url');
  const encoded = Buffer.from(dest, 'utf8').toString('base64url');
  const payload = `${nonce}.${encoded}`;
  const state = `${payload}.${stateSignature(config, payload)}`;
  res.cookie?.(stateCookieName(config), state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: 10 * 60 * 1000,
  });
  return state;
}

function validateOAuthState(
  req: Request,
  res: Response,
  config: AmgResolvedConfig,
  state?: string,
): string | null {
  const name = stateCookieName(config);
  const cookie = readCookie(req, name);
  res.clearCookie?.(name, { httpOnly:true, secure:config.isProd, sameSite:'lax', path:'/' });
  if (!cookie || !state || cookie.length !== state.length) return null;
  const received = Buffer.from(cookie);
  const expected = Buffer.from(state);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  const [nonce, encoded, signature, ...rest] = state.split('.');
  if (!nonce || !encoded || !signature || rest.length) return null;
  const expectedSignature = stateSignature(config, `${nonce}.${encoded}`);
  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSignature);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const returnTo = Buffer.from(encoded, 'base64url').toString('utf8');
  return isSafeReturnTo(returnTo) ? returnTo : null;
}

export function consumeOAuthState(req: Request, res: Response, config: AmgResolvedConfig, state?: string): string {
  return validateOAuthState(req, res, config, state) ?? '/';
}

function loginUrlFor(res: Response, config: AmgResolvedConfig, returnTo?: string): string {
  return buildLoginUrl(config, returnTo, issueOAuthState(res, config, returnTo));
}

/**
 * Monta la identidad de AMG en un producto.
 *
 * Qué hace, en orden:
 *  1. `GET /auth/callback` canjea el código del Core y abre la sesión local.
 *  2. `GET /auth/logout` cierra la sesión local.
 *  3. En el resto de las rutas, valida la cookie contra el secreto del producto
 *     y pone `req.amg` con user_id / organization_id / role.
 *  4. Si no hay sesión válida, redirige al login del Core y vuelve con
 *     `?return_to=` a donde el usuario estaba.
 *
 * Lo que NO hace, a propósito: no hay `users` ni contraseñas en el producto.
 * `tenant_id` en las tablas del producto = `req.amg!.organizationId`.
 */
export function mountAmgAuth(config: AmgResolvedConfig, options: MountOptions = {}): RequestHandler {
  const publicPaths = options.publicPaths ?? ['/health', '/auth', '/webhooks', '/favicon.ico'];

  /**
   * ¿Va una respuesta JSON o una redirección?
   *
   * Una API responde 401 con el loginUrl en el cuerpo; una pagina navega al
   * login. Lo decide el `Accept` y, sobre todo, que el camino sea de API: un
   * fetch del navegador manda un Accept comodin, que `accepts('html')` lo daria
   * por HTML, y el fetch se comeria un 302 con la pagina de login del Core en
   * lugar de un 401. Por eso `/api/` siempre es JSON.
   */
  const wantsJson = (req: Request): boolean => !req.accepts('html') || req.path.startsWith('/api/');

  const renderError =
    options.renderError ??
    ((req, res, reason) => {
      const loginUrl = loginUrlFor(res, config, req.originalUrl);
      if (wantsJson(req)) {
        res.status(401).json({ error: reason, message: describeReason(reason), loginUrl });
        return;
      }
      res
        .status(reason === 'sin-acceso' ? 403 : 401)
        .type('html')
        .send(
          errorPage({
            title: reason === 'sin-acceso' ? 'Sin acceso' : 'Iniciá sesión',
            message: describeReason(reason),
            loginUrl,
            productName: options.productName,
          }),
        );
    });

  const requireAuth: RequestHandler = (req, res, next) => {
    if (matches(publicPaths, req.path)) return next();
    if (req.amg) return next();

    const token = readCookie(req, config.sessionCookie);
    if (!token) {
      if (req.method === 'GET' && !wantsJson(req)) {
        return res.redirect(302, loginUrlFor(res, config, req.originalUrl));
      }
      return res.status(401).json({
        error: 'sin-sesion',
        message: 'Tu sesión expiró o no existe. Iniciá sesión para continuar.',
        loginUrl: loginUrlFor(res, config, req.originalUrl),
      });
    }

    const verified = verifyIdentity(token, config);
    if (!verified.ok) {
      // Token viejo (emitido antes de un cambio de secreto), de otro producto o
      // manipulado: no es un error del usuario, así que limpiamos la cookie y
      // lo mandamos al login otra vez.
      clearSessionCookie(res, config);
      if (req.method === 'GET' && !wantsJson(req)) {
        return res.redirect(302, loginUrlFor(res, config, req.originalUrl));
      }
      return res.status(401).json({
        error: verified.reason,
        message: describeReason(verified.reason),
        loginUrl: loginUrlFor(res, config, req.originalUrl),
      });
    }

    req.amg = verified.identity;
    // Re-validación opcional contra el Core (ABMG_SSO_INTROSPECT=1): si el Core
    // dice que la sesión central o la suscripción ya no están, se corta acá.
    if (config.introspect) {
      introspect(token, config)
        .then((result) => {
          if (result.ok && result.active && result.identity &&
              result.identity.userId === verified.identity.userId &&
              result.identity.organizationId === verified.identity.organizationId &&
              result.identity.sessionId === verified.identity.sessionId &&
              result.identity.product === config.clientId) {
            req.amg = result.identity;
            return next();
          }
          clearSessionCookie(res, config);
          if (result.ok && !result.active && req.method === 'GET' && !wantsJson(req)) {
            return res.redirect(302, loginUrlFor(res, config, req.originalUrl));
          }
          renderError(req, res, result.ok ? 'sin-acceso' : 'core-caido');
        })
        .catch(() => { clearSessionCookie(res, config); renderError(req, res, 'core-caido'); });
      return;
    }
    return next();
  };

  const callback: RequestHandler = (req, res) => {
    void (async () => {
      const code = typeof req.query.code === 'string' ? req.query.code : undefined;
      const state = typeof req.query.state === 'string' ? req.query.state : undefined;
      if (!code && options.renderCallbackError) return options.renderCallbackError(req,res,400,'Falta el código de inicio de sesión.');
      if (!code) return res.status(400).send(errorPage({ title: 'Falta el código', message: 'Volvé a iniciar sesión.', loginUrl: loginUrlFor(res, config, '/'), productName: options.productName }));

      const dest = validateOAuthState(req, res, config, state);
      if (dest === null && options.renderCallbackError) return options.renderCallbackError(req,res,400,'El inicio de sesión caducó o no es válido.');
      if (dest === null) return res.status(400).send(errorPage({ title: 'Acceso caducado o inválido', message: 'Inicia sesión nuevamente desde la aplicación.', loginUrl: loginUrlFor(res, config, '/'), productName: options.productName }));
      const exchanged = await exchangeCode(code, config, redirectUriFor(config));
      if (!exchanged.ok) {
        if (options.renderCallbackError) {
          const wait = exchanged.retryAfterSeconds ? ' Espera '+exchanged.retryAfterSeconds+' segundos antes de intentar nuevamente.' : '';
          return options.renderCallbackError(req,res,exchanged.status ?? 503,exchanged.reason+wait);
        }
        // Un límite de solicitudes (429) o un Core momentáneamente caído no son un
        // callejón sin salida: el código ya se gastó, así que el reintento tiene que
        // volver a arrancar el authorize completo, no repetir este callback.
        const transitorio = exchanged.status === 429 || exchanged.status === 503;
        return res.status(exchanged.status ?? 400).send(
          errorPage({
            title: 'No pudimos iniciar sesión',
            message: exchanged.reason,
            retryUrl: transitorio ? loginUrlFor(res, config, dest) : undefined,
            retryAfterSeconds: exchanged.retryAfterSeconds,
            productName: options.productName,
          }),
        );
      }
      setSessionCookie(res, config, exchanged.accessToken);
      return res.redirect(302, dest);
    })();
  };

  const logout: RequestHandler = (_req, res) => {
    clearSessionCookie(res, config);
    // RP-initiated logout: se identifica el cliente y se propone volver a su
    // propio origen. El Core solo lo acepta si ese destino esta registrado en
    // los logout_redirect_uris del cliente; si no, usa el destino por defecto.
    const dest = `${config.productUrl}/`;
    res.redirect(
      302,
      `${config.coreUrl}/api/sso/logout?client_id=${encodeURIComponent(config.clientId)}&post_logout_redirect_uri=${encodeURIComponent(dest)}`,
    );
  };

  // El callback y el logout se resuelven acá mismo, antes del guard: si no,
  // el guard los mandaría al login y nunca funcionarían.
  return (req, res, next) => {
    if (req.path === config.callbackPath) return callback(req, res, next);
    if (req.path === '/auth/logout') return logout(req, res, next);
    return requireAuth(req, res, next);
  };
}

/** Atajo para el patrón común: el producto pide la identidad y la usa. */
export function identity(req: Request): AmgIdentity {
  if (!req.amg) throw new Error('identity() se llamó en una ruta sin mountAmgAuth()');
  return req.amg;
}

/** Para rutas que necesitan como mínimo un rol. */
export function requireRole(minimum: 'member' | 'admin' | 'owner'): RequestHandler {
  return (req, res, next) => {
    if (!req.amg) {
      return res.status(401).json({
        error: 'sin-sesion',
        message: 'Necesitás iniciar sesión para continuar.',
        loginUrl: undefined,
      });
    }
    if ((ROLE_RANK[req.amg.role] ?? 0) < ROLE_RANK[minimum]) {
      return res.status(403).json({ error: 'rol-insuficiente', necesario: minimum, actual: req.amg.role });
    }
    return next();
  };
}
