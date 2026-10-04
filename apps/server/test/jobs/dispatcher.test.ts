import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import type { AppContext } from '../../src/context';
import { OUTBOX_CONSUMERS, type OutboxConsumer } from '../../src/jobs/consumers';
import { dispatchOnce, consumerJobId } from '../../src/jobs/dispatcher';
import { RecordingQueueClient, type QueueClient } from '../../src/jobs/queues';
import { createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, emitEvent, userActor } from '../notifications/helpers';
import { createBullTestEnv, type BullTestEnv } from './bull';

let t: TestApp;
let f: OrgFixture;
let bull: BullTestEnv;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Dispatch Org');
  bull = createBullTestEnv(t.ctx.logger);
});
afterAll(async () => {
  await bull.cleanup();
});

const noop = async () => undefined;
const everything: OutboxConsumer = { name: 'webhooks', accepts: () => true, handle: noop };
const issuesOnly: OutboxConsumer = {
  name: 'automations',
  accepts: (e) => e.type.startsWith('issue.'),
  handle: noop,
};
const nothing: OutboxConsumer = { name: 'integrations', accepts: () => false, handle: noop };
const consumers = [everything, issuesOnly, nothing];

const withQueues = (queues: QueueClient): AppContext => ({ ...t.ctx, queues });

async function outboxRows(ids: string[]) {
  return t.ctx.db.select().from(schema.outboxEvents).where(inArray(schema.outboxEvents.id, ids));
}

async function teamEvent() {
  return emitEvent(
    t.ctx,
    f.orgId,
    'team.created',
    { team: { id: f.teamId, name: 'T', key: 'T' } },
    userActor(f.owner.id),
    f.teamId,
  );
}

async function issueEvent() {
  const issue = await createIssue(t.ctx, f);
  return emitEvent(t.ctx, f.orgId, 'issue.created', { issue }, userActor(f.owner.id), issue.id);
}

/** Drain everything pending (events of earlier suites in this database included). */
async function drain(ctx: AppContext, list = consumers) {
  for (let i = 0; i < 50; i++)
    if ((await dispatchOnce(ctx, { consumers: list })).claimed === 0) return;
}

describe('outbox dispatcher', () => {
  it('enqueues one job per accepting consumer with deterministic ids and marks events dispatched', async () => {
    const queues = new RecordingQueueClient();
    const ctx = withQueues(queues);
    await drain(ctx);
    const e1 = await issueEvent();
    const e2 = await teamEvent();
    const r = await dispatchOnce(ctx, { consumers });
    expect(r).toEqual({ claimed: 2, dispatched: 2, failed: 0, jobs: 3 });
    expect(queues.jobs.map((j) => [j.key, j.data, j.opts?.jobId]).sort()).toEqual(
      [
        ['webhooks:event', { eventId: e1 }, consumerJobId('webhooks', e1)],
        ['automations:event', { eventId: e1 }, consumerJobId('automations', e1)],
        ['webhooks:event', { eventId: e2 }, consumerJobId('webhooks', e2)],
      ].sort(),
    );
    expect(consumerJobId('webhooks', e1)).toBe(`webhooks-${e1}`);
    const rows = await outboxRows([e1, e2]);
    expect(
      rows.every(
        (row) => row.dispatchedAt !== null && row.attempts === 1 && row.lastError === null,
      ),
    ).toBe(true);

    // Nothing left: a second round claims nothing and enqueues nothing.
    expect(await dispatchOnce(ctx, { consumers })).toEqual({
      claimed: 0,
      dispatched: 0,
      failed: 0,
      jobs: 0,
    });
    expect(queues.jobs).toHaveLength(3);
    expect((await t.ctx.metrics.outboxLag.get()).values[0]!.value).toBe(0);
  });

  it('marks events no consumer accepts as dispatched without jobs', async () => {
    const queues = new RecordingQueueClient();
    const ctx = withQueues(queues);
    await drain(ctx);
    const e = await teamEvent();
    expect(await dispatchOnce(ctx, { consumers: [nothing] })).toMatchObject({
      dispatched: 1,
      jobs: 0,
    });
    expect((await outboxRows([e]))[0]!.dispatchedAt).not.toBeNull();
  });

  it('keeps events pending when enqueueing fails (Redis down, timeouts) and retries later', async () => {
    await drain(withQueues(new RecordingQueueClient()));
    const e = await issueEvent();
    const down: QueueClient = {
      enqueue: async () => Promise.reject(new Error('connect ECONNREFUSED')),
      close: noop,
    };
    const r = await dispatchOnce(withQueues(down), { consumers });
    expect(r).toMatchObject({ claimed: 1, dispatched: 0, failed: 1 });
    let [row] = await outboxRows([e]);
    expect(row!.dispatchedAt).toBeNull();
    expect(row!.attempts).toBe(1);
    expect(row!.lastError).toContain('ECONNREFUSED');
    expect((await t.ctx.metrics.outboxLag.get()).values[0]!.value).toBeGreaterThanOrEqual(1);

    const hanging: QueueClient = { enqueue: () => new Promise<void>(() => undefined), close: noop };
    const slow = await dispatchOnce(withQueues(hanging), { consumers, enqueueTimeoutMs: 50 });
    expect(slow.failed).toBe(1);
    [row] = await outboxRows([e]);
    expect(row!.lastError).toContain('timed out');

    const queues = new RecordingQueueClient();
    expect(await dispatchOnce(withQueues(queues), { consumers })).toMatchObject({
      dispatched: 1,
      jobs: 2,
    });
    [row] = await outboxRows([e]);
    expect(row!.dispatchedAt).not.toBeNull();
    expect(row!.attempts).toBe(3);
    expect(row!.lastError).toBeNull();
  });

  it('concurrent dispatchers never claim the same event twice (SKIP LOCKED)', async () => {
    const queues = new RecordingQueueClient();
    const ctx = withQueues(queues);
    await drain(ctx);
    const ids: string[] = [];
    for (let i = 0; i < 24; i++) ids.push(await teamEvent());
    for (;;) {
      const rounds = await Promise.all(
        [0, 1, 2].map(() => dispatchOnce(ctx, { consumers: [everything], batchSize: 5 })),
      );
      if (rounds.every((r) => r.claimed === 0)) break;
    }
    const perEvent = new Map<string, number>();
    for (const j of queues.jobs) {
      const id = (j.data as { eventId: string }).eventId;
      perEvent.set(id, (perEvent.get(id) ?? 0) + 1);
    }
    expect(ids.every((id) => perEvent.get(id) === 1)).toBe(true);
    expect((await outboxRows(ids)).every((r) => r.dispatchedAt !== null && r.attempts === 1)).toBe(
      true,
    );
  });

  it('with real BullMQ queues, a re-dispatch after a crash is deduplicated by job id', async () => {
    const ctx = withQueues(bull.client);
    await drain(ctx, [everything]);
    const e = await issueEvent();
    // Default consumer list: one job per consumer that accepts issue events.
    const accepting = OUTBOX_CONSUMERS.filter((c) => c.accepts({ type: 'issue.created' })).length;
    const first = await dispatchOnce(ctx);
    expect(first).toMatchObject({ dispatched: 1, jobs: accepting });
    const job = await bull.queue('notifications').getJob(`notifications-${e}`);
    expect(job?.name).toBe('event');
    expect(job?.data).toEqual({ eventId: e });
    const countsBefore = await bull.queue('notifications').getJobCounts();

    // Simulate a crash between enqueue and commit: the event is pending again.
    await t.ctx.db
      .update(schema.outboxEvents)
      .set({ dispatchedAt: null })
      .where(eq(schema.outboxEvents.id, e));
    expect(await dispatchOnce(ctx)).toMatchObject({ dispatched: 1, jobs: accepting });
    expect(await bull.queue('notifications').getJobCounts()).toEqual(countsBefore);
  });
});
