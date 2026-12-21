import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { parseCommandRequestV2, actionCatalog, parseCommandResultV2 } from '../../../../packages/control-center-contract/src/index.mjs';
import { integrationKey, resolveSecret } from '../integrations.mjs';
import {
  acquireCommandLock,
  acknowledgeIncident,
  getCommandResult,
  recordCommandAudit,
  releaseCommandLock,
  saveCommandResult,
} from '../db/store.mjs';

const ROLE_RANK = Object.freeze({ member: 1, admin: 2, owner: 3 });
const LOCK_MS = 30000;
const ACTION_TIMEOUT_MS = 8000;
const MAX_ACTION_RESPONSE_BYTES = 64 * 1024;

export class CommandError extends Error {
  constructor(code, status, message) {
    super(message);
    this.name = 'CommandError';
    this.code = code;
    this.status = status;
  }
}

function atLeast(actual, required) {
  return (ROLE_RANK[String(actual)] || 0) >= (ROLE_RANK[required] || 0);
}

function confirmationPhrase(action, target) {
  return `CONFIRMAR ${action.id} ${target}`;
}

function header(headers, name) {
  const value = headers?.[name] ?? headers?.[name.toLowerCase()] ?? headers?.[name.toUpperCase()];
  return Array.isArray(value) ? value[0] : value;
}

function authorize({ actor, integration, action, target }) {
  if (!actor?.platformAdmin) throw new CommandError('admin-required', 403, 'Se requiere sesión de administrador de plataforma.');
  if (!integration?.enabled) throw new CommandError('integration-disabled', 409, 'La integración está deshabilitada.');
  if (!integration.capabilities?.includes('actions')) throw new CommandError('capability-denied', 403, 'La integración no habilita la capability actions.');
  if (!action) throw new CommandError('unknown-action', 404, 'Acción no permitida por el catálogo.');
  if (!integration.capabilities.includes(action.capability)) throw new CommandError('capability-denied', 403, 'Capability no disponible para esta acción.');
  if (action.targetScope === 'organization' && target !== actor.organizationId) {
    throw new CommandError('target-denied', 403, 'El objetivo debe ser la organización de la sesión.');
  }
  if (!atLeast(actor.role, action.requiredRole)) throw new CommandError('role-required', 403, `Se requiere rol ${action.requiredRole}.`);
  if (!['local','product'].includes(action.handler)) throw new CommandError('handler-not-enabled', 501, 'El manejador de acciones no está habilitado.');
  if (action.handler === 'product' && !integration?.origin) throw new CommandError('not-configured', 409, 'La integración no tiene origen configurado.');
}

function verifyStepUp({ headers, actor, action, target, env, nowMs }) {
  if (String(env.NODE_ENV || '') !== 'production' || action.risk !== 'write') return;
  if (String(env.CONTROL_CENTER_MFA_MODE || '') !== 'stepup') {
    throw new CommandError('mfa-required', 403, 'Se requiere verificación MFA externa antes de ejecutar comandos.');
  }
  const token = String(header(headers, 'x-amg-stepup') || '');
  const secret = String(env.CONTROL_CENTER_MFA_SECRET || '');
  if (!token || secret.length < 16) throw new CommandError('mfa-required', 403, 'Verificación MFA ausente o no configurada.');
  const [encoded, signature] = token.split('.');
  if (!encoded || !/^[a-f0-9]{64}$/.test(String(signature || ''))) {
    throw new CommandError('mfa-invalid', 403, 'Verificación MFA inválida.');
  }
  const expected = createHmac('sha256', secret).update(encoded).digest();
  const provided = Buffer.from(signature, 'hex');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    throw new CommandError('mfa-invalid', 403, 'Verificación MFA inválida.');
  }
  let payload;
  try { payload = Buffer.from(encoded, 'base64url').toString('utf8'); }
  catch { throw new CommandError('mfa-invalid', 403, 'Verificación MFA inválida.'); }
  const [userId, expiresAt, actionId, actionTarget] = payload.split('|');
  if (userId !== actor.userId || actionId !== action.id || actionTarget !== target || !(Number(expiresAt) > nowMs)) {
    throw new CommandError('mfa-invalid', 403, 'Verificación MFA no coincide con la operación.');
  }
}

function validateConfirmation({ request, action, target }) {
  if (!action.confirmation) return;
  if (String(request.confirm || '') !== confirmationPhrase(action, target)) {
    throw new CommandError('confirmation-required', 400, `Confirme escribiendo: ${confirmationPhrase(action, target)}`);
  }
}

function parseRequest({ actionId, target, body, headers }) {
  const request = parseCommandRequestV2({
    actionId,
    target,
    reason: body?.reason,
    confirm: body?.confirm,
    idempotencyKey: body?.idempotencyKey || header(headers, 'idempotency-key'),
    requestedAt: body?.requestedAt,
  });
  if (!request) throw new CommandError('invalid-request', 400, 'Solicitud de comando inválida.');
  return request;
}

function readResult(row) {
  try { return JSON.parse(row.result_json); }
  catch { return null; }
}

function canonicalBody(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return JSON.stringify(value ?? null);
  const out = {};
  for (const key of Object.keys(value).sort()) out[key] = value[key];
  return JSON.stringify(out);
}

function signedActionPath(slug, secret, path, body) {
  const ts = Math.floor(Date.now() / 1000).toString();
  const nonce = randomUUID().replace(/-/g, '').slice(0, 20);
  const bodySha256 = createHash('sha256').update(canonicalBody(body)).digest('hex');
  const sig = createHmac('sha256', secret).update(`${slug}.${ts}.${nonce}.${bodySha256}.${path}`).digest('base64url');
  return `${path}?ts=${encodeURIComponent(ts)}&nonce=${encodeURIComponent(nonce)}&bodySha256=${bodySha256}&sig=${encodeURIComponent(sig)}`;
}

async function readJsonLimited(response) {
  const text = await response.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_ACTION_RESPONSE_BYTES) throw new CommandError('invalid-product-response', 502, 'Respuesta del producto excede el límite.');
  try {
    const body = JSON.parse(text);
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

async function dispatchProductAction({ integration, action, request, actor, correlationId, env, fetcher }) {
  const origin = integration?.origin;
  if (!origin) throw new CommandError('not-configured', 409, 'La integración no tiene origen configurado.');
  const secret = resolveSecret(integration, env) || String(env.AMG_CONTROL_CENTER_METRICS_SECRET || '');
  if (secret.length < 32) throw new CommandError('not-configured', 503, 'Secreto de integración no configurado.');
  const basePath = String(integration.v2BasePath || '/api/control-center/v2');
  const actionPath = `${basePath}/actions/${encodeURIComponent(action.id)}`;
  const payload = {
    actionId: action.id,
    target: request.target,
    reason: request.reason || '',
    idempotencyKey: request.idempotencyKey,
    requestedAt: new Date().toISOString(),
    actor: { userId: actor.userId, role: actor.role, platformAdmin: actor.platformAdmin === true },
    correlationId,
  };
  const url = origin + signedActionPath(integration.slug, secret, actionPath, payload);
  let response;
  try {
    response = await fetcher(url, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'cache-control': 'no-store', 'x-correlation-id': correlationId },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(ACTION_TIMEOUT_MS),
      redirect: 'error',
    });
  } catch {
    throw new CommandError('product-unavailable', 503, 'No fue posible contactar el producto.');
  }
  const body = await readJsonLimited(response);
  const parsed = parseCommandResultV2(body);
  if (!response.ok || !parsed) {
    const message = typeof body?.message === 'string' ? body.message.slice(0, 300) : 'El producto rechazó la acción.';
    throw new CommandError('product-action-failed', response.status >= 400 && response.status < 600 ? response.status : 502, message);
  }
  if (parsed.actionId !== action.id || parsed.target !== request.target) {
    throw new CommandError('invalid-product-response', 502, 'Respuesta del producto no corresponde a la acción solicitada.');
  }
  return { ...parsed, data: parsed.data && typeof parsed.data === 'object' ? parsed.data : {} };
}

export function createCommandService({ store, env = process.env, integrations = [], fetcher = fetch }) {
  const db = store.db;
  const resolveIntegration = (slug) => integrations.find((i) => i.slug === slug) || null;

  function listActions(slug) {
    const integration = resolveIntegration(slug);
    return actionCatalog(integration);
  }

  async function execute({ actionId, target, body = {}, headers = {}, actor = null }) {
    const integration = resolveIntegration(String(target || ''));
    const action = actionCatalog(integration).find((a) => a.id === actionId) || null;
    const request = parseRequest({ actionId, target, body, headers });
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const correlationId = String(header(headers, 'x-correlation-id') || randomUUID()).slice(0, 120);
    const integrationRef = integrationKey(integration || { slug: target, installationId: 'unknown' });

    try {
      authorize({ actor, integration, action, target });
      validateConfirmation({ request, action, target });
      verifyStepUp({ headers, actor, action, target, env, nowMs });

      const previous = getCommandResult(db, actor.userId, request.idempotencyKey);
      if (previous) {
        if (previous.action_id !== action.id || previous.target !== integrationRef) {
          throw new CommandError('idempotency-conflict', 409, 'La clave de idempotencia ya fue usada para otra operación.');
        }
        const replayed = { ...(readResult(previous) || {}), status: 'replayed', replayedAt: now };
        recordCommandAudit(db, {
          created_at: now, actor_user_id: actor.userId, actor_name: actor.name || '',
          action: action.id, target: integrationRef, status: 'replayed',
          detail_json: JSON.stringify({ reason: request.reason, correlationId, idempotencyKey: request.idempotencyKey }),
        });
        return replayed;
      }

      const lockKey = `${action.id}:${integrationRef}`;
      const acquired = acquireCommandLock(db, {
        lock_key: lockKey, owner: correlationId, command_id: action.id,
        acquired_at: now, expires_at: new Date(nowMs + LOCK_MS).toISOString(), now,
      });
      if (!acquired) throw new CommandError('in-progress', 409, 'Ya existe una ejecución concurrente para esta acción.');

      try {
        let result;
        if (action.handler === 'product') {
          result = await dispatchProductAction({ integration, action, request, actor, correlationId, env, fetcher });
          result = {
            ...result,
            actionId: action.id,
            target,
            status: result.status === 'replayed' ? 'replayed' : 'ok',
            correlationId,
            idempotencyKey: request.idempotencyKey,
            message: result.message || 'Acción ejecutada por producto.',
            completedAt: result.completedAt || now,
          };
        } else if (action.id === 'collector.refresh') {
          const probed = await store.probeOne(integration.slug);
          result = {
            actionId: action.id, target, status: 'ok', correlationId,
            idempotencyKey: request.idempotencyKey, message: 'Recolección actualizada.',
            data: { status: probed?.status || 'unknown', checkedAt: probed?.checkedAt || null },
            completedAt: now,
          };
        } else if (action.id === 'incident.acknowledge') {
          const incident = acknowledgeIncident(db, {
            integration_key: integrationRef, at: now,
            actor_user_id: actor.userId, actor_name: actor.name || '', note: request.reason || '',
          });
          if (!incident) throw new CommandError('no-open-incident', 409, 'No hay un incidente abierto para acusar.');
          result = {
            actionId: action.id, target, status: 'ok', correlationId,
            idempotencyKey: request.idempotencyKey, message: 'Incidente local acusado.',
            data: { incidentId: incident.id, acknowledgedAt: incident.acknowledged_at },
            completedAt: now,
          };
        } else {
          throw new CommandError('unknown-action', 404, 'Acción no implementada por el manejador local.');
        }
        saveCommandResult(db, {
          actor_user_id: actor.userId, idempotency_key: request.idempotencyKey,
          action_id: action.id, target: integrationRef, status: 'ok',
          result_json: JSON.stringify(result), created_at: now,
        });
        recordCommandAudit(db, {
          created_at: now, actor_user_id: actor.userId, actor_name: actor.name || '',
          action: action.id, target: integrationRef, status: 'ok',
          detail_json: JSON.stringify({ reason: request.reason, correlationId, idempotencyKey: request.idempotencyKey, result }),
        });
        return result;
      } finally {
        releaseCommandLock(db, lockKey, correlationId);
      }
    } catch (err) {
      if (actor?.userId) {
        recordCommandAudit(db, {
          created_at: now, actor_user_id: actor.userId, actor_name: actor.name || '',
          action: actionId, target: integrationRef, status: 'error',
          detail_json: JSON.stringify({
            code: err instanceof CommandError ? err.code : 'internal-error',
            reason: request.reason, correlationId, idempotencyKey: request.idempotencyKey,
          }),
        });
      }
      throw err;
    }
  }

  return { execute, listActions };
}
