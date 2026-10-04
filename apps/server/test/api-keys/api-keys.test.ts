import { Writable } from 'node:stream';
import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import pino from 'pino';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { loggerOptions } from '../../src/lib/logger';
import { apiClient, createTestApp, uniqueEmail, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

/** Everything the server logs during this suite (to prove keys never reach the logs). */
const logLines: string[] = [];
const logger = pino(
  loggerOptions({ level: 'trace', pretty: false, service: 'nexus-test' }),
  new Writable({
    write(chunk: Buffer, _enc, cb) {
      logLines.push(chunk.toString('utf8'));
      cb();
    },
  }),
);

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
beforeAll(async () => {
  t = await createTestApp({ overrides: { logger } });
  [f, g] = await Promise.all([createOrgFixture(t, 'Keys'), createOrgFixture(t, 'Other Keys')]);
});

const api = () => apiClient(t.app);
const keysUrl = (orgId: string) => `/api/v1/orgs/${orgId}/api-keys`;
const KEY_FORMAT = /^nxk_([a-z2-7]{8})_([A-Za-z0-9_-]{43})$/;

async function createKey(
  user: { accessToken: string },
  orgId: string,
  scopes: string[],
  extra: Record<string, unknown> = {},
): Promise<{ id: string; key: string; prefix: string; as: { accessToken: string } }> {
  const res = await api()
    .as(user)
    .post(keysUrl(orgId), { name: `key ${scopes.join('+')}`, scopes, ...extra });
  expect(res.statusCode, res.body).toBe(201);
  const data = res.json().data;
  return { id: data.id, key: data.key, prefix: data.prefix, as: { accessToken: data.key } };
}

describe('creating API keys', () => {
  it('returns nxk_<prefix>_<secret> once and stores only its sha256', async () => {
    const res = await api()
      .as(f.member)
      .post(keysUrl(f.orgId), { name: 'CI', scopes: ['read', 'issues:write'] });
    expect(res.statusCode).toBe(201);
    const data = res.json().data;
    const m = KEY_FORMAT.exec(data.key);
    expect(m).not.toBeNull();
    expect(data).toMatchObject({
      name: 'CI',
      prefix: m![1],
      scopes: ['read', 'issues:write'],
      status: 'active',
      revokedAt: null,
      expiresAt: null,
      lastUsedAt: null,
      createdBy: { id: f.member.id },
    });
    const [row] = await t.ctx.db
      .select()
      .from(schema.apiKeys)
      .where(eq(schema.apiKeys.id, data.id));
    expect(row!.keyHash).toBe(createHash('sha256').update(data.key).digest('hex'));
    expect(JSON.stringify(row)).not.toContain(m![2]);

    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(eq(schema.auditLogs.targetId, data.id), eq(schema.auditLogs.action, 'api_key.created')),
      );
    expect(audit!.metadata).toMatchObject({ prefix: m![1], scopes: ['read', 'issues:write'] });
    expect(JSON.stringify(audit)).not.toContain(m![2]);
  });

  it.each([
    ['no scopes', { name: 'x', scopes: [] }],
    ['unknown scope', { name: 'x', scopes: ['root'] }],
    ['duplicate scopes', { name: 'x', scopes: ['read', 'read'] }],
    ['missing name', { scopes: ['read'] }],
    ['bad expiry', { name: 'x', scopes: ['read'], expiresAt: 'tomorrow' }],
    ['past expiry', { name: 'x', scopes: ['read'], expiresAt: '2020-01-01T00:00:00Z' }],
    ['extra field', { name: 'x', scopes: ['read'], keyHash: 'abc' }],
  ])('rejects invalid input: %s', async (_label, body) => {
    expect((await api().as(f.member).post(keysUrl(f.orgId), body)).statusCode).toBe(400);
  });

  it('guests and viewers cannot create keys; outsiders get 404', async () => {
    for (const user of [f.guest, f.viewer])
      expect(
        (
          await api()
            .as(user)
            .post(keysUrl(f.orgId), { name: 'x', scopes: ['read'] })
        ).statusCode,
      ).toBe(403);
    expect(
      (
        await api()
          .as(f.outsider)
          .post(keysUrl(f.orgId), { name: 'x', scopes: ['read'] })
      ).statusCode,
    ).toBe(404);
  });

  it('API keys cannot create keys, whatever their scopes (credentials do not mint credentials)', async () => {
    for (const scopes of [['read', 'issues:write', 'teams:write'], ['admin']]) {
      const key = await createKey(f.admin, f.orgId, scopes);
      const res = await api()
        .as(key.as)
        .post(keysUrl(f.orgId), { name: 'x', scopes: ['read'] });
      expect(res.statusCode, scopes.join()).toBe(403);
    }
    // An admin key may still revoke keys (incident response).
    const victim = await createKey(f.member, f.orgId, ['read']);
    const admin = await createKey(f.admin, f.orgId, ['admin']);
    expect(
      (
        await api()
          .as(admin.as)
          .delete(`${keysUrl(f.orgId)}/${victim.id}`)
      ).statusCode,
    ).toBe(204);
  });

  it('concurrent creations get distinct prefixes and keys', async () => {
    const keys = await Promise.all(
      Array.from({ length: 8 }, () => createKey(f.member, f.orgId, ['read'])),
    );
    expect(new Set(keys.map((k) => k.prefix)).size).toBe(8);
    expect(new Set(keys.map((k) => k.key)).size).toBe(8);
  });
});

describe('authenticating with API keys', () => {
  it("enforces scopes on real routes: 'read' can list members but not invite; 'admin' can", async () => {
    const read = await createKey(f.admin, f.orgId, ['read']);
    const admin = await createKey(f.admin, f.orgId, ['admin']);
    expect((await api().as(read.as).get(`/api/v1/orgs/${f.orgId}/members`)).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(read.as)
          .post(`/api/v1/orgs/${f.orgId}/invitations`, { email: uniqueEmail('k') })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(admin.as)
          .post(`/api/v1/orgs/${f.orgId}/invitations`, { email: uniqueEmail('k') })
      ).statusCode,
    ).toBe(201);
  });

  it('a key never exceeds its creator’s role (member + admin scope cannot invite)', async () => {
    const key = await createKey(f.member, f.orgId, ['admin']);
    expect(
      (
        await api()
          .as(key.as)
          .post(`/api/v1/orgs/${f.orgId}/invitations`, { email: uniqueEmail('k') })
      ).statusCode,
    ).toBe(403);
  });

  it('revoked and expired keys are rejected with 401', async () => {
    const revoked = await createKey(f.member, f.orgId, ['read']);
    expect((await api().as(revoked.as).get(`/api/v1/orgs/${f.orgId}`)).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${keysUrl(f.orgId)}/${revoked.id}`)
      ).statusCode,
    ).toBe(204);
    expect((await api().as(revoked.as).get(`/api/v1/orgs/${f.orgId}`)).statusCode).toBe(401);

    const expiring = await createKey(f.member, f.orgId, ['read'], {
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    });
    expect((await api().as(expiring.as).get(`/api/v1/orgs/${f.orgId}`)).statusCode).toBe(200);
    await t.ctx.db
      .update(schema.apiKeys)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.apiKeys.id, expiring.id));
    expect((await api().as(expiring.as).get(`/api/v1/orgs/${f.orgId}`)).statusCode).toBe(401);
    const listed = await api()
      .as(f.member)
      .get(`${keysUrl(f.orgId)}/${expiring.id}`);
    expect(listed.json().data.status).toBe('expired');

    // A tampered key (valid prefix, wrong secret) is just invalid.
    const forged = revoked.key.slice(0, -4) + 'AAAA';
    expect(
      (await api().as({ accessToken: forged }).get(`/api/v1/orgs/${f.orgId}`)).statusCode,
    ).toBe(401);
  });

  it('a key for org A gets 404 on org B, even when its creator belongs to both', async () => {
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: g.orgId, userId: f.admin.id, role: 'admin' });
    const key = await createKey(f.admin, f.orgId, ['admin']);
    expect((await api().as(f.admin).get(`/api/v1/orgs/${g.orgId}/members`)).statusCode).toBe(200);
    for (const url of [
      `/api/v1/orgs/${g.orgId}`,
      `/api/v1/orgs/${g.orgId}/members`,
      keysUrl(g.orgId),
      `/api/v1/orgs/${g.orgId}/webhooks`,
    ])
      expect((await api().as(key.as).get(url)).statusCode, url).toBe(404);
    // Account-level endpoints reject API keys outright.
    expect((await api().as(key.as).get('/api/v1/auth/sessions')).statusCode).toBeGreaterThanOrEqual(
      401,
    );
  });

  it('records lastUsedAt when a key is used', async () => {
    const key = await createKey(f.member, f.orgId, ['read']);
    await api().as(key.as).get(`/api/v1/orgs/${f.orgId}`);
    let lastUsedAt: Date | null = null;
    for (let i = 0; i < 20 && !lastUsedAt; i++) {
      const [row] = await t.ctx.db
        .select()
        .from(schema.apiKeys)
        .where(eq(schema.apiKeys.id, key.id));
      lastUsedAt = row!.lastUsedAt;
      if (!lastUsedAt) await new Promise((r) => setTimeout(r, 50));
    }
    expect(lastUsedAt).not.toBeNull();
  });
});

describe('listing and managing keys', () => {
  it('members see only their own keys; admins see every key; secrets never appear', async () => {
    const h = await createOrgFixture(t, 'Key list');
    const mine = await createKey(h.member, h.orgId, ['read']);
    const adminKey = await createKey(h.admin, h.orgId, ['admin']);

    const asMember = await api().as(h.member).get(keysUrl(h.orgId));
    expect(asMember.statusCode).toBe(200);
    expect(asMember.json().data.map((k: { id: string }) => k.id)).toEqual([mine.id]);

    const asAdmin = await api().as(h.admin).get(keysUrl(h.orgId));
    expect(
      asAdmin
        .json()
        .data.map((k: { id: string }) => k.id)
        .sort(),
    ).toEqual([mine.id, adminKey.id].sort());
    const own = await api()
      .as(h.admin)
      .get(`${keysUrl(h.orgId)}?mine=true`);
    expect(own.json().data.map((k: { id: string }) => k.id)).toEqual([adminKey.id]);

    for (const body of [asMember.body, asAdmin.body]) {
      expect(body).not.toContain(mine.key);
      expect(body).not.toContain(KEY_FORMAT.exec(mine.key)![2]);
      expect(body).not.toContain(KEY_FORMAT.exec(adminKey.key)![2]);
      expect(body).not.toContain('keyHash');
    }
    const first = asAdmin.json().data[0];
    expect(Object.keys(first).sort()).toEqual(
      [
        'createdAt',
        'createdBy',
        'expiresAt',
        'id',
        'lastUsedAt',
        'name',
        'prefix',
        'revokedAt',
        'scopes',
        'status',
      ].sort(),
    );

    // Pagination + revoked filter.
    await api()
      .as(h.member)
      .delete(`${keysUrl(h.orgId)}/${mine.id}`);
    const p1 = await api()
      .as(h.admin)
      .get(`${keysUrl(h.orgId)}?limit=1`);
    expect(p1.json().pageInfo.hasMore).toBe(true);
    const active = await api()
      .as(h.admin)
      .get(`${keysUrl(h.orgId)}?includeRevoked=false`);
    expect(active.json().data.map((k: { id: string }) => k.id)).toEqual([adminKey.id]);

    // Viewers can list (their own: none).
    const asViewer = await api().as(h.viewer).get(keysUrl(h.orgId));
    expect(asViewer.json().data).toEqual([]);
  });

  it('only the owner renames; owner or admin revokes; others are refused', async () => {
    const h = await createOrgFixture(t, 'Key manage');
    const memberKey = await createKey(h.member, h.orgId, ['read']);
    const adminKey = await createKey(h.admin, h.orgId, ['read']);
    const url = (id: string) => `${keysUrl(h.orgId)}/${id}`;

    expect((await api().as(h.admin).patch(url(memberKey.id), { name: 'nope' })).statusCode).toBe(
      403,
    );
    const renamed = await api().as(h.member).patch(url(memberKey.id), { name: 'Renamed' });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json().data.name).toBe('Renamed');
    expect((await api().as(h.member).patch(url(memberKey.id), { name: '' })).statusCode).toBe(400);

    expect((await api().as(h.member).get(url(adminKey.id))).statusCode).toBe(403);
    expect((await api().as(h.member).delete(url(adminKey.id))).statusCode).toBe(403);
    expect((await api().as(h.admin).delete(url(memberKey.id))).statusCode).toBe(204);
    // Idempotent: a second revoke succeeds without a second audit entry.
    expect((await api().as(h.member).delete(url(memberKey.id))).statusCode).toBe(204);
    const audits = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, memberKey.id),
          eq(schema.auditLogs.action, 'api_key.revoked'),
        ),
      );
    expect(audits).toHaveLength(1);
    expect(audits[0]!.actorUserId).toBe(h.admin.id);
    expect(JSON.stringify(audits[0]!.metadata)).not.toContain(KEY_FORMAT.exec(memberKey.key)![2]);
  });

  it('cross-tenant key ids are 404', async () => {
    const theirs = await createKey(g.owner, g.orgId, ['read']);
    const url = `${keysUrl(f.orgId)}/${theirs.id}`;
    expect((await api().as(f.owner).get(url)).statusCode).toBe(404);
    expect((await api().as(f.owner).patch(url, { name: 'x' })).statusCode).toBe(404);
    expect((await api().as(f.owner).delete(url)).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .get(`${keysUrl(f.orgId)}/not-a-uuid`)
      ).statusCode,
    ).toBe(400);
    const [row] = await t.ctx.db
      .select()
      .from(schema.apiKeys)
      .where(eq(schema.apiKeys.id, theirs.id));
    expect(row!.revokedAt).toBeNull();
  });

  it('API keys need the admin scope to list or revoke keys', async () => {
    const read = await createKey(f.admin, f.orgId, ['read']);
    const target = await createKey(f.member, f.orgId, ['read']);
    expect((await api().as(read.as).get(keysUrl(f.orgId))).statusCode).toBe(403);
    expect(
      (
        await api()
          .as(read.as)
          .delete(`${keysUrl(f.orgId)}/${target.id}`)
      ).statusCode,
    ).toBe(403);
  });
});

describe('secrets in logs', () => {
  it('no key secret ever appears in server logs', async () => {
    const key = await createKey(f.admin, f.orgId, ['admin']);
    await api().as(key.as).get(keysUrl(f.orgId));
    await api()
      .as(f.admin)
      .delete(`${keysUrl(f.orgId)}/${key.id}`);
    await api().as(key.as).get(keysUrl(f.orgId)); // 401 path
    // Request-shaped log records carrying the key are redacted by the production logger config.
    t.ctx.logger.info(
      { req: { url: `/x?key=${key.key}` }, headers: { authorization: `Bearer ${key.key}` } },
      'request',
    );
    const all = logLines.join('\n');
    expect(all).toContain('request');
    expect(all).not.toContain(KEY_FORMAT.exec(key.key)![2]);
  });
});
