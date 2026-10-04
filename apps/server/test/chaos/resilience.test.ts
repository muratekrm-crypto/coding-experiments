import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { closeAppContext, createAppContext } from '../../src/bootstrap';
import { loadEnv } from '../../src/config/env';
import type { AppContext } from '../../src/context';
import { RecordingQueueClient } from '../../src/jobs/queues';
import { apiClient, createTestApp, registerUser, type TestApp } from '../helpers/app';

/**
 * Chaos tests: dependency failures must degrade the service, never crash it or hang requests,
 * and the service must recover on its own when the dependency comes back.
 */

describe('Redis outage', () => {
  let ctx: AppContext;
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    // Port 1 refuses connections immediately: a hard Redis outage from the first request.
    const env = loadEnv({
      ...process.env,
      REDIS_URL: 'redis://127.0.0.1:1',
      RATE_LIMIT_ENABLED: 'true',
    });
    ctx = createAppContext(env, 'api', {
      queues: new RecordingQueueClient(),
      collectDefaultMetrics: false,
    });
    app = await buildApp(ctx, { logger: false });
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
    await closeAppContext(ctx);
  });

  it('reports not-ready (503) while liveness stays green', async () => {
    const ready = await app.inject({ method: 'GET', url: '/ready' });
    expect(ready.statusCode).toBe(503);
    expect(ready.json().checks).toMatchObject({ database: { ok: true }, redis: { ok: false } });
    expect((await app.inject({ method: 'GET', url: '/health' })).statusCode).toBe(200);
  });

  it('keeps database-backed features working (rate limits fall back to per-instance memory)', async () => {
    const started = Date.now();
    const user = await registerUser(app);
    const me = await apiClient(app).as(user).get('/api/v1/auth/me');
    expect(me.statusCode).toBe(200);
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it('fails Redis-dependent operations fast with 503, not 500 or a hang', async () => {
    const user = await registerUser(app);
    const started = Date.now();
    const res = await apiClient(app).as(user).post('/api/v1/auth/ws-ticket');
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('service_unavailable');
    expect(res.headers['retry-after']).toBe('5');
    expect(JSON.stringify(res.json())).not.toMatch(/ECONNREFUSED|127\.0\.0\.1|stack/i);
    expect(Date.now() - started).toBeLessThan(10_000);
  });
});

describe('PostgreSQL connection loss', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });

  it('recovers after every server connection is terminated, without crashing the process', async () => {
    const user = await registerUser(t.app);
    const api = apiClient(t.app).as(user);
    expect((await api.get('/api/v1/auth/me')).statusCode).toBe(200);

    // Kill every backend of this test database except the one issuing the command.
    await t.ctx.db.execute(
      sql`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
          WHERE datname = current_database() AND pid <> pg_backend_pid()`,
    );
    await t.ctx.db
      .execute(sql`SELECT pg_terminate_backend(pg_backend_pid())`)
      .catch(() => undefined);

    // Requests may fail while broken pooled clients are discarded, but must never hang and the
    // pool must heal within a few attempts.
    let status = 0;
    for (let attempt = 0; attempt < 5 && status !== 200; attempt++) {
      status = (await api.get('/api/v1/auth/me')).statusCode;
      expect([200, 500, 503]).toContain(status);
    }
    expect(status).toBe(200);
    const ready = await t.app.inject({ method: 'GET', url: '/ready' });
    expect(ready.json().checks.database.ok).toBe(true);
  });

  it('bounds runaway queries with the statement timeout', async () => {
    const env = loadEnv({ ...process.env, DATABASE_STATEMENT_TIMEOUT_MS: '200' });
    const ctx = createAppContext(env, 'script', {
      queues: new RecordingQueueClient(),
      collectDefaultMetrics: false,
    });
    try {
      const started = Date.now();
      await expect(ctx.db.execute(sql`SELECT pg_sleep(5)`)).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(3_000);
    } finally {
      await closeAppContext(ctx);
    }
  });
});
