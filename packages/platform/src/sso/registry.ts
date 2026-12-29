import { eq } from 'drizzle-orm';
import { getCoreDb, createId } from '../db/index.js';
import { schema } from '../db/schema.js';
import { deriveClientSecret } from '../security/tokens.js';
import { findProductBySlug, type Product } from '../domain/products.js';
import { platformConfig } from '../config.js';

export type SsoClient = typeof schema.ssoClients.$inferSelect;

export interface SsoClientInfo {
  clientId: string;
  name: string;
  secret: string;
  redirectUris: string[];
  /** Destinos permitidos tras cerrar la sesion central (RP-initiated logout). */
  logoutRedirectUris: string[];
  status: string;
  product?: Product;
}

function parseList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toClientInfo(row: SsoClient, product?: Product): SsoClientInfo {
  return {
    clientId: row.client_id,
    name: row.name,
    secret: row.secret,
    redirectUris: parseList(row.redirect_uris),
    logoutRedirectUris: parseList(row.logout_redirect_uris),
    status: row.status,
    product,
  };
}

/**
 * Deriva los destinos de logout desde los redirect_uri: el origen de cada app.
 * Asi el alta y el seed dejan `logout_redirect_uris` poblado sin tocar cada
 * llamada, y el Core solo acepta volver a dominios que ya conoce.
 */
function deriveLogoutRedirectUris(redirectUris: string[]): string[] {
  const out: string[] = [];
  for (const uri of redirectUris) {
    try {
      const origin = `${new URL(uri).origin}/`;
      if (!out.includes(origin)) out.push(origin);
    } catch {
      // URI invalida: se ignora, no puede convertirse en destino de logout.
    }
  }
  return out;
}

export function findSsoClient(clientId: string): SsoClientInfo | undefined {
  const row = getCoreDb().db.select().from(schema.ssoClients).where(eq(schema.ssoClients.client_id, clientId)).get();
  if (!row) return undefined;
  return toClientInfo(row, findProductBySlug(clientId));
}

/**
 * Alta (o repair) del cliente SSO de un producto.
 *
 * El secreto se deriva con HKDF del root de la plataforma: no está en el repo,
 * no está en el .env del producto hasta que ops lo imprime, y es DISTINTO por
 * producto. Esa última parte es la que importa: si se filtra el secreto de
 * inventario, el atacante no puede firmar un token de cotizaciones.
 */
export function ensureSsoClient(
  productSlug: string,
  options: { name?: string; redirectUris?: string[]; logoutRedirectUris?: string[] } = {},
): SsoClientInfo {
  const { db } = getCoreDb();
  const product = findProductBySlug(productSlug);
  const now = new Date().toISOString();
  const name = options.name ?? product?.name ?? productSlug;
  const redirectUris = options.redirectUris ?? (product?.app_url ? [`${product.app_url}/auth/callback`] : []);
  const logoutRedirectUris = options.logoutRedirectUris ?? deriveLogoutRedirectUris(redirectUris);

  const existing = db.select().from(schema.ssoClients).where(eq(schema.ssoClients.client_id, productSlug)).get();
  if (existing) {
    const updated = db
      .update(schema.ssoClients)
      .set({
        name,
        redirect_uris: JSON.stringify(redirectUris),
        logout_redirect_uris: JSON.stringify(logoutRedirectUris),
        updated_at: now,
      })
      .where(eq(schema.ssoClients.id, existing.id))
      .returning()
      .get();
    return toClientInfo(updated, product);
  }

  const created = db
    .insert(schema.ssoClients)
    .values({
      id: createId('cli'),
      client_id: productSlug,
      name,
      secret: deriveClientSecret(productSlug),
      redirect_uris: JSON.stringify(redirectUris),
      logout_redirect_uris: JSON.stringify(logoutRedirectUris),
      status: 'active',
      created_at: now,
      updated_at: now,
    })
    .returning()
    .get();
  return toClientInfo(created, product);
}

export function rotateSsoClientSecret(productSlug: string): SsoClientInfo {
  const { db } = getCoreDb();
  const existing = db.select().from(schema.ssoClients).where(eq(schema.ssoClients.client_id, productSlug)).get();
  if (!existing) return ensureSsoClient(productSlug);
  const updated = db
    .update(schema.ssoClients)
    .set({ secret: deriveClientSecret(`${productSlug}:${Date.now()}`), updated_at: new Date().toISOString() })
    .where(eq(schema.ssoClients.id, existing.id))
    .returning()
    .get();
  return toClientInfo(updated);
}

export function setSsoClientStatus(clientId: string, status: 'active' | 'disabled'): void {
  getCoreDb()
    .db.update(schema.ssoClients)
    .set({ status, updated_at: new Date().toISOString() })
    .where(eq(schema.ssoClients.client_id, clientId))
    .run();
}

export function listSsoClients(): SsoClientInfo[] {
  return getCoreDb()
    .db.select()
    .from(schema.ssoClients)
    .all()
    .map((row) => toClientInfo(row, findProductBySlug(row.client_id)));
}

/**
 * ¿Este redirect_uri está permitido para este cliente?
 *
 * Comparación EXACTA de string, nunca prefijo ni comodín. Un `startsWith` acá es
 * un open redirect con ankle: `https://inventario.amgdeveloper.cl.evil.com`.
 */
export function isRedirectUriAllowed(client: SsoClientInfo, redirectUri: string): boolean {
  if (!redirectUri) return false;
  if (client.redirectUris.includes(redirectUri)) return true;
  // Callbacks de desarrollo (localhost). La lista viene de
  // CORE_SSO_LOCAL_CALLBACKS y `config` la vacía en producción, así que acá no
  // hay una puerta trasera que se pueda abrir con una variable de entorno.
  return platformConfig.ssoLocalCallbacks.includes(redirectUri);
}

/** Resuelve el redirect_uri por defecto del producto, si lo tiene configurado. */
export function defaultRedirectUri(client: SsoClientInfo): string | undefined {
  return client.redirectUris[0];
}

/** Normaliza para comparar sin que un `/` final abra o cierre una puerta. */
function normalizeUri(uri: string): string {
  try {
    const url = new URL(uri);
    return `${url.origin}${url.pathname}${url.search}`.replace(/\/+$/, '');
  } catch {
    return uri.replace(/\/+$/, '');
  }
}

/**
 * ¿El Core puede volver a este destino tras cerrar la sesion de este cliente?
 *
 * Igual que con el login, la comparacion es por lista exacta: un
 * `post_logout_redirect_uri` que no este registrado no se usa jamas.
 */
export function isLogoutRedirectUriAllowed(client: SsoClientInfo, uri: string): boolean {
  if (!uri) return false;
  const target = normalizeUri(uri);
  return client.logoutRedirectUris.some((allowed) => normalizeUri(allowed) === target);
}

/** Primer destino de logout registrado para el cliente. */
export function defaultLogoutRedirectUri(client: SsoClientInfo): string | undefined {
  return client.logoutRedirectUris[0];
}
