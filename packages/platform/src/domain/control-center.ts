import { getCoreDb } from '../db/index.js';
import { findSsoClient, ensureSsoClient, setSsoClientStatus } from '../sso/registry.js';

export const CONTROL_CENTER = 'control-center';


function validOrigin(raw: string): string | undefined {
  try {
    const u = new URL(raw);
    if (u.username || u.password || u.pathname !== '/' || u.search || u.hash) return;
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost','127.0.0.1'].includes(u.hostname))) return;
    return u.origin;
  } catch { return; }
}

/** Internal client only, deliberately NOT a row in products or subscriptions. */
export function configureControlCenter(): void {
  const raw = process.env.AMG_CONTROL_CENTER_URL;
  const secret = process.env.AMG_CONTROL_CENTER_SECRET;
  if (!raw && !secret) {
    if (findSsoClient(CONTROL_CENTER)) setSsoClientStatus(CONTROL_CENTER,'disabled');
    return;
  }
  const origin = raw && validOrigin(raw);
  if (!origin || !secret || secret.length < 43 || /^(dev|test|change|example)/i.test(secret)) {
    throw new Error('Control Center requiere una URL HTTPS (o loopback local) y secreto exclusivo de al menos 43 caracteres.');
  }
  const existing = getCoreDb().sqlite.prepare('SELECT client_id FROM sso_clients WHERE secret = ? AND client_id <> ?').get(secret, CONTROL_CENTER);
  if (existing) throw new Error('El secreto de Control Center debe ser exclusivo.');
  ensureSsoClient(CONTROL_CENTER,{name:'AMG Control Center',redirectUris:[origin+'/auth/callback'],logoutRedirectUris:[origin+'/']});
  getCoreDb().sqlite.prepare("UPDATE sso_clients SET secret=?,status='active' WHERE client_id=?").run(secret,CONTROL_CENTER);
}

export function controlCenterOrigin(): string | undefined {
  const client = findSsoClient(CONTROL_CENTER);
  if (client?.status !== 'active') return;
  const callback = client.redirectUris[0];
  if (!callback) return;
  try { return validOrigin(new URL(callback).origin); } catch { return; }
}



