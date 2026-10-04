import { and, eq, sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { webhooksConsumer } from '../../src/modules/webhooks/consumer';
import { deliverWebhook, MAX_DELIVERY_ATTEMPTS } from '../../src/modules/webhooks/delivery';
import { sweepWebhookDeliveries } from '../../src/modules/webhooks/maintenance';
import { verifyWebhookSignature } from '../../src/modules/webhooks/signature';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { emitTestEvent, issueSnapshotFixture, startReceiver, type Receiver } from './helpers';

let t: TestApp;
let f: OrgFixture;
let receiver: Receiver;
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Delivery');
  receiver = await startReceiver();
});
beforeEach(() => {
  receiver.received.length = 0;
  receiver.respond(() => ({ status: 200, body: 'ok' }));
  t.queues.jobs.length = 0;
});

const api = () => apiClient(t.app);
/** Recorded webhook jobs (registration emails are recorded too and ignored here). */
const webhookJobs = () => t.queues.jobs.filter((j) => j.key === 'webhooks:deliver');
const base = (orgId: string) => `/api/v1/orgs/${orgId}/webhooks`;

async function endpoint(
  fx: OrgFixture,
  events: string[] = ['issue.created'],
  url = receiver.url,
): Promise<{ id: string; secret: string }> {
  const res = await api().as(fx.admin).post(base(fx.orgId), { url, events });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data;
}

async function deliveriesOf(endpointId: string) {
  return t.ctx.db
    .select()
    .from(schema.webhookDeliveries)
    .where(eq(schema.webhookDeliveries.endpointId, endpointId));
}

async function attemptsOf(deliveryId: string) {
  return t.ctx.db
    .select()
    .from(schema.webhookDeliveryAttempts)
    .where(eq(schema.webhookDeliveryAttempts.deliveryId, deliveryId))
    .orderBy(schema.webhookDeliveryAttempts.attemptNumber);
}

/** Make a scheduled retry due now (instead of waiting for the backoff). */
async function makeDue(deliveryId: string) {
  await t.ctx.db
    .update(schema.webhookDeliveries)
    .set({ nextAttemptAt: new Date(Date.now() - 1000) })
    .where(eq(schema.webhookDeliveries.id, deliveryId));
}

async function issueCreated(fx: OrgFixture) {
  return emitTestEvent(t, fx.orgId, 'issue.created', {
    issue: issueSnapshotFixture({ title: 'Webhook me' }),
  });
}

describe('fan-out (webhooks consumer)', () => {
  it('creates one delivery per subscribed enabled endpoint and enqueues attempt 1', async () => {
    const g = await createOrgFixture(t, 'Fanout');
    const specific = await endpoint(g, ['issue.created']);
    const wildcard = await endpoint(g, ['*']);
    const other = await endpoint(g, ['comment.created']);
    const disabled = await endpoint(g, ['*']);
    await api()
      .as(g.admin)
      .patch(`${base(g.orgId)}/${disabled.id}`, { enabled: false });

    const event = await issueCreated(g);
    await webhooksConsumer.handle(t.ctx, event);

    const [a = [], b = [], c = [], d = []] = await Promise.all(
      [specific, wildcard, other, disabled].map((e) => deliveriesOf(e.id)),
    );
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(c).toHaveLength(0);
    expect(d).toHaveLength(0);
    expect(a[0]).toMatchObject({
      eventId: event.id,
      eventType: 'issue.created',
      status: 'pending',
    });
    expect(a[0]!.payload).toEqual({
      id: event.id,
      type: 'issue.created',
      createdAt: event.createdAt.toISOString(),
      organizationId: g.orgId,
      data: event.payload,
    });
    const jobIds = webhookJobs().map((j) => j.opts?.jobId);
    expect(jobIds.sort()).toEqual([`webhook-${a[0]!.id}-1`, `webhook-${b[0]!.id}-1`].sort());
    expect(webhookJobs().map((j) => j.data)).toContainEqual({ deliveryId: a[0]!.id });
  });

  it('is idempotent: the same event handled twice (even concurrently) yields one delivery', async () => {
    const g = await createOrgFixture(t, 'Dupes');
    const e = await endpoint(g, ['*']);
    const event = await issueCreated(g);
    await Promise.all([
      webhooksConsumer.handle(t.ctx, event),
      webhooksConsumer.handle(t.ctx, event),
    ]);
    await webhooksConsumer.handle(t.ctx, event);
    const rows = await deliveriesOf(e.id);
    expect(rows).toHaveLength(1);
    // Re-enqueues reuse the same deterministic job id (BullMQ deduplicates them).
    const ids = new Set(webhookJobs().map((j) => j.opts?.jobId));
    expect(ids).toEqual(new Set([`webhook-${rows[0]!.id}-1`]));
  });

  it('never forwards messages from private channels or DMs', async () => {
    const g = await createOrgFixture(t, 'Chat hooks');
    const e = await endpoint(g, ['message.created']);
    const message = {
      id: '0190f0e0-0000-7000-8000-000000000301',
      channelId: g.channelId,
      authorId: g.member.id,
      threadRootId: null,
      excerpt: 'psst',
      mentionedUserIds: [],
    };
    for (const type of ['private', 'dm'] as const) {
      await webhooksConsumer.handle(
        t.ctx,
        await emitTestEvent(t, g.orgId, 'message.created', {
          message,
          channel: { id: g.channelId, type, name: null },
        }),
      );
    }
    expect(await deliveriesOf(e.id)).toHaveLength(0);
    await webhooksConsumer.handle(
      t.ctx,
      await emitTestEvent(t, g.orgId, 'message.created', {
        message,
        channel: { id: g.channelId, type: 'public', name: 'general' },
      }),
    );
    expect(await deliveriesOf(e.id)).toHaveLength(1);
  });

  it('does not deliver events of one organization to another organization’s endpoints', async () => {
    const g = await createOrgFixture(t, 'Tenant A');
    const h = await createOrgFixture(t, 'Tenant B');
    const theirs = await endpoint(h, ['*']);
    await webhooksConsumer.handle(t.ctx, await issueCreated(g));
    expect(await deliveriesOf(theirs.id)).toHaveLength(0);
  });
});

describe('delivery attempts', () => {
  it('signs requests, retries a 500 with backoff and succeeds on the next attempt', async () => {
    const e = await endpoint(f);
    const event = await issueCreated(f);
    await webhooksConsumer.handle(t.ctx, event);
    const [delivery] = await deliveriesOf(e.id);
    receiver.respond((_req, n) => (n === 0 ? { status: 500, body: 'boom' } : { status: 204 }));

    const first = await deliverWebhook(t.ctx, delivery!.id);
    expect(first).toMatchObject({ outcome: 'retrying', attemptNumber: 1, responseStatus: 500 });
    let [row] = await deliveriesOf(e.id);
    expect(row!.status).toBe('retrying');
    const delay = row!.nextAttemptAt!.getTime() - row!.lastAttemptAt!.getTime();
    expect(delay).toBeGreaterThanOrEqual(27_000);
    expect(delay).toBeLessThanOrEqual(33_000);
    const retryJob = webhookJobs().find((j) => j.opts?.jobId === `webhook-${delivery!.id}-2`);
    expect(retryJob?.opts?.delay).toBeGreaterThanOrEqual(27_000);
    expect(retryJob?.data).toEqual({ deliveryId: delivery!.id });

    // The delayed job firing early (or a duplicate) does nothing.
    expect(await deliverWebhook(t.ctx, delivery!.id)).toEqual({
      outcome: 'skipped',
      reason: 'not_due',
    });
    expect(receiver.received).toHaveLength(1);

    await makeDue(delivery!.id);
    expect(await deliverWebhook(t.ctx, delivery!.id)).toMatchObject({
      outcome: 'succeeded',
      attemptNumber: 2,
    });
    [row] = await deliveriesOf(e.id);
    expect(row).toMatchObject({
      status: 'succeeded',
      attemptCount: 2,
      nextAttemptAt: null,
      lastError: null,
    });
    expect(await deliverWebhook(t.ctx, delivery!.id)).toEqual({
      outcome: 'skipped',
      reason: 'already_succeeded',
    });

    // What the receiver saw.
    expect(receiver.received).toHaveLength(2);
    receiver.received.forEach((req, i) => {
      expect(req.method).toBe('POST');
      expect(req.headers['content-type']).toBe('application/json');
      expect(req.headers['user-agent']).toBe('Nexus-Webhooks/1.0');
      expect(req.headers['nexus-event-id']).toBe(event.id);
      expect(req.headers['nexus-event-type']).toBe('issue.created');
      expect(req.headers['nexus-delivery-id']).toBe(delivery!.id);
      expect(req.headers['nexus-delivery-attempt']).toBe(String(i + 1));
      const sig = req.headers['nexus-signature'] as string;
      expect(verifyWebhookSignature(e.secret, sig, req.body).ok).toBe(true);
      expect(verifyWebhookSignature(`${e.secret}x`, sig, req.body).ok).toBe(false);
      expect(JSON.parse(req.body)).toEqual({
        id: event.id,
        type: 'issue.created',
        createdAt: event.createdAt.toISOString(),
        organizationId: f.orgId,
        data: event.payload,
      });
    });

    const attempts = await attemptsOf(delivery!.id);
    expect(attempts.map((a) => [a.attemptNumber, a.responseStatus])).toEqual([
      [1, 500],
      [2, 204],
    ]);
    expect(attempts[0]!.responseBodyExcerpt).toBe('boom');
    expect(attempts[0]!.error).toBe('Endpoint responded with HTTP 500');
    // The stored request headers never contain the signature value.
    expect(attempts[0]!.requestHeaders['Nexus-Signature']).toBe('[REDACTED]');
    expect(JSON.stringify(attempts)).not.toContain(
      receiver.received[0]!.headers['nexus-signature'],
    );
    expect(attempts[0]!.requestHeaders['Nexus-Event-Id']).toBe(event.id);
  });

  it('dead-letters after 7 failed attempts; a manual retry can still deliver it', async () => {
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    receiver.respond(() => ({ status: 503 }));

    for (let n = 1; n <= MAX_DELIVERY_ATTEMPTS; n++) {
      await makeDue(delivery!.id);
      const result = await deliverWebhook(t.ctx, delivery!.id);
      expect(result.outcome).toBe(n < MAX_DELIVERY_ATTEMPTS ? 'retrying' : 'dead');
    }
    const [dead] = await deliveriesOf(e.id);
    expect(dead).toMatchObject({ status: 'dead', attemptCount: 7, nextAttemptAt: null });
    // No retry was scheduled after the last attempt.
    expect(webhookJobs().some((j) => j.opts?.jobId === `webhook-${delivery!.id}-8`)).toBe(false);
    expect(await deliverWebhook(t.ctx, delivery!.id)).toEqual({
      outcome: 'skipped',
      reason: 'terminal',
    });
    expect(receiver.received).toHaveLength(7);

    // Manual retry through the API, failing → stays dead.
    const failedRetry = await api()
      .as(f.admin)
      .post(`${base(f.orgId)}/${e.id}/deliveries/${delivery!.id}/retry`);
    expect(failedRetry.statusCode).toBe(200);
    expect(failedRetry.json().data.status).toBe('dead');

    receiver.respond(() => ({ status: 200 }));
    const retry = await api()
      .as(f.admin)
      .post(`${base(f.orgId)}/${e.id}/deliveries/${delivery!.id}/retry`);
    expect(retry.statusCode).toBe(200);
    const detail = retry.json().data;
    expect(detail.status).toBe('succeeded');
    expect(detail.attempts).toHaveLength(9);
    expect(detail.attempts[8]).toMatchObject({
      attemptNumber: 9,
      manual: true,
      responseStatus: 200,
    });
    expect(
      (
        await api()
          .as(f.admin)
          .post(`${base(f.orgId)}/${e.id}/deliveries/${delivery!.id}/retry`)
      ).statusCode,
    ).toBe(409);
  });

  it('records transport errors (connection refused) as failed attempts', async () => {
    const closed = await startReceiver();
    await closed.close();
    const e = await endpoint(f, ['issue.created'], closed.url);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    const result = await deliverWebhook(t.ctx, delivery!.id);
    expect(result).toMatchObject({ outcome: 'retrying', responseStatus: null });
    const [attempt] = await attemptsOf(delivery!.id);
    expect(attempt!.error).toMatch(/Connection failed|Request failed/);
    expect(attempt!.responseStatus).toBeNull();
  });

  it('auto-disables an endpoint after 20 consecutive failed attempts; success resets the counter', async () => {
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [d1, d2] = await deliveriesOf(e.id);

    await t.ctx.db
      .update(schema.webhookEndpoints)
      .set({ consecutiveFailures: 5 })
      .where(eq(schema.webhookEndpoints.id, e.id));
    await deliverWebhook(t.ctx, d1!.id); // 200 → reset
    let [ep] = await t.ctx.db
      .select()
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.id, e.id));
    expect(ep!.consecutiveFailures).toBe(0);

    await t.ctx.db
      .update(schema.webhookEndpoints)
      .set({ consecutiveFailures: 19 })
      .where(eq(schema.webhookEndpoints.id, e.id));
    receiver.respond(() => ({ status: 500 }));
    await deliverWebhook(t.ctx, d2!.id);
    [ep] = await t.ctx.db
      .select()
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.id, e.id));
    expect(ep).toMatchObject({ enabled: false, consecutiveFailures: 20 });
    expect(ep!.disabledReason).toMatch(/20 consecutive failed delivery attempts/);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(and(eq(schema.auditLogs.targetId, e.id), eq(schema.auditLogs.actorType, 'system')));
    expect(audit).toMatchObject({ action: 'webhook.updated' });

    // Automatic attempts stop for disabled endpoints; new events are not fanned out to it.
    await makeDue(d2!.id);
    expect(await deliverWebhook(t.ctx, d2!.id)).toEqual({
      outcome: 'skipped',
      reason: 'endpoint_disabled',
    });
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    expect(await deliveriesOf(e.id)).toHaveLength(2);
  });

  it('stores a redacted, bounded response excerpt and only allowlisted response headers', async () => {
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    receiver.respond(() => ({
      status: 400,
      headers: { 'set-cookie': 'sid=topsecret', 'x-api-token': 'tok-123', 'x-request-id': 'r-1' },
      body: `{"error":"bad","echo":"Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123","key":"nxk_abcdefgh_Zm9v-YmFyYmF6cXV4cXV1eHh4eHh4eHh4eHh4eHh4eA"}${'x'.repeat(4000)}`,
    }));
    await deliverWebhook(t.ctx, delivery!.id);
    const [attempt] = await attemptsOf(delivery!.id);
    expect(attempt!.responseStatus).toBe(400);
    expect(attempt!.responseBodyExcerpt).toContain('[REDACTED]');
    expect(attempt!.responseBodyExcerpt).not.toContain('abcdefghijklmnopqrstuvwxyz0123');
    expect(attempt!.responseBodyExcerpt).not.toContain('nxk_');
    expect(attempt!.responseBodyExcerpt).not.toContain('YmFyYmF6');
    expect(Buffer.byteLength(attempt!.responseBodyExcerpt!)).toBeLessThanOrEqual(2048);
    expect(Object.keys(attempt!.responseHeaders!).sort()).toEqual(
      expect.arrayContaining(['content-type', 'x-request-id']),
    );
    expect(attempt!.responseHeaders).not.toHaveProperty('set-cookie');
    expect(attempt!.responseHeaders).not.toHaveProperty('x-api-token');
  });

  it('never sends the same delivery twice concurrently (row lock, SKIP LOCKED)', async () => {
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    receiver.respond(() => ({ status: 200, delayMs: 300 }));
    const results = await Promise.all([
      deliverWebhook(t.ctx, delivery!.id),
      deliverWebhook(t.ctx, delivery!.id),
      deliverWebhook(t.ctx, delivery!.id),
    ]);
    expect(results.filter((r) => r.outcome === 'succeeded')).toHaveLength(1);
    expect(results.filter((r) => r.outcome === 'skipped')).toHaveLength(2);
    expect(receiver.received).toHaveLength(1);
    expect(await attemptsOf(delivery!.id)).toHaveLength(1);
  });

  it('holds no row lock and no open transaction while the receiver responds (regression)', async () => {
    // Regression (database review): the attempt used to run inside the transaction that locked
    // the delivery, so every slow receiver pinned a pooled connection for up to 10 s — with 20
    // concurrent deliveries on a pool of 10, the whole worker (outbox dispatcher included) stalled.
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    receiver.respond(() => ({ status: 200, delayMs: 500 }));
    const inFlight = deliverWebhook(t.ctx, delivery!.id);
    for (let i = 0; i < 200 && receiver.received.length === 0; i++)
      await new Promise((r) => setTimeout(r, 10));
    expect(receiver.received).toHaveLength(1);

    // NOWAIT fails at once if anyone holds the row lock.
    await t.ctx.db.transaction((tx) =>
      tx.execute(
        sql`SELECT id FROM webhook_deliveries WHERE id = ${delivery!.id} FOR UPDATE NOWAIT`,
      ),
    );
    const open = await t.ctx.db.execute(
      sql`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND state LIKE 'idle in transaction%'`,
    );
    expect((open.rows[0] as { n: number }).n).toBe(0);
    const [claimed] = await deliveriesOf(e.id);
    expect(claimed!.lockedUntil).not.toBeNull();

    expect(await inFlight).toMatchObject({ outcome: 'succeeded', attemptNumber: 1 });
    const [done] = await deliveriesOf(e.id);
    expect(done).toMatchObject({ status: 'succeeded', attemptCount: 1, lockedUntil: null });
    expect(await attemptsOf(delivery!.id)).toHaveLength(1);
  });

  it('a live lease keeps automatic and manual attempts away; an expired one (crashed worker) does not', async () => {
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    const setLease = (ms: number) =>
      t.ctx.db
        .update(schema.webhookDeliveries)
        .set({ lockedUntil: new Date(Date.now() + ms) })
        .where(eq(schema.webhookDeliveries.id, delivery!.id));

    await setLease(30_000);
    expect(await deliverWebhook(t.ctx, delivery!.id)).toEqual({
      outcome: 'skipped',
      reason: 'locked',
    });
    expect(await deliverWebhook(t.ctx, delivery!.id, { manual: true })).toEqual({
      outcome: 'skipped',
      reason: 'locked',
    });
    expect(receiver.received).toHaveLength(0);

    await setLease(-1_000);
    expect(await deliverWebhook(t.ctx, delivery!.id)).toMatchObject({ outcome: 'succeeded' });
    expect(receiver.received).toHaveLength(1);
    const [row] = await deliveriesOf(e.id);
    expect(row).toMatchObject({ status: 'succeeded', lockedUntil: null });
  });

  it('does not record an outcome after losing its lease to another attempt', async () => {
    const e = await endpoint(f);
    await webhooksConsumer.handle(t.ctx, await issueCreated(f));
    const [delivery] = await deliveriesOf(e.id);
    receiver.respond(() => ({ status: 200, delayMs: 300 }));
    const inFlight = deliverWebhook(t.ctx, delivery!.id);
    for (let i = 0; i < 200 && receiver.received.length === 0; i++)
      await new Promise((r) => setTimeout(r, 10));
    // Another worker claimed the delivery after our lease (hypothetically) expired.
    const theirs = new Date(Date.now() + 45_000);
    await t.ctx.db
      .update(schema.webhookDeliveries)
      .set({ lockedUntil: theirs })
      .where(eq(schema.webhookDeliveries.id, delivery!.id));

    expect(await inFlight).toEqual({ outcome: 'skipped', reason: 'locked' });
    const [row] = await deliveriesOf(e.id);
    expect(row).toMatchObject({ status: 'pending', attemptCount: 0, lockedUntil: theirs });
    expect(await attemptsOf(delivery!.id)).toHaveLength(0);
  });

  it('unknown delivery ids are skipped', async () => {
    expect(await deliverWebhook(t.ctx, '0190f0e0-0000-7000-8000-00000000dead')).toEqual({
      outcome: 'skipped',
      reason: 'not_found',
    });
    expect(await deliverWebhook(t.ctx, 'not-a-uuid')).toEqual({
      outcome: 'skipped',
      reason: 'not_found',
    });
  });
});

describe('sweepWebhookDeliveries', () => {
  it('re-enqueues overdue pending/retrying deliveries of enabled endpoints only', async () => {
    const g = await createOrgFixture(t, 'Sweep');
    const live = await endpoint(g, ['*']);
    const off = await endpoint(g, ['*']);
    for (let i = 0; i < 2; i++) await webhooksConsumer.handle(t.ctx, await issueCreated(g));
    const [lost, fresh] = await deliveriesOf(live.id);
    const [offDelivery] = await deliveriesOf(off.id);
    await api()
      .as(g.admin)
      .patch(`${base(g.orgId)}/${off.id}`, { enabled: false });
    const past = new Date(Date.now() - 10 * 60_000);
    await t.ctx.db
      .update(schema.webhookDeliveries)
      .set({ status: 'retrying', attemptCount: 3, nextAttemptAt: past })
      .where(eq(schema.webhookDeliveries.id, lost!.id));
    await t.ctx.db
      .update(schema.webhookDeliveries)
      .set({ nextAttemptAt: new Date(Date.now() + 60_000) })
      .where(eq(schema.webhookDeliveries.id, fresh!.id));
    await t.ctx.db
      .update(schema.webhookDeliveries)
      .set({ nextAttemptAt: past })
      .where(eq(schema.webhookDeliveries.id, offDelivery!.id));
    t.queues.jobs.length = 0;

    const result = await sweepWebhookDeliveries(t.ctx);
    expect(result.affected).toBeGreaterThanOrEqual(1);
    const ids = webhookJobs().map((j) => j.opts?.jobId);
    expect(ids).toContain(`webhook-${lost!.id}-4`);
    expect(ids).not.toContain(`webhook-${fresh!.id}-1`);
    expect(ids.some((id) => String(id).includes(offDelivery!.id))).toBe(false);
  });
});

describe('delivery history API', () => {
  it('lists deliveries newest first with status filters and keyset pagination', async () => {
    const g = await createOrgFixture(t, 'History');
    const e = await endpoint(g, ['*']);
    for (let i = 0; i < 3; i++) await webhooksConsumer.handle(t.ctx, await issueCreated(g));
    const rows = await deliveriesOf(e.id);
    await deliverWebhook(t.ctx, rows[0]!.id); // succeeded

    const all = await api()
      .as(g.admin)
      .get(`${base(g.orgId)}/${e.id}/deliveries?limit=2`);
    expect(all.statusCode).toBe(200);
    expect(all.json().data).toHaveLength(2);
    expect(all.json().pageInfo.hasMore).toBe(true);
    const next = await api()
      .as(g.admin)
      .get(
        `${base(g.orgId)}/${e.id}/deliveries?limit=2&cursor=${encodeURIComponent(all.json().pageInfo.nextCursor)}`,
      );
    const ids = [...all.json().data, ...next.json().data].map((d: { id: string }) => d.id);
    expect(ids).toEqual(
      rows
        .map((r) => r.id)
        .sort()
        .reverse(),
    );

    const ok = await api()
      .as(g.admin)
      .get(`${base(g.orgId)}/${e.id}/deliveries?status=succeeded`);
    expect(ok.json().data.map((d: { id: string }) => d.id)).toEqual([rows[0]!.id]);
    const pending = await api()
      .as(g.admin)
      .get(`${base(g.orgId)}/${e.id}/deliveries?status=pending,retrying`);
    expect(pending.json().data).toHaveLength(2);
    expect(
      (
        await api()
          .as(g.admin)
          .get(`${base(g.orgId)}/${e.id}/deliveries?status=bogus`)
      ).statusCode,
    ).toBe(400);

    const detail = await api()
      .as(g.admin)
      .get(`${base(g.orgId)}/${e.id}/deliveries/${rows[0]!.id}`);
    expect(detail.statusCode).toBe(200);
    expect(detail.json().data.attempts).toHaveLength(1);
    expect(detail.json().data.payload.type).toBe('issue.created');
  });

  it('scopes deliveries to their endpoint and organization; non-admins are forbidden', async () => {
    const g = await createOrgFixture(t, 'History Scope');
    const e1 = await endpoint(g, ['*']);
    const e2 = await endpoint(g, ['*']);
    await webhooksConsumer.handle(t.ctx, await issueCreated(g));
    const [d1] = await deliveriesOf(e1.id);
    expect(
      (
        await api()
          .as(g.admin)
          .get(`${base(g.orgId)}/${e2.id}/deliveries/${d1!.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.admin)
          .get(`${base(f.orgId)}/${e1.id}/deliveries/${d1!.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(g.member)
          .get(`${base(g.orgId)}/${e1.id}/deliveries`)
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(g.member)
          .post(`${base(g.orgId)}/${e1.id}/deliveries/${d1!.id}/retry`)
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(g.viewer)
          .post(`${base(g.orgId)}/${e1.id}/test`)
      ).statusCode,
    ).toBe(403);
  });
});

describe('test ping', () => {
  it('sends a signed ping and returns the delivery result', async () => {
    const e = await endpoint(f);
    const res = await api()
      .as(f.admin)
      .post(`${base(f.orgId)}/${e.id}/test`);
    expect(res.statusCode).toBe(200);
    const detail = res.json().data;
    expect(detail).toMatchObject({ eventType: 'ping', status: 'succeeded', attemptCount: 1 });
    expect(detail.attempts[0]).toMatchObject({ manual: true, responseStatus: 200 });
    expect(receiver.received).toHaveLength(1);
    const req = receiver.received[0]!;
    expect(req.headers['nexus-event-type']).toBe('ping');
    expect(
      verifyWebhookSignature(e.secret, req.headers['nexus-signature'] as string, req.body).ok,
    ).toBe(true);
    expect(JSON.parse(req.body).data.webhookId).toBe(e.id);
  });

  it('a failing ping ends as failed without scheduling retries', async () => {
    const e = await endpoint(f);
    receiver.respond(() => ({ status: 404 }));
    const res = await api()
      .as(f.admin)
      .post(`${base(f.orgId)}/${e.id}/test`);
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ status: 'failed', lastResponseStatus: 404 });
    expect(webhookJobs()).toHaveLength(0);
  });

  it('is rate limited per organization', async () => {
    const limited = await createTestApp({ rateLimit: true });
    const g = await createOrgFixture(limited, 'Ping limit');
    const client = apiClient(limited.app).as(g.admin);
    const created = await client.post(base(g.orgId), { url: receiver.url, events: ['*'] });
    const id = created.json().data.id;
    const codes: number[] = [];
    for (let i = 0; i < 11; i++)
      codes.push((await client.post(`${base(g.orgId)}/${id}/test`)).statusCode);
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true);
    expect(codes[10]).toBe(429);
  });
});
