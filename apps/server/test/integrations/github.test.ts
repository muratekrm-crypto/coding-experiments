import { createHmac, randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssueDirect } from '../webhooks/helpers';

let t: TestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'GitHub');
});

const api = () => apiClient(t.app);

async function githubIntegration(
  fx: OrgFixture,
  config: Record<string, unknown> = {},
): Promise<{ id: string; secret: string }> {
  const res = await api()
    .as(fx.admin)
    .post(`/api/v1/orgs/${fx.orgId}/integrations`, { provider: 'github', name: 'GitHub', config });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data;
}

function sign(secret: string, raw: string): string {
  return `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`;
}

async function deliver(
  integration: { id: string; secret: string },
  event: string,
  payload: unknown,
  opts: { deliveryId?: string; raw?: string; signature?: string | null } = {},
) {
  const raw = opts.raw ?? JSON.stringify(payload);
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-github-event': event,
    'x-github-delivery': opts.deliveryId ?? randomUUID(),
  };
  if (opts.signature !== null)
    headers['x-hub-signature-256'] = opts.signature ?? sign(integration.secret, raw);
  return t.app.inject({
    method: 'POST',
    url: `/api/v1/integrations/github/${integration.id}/webhook`,
    headers,
    payload: raw,
  });
}

const pr = (action: string, title: string, extra: Record<string, unknown> = {}) => ({
  action,
  repository: { full_name: 'acme/api' },
  pull_request: {
    number: 42,
    title,
    html_url: 'https://github.com/acme/api/pull/42',
    merged: false,
    head: { ref: 'feature/no-ref' },
    ...extra,
  },
});

async function activitiesOf(issueId: string) {
  return t.ctx.db
    .select()
    .from(schema.activities)
    .where(eq(schema.activities.entityId, issueId))
    .orderBy(desc(schema.activities.createdAt));
}

async function issueRow(id: string) {
  const [row] = await t.ctx.db
    .select({ issue: schema.issues, stateType: schema.workflowStates.type })
    .from(schema.issues)
    .innerJoin(schema.workflowStates, eq(schema.workflowStates.id, schema.issues.stateId))
    .where(eq(schema.issues.id, id));
  return row!;
}

describe('GitHub inbound webhook', () => {
  it('links an opened pull request to issues mentioned in its title and branch', async () => {
    const gh = await githubIntegration(f);
    const a = await createIssueDirect(t, f.orgId, f.teamId, 'Login broken');
    const b = await createIssueDirect(t, f.orgId, f.teamId, 'Cleanup');
    const res = await deliver(
      gh,
      'pull_request',
      pr('opened', `${a.identifier}: fix login`, {
        head: { ref: `feature/${b.identifier.toLowerCase()}-cleanup` },
      }),
    );
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data).toEqual({
      received: true,
      duplicate: false,
      linked: expect.arrayContaining([a.identifier, b.identifier]),
    });
    const [act] = await activitiesOf(a.id);
    expect(act).toMatchObject({
      action: 'github.pr_opened',
      actorType: 'integration',
      actorId: null,
      entityType: 'issue',
      teamId: f.teamId,
    });
    expect(act!.changes).toEqual({
      pullRequest: {
        from: null,
        to: {
          number: 42,
          title: `${a.identifier}: fix login`,
          url: 'https://github.com/acme/api/pull/42',
          repository: 'acme/api',
        },
      },
    });
    expect(await activitiesOf(b.id)).toHaveLength(1);
    // Opening does not change the issue state.
    expect((await issueRow(a.id)).issue.stateId).toBe(a.stateId);
  });

  it('verifies the X-Hub-Signature-256 HMAC over the raw body (401 otherwise)', async () => {
    const gh = await githubIntegration(f);
    const issue = await createIssueDirect(t, f.orgId, f.teamId);
    const body = pr('opened', `${issue.identifier} x`);
    const raw = JSON.stringify(body);
    for (const signature of [
      null,
      'sha256=deadbeef',
      sign('wrong-secret', raw),
      sign(gh.secret, `${raw} `),
    ]) {
      const res = await deliver(gh, 'pull_request', body, { signature });
      expect(res.statusCode).toBe(401);
    }
    expect(await activitiesOf(issue.id)).toHaveLength(0);
    const events = await t.ctx.db
      .select()
      .from(schema.integrationEvents)
      .where(eq(schema.integrationEvents.integrationId, gh.id));
    expect(events).toHaveLength(0);
  });

  it('signs the exact bytes: whitespace and unicode escapes are preserved (raw body)', async () => {
    const gh = await githubIntegration(f);
    const issue = await createIssueDirect(t, f.orgId, f.teamId);
    const raw = `{\n  "action": "opened",\n  "repository": {"full_name": "acme/api"},\n  "pull_request": {"number": 7, "title": "${issue.identifier} caf\\u00e9", "html_url": "https://github.com/acme/api/pull/7", "head": {"ref": "x"}}\n}`;
    const res = await deliver(gh, 'pull_request', null, { raw });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data.linked).toEqual([issue.identifier]);
    const [act] = await activitiesOf(issue.id);
    expect(
      (act!.changes as unknown as { pullRequest: { to: { title: string } } }).pullRequest.to.title,
    ).toBe(`${issue.identifier} café`);
  });

  it('deduplicates redeliveries by X-GitHub-Delivery', async () => {
    const gh = await githubIntegration(f);
    const issue = await createIssueDirect(t, f.orgId, f.teamId);
    const deliveryId = randomUUID();
    const body = pr('opened', `${issue.identifier} once`);
    const first = await deliver(gh, 'pull_request', body, { deliveryId });
    const [second, third] = await Promise.all([
      deliver(gh, 'pull_request', body, { deliveryId }),
      deliver(gh, 'pull_request', body, { deliveryId }),
    ]);
    expect(first.json().data.duplicate).toBe(false);
    expect(second.statusCode).toBe(200);
    expect(second.json().data.duplicate).toBe(true);
    expect(third.json().data.duplicate).toBe(true);
    expect(await activitiesOf(issue.id)).toHaveLength(1);
    const events = await t.ctx.db
      .select()
      .from(schema.integrationEvents)
      .where(eq(schema.integrationEvents.integrationId, gh.id));
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ externalId: deliveryId, type: 'pull_request.opened' });
    expect(events[0]!.processedAt).not.toBeNull();
  });

  it('on merge moves linked issues to the first completed state as the integration', async () => {
    const gh = await githubIntegration(f);
    const issue = await createIssueDirect(t, f.orgId, f.teamId);
    const before = await issueRow(issue.id);
    const res = await deliver(
      gh,
      'pull_request',
      pr('closed', `Fixes ${issue.identifier}`, { merged: true }),
    );
    expect(res.statusCode, res.body).toBe(200);
    const after = await issueRow(issue.id);
    expect(after.stateType).toBe('completed');
    expect(after.issue.completedAt).not.toBeNull();
    expect(after.issue.version).toBe(before.issue.version + 1);

    const acts = await activitiesOf(issue.id);
    expect(acts.map((a) => a.action).sort()).toEqual(['github.pr_merged', 'updated']);
    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, issue.id),
          eq(schema.outboxEvents.type, 'issue.updated'),
        ),
      );
    expect(event!.actor).toEqual({ type: 'integration', id: gh.id });
    const payload = event!.payload as {
      changedFields: string[];
      previous: { stateId: string };
      issue: { stateType: string };
    };
    expect(payload.changedFields).toEqual(['stateId']);
    expect(payload.previous.stateId).toBe(issue.stateId);
    expect(payload.issue.stateType).toBe('completed');

    // A second merge notification (e.g. different delivery) does not re-complete it.
    await deliver(gh, 'pull_request', pr('closed', `Fixes ${issue.identifier}`, { merged: true }));
    const events = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, issue.id),
          eq(schema.outboxEvents.type, 'issue.updated'),
        ),
      );
    expect(events).toHaveLength(1);
  });

  it('respects moveOnMerge=false, closed-without-merge, team filters and repository allowlists', async () => {
    const noMove = await githubIntegration(f, { moveOnMerge: false });
    const issue = await createIssueDirect(t, f.orgId, f.teamId);
    await deliver(noMove, 'pull_request', pr('closed', issue.identifier, { merged: true }));
    expect((await issueRow(issue.id)).stateType).toBe('started');
    expect((await activitiesOf(issue.id)).map((a) => a.action)).toEqual(['github.pr_merged']);

    const plain = await githubIntegration(f);
    const other = await createIssueDirect(t, f.orgId, f.teamId);
    const closed = await deliver(plain, 'pull_request', pr('closed', other.identifier));
    expect(closed.json().data.linked).toEqual([]);
    expect(await activitiesOf(other.id)).toHaveLength(0);

    const [team2] = await t.ctx.db
      .insert(schema.teams)
      .values({ organizationId: f.orgId, name: `Second ${Date.now()}`, key: 'SEC' })
      .returning({ id: schema.teams.id });
    const filtered = await githubIntegration(f, { teamIds: [team2!.id] });
    const res = await deliver(filtered, 'pull_request', pr('opened', other.identifier));
    expect(res.json().data.linked).toEqual([]);

    const allowlisted = await githubIntegration(f, { repositories: ['acme/web'] });
    const res2 = await deliver(allowlisted, 'pull_request', pr('opened', other.identifier));
    expect(res2.json().data.linked).toEqual([]);
    expect(await activitiesOf(other.id)).toHaveLength(0);
  });

  it('links pushed commits by message and branch name', async () => {
    const gh = await githubIntegration(f);
    const a = await createIssueDirect(t, f.orgId, f.teamId);
    const b = await createIssueDirect(t, f.orgId, f.teamId);
    const res = await deliver(gh, 'push', {
      ref: `refs/heads/${b.identifier}-work`,
      repository: { full_name: 'acme/api' },
      commits: [
        {
          id: 'a'.repeat(40),
          message: `${a.identifier}: first\n\nmore`,
          url: 'https://github.com/c/1',
        },
        { id: 'b'.repeat(40), message: 'unrelated', url: 'https://github.com/c/2' },
      ],
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data.linked.sort()).toEqual([a.identifier, b.identifier].sort());
    const [actA] = await activitiesOf(a.id);
    expect(actA!.action).toBe('github.commits_pushed');
    expect(
      (
        actA!.changes as unknown as {
          commits: { to: { commits: Array<{ sha: string; message: string }> } };
        }
      ).commits.to.commits,
    ).toEqual([
      { sha: 'a'.repeat(12), message: `${a.identifier}: first`, url: 'https://github.com/c/1' },
    ]);
    const [actB] = await activitiesOf(b.id);
    // The branch references B, so every commit of the push is linked to it.
    expect(
      (actB!.changes as unknown as { commits: { to: { commits: unknown[] } } }).commits.to.commits,
    ).toHaveLength(2);
  });

  it('never touches issues of another organization', async () => {
    const g = await createOrgFixture(t, 'GitHub other');
    const theirs = await createIssueDirect(t, g.orgId, g.teamId);
    const gh = await githubIntegration(f);
    const res = await deliver(
      gh,
      'pull_request',
      pr('closed', theirs.identifier, { merged: true }),
    );
    expect(res.statusCode).toBe(200);
    expect(await activitiesOf(theirs.id)).toHaveLength(0);
    expect((await issueRow(theirs.id)).stateType).toBe('started');
  });

  it('answers pings; ignores unknown events; disabled/unknown integrations are 404', async () => {
    const gh = await githubIntegration(f);
    const ping = await deliver(gh, 'ping', { zen: 'Design for failure.' });
    expect(ping.statusCode).toBe(200);
    expect(ping.json().data).toEqual({ received: true, duplicate: false, linked: [] });
    const other = await deliver(gh, 'issues', { action: 'opened' });
    expect(other.statusCode).toBe(200);

    const missingHeader = await t.app.inject({
      method: 'POST',
      url: `/api/v1/integrations/github/${gh.id}/webhook`,
      headers: { 'content-type': 'application/json', 'x-hub-signature-256': sign(gh.secret, '{}') },
      payload: '{}',
    });
    expect(missingHeader.statusCode).toBe(400);

    await api()
      .as(f.admin)
      .patch(`/api/v1/orgs/${f.orgId}/integrations/${gh.id}`, { enabled: false });
    expect((await deliver(gh, 'ping', {})).statusCode).toBe(404);
    expect((await deliver({ ...gh, id: randomUUID() }, 'ping', {})).statusCode).toBe(404);

    const email = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/integrations`, {
        provider: 'email',
        name: 'Inbox',
        config: { teamId: f.teamId },
      });
    expect((await deliver({ id: email.json().data.id, secret: 'x' }, 'ping', {})).statusCode).toBe(
      404,
    );
  });

  it('the old secret stops working after rotation', async () => {
    const gh = await githubIntegration(f);
    const rotated = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/integrations/${gh.id}/rotate-secret`);
    const secret = rotated.json().data.secret as string;
    expect((await deliver(gh, 'ping', {})).statusCode).toBe(401);
    expect((await deliver({ id: gh.id, secret }, 'ping', {})).statusCode).toBe(200);
  });
});
