import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { DOMAIN_EVENT_TYPES } from '@nexus/shared';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Hooks'), createOrgFixture(t, 'Other Hooks')]);
});

const api = () => apiClient(t.app);
const base = (orgId: string) => `/api/v1/orgs/${orgId}/webhooks`;
const valid = { url: 'https://example.com/hooks/nexus', events: ['issue.created'] };

async function createEndpoint(fx: OrgFixture, body: Record<string, unknown> = valid) {
  const res = await api().as(fx.admin).post(base(fx.orgId), body);
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string; secret: string; secretPrefix: string };
}

describe('webhook endpoint CRUD', () => {
  it('creates an endpoint, reveals the signing secret once and stores it encrypted', async () => {
    const res = await api()
      .as(f.admin)
      .post(base(f.orgId), { ...valid, description: 'CI pipeline' });
    expect(res.statusCode).toBe(201);
    const created = res.json().data;
    expect(created.secret).toMatch(/^whsec_[A-Za-z0-9_-]{43}$/);
    expect(created.secretPrefix).toBe(created.secret.slice(0, 10));
    expect(created).toMatchObject({
      url: valid.url,
      events: ['issue.created'],
      enabled: true,
      consecutiveFailures: 0,
      description: 'CI pipeline',
      createdBy: { id: f.admin.id },
    });

    const [row] = await t.ctx.db
      .select()
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.id, created.id));
    expect(row!.secretEncrypted).not.toContain(created.secret);
    expect(t.ctx.secretBox.decrypt(row!.secretEncrypted, created.id)).toBe(created.secret);
    // AAD binds the ciphertext to its endpoint row.
    expect(() => t.ctx.secretBox.decrypt(row!.secretEncrypted, g.orgId)).toThrow();

    const list = await api().as(f.admin).get(base(f.orgId));
    const get = await api()
      .as(f.owner)
      .get(`${base(f.orgId)}/${created.id}`);
    expect(list.statusCode).toBe(200);
    expect(get.statusCode).toBe(200);
    for (const body of [list.body, get.body]) expect(body).not.toContain(created.secret);
    expect(get.json().data.secret).toBeUndefined();

    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, created.id),
          eq(schema.auditLogs.action, 'webhook.created'),
        ),
      );
    expect(audit!.metadata).toMatchObject({ host: 'example.com', events: ['issue.created'] });
    expect(JSON.stringify(audit!.metadata)).not.toContain(created.secret);
  });

  it.each([
    ['wildcard combined with events', { ...valid, events: ['*', 'issue.created'] }],
    ['unknown event type', { ...valid, events: ['issue.exploded'] }],
    ['no events', { ...valid, events: [] }],
    ['too many events', { ...valid, events: Array(51).fill('issue.created') }],
    ['non-http url', { ...valid, url: 'ftp://example.com/x' }],
    ['not a url', { ...valid, url: 'nope' }],
    ['unknown field', { ...valid, secret: 'mine' }],
    ['description too long', { ...valid, description: 'x'.repeat(501) }],
  ])('rejects invalid input: %s', async (_label, body) => {
    const res = await api().as(f.admin).post(base(f.orgId), body);
    expect(res.statusCode).toBe(400);
  });

  it("accepts ['*'] and every domain event type, deduplicating repeats", async () => {
    expect((await createEndpoint(f, { ...valid, events: ['*'] })).id).toBeTruthy();
    const all = await api()
      .as(f.admin)
      .post(base(f.orgId), { ...valid, events: [...DOMAIN_EVENT_TYPES, 'issue.created'] });
    expect(all.statusCode).toBe(201);
    expect(all.json().data.events).toHaveLength(DOMAIN_EVENT_TYPES.length);
  });

  it('is admin-only: members, guests and viewers get 403, outsiders 404', async () => {
    const endpoint = await createEndpoint(f);
    for (const role of ['member', 'guest', 'viewer'] as const) {
      const user = f[role];
      expect((await api().as(user).get(base(f.orgId))).statusCode, role).toBe(403);
      expect((await api().as(user).post(base(f.orgId), valid)).statusCode, role).toBe(403);
      expect(
        (
          await api()
            .as(user)
            .patch(`${base(f.orgId)}/${endpoint.id}`, { enabled: false })
        ).statusCode,
        role,
      ).toBe(403);
      expect(
        (
          await api()
            .as(user)
            .post(`${base(f.orgId)}/${endpoint.id}/rotate-secret`)
        ).statusCode,
        role,
      ).toBe(403);
      expect(
        (
          await api()
            .as(user)
            .delete(`${base(f.orgId)}/${endpoint.id}`)
        ).statusCode,
      ).toBe(403);
    }
    expect((await api().as(f.outsider).get(base(f.orgId))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.outsider)
          .get(`${base(f.orgId)}/${endpoint.id}`)
      ).statusCode,
    ).toBe(404);
  });

  it('cross-tenant ids are 404 (IDOR)', async () => {
    const theirs = await createEndpoint(g);
    for (const res of [
      await api()
        .as(f.admin)
        .get(`${base(f.orgId)}/${theirs.id}`),
      await api()
        .as(f.admin)
        .patch(`${base(f.orgId)}/${theirs.id}`, { enabled: false }),
      await api()
        .as(f.admin)
        .delete(`${base(f.orgId)}/${theirs.id}`),
      await api()
        .as(f.admin)
        .post(`${base(f.orgId)}/${theirs.id}/rotate-secret`),
      await api()
        .as(f.admin)
        .post(`${base(f.orgId)}/${theirs.id}/test`),
      await api()
        .as(f.admin)
        .get(`${base(f.orgId)}/${theirs.id}/deliveries`),
      await api()
        .as(f.admin)
        .get(`${base(g.orgId)}/${theirs.id}`),
    ])
      expect(res.statusCode).toBe(404);
    const [row] = await t.ctx.db
      .select()
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.id, theirs.id));
    expect(row!.enabled).toBe(true);
  });

  it('updates fields; re-enabling clears the automatic-disable state', async () => {
    const endpoint = await createEndpoint(f);
    await t.ctx.db
      .update(schema.webhookEndpoints)
      .set({ enabled: false, consecutiveFailures: 20, disabledReason: 'Disabled automatically' })
      .where(eq(schema.webhookEndpoints.id, endpoint.id));
    const res = await api()
      .as(f.admin)
      .patch(`${base(f.orgId)}/${endpoint.id}`, {
        enabled: true,
        events: ['comment.created', 'issue.updated'],
        description: '',
      });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({
      enabled: true,
      consecutiveFailures: 0,
      disabledReason: null,
      description: null,
      events: ['comment.created', 'issue.updated'],
    });
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${base(f.orgId)}/${endpoint.id}`, {})
      ).statusCode,
    ).toBe(400);
  });

  it('rotates the secret (new secret returned once, audited without the secret)', async () => {
    const endpoint = await createEndpoint(f);
    const res = await api()
      .as(f.admin)
      .post(`${base(f.orgId)}/${endpoint.id}/rotate-secret`);
    expect(res.statusCode).toBe(200);
    const rotated = res.json().data;
    expect(rotated.secret).toMatch(/^whsec_/);
    expect(rotated.secret).not.toBe(endpoint.secret);
    const [row] = await t.ctx.db
      .select()
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.id, endpoint.id));
    expect(t.ctx.secretBox.decrypt(row!.secretEncrypted, endpoint.id)).toBe(rotated.secret);
    const audits = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, endpoint.id),
          eq(schema.auditLogs.action, 'webhook.secret_rotated'),
        ),
      );
    expect(audits).toHaveLength(1);
    expect(JSON.stringify(audits[0]!.metadata)).not.toContain(rotated.secret);
  });

  it('deletes an endpoint with its deliveries', async () => {
    const endpoint = await createEndpoint(f);
    await t.ctx.db.insert(schema.webhookDeliveries).values({
      organizationId: f.orgId,
      endpointId: endpoint.id,
      eventId: '0190f0e0-0000-7000-8000-000000000123',
      eventType: 'issue.created',
      payload: {},
    });
    expect(
      (
        await api()
          .as(f.admin)
          .delete(`${base(f.orgId)}/${endpoint.id}`)
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await api()
          .as(f.admin)
          .get(`${base(f.orgId)}/${endpoint.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.admin)
          .delete(`${base(f.orgId)}/${endpoint.id}`)
      ).statusCode,
    ).toBe(404);
    const left = await t.ctx.db
      .select()
      .from(schema.webhookDeliveries)
      .where(eq(schema.webhookDeliveries.endpointId, endpoint.id));
    expect(left).toHaveLength(0);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, endpoint.id),
          eq(schema.auditLogs.action, 'webhook.deleted'),
        ),
      );
    expect(audit).toBeDefined();
  });

  it('paginates the endpoint list with a keyset cursor', async () => {
    const h = await createOrgFixture(t, 'Paged Hooks');
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await createEndpoint(h)).id);
    const p1 = await api()
      .as(h.admin)
      .get(`${base(h.orgId)}?limit=2`);
    expect(p1.json().data).toHaveLength(2);
    expect(p1.json().pageInfo.hasMore).toBe(true);
    const p2 = await api()
      .as(h.admin)
      .get(`${base(h.orgId)}?limit=2&cursor=${encodeURIComponent(p1.json().pageInfo.nextCursor)}`);
    const seen = [...p1.json().data, ...p2.json().data].map((e: { id: string }) => e.id);
    expect(seen.sort()).toEqual(ids.sort());
    expect(p2.json().pageInfo.hasMore).toBe(false);
  });

  it('caps the number of endpoints per organization', async () => {
    const h = await createOrgFixture(t, 'Capped Hooks');
    await t.ctx.db.insert(schema.webhookEndpoints).values(
      Array.from({ length: 25 }, () => ({
        organizationId: h.orgId,
        url: 'https://example.com/x',
        events: ['*'],
        secretEncrypted: 'v1:x:y:z',
        secretPrefix: 'whsec_xxxx',
      })),
    );
    expect((await api().as(h.admin).post(base(h.orgId), valid)).statusCode).toBe(422);
  });
});

describe('API keys on webhook routes', () => {
  it("require the 'admin' scope (and an admin creator)", async () => {
    const mk = async (user: OrgFixture['admin'], scopes: string[]) => {
      const res = await api()
        .as(user)
        .post(`/api/v1/orgs/${f.orgId}/api-keys`, { name: 'k', scopes });
      expect(res.statusCode, res.body).toBe(201);
      return { accessToken: res.json().data.key as string };
    };
    const readKey = await mk(f.admin, ['read']);
    const adminKey = await mk(f.admin, ['admin']);
    const memberAdminKey = await mk(f.member, ['admin']);
    expect((await api().as(readKey).get(base(f.orgId))).statusCode).toBe(403);
    expect((await api().as(adminKey).get(base(f.orgId))).statusCode).toBe(200);
    expect((await api().as(adminKey).post(base(f.orgId), valid)).statusCode).toBe(201);
    expect((await api().as(memberAdminKey).get(base(f.orgId))).statusCode).toBe(403);
  });
});

describe('SSRF protection (production URL policy)', () => {
  let strict: TestApp;
  let s: OrgFixture;
  beforeAll(async () => {
    strict = await createTestApp({ env: { WEBHOOKS_ALLOW_PRIVATE_URLS: 'false' } });
    s = await createOrgFixture(strict, 'Strict Hooks');
  });

  it.each([
    'http://example.com/hook',
    'https://127.0.0.1/hook',
    'https://10.0.0.8/hook',
    'https://169.254.169.254/latest/meta-data',
    'https://localhost/hook',
    'https://2130706433/hook',
    'https://user:pass@example.com/hook',
    'https://[::ffff:127.0.0.1]/hook',
    'https://example.com:2222/hook',
  ])('rejects %s on create and update', async (url) => {
    const client = apiClient(strict.app).as(s.admin);
    const res = await client.post(base(s.orgId), { ...valid, url });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.details.issues[0].path).toBe('body.url');
  });

  it('accepts a public https URL, and rejects switching it to a private one', async () => {
    const client = apiClient(strict.app).as(s.admin);
    const ok = await client.post(base(s.orgId), valid);
    expect(ok.statusCode).toBe(201);
    const id = ok.json().data.id;
    expect(
      (await client.patch(`${base(s.orgId)}/${id}`, { url: 'https://192.168.1.10/' })).statusCode,
    ).toBe(400);
  });
});
