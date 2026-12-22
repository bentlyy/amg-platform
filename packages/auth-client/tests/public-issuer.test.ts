import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { verifyIdentity } from '../src/identity.js';
import { loadConfig } from '../src/config.js';

const ISSUER = 'https://auth.amgdeveloper.cl';
const products = ['taller','agrobot','citas','espacios','solicitudes','inventario','cotizaciones','crm','activos','checklists','pagos'];
describe('emisor SSO de las demostraciones públicas', () => {
  it.each(products)('%s acepta el emisor público y no localhost ni otro producto', (id) => {
    const secret = 'test-secret-for-' + id;
    const config = loadConfig({ CORE_URL: ISSUER, APP_URL: `https://${id === 'agrobot' ? id : 'demo-'+id}.amgdeveloper.cl`, AMG_SSO_CLIENT_ID: id, AMG_SSO_CLIENT_SECRET: secret });
    const claims = { org_id: 'test-org', org_slug: 'demo', product: id, role: 'member', scope: 'product:access', sid: 'test-session' };
    const sign = (issuer: string, audience: string, key = secret) => jwt.sign(claims, key, { issuer, audience, subject: 'test-user', expiresIn: 300 });
    expect(verifyIdentity(sign(ISSUER,id), config).ok).toBe(true);
    expect(verifyIdentity(sign(ISSUER,id), {...config, coreUrl:'http://localhost:3108'}).ok).toBe(false);
    expect(verifyIdentity(sign('http://localhost:3108',id), config).ok).toBe(false);
    expect(verifyIdentity(sign(ISSUER,'otro-producto'), config).ok).toBe(false);
    expect(verifyIdentity(sign(ISSUER,id,'test-wrong-secret'), config).ok).toBe(false);
  });
});
