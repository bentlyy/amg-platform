import { afterEach, expect, it, vi } from 'vitest';
import { platformConfig } from '../src/config.js';
import { setSessionCookie } from '../src/http/middleware.js';
import express from 'express';
import request from 'supertest';

afterEach(() => vi.restoreAllMocks());

it.each([
  ['https://auth.example.test', true],
  ['http://localhost:3108', false],
] as const)('cookie del Core demo con origen %s', async (coreUrl, secure) => {
  vi.spyOn(platformConfig, 'coreUrl', 'get').mockReturnValue(coreUrl);
  const app = express();
  app.get('/', (_req, res) => { setSessionCookie(res, 'test'); res.sendStatus(200); });
  const response = await request(app).get('/');
  const header = response.headers['set-cookie'][0];
  expect(/; Secure(?:;|$)/i.test(header)).toBe(secure);
  expect(header).toContain('HttpOnly');
  expect(header).toContain('SameSite=Lax');
});
