import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { closeAppContext, createAppContext } from '../../src/bootstrap';
import { loadEnv } from '../../src/config/env';
import type { AppContext } from '../../src/context';
import { WORKER_HEARTBEAT_KEY } from '../../src/health/routes';
import { startHealthServer } from '../../src/jobs/health';
import { RecordingQueueClient } from '../../src/jobs/queues';
import { startWorkerRuntime, type WorkerRuntime } from '../../src/jobs/runtime';
import { NoopRateLimiter } from '../../src/lib/rate-limit';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, emitEvent, notificationsOf, userActor } from '../notifications/helpers';
import { createBullTestEnv, waitFor, type BullTestEnv } from './bull';

/**
 * The real worker runtime against Redis: BullMQ workers, dispatcher loop, heartbeat and the
 * health server — the same code path as src/worker.ts, in a private queue namespace.
 */
let t: TestApp;
let f: OrgFixture;
let bull: BullTestEnv;
let ctx: AppContext;
let runtime: WorkerRuntime;
let health: Server;
let healthUrl: string;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Runtime Org');
  bull = createBullTestEnv(t.ctx.logger);
  ctx = createAppContext(loadEnv(), 'worker', {
    queues: bull.client,
    realtime: new RecordingRealtimePublisher(),
    rateLimiter: new NoopRateLimiter(),
    collectDefaultMetrics: false,
  });
  await t.ctx.redis.del(WORKER_HEARTBEAT_KEY);
  runtime = await startWorkerRuntime(ctx, {
    connection: bull.connection,
    prefix: bull.prefix,
    scheduler: false,
    dispatchIntervalMs: 50,
  });
  health = await startHealthServer(ctx, runtime, 0, '127.0.0.1');
  healthUrl = `http://127.0.0.1:${(health.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => health.close(() => resolve()));
  await runtime.stop({ timeoutMs: 5_000 });
  await bull.cleanup();
  await closeAppContext(ctx);
});

describe('worker runtime', () => {
  it('processes outbox events end to end (dispatcher → BullMQ → notifications consumer)', async () => {
    const issue = await createIssue(t.ctx, f, { assigneeId: f.member.id });
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'issue.created',
      { issue },
      userActor(f.owner.id),
      issue.id,
    );
    const rows = await waitFor(async () => {
      const r = (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter(
        (n) => n.eventId === eventId,
      );
      return r.length ? r : null;
    });
    expect(rows[0]).toMatchObject({ type: 'assignment', entityId: issue.id });

    // Re-dispatching the same event (crash before marking it) does not duplicate anything.
    await t.ctx.db
      .update(schema.outboxEvents)
      .set({ dispatchedAt: null })
      .where(eq(schema.outboxEvents.id, eventId));
    await waitFor(async () => {
      const [row] = await t.ctx.db
        .select()
        .from(schema.outboxEvents)
        .where(eq(schema.outboxEvents.id, eventId));
      return row?.dispatchedAt ?? null;
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(
      (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter((n) => n.eventId === eventId),
    ).toHaveLength(1);
  });

  it('retries failing jobs with backoff and dead-letters the final failure once', async () => {
    const jobId = `bad-${crypto.randomUUID()}`;
    await bull.client.enqueue(
      'notifications:event',
      { eventId: 'not-a-uuid' },
      { jobId, attempts: 3, backoff: { type: 'fixed', delay: 20 } },
    );
    const failures = await waitFor(async () => {
      const r = await t.ctx.db
        .select()
        .from(schema.jobFailures)
        .where(eq(schema.jobFailures.jobId, jobId));
      return r.length ? r : null;
    });
    const job = await waitFor(async () => {
      const j = await bull.queue('notifications').getJob(jobId);
      return j && (await j.isFailed()) ? j : null;
    });
    expect(job.attemptsMade).toBe(3);
    await new Promise((r) => setTimeout(r, 100));
    expect(
      await t.ctx.db.select().from(schema.jobFailures).where(eq(schema.jobFailures.jobId, jobId)),
    ).toHaveLength(1);
    expect(failures[0]).toMatchObject({ queue: 'notifications', jobName: 'event', attempts: 3 });
  });

  it('writes the heartbeat the API readiness check reports', async () => {
    expect(await t.ctx.redis.get(WORKER_HEARTBEAT_KEY)).not.toBeNull();
    const ready = await apiClient(t.app).get('/ready');
    expect(ready.json().checks.worker.ok).toBe(true);
    expect(await t.ctx.redis.ttl(WORKER_HEARTBEAT_KEY)).toBeGreaterThan(0);
  });

  it('serves /health and /ready; only GET on known paths', async () => {
    const live = await fetch(`${healthUrl}/health`);
    expect(live.status).toBe(200);
    expect(await live.json()).toMatchObject({ status: 'ok' });
    const ready = await fetch(`${healthUrl}/ready`);
    expect(ready.status).toBe(200);
    const body = (await ready.json()) as {
      status: string;
      checks: {
        queues: Record<string, { running: boolean }>;
        database: { ok: boolean };
        redis: { ok: boolean };
      };
    };
    expect(body.status).toBe('ready');
    expect(body.checks.database.ok && body.checks.redis.ok).toBe(true);
    expect(Object.keys(body.checks.queues).sort()).toEqual([
      'automations',
      'email',
      'events',
      'integrations',
      'maintenance',
      'notifications',
      'webhooks',
    ]);
    expect((await fetch(`${healthUrl}/nope`)).status).toBe(404);
    expect((await fetch(`${healthUrl}/ready`, { method: 'POST' })).status).toBe(405);
  });

  it('exposes Prometheus metrics (job outcomes, outbox backlog); bearer token enforced when configured', async () => {
    const res = await fetch(`${healthUrl}/metrics`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const text = await res.text();
    expect(text).toContain('nexus_jobs_total');
    expect(text).toContain('nexus_outbox_pending');

    const token = 'm'.repeat(40);
    const guarded = createAppContext(loadEnv({ ...process.env, METRICS_TOKEN: token }), 'worker', {
      queues: new RecordingQueueClient(),
      collectDefaultMetrics: false,
    });
    const server = await startHealthServer(guarded, runtime, 0, '127.0.0.1');
    try {
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/metrics`;
      expect((await fetch(url)).status).toBe(401);
      expect((await fetch(url, { headers: { authorization: 'Bearer wrong' } })).status).toBe(401);
      expect((await fetch(url, { headers: { authorization: `Bearer ${token}` } })).status).toBe(
        200,
      );
    } finally {
      await new Promise((r) => server.close(r));
      await closeAppContext(guarded);
    }
  });

  it('reports degraded once the workers are stopped (graceful shutdown)', async () => {
    await runtime.stop({ timeoutMs: 5_000 });
    expect(Object.values(runtime.status().queues).every((q) => !q.running)).toBe(true);
    const ready = await fetch(`${healthUrl}/ready`);
    expect(ready.status).toBe(503);
    // stop() is idempotent.
    await runtime.stop();
  });
});
