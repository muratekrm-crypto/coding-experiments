import { and, eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { integrationsConsumer } from '../../src/modules/integrations/consumer';
import { verifyWebhookSignature } from '../../src/modules/webhooks/signature';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  emitTestEvent,
  issueSnapshotFixture,
  startReceiver,
  type Receiver,
} from '../webhooks/helpers';

let t: TestApp;
let slack: Receiver;
beforeAll(async () => {
  t = await createTestApp();
  slack = await startReceiver('/services/T000/B000/secretpart');
});
beforeEach(() => {
  slack.received.length = 0;
  slack.respond(() => ({ status: 200, body: 'ok' }));
});

const api = () => apiClient(t.app);

async function slackIntegration(fx: OrgFixture, config: Record<string, unknown>) {
  const res = await api().as(fx.admin).post(`/api/v1/orgs/${fx.orgId}/integrations`, {
    provider: 'slack',
    name: 'Slack',
    config,
    webhookUrl: slack.url,
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string };
}

const issueCreated = (fx: OrgFixture, teamId = fx.teamId) =>
  emitTestEvent(t, fx.orgId, 'issue.created', {
    issue: issueSnapshotFixture({ identifier: 'OUT-7', title: 'Ship <it> & more', teamId }),
  });

describe('Slack forwarding (integrations consumer)', () => {
  it('posts Slack-formatted text for subscribed events, once per event', async () => {
    const g = await createOrgFixture(t, 'Slack once');
    const integration = await slackIntegration(g, { events: ['issue.created'] });
    const event = await issueCreated(g);
    await integrationsConsumer.handle(t.ctx, event);
    await integrationsConsumer.handle(t.ctx, event); // redelivered job: no duplicate post

    expect(slack.received).toHaveLength(1);
    const req = slack.received[0]!;
    expect(req.headers['content-type']).toBe('application/json');
    expect(req.headers['user-agent']).toBe('Nexus-Integrations/1.0');
    const { text } = JSON.parse(req.body) as { text: string };
    expect(text).toBe(
      `New issue <http://localhost:3000/${g.slug}/issue/OUT-7|OUT-7 Ship &lt;it&gt; &amp; more> in Todo`,
    );
    expect(req.body).not.toContain('secretpart');
    const [row] = await t.ctx.db
      .select()
      .from(schema.integrationEvents)
      .where(
        and(
          eq(schema.integrationEvents.integrationId, integration.id),
          eq(schema.integrationEvents.externalId, `outbound:${event.id}`),
        ),
      );
    expect(row!.processedAt).not.toBeNull();
  });

  it('skips unsubscribed types, other teams, private chat and disabled integrations', async () => {
    const g = await createOrgFixture(t, 'Slack filter');
    const filtered = await slackIntegration(g, {
      events: ['issue.created', 'message.created'],
      teamIds: [g.teamId],
    });
    await integrationsConsumer.handle(
      t.ctx,
      await emitTestEvent(t, g.orgId, 'project.created', {
        project: { id: g.teamId, name: 'P', leadId: null, teamIds: [] },
      }),
    );
    await integrationsConsumer.handle(
      t.ctx,
      await issueCreated(g, '0190f0e0-0000-7000-8000-00000000ffff'),
    );
    await integrationsConsumer.handle(
      t.ctx,
      await emitTestEvent(t, g.orgId, 'message.created', {
        message: {
          id: '0190f0e0-0000-7000-8000-000000000401',
          channelId: g.channelId,
          authorId: null,
          threadRootId: null,
          excerpt: 'private stuff',
          mentionedUserIds: [],
        },
        channel: { id: g.channelId, type: 'private', name: 'secret-room' },
      }),
    );
    expect(slack.received).toHaveLength(0);

    await integrationsConsumer.handle(t.ctx, await issueCreated(g));
    expect(slack.received).toHaveLength(1);

    await api()
      .as(g.admin)
      .patch(`/api/v1/orgs/${g.orgId}/integrations/${filtered.id}`, { enabled: false });
    await integrationsConsumer.handle(t.ctx, await issueCreated(g));
    expect(slack.received).toHaveLength(1);
  });

  it('records failures, retries only what failed, and clears the error on success', async () => {
    const g = await createOrgFixture(t, 'Slack retry');
    const integration = await slackIntegration(g, { events: ['issue.created'] });
    slack.respond(() => ({ status: 500, body: 'invalid_payload' }));
    const event = await issueCreated(g);
    await expect(integrationsConsumer.handle(t.ctx, event)).rejects.toThrow(/will retry/);
    const failed = await api()
      .as(g.admin)
      .get(`/api/v1/orgs/${g.orgId}/integrations/${integration.id}`);
    expect(failed.json().data.lastError).toBe('Receiver responded with HTTP 500');
    const events = await api()
      .as(g.admin)
      .get(`/api/v1/orgs/${g.orgId}/integrations/${integration.id}/events`);
    expect(events.json().data[0]).toMatchObject({
      externalId: `outbound:${event.id}`,
      processedAt: null,
      error: 'Receiver responded with HTTP 500',
    });

    slack.respond(() => ({ status: 200 }));
    await integrationsConsumer.handle(t.ctx, event);
    expect(slack.received).toHaveLength(2);
    const ok = await api()
      .as(g.admin)
      .get(`/api/v1/orgs/${g.orgId}/integrations/${integration.id}`);
    expect(ok.json().data.lastError).toBeNull();
    await integrationsConsumer.handle(t.ctx, event);
    expect(slack.received).toHaveLength(2);
  });

  it('never sends one organization’s events to another organization’s Slack', async () => {
    const g = await createOrgFixture(t, 'Slack tenant A');
    const h = await createOrgFixture(t, 'Slack tenant B');
    await slackIntegration(h, { events: ['issue.created'] });
    await integrationsConsumer.handle(t.ctx, await issueCreated(g));
    expect(slack.received).toHaveLength(0);
  });
});

describe('generic webhook integration', () => {
  it('POSTs the event JSON signed with the integration secret', async () => {
    const g = await createOrgFixture(t, 'Generic');
    const target = await startReceiver('/in');
    const res = await api()
      .as(g.admin)
      .post(`/api/v1/orgs/${g.orgId}/integrations`, {
        provider: 'webhook',
        name: 'Generic',
        config: { url: target.url, events: ['issue.created'] },
      });
    const secret = res.json().data.secret as string;
    const event = await issueCreated(g);
    await integrationsConsumer.handle(t.ctx, event);
    expect(target.received).toHaveLength(1);
    const req = target.received[0]!;
    expect(
      verifyWebhookSignature(secret, req.headers['nexus-signature'] as string, req.body).ok,
    ).toBe(true);
    expect(req.headers['nexus-event-id']).toBe(event.id);
    expect(JSON.parse(req.body)).toMatchObject({
      id: event.id,
      type: 'issue.created',
      organizationId: g.orgId,
      data: { issue: { identifier: 'OUT-7' } },
    });
  });
});
