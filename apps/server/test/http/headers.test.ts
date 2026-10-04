import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, registerUser, type TestApp } from '../helpers/app';

/** Cross-cutting HTTP response headers: caching, request ids and security headers. */
let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});

describe('response headers', () => {
  it('marks JSON responses no-store, echoes a request id and sets security headers', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(String(res.headers['x-request-id'])).toMatch(/\S+/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(String(res.headers['content-security-policy'])).toContain("default-src 'none'");
  });

  it('keeps authenticated data out of caches, including errors', async () => {
    const user = await registerUser(t.app);
    const me = await apiClient(t.app).as(user).get('/api/v1/auth/me');
    expect(me.statusCode).toBe(200);
    expect(me.headers['cache-control']).toBe('no-store');
    const missing = await apiClient(t.app).as(user).get(`/api/v1/orgs/${crypto.randomUUID()}`);
    expect(missing.statusCode).toBe(404);
    expect(missing.headers['cache-control']).toBe('no-store');
  });

  it('propagates a well-formed incoming request id', async () => {
    const res = await t.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'req-abc-123' },
    });
    expect(res.headers['x-request-id']).toBe('req-abc-123');
  });
});
