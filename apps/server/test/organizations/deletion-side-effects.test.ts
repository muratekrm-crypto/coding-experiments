import { and, eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { processJob } from '../../src/jobs/process';
import { runRecurringIssues } from '../../src/modules/issues/maintenance';
import { webhooksConsumer } from '../../src/modules/webhooks/consumer';
import { deliverWebhook } from '../../src/modules/webhooks/delivery';
import { sweepWebhookDeliveries } from '../../src/modules/webhooks/maintenance';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue } from '../issues/helpers';
import {
  emitTestEvent,
  issueSnapshotFixture,
  startReceiver,
  type Receiver,
} from '../webhooks/helpers';

/**
 * Bug hunt round 5: a deleted organization disappears for its members at once, but it is kept
 * for a 30-day grace period before the purge. During that period nothing may keep acting on
 * its behalf: no outbound webhook or integration traffic, no new recurring issues, no
 * automation runs, no notifications.
 */
let t: TestApp;
let receiver: Receiver;
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp();
  receiver = await startReceiver();
});
beforeEach(() => {
  receiver.received.length = 0;
  t.queues.jobs.length = 0;
});

async function deleteOrg(f: OrgFixture) {
  const res = await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}`, { confirmSlug: f.slug });
  expect(res.statusCode, res.body).toBe(204);
}

async function webhookEndpoint(f: OrgFixture): Promise<string> {
  const res = await api()
    .as(f.admin)
    .post(`/api/v1/orgs/${f.orgId}/webhooks`, { url: receiver.url, events: ['*'] });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data.id;
}

const deliveriesOf = (endpointId: string) =>
  t.ctx.db
    .select()
    .from(schema.webhookDeliveries)
    .where(eq(schema.webhookDeliveries.endpointId, endpointId));

describe('after an organization is deleted', () => {
  it('events emitted before the deletion are not handed to any consumer', async () => {
    const f = await createOrgFixture(t, 'Deleted Consumers');
    const endpointId = await webhookEndpoint(f);
    const event = await emitTestEvent(t, f.orgId, 'issue.created', {
      issue: issueSnapshotFixture({ title: 'Emitted just before deletion' }),
    });
    await deleteOrg(f);

    for (const key of [
      'notifications:event',
      'webhooks:event',
      'automations:event',
      'integrations:event',
    ] as const) {
      expect(await processJob(t.ctx, key, { eventId: event.id }), key).toEqual({
        skipped: 'organization_deleted',
      });
    }
    expect(await deliveriesOf(endpointId)).toHaveLength(0);
  });

  it('pending webhook deliveries are neither sent nor re-enqueued by the sweep', async () => {
    const f = await createOrgFixture(t, 'Deleted Deliveries');
    const endpointId = await webhookEndpoint(f);
    const event = await emitTestEvent(t, f.orgId, 'issue.created', {
      issue: issueSnapshotFixture({ title: 'Queued before deletion' }),
    });
    await webhooksConsumer.handle(t.ctx, event);
    const [delivery] = await deliveriesOf(endpointId);
    expect(delivery?.status).toBe('pending');
    await deleteOrg(f);
    // Make it overdue so the sweep would consider it lost.
    await t.ctx.db
      .update(schema.webhookDeliveries)
      .set({ nextAttemptAt: new Date(Date.now() - 10 * 60_000) })
      .where(eq(schema.webhookDeliveries.id, delivery!.id));
    t.queues.jobs.length = 0;

    expect(await deliverWebhook(t.ctx, delivery!.id)).toMatchObject({
      outcome: 'skipped',
      reason: 'organization_deleted',
    });
    expect(receiver.received).toHaveLength(0);
    await sweepWebhookDeliveries(t.ctx);
    expect(
      t.queues.jobs.filter(
        (j) =>
          j.key === 'webhooks:deliver' &&
          (j.data as { deliveryId: string }).deliveryId === delivery!.id,
      ),
    ).toHaveLength(0);
  });

  it('its slug is free again, and its members no longer see it', async () => {
    const f = await createOrgFixture(t, 'Deleted Slug');
    await deleteOrg(f);
    const mine = await api().as(f.owner).get('/api/v1/orgs');
    expect(mine.statusCode).toBe(200);
    expect(mine.json().data.map((o: { id: string }) => o.id)).not.toContain(f.orgId);
    const again = await api().as(f.admin).post('/api/v1/orgs', { name: 'Reborn', slug: f.slug });
    expect(again.statusCode, again.body).toBe(201);
    expect(again.json().data.slug).toBe(f.slug);
    expect((await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/teams`)).statusCode).toBe(404);
  });

  it('recurring issues stop producing instances', async () => {
    const f = await createOrgFixture(t, 'Deleted Recurring');
    const source = await createIssue(t, f.orgId, f.member, {
      teamId: f.teamId,
      title: 'Daily standup notes (deleted org)',
      recurrence: { frequency: 'daily', interval: 1, startDate: '2026-01-01' },
    });
    await t.ctx.db
      .update(schema.issues)
      .set({ nextRecurrenceDate: '2026-01-02' })
      .where(eq(schema.issues.id, source.id));
    await deleteOrg(f);

    await runRecurringIssues(t.ctx);
    const rows = await t.ctx.db
      .select({ id: schema.issues.id })
      .from(schema.issues)
      .where(
        and(
          eq(schema.issues.organizationId, f.orgId),
          eq(schema.issues.title, 'Daily standup notes (deleted org)'),
        ),
      );
    expect(rows).toHaveLength(1);
  });
});
