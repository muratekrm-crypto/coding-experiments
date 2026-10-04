import { beforeAll, describe, expect, it } from 'vitest';
import { markDraining } from '../../src/health/routes';
import { createTestApp, type TestApp } from '../helpers/app';

describe('shutdown drain', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });

  it('reports not-ready ("draining", 503) once shutdown begins, while liveness stays up', async () => {
    expect((await t.app.inject({ method: 'GET', url: '/ready' })).statusCode).toBe(200);
    markDraining(t.ctx);
    const ready = await t.app.inject({ method: 'GET', url: '/ready' });
    expect(ready.statusCode).toBe(503);
    expect(ready.json()).toMatchObject({ status: 'draining', checks: { database: { ok: true } } });
    expect((await t.app.inject({ method: 'GET', url: '/health' })).statusCode).toBe(200);
  });
});
