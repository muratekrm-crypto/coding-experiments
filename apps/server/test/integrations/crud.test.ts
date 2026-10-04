import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Integr'), createOrgFixture(t, 'Other Integr')]);
});

const api = () => apiClient(t.app);
const base = (orgId: string) => `/api/v1/orgs/${orgId}/integrations`;
const SLACK_URL = 'https://hooks.slack.com/services/T000/B000/sEcReTpArT123';

const slack = (extra: Record<string, unknown> = {}) => ({
  provider: 'slack',
  name: 'Eng Slack',
  config: { events: ['issue.created', 'issue.updated'] },
  webhookUrl: SLACK_URL,
  ...extra,
});

async function rowOf(id: string) {
  const [row] = await t.ctx.db
    .select()
    .from(schema.integrations)
    .where(eq(schema.integrations.id, id));
  return row!;
}

describe('creating integrations', () => {
  it('slack: the webhook URL is write-only and stored encrypted (AAD = integration id)', async () => {
    const res = await api().as(f.admin).post(base(f.orgId), slack());
    expect(res.statusCode, res.body).toBe(201);
    const data = res.json().data;
    expect(data).toMatchObject({
      provider: 'slack',
      name: 'Eng Slack',
      enabled: true,
      hasSecret: true,
      secret: null,
      inboundUrl: null,
      lastError: null,
      config: { events: ['issue.created', 'issue.updated'], teamIds: [] },
      createdBy: { id: f.admin.id },
    });
    expect(res.body).not.toContain('sEcReTpArT123');
    const row = await rowOf(data.id);
    expect(row.secretEncrypted).not.toContain('sEcReTpArT123');
    expect(t.ctx.secretBox.decrypt(row.secretEncrypted!, data.id)).toBe(SLACK_URL);
    expect(() => t.ctx.secretBox.decrypt(row.secretEncrypted!, f.orgId)).toThrow();

    const list = await api().as(f.admin).get(base(f.orgId));
    const one = await api()
      .as(f.admin)
      .get(`${base(f.orgId)}/${data.id}`);
    for (const body of [list.body, one.body]) expect(body).not.toContain('sEcReTpArT123');
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, data.id),
          eq(schema.auditLogs.action, 'integration.created'),
        ),
      );
    expect(audit!.metadata).toEqual({ provider: 'slack', name: 'Eng Slack' });
  });

  it('github: generates a secret (returned once) unless one is supplied', async () => {
    const generated = await api()
      .as(f.admin)
      .post(base(f.orgId), { provider: 'github', name: 'GH' });
    expect(generated.statusCode).toBe(201);
    const data = generated.json().data;
    expect(data.secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(data.config).toEqual({ repositories: [], teamIds: [], moveOnMerge: true });
    expect(data.inboundUrl).toBe(
      `http://localhost:4000/api/v1/integrations/github/${data.id}/webhook`,
    );
    expect(
      (
        await api()
          .as(f.admin)
          .get(`${base(f.orgId)}/${data.id}`)
      ).body,
    ).not.toContain(data.secret);

    const supplied = await api()
      .as(f.admin)
      .post(base(f.orgId), {
        provider: 'github',
        name: 'GH2',
        secret: 'my-own-github-secret-123',
        config: { repositories: ['acme/api'], teamIds: [f.teamId], moveOnMerge: false },
      });
    expect(supplied.statusCode).toBe(201);
    expect(supplied.json().data.secret).toBeNull();
    const row = await rowOf(supplied.json().data.id);
    expect(t.ctx.secretBox.decrypt(row.secretEncrypted!, row.id)).toBe('my-own-github-secret-123');
  });

  it('email: returns the inbound token once and never exposes its hash', async () => {
    const res = await api()
      .as(f.admin)
      .post(base(f.orgId), {
        provider: 'email',
        name: 'Support inbox',
        config: { teamId: f.teamId },
      });
    expect(res.statusCode).toBe(201);
    const data = res.json().data;
    expect(data.secret).toMatch(/^nxe_/);
    expect(data.config).toEqual({ teamId: f.teamId });
    expect(data.hasSecret).toBe(true);
    expect(data.inboundUrl).toContain(`/api/v1/integrations/email/${data.id}/inbound`);
    const row = await rowOf(data.id);
    expect(row.config).toHaveProperty('inboundTokenHash');
    const got = await api()
      .as(f.admin)
      .get(`${base(f.orgId)}/${data.id}`);
    expect(got.body).not.toContain('inboundTokenHash');
    expect(got.body).not.toContain(data.secret);
  });

  it('webhook: validates the target URL and signs with a generated secret', async () => {
    const res = await api()
      .as(f.admin)
      .post(base(f.orgId), {
        provider: 'webhook',
        name: 'Zap',
        config: { url: 'https://example.com/in', events: ['project.created'] },
      });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.secret).toMatch(/^whsec_/);
  });

  it.each([
    ['unknown provider', { provider: 'jira', name: 'x', config: {} }],
    ['slack without url', { provider: 'slack', name: 'x', config: { events: ['issue.created'] } }],
    ['slack without events', slack({ config: { events: [] } })],
    ['slack unknown event', slack({ config: { events: ['issue.exploded'] } })],
    ['slack with a secret field', slack({ secret: 'x'.repeat(20) })],
    [
      'github bad repository',
      { provider: 'github', name: 'x', config: { repositories: ['nope'] } },
    ],
    ['github short secret', { provider: 'github', name: 'x', secret: 'short' }],
    ['email without team', { provider: 'email', name: 'x', config: {} }],
    [
      'config extra key',
      {
        provider: 'email',
        name: 'x',
        config: { teamId: '0190f0e0-0000-7000-8000-000000000001', x: 1 },
      },
    ],
    ['missing name', { provider: 'github' }],
  ])('rejects invalid input: %s', async (_label, body) => {
    expect((await api().as(f.admin).post(base(f.orgId), body)).statusCode).toBe(400);
  });

  it('team ids in the configuration must belong to the organization (404)', async () => {
    const res = await api()
      .as(f.admin)
      .post(base(f.orgId), { provider: 'email', name: 'x', config: { teamId: g.teamId } });
    expect(res.statusCode).toBe(404);
    const res2 = await api()
      .as(f.admin)
      .post(base(f.orgId), slack({ config: { events: ['issue.created'], teamIds: [g.teamId] } }));
    expect(res2.statusCode).toBe(404);
  });
});

describe('authorization', () => {
  it('is admin-only: members, guests and viewers get 403; outsiders 404', async () => {
    const created = await api().as(f.owner).post(base(f.orgId), slack());
    const id = created.json().data.id;
    for (const user of [f.member, f.guest, f.viewer]) {
      expect((await api().as(user).get(base(f.orgId))).statusCode).toBe(403);
      expect((await api().as(user).post(base(f.orgId), slack())).statusCode).toBe(403);
      expect(
        (
          await api()
            .as(user)
            .patch(`${base(f.orgId)}/${id}`, { name: 'x' })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await api()
            .as(user)
            .delete(`${base(f.orgId)}/${id}`)
        ).statusCode,
      ).toBe(403);
    }
    expect(
      (
        await api()
          .as(f.outsider)
          .get(`${base(f.orgId)}/${id}`)
      ).statusCode,
    ).toBe(404);
  });

  it('cross-tenant integration ids are 404', async () => {
    const theirs = (await api().as(g.admin).post(base(g.orgId), slack())).json().data.id;
    for (const res of [
      await api()
        .as(f.admin)
        .get(`${base(f.orgId)}/${theirs}`),
      await api()
        .as(f.admin)
        .patch(`${base(f.orgId)}/${theirs}`, { enabled: false }),
      await api()
        .as(f.admin)
        .delete(`${base(f.orgId)}/${theirs}`),
      await api()
        .as(f.admin)
        .post(`${base(f.orgId)}/${theirs}/rotate-secret`),
      await api()
        .as(f.admin)
        .get(`${base(f.orgId)}/${theirs}/events`),
    ])
      expect(res.statusCode).toBe(404);
    expect((await rowOf(theirs)).enabled).toBe(true);
  });
});

describe('updating, rotating and deleting', () => {
  it('re-validates config per provider and keeps the email token across config edits', async () => {
    const email = (
      await api()
        .as(f.admin)
        .post(base(f.orgId), { provider: 'email', name: 'Inbox', config: { teamId: f.teamId } })
    ).json().data;
    const before = (await rowOf(email.id)).config;
    const bad = await api()
      .as(f.admin)
      .patch(`${base(f.orgId)}/${email.id}`, { config: { teamId: 'nope' } });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.details.issues[0].path).toBe('body.config.teamId');
    const ok = await api()
      .as(f.admin)
      .patch(`${base(f.orgId)}/${email.id}`, { config: { teamId: f.teamId }, name: 'Renamed' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.name).toBe('Renamed');
    expect((await rowOf(email.id)).config).toEqual(before);
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${base(f.orgId)}/${email.id}`, { secret: 'x'.repeat(20) })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${base(f.orgId)}/${email.id}`, {})
      ).statusCode,
    ).toBe(400);
  });

  it('replaces the Slack URL via webhookUrl only', async () => {
    const s = (await api().as(f.admin).post(base(f.orgId), slack())).json().data;
    const next = 'https://hooks.slack.com/services/T1/B1/newpart';
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${base(f.orgId)}/${s.id}`, { webhookUrl: next })
      ).statusCode,
    ).toBe(200);
    const row = await rowOf(s.id);
    expect(t.ctx.secretBox.decrypt(row.secretEncrypted!, s.id)).toBe(next);
    expect(
      (
        await api()
          .as(f.admin)
          .post(`${base(f.orgId)}/${s.id}/rotate-secret`)
      ).statusCode,
    ).toBe(422);
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${base(f.orgId)}/${s.id}`, { secret: 'x'.repeat(20) })
      ).statusCode,
    ).toBe(400);
  });

  it('rotates GitHub secrets and email tokens (returned once)', async () => {
    const gh = (
      await api().as(f.admin).post(base(f.orgId), { provider: 'github', name: 'GH' })
    ).json().data;
    const rotated = await api()
      .as(f.admin)
      .post(`${base(f.orgId)}/${gh.id}/rotate-secret`);
    expect(rotated.statusCode).toBe(200);
    expect(rotated.json().data.secret).not.toBe(gh.secret);
    const row = await rowOf(gh.id);
    expect(t.ctx.secretBox.decrypt(row.secretEncrypted!, gh.id)).toBe(rotated.json().data.secret);
    const audits = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, gh.id),
          eq(schema.auditLogs.action, 'integration.updated'),
        ),
      );
    expect(audits).toHaveLength(1);
    expect(JSON.stringify(audits[0]!.metadata)).not.toContain(rotated.json().data.secret);
  });

  it('deletes integrations (audited)', async () => {
    const s = (await api().as(f.admin).post(base(f.orgId), slack())).json().data;
    expect(
      (
        await api()
          .as(f.admin)
          .delete(`${base(f.orgId)}/${s.id}`)
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await api()
          .as(f.admin)
          .get(`${base(f.orgId)}/${s.id}`)
      ).statusCode,
    ).toBe(404);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, s.id),
          eq(schema.auditLogs.action, 'integration.deleted'),
        ),
      );
    expect(audit).toBeDefined();
  });

  it('lists with a provider filter and keyset pagination', async () => {
    const h = await createOrgFixture(t, 'Integr list');
    await api().as(h.admin).post(base(h.orgId), slack());
    await api().as(h.admin).post(base(h.orgId), { provider: 'github', name: 'GH' });
    await api().as(h.admin).post(base(h.orgId), { provider: 'github', name: 'GH 2' });
    const gh = await api()
      .as(h.admin)
      .get(`${base(h.orgId)}?provider=github&limit=1`);
    expect(gh.json().data).toHaveLength(1);
    expect(gh.json().pageInfo.hasMore).toBe(true);
    const rest = await api()
      .as(h.admin)
      .get(
        `${base(h.orgId)}?provider=github&limit=1&cursor=${encodeURIComponent(gh.json().pageInfo.nextCursor)}`,
      );
    expect(rest.json().data).toHaveLength(1);
    expect(rest.json().data[0].id).not.toBe(gh.json().data[0].id);
    expect(rest.json().pageInfo.hasMore).toBe(false);
  });
});

describe('SSRF protection for outbound integrations', () => {
  let strict: TestApp;
  let s: OrgFixture;
  beforeAll(async () => {
    strict = await createTestApp({ env: { WEBHOOKS_ALLOW_PRIVATE_URLS: 'false' } });
    s = await createOrgFixture(strict, 'Strict Integr');
  });

  it('rejects private Slack URLs and generic webhook URLs', async () => {
    const client = apiClient(strict.app).as(s.admin);
    const a = await client.post(base(s.orgId), slack({ webhookUrl: 'https://127.0.0.1/x' }));
    expect(a.statusCode).toBe(400);
    expect(a.json().error.details.issues[0].path).toBe('body.webhookUrl');
    const b = await client.post(base(s.orgId), {
      provider: 'webhook',
      name: 'x',
      config: { url: 'http://example.com/in', events: ['issue.created'] },
    });
    expect(b.statusCode).toBe(400);
    expect(b.json().error.details.issues[0].path).toBe('body.config.url');
    expect((await client.post(base(s.orgId), slack())).statusCode).toBe(201);
  });
});
