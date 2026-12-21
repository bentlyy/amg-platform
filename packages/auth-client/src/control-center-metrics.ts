import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyControlCenterRequest(req: { query: Record<string, unknown> }, slug: string, secret: string | undefined): boolean {
  if (!secret || secret.length < 32) return false;
  const { ts, nonce, sig } = req.query;
  if (typeof ts !== 'string' || typeof nonce !== 'string' || typeof sig !== 'string') return false;
  if (!/^\d{10}$/.test(ts) || nonce.length > 40 || sig.length > 100) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(ts)) > 60) return false;
  const path = '/api/control-center/v1/summary';
  const payload = `${slug}.${ts}.${nonce}.${path}`;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
