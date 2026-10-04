import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { inTransaction } from '../../src/context';
import { OUTBOX_CONSUMERS } from '../../src/jobs/consumers';
import { processJob } from '../../src/jobs/process';
import type { JobPayloads } from '../../src/jobs/queues';
import { REDACTED } from '../../src/lib/redact';
import { createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, emitEvent, userActor } from '../notifications/helpers';

let t: TestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Process Org');
});

async function failuresFor(jobId: string) {
  return t.ctx.db.select().from(schema.jobFailures).where(eq(schema.jobFailures.jobId, jobId));
}

async function metric(name: string, outcome: string): Promise<number> {
  const m = await t.ctx.metrics.jobsTotal.get();
  return m.values.find((v) => v.labels.name === name && v.labels.outcome === outcome)?.value ?? 0;
}

describe('processJob', () => {
  it('runs maintenance tasks through the registry and records metrics', async () => {
    const before = await metric('task', 'completed');
    const result = await processJob(t.ctx, 'maintenance:task', {
      task: 'cleanup-verification-tokens',
    });
    expect(result).toEqual({ task: 'cleanup-verification-tokens', affected: expect.any(Number) });
    expect(await metric('task', 'completed')).toBe(before + 1);
  });

  it('a failing attempt that can still be retried rethrows without dead-lettering', async () => {
    const jobId = `retry-${crypto.randomUUID()}`;
    await expect(
      processJob(
        t.ctx,
        'notifications:event',
        { eventId: 'not-a-uuid' },
        { id: jobId, attemptsMade: 0, maxAttempts: 5 },
      ),
    ).rejects.toThrow();
    expect(await failuresFor(jobId)).toEqual([]);
    expect(await metric('event', 'retry')).toBeGreaterThanOrEqual(1);
  });

  it('the final failed attempt writes a dead-letter row with a redacted payload', async () => {
    const jobId = `final-${crypto.randomUUID()}`;
    const data: JobPayloads['notifications:event'] & { apiKey: string; note: string } = {
      eventId: 'not-a-uuid',
      apiKey: 'nxk_abcdef12_supersecretvalue',
      note: 'Authorization: Bearer abcdefghijklmnop',
    };
    await expect(
      processJob(t.ctx, 'notifications:event', data, {
        id: jobId,
        attemptsMade: 4,
        maxAttempts: 5,
      }),
    ).rejects.toThrow();
    const [row] = await failuresFor(jobId);
    expect(row).toMatchObject({
      queue: 'notifications',
      jobName: 'event',
      attempts: 5,
      resolvedAt: null,
    });
    expect(row!.payload).toEqual({
      eventId: 'not-a-uuid',
      apiKey: REDACTED,
      note: `Authorization: ${REDACTED}`,
    });
    expect(row!.error.length).toBeGreaterThan(0);
    expect(JSON.stringify(row)).not.toContain('supersecretvalue');
  });

  it('unrecoverable errors are dead-lettered on the first attempt', async () => {
    const badTask = `bad-task-${crypto.randomUUID()}`;
    await expect(
      processJob(
        t.ctx,
        'maintenance:task',
        { task: 'nope' as JobPayloads['maintenance:task']['task'] },
        { id: badTask, maxAttempts: 3 },
      ),
    ).rejects.toThrow(/Unknown maintenance task/);
    expect(await failuresFor(badTask)).toHaveLength(1);
  });

  it('webhook delivery jobs delegate to the webhooks module', async () => {
    const jobId = `deliver-${crypto.randomUUID()}`;
    expect(
      await processJob(
        t.ctx,
        'webhooks:deliver',
        { deliveryId: crypto.randomUUID() },
        { id: jobId, attemptsMade: 0, maxAttempts: 5 },
      ),
    ).toEqual({ outcome: 'skipped', reason: 'not_found' });
    expect(await failuresFor(jobId)).toHaveLength(0);
  });

  it('consumer jobs skip events that no longer exist', async () => {
    expect(await processJob(t.ctx, 'webhooks:event', { eventId: crypto.randomUUID() })).toEqual({
      skipped: 'event_not_found',
    });
  });

  it('events:fanout re-enqueues an event to its consumers and marks it dispatched', async () => {
    const issue = await createIssue(t.ctx, f, { assigneeId: f.member.id });
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'issue.created',
      { issue },
      userActor(f.owner.id),
      issue.id,
    );
    const before = t.queues.jobs.length;
    const accepting = OUTBOX_CONSUMERS.filter((c) => c.accepts({ type: 'issue.created' }));
    expect(accepting.map((c) => c.name)).toEqual(
      expect.arrayContaining(['notifications', 'webhooks', 'integrations']),
    );
    expect(await processJob(t.ctx, 'events:fanout', { eventId })).toEqual({
      jobs: accepting.length,
    });
    expect(t.queues.jobs.slice(before)).toEqual(
      accepting.map((c) => ({
        key: `${c.name}:event`,
        data: { eventId },
        opts: { jobId: `${c.name}-${eventId}` },
      })),
    );
    const [row] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(eq(schema.outboxEvents.id, eventId));
    expect(row!.dispatchedAt).not.toBeNull();
  });

  it('email:send delivers a persisted email once', async () => {
    const emailId = await inTransaction(t.ctx, (tx, hooks) =>
      t.ctx.email.queue(tx, hooks, {
        to: 'someone@example.test',
        template: 'security_alert',
        locale: 'en',
        data: { name: 'S', event: 'login', when: 'now', ip: null },
      }),
    );
    expect(await processJob(t.ctx, 'email:send', { emailId })).toEqual({ result: 'sent' });
    expect(await processJob(t.ctx, 'email:send', { emailId })).toEqual({ result: 'skipped' });
    const [row] = await t.ctx.db
      .select()
      .from(schema.emailOutbox)
      .where(eq(schema.emailOutbox.id, emailId));
    expect(row!.status).toBe('sent');
  });
});
