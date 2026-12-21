import { getCoreDb } from '../db/index.js';
import { tokenFingerprint } from '../security/tokens.js';
import { roleIn } from './memberships.js';
import { recordAudit } from './audit.js';

export function hasPlatformAdmin(userId: string, organizationId: string): boolean {
  return Boolean(getCoreDb().sqlite.prepare(
    'SELECT 1 FROM platform_admins WHERE user_id = ? AND organization_id = ?'
  ).get(userId, organizationId)) && roleIn(userId, organizationId) === 'owner';
}

/** A product's HS256 secret never suffices to create a platform-admin token.
 * Only a token actually issued by Core after a real central login is recorded.
 * Neither the raw token nor a reusable credential is persisted here. */
export function registerPlatformAdminToken(token: string, userId: string, organizationId: string, expiresAt: number): void {
  const s = getCoreDb().sqlite;
  s.prepare('DELETE FROM platform_admin_tokens WHERE expires_at <= ?').run(Math.floor(Date.now()/1000));
  s.prepare('INSERT INTO platform_admin_tokens (token_hash,user_id,organization_id,expires_at,scope_version) VALUES (?,?,?,?,2)')
    .run(tokenFingerprint(token), userId, organizationId, expiresAt);
}

export function isIssuedPlatformAdminToken(token: string, userId: string, organizationId: string): boolean {
  return Boolean(getCoreDb().sqlite.prepare(
    'SELECT 1 FROM platform_admin_tokens WHERE token_hash = ? AND user_id = ? AND organization_id = ? AND expires_at > ? AND scope_version = 2'
  ).get(tokenFingerprint(token), userId, organizationId, Math.floor(Date.now()/1000)));
}
export function grantPlatformAdmin(userId: string, organizationId: string): void {
  if (roleIn(userId, organizationId) !== 'owner') throw new Error('La cuenta operadora debe ser owner de su propia organización.');
  getCoreDb().sqlite.prepare('INSERT INTO platform_admins (user_id,organization_id,granted_at) VALUES (?,?,?)')
    .run(userId, organizationId, new Date().toISOString());
  recordAudit({ actorUserId: userId, organizationId, action: 'platform_admin.granted' });
}
export function revokePlatformAdmin(userId: string): void {
  getCoreDb().sqlite.prepare('DELETE FROM platform_admins WHERE user_id = ?').run(userId);
  getCoreDb().sqlite.prepare('DELETE FROM platform_admin_tokens WHERE user_id = ?').run(userId);
  recordAudit({ actorUserId: userId, action: 'platform_admin.revoked' });
}

