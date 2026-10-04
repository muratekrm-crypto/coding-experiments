import { beforeAll, describe, expect, it } from 'vitest';
import { auditContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { recordAudit } from '../../src/events/audit';
import { randomToken, sha256Hex } from '../../src/lib/crypto';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Audit'), createOrgFixture(t, 'Audit Other')]);
  const user = (id: string) => ({ type: 'user' as const, id });
  await recordAudit(t.ctx.db, {
    organizationId: f.orgId,
    actor: user(f.admin.id),
    action: 'member.role_changed',
    targetType: 'user',
    targetId: f.member.id,
    metadata: { from: 'viewer', to: 'member' },
    request: { ip: '203.0.113.7', userAgent: 'vitest', requestId: 'req-1' },
  });
  await recordAudit(t.ctx.db, {
    organizationId: f.orgId,
    actor: user(f.owner.id),
    action: 'webhook.secret_rotated',
    metadata: { secret: 'whsec_supersecretvalue', url: 'https://example.test/hook' },
  });
  await recordAudit(t.ctx.db, {
    organizationId: f.orgId,
    actor: { type: 'system', id: null },
    action: 'invitation.revoked',
  });
  // Account-level and other-org entries must never show up in f's log.
  await recordAudit(t.ctx.db, {
    organizationId: null,
    actor: user(f.owner.id),
    action: 'auth.login',
  });
  await recordAudit(t.ctx.db, {
    organizationId: g.orgId,
    actor: user(g.owner.id),
    action: 'member.removed',
    metadata: { note: 'other org' },
  });
  // A legacy row written without the redacting writer.
  await t.ctx.db.insert(schema.auditLogs).values({
    organizationId: f.orgId,
    actorType: 'user',
    actorUserId: f.owner.id,
    action: 'api_key.created',
    metadata: { apiKey: 'nxk_abcdefgh_secretsecret', note: 'Bearer abcdefghijklmnop' },
  });
});

const api = () => apiClient(t.app);
const url = (orgId = f.orgId) => `/api/v1/orgs/${orgId}/audit-logs`;

async function list(user: { accessToken: string }, qs = '', orgId = f.orgId) {
  const res = await api()
    .as(user)
    .get(`${url(orgId)}${qs ? `?${qs}` : ''}`);
  expect(res.statusCode, res.body).toBe(200);
  return auditContract.auditLogPage.parse(res.json());
}

async function apiKey(createdBy: string, scopes: string[]): Promise<{ accessToken: string }> {
  const prefix = randomToken(6)
    .replace(/[^A-Za-z0-9]/g, 'x')
    .slice(0, 8);
  const raw = `nxk_${prefix}_${randomToken(24)}`;
  await t.ctx.db.insert(schema.apiKeys).values({
    organizationId: f.orgId,
    createdById: createdBy,
    name: 'audit test',
    prefix,
    keyHash: sha256Hex(raw),
    scopes: scopes as Array<'read' | 'admin'>,
  });
  return { accessToken: raw };
}

describe('GET /audit-logs', () => {
  it('owners and admins list entries newest first with actor summaries', async () => {
    for (const user of [f.owner, f.admin]) {
      const page = await list(user);
      const actions = page.data.map((e) => e.action);
      expect(actions[0]).toBe('api_key.created');
      expect(actions).toEqual(
        expect.arrayContaining(['org.created', 'member.role_changed', 'invitation.revoked']),
      );
      const times = page.data.map((e) => Date.parse(e.createdAt));
      expect([...times].sort((a, b) => b - a)).toEqual(times);
    }
    const page = await list(f.owner);
    const roleChange = page.data.find((e) => e.action === 'member.role_changed')!;
    expect(roleChange).toMatchObject({
      actorType: 'user',
      actor: { id: f.admin.id, name: 'Admin User' },
      targetType: 'user',
      targetId: f.member.id,
      metadata: { from: 'viewer', to: 'member' },
      ipAddress: '203.0.113.7',
      requestId: 'req-1',
    });
    const system = page.data.find((e) => e.action === 'invitation.revoked')!;
    expect(system.actor).toBeNull();
    expect(system.actorType).toBe('system');
  });

  it('never exposes secrets in metadata', async () => {
    const page = await list(f.owner);
    const body = JSON.stringify(page);
    expect(body).not.toContain('whsec_supersecretvalue');
    expect(body).not.toContain('secretsecret');
    expect(body).not.toContain('abcdefghijklmnop');
    const rotated = page.data.find((e) => e.action === 'webhook.secret_rotated')!;
    expect(rotated.metadata).toEqual({ secret: '[REDACTED]', url: 'https://example.test/hook' });
  });

  it('is limited to owners and admins (403), non-members get 404', async () => {
    for (const user of [f.member, f.guest, f.viewer])
      expect((await api().as(user).get(url())).statusCode).toBe(403);
    expect((await api().as(f.outsider).get(url())).statusCode).toBe(404);
    expect((await api().as(g.owner).get(url())).statusCode).toBe(404);
  });

  it('isolates tenants: other orgs and account-level events never appear', async () => {
    const page = await list(f.owner, 'limit=100');
    expect(page.data.map((e) => e.action)).not.toContain('auth.login');
    expect(page.data.map((e) => e.action)).not.toContain('member.removed');
    const other = await list(g.owner, 'limit=100', g.orgId);
    expect(other.data.map((e) => e.action)).toContain('member.removed');
    expect(other.data.map((e) => e.action)).not.toContain('member.role_changed');
  });

  it('filters by action prefix, actor and time range', async () => {
    const members = await list(f.owner, 'action=member.');
    expect(members.data.map((e) => e.action)).toEqual(['member.role_changed']);
    const byPrefix = await list(f.owner, 'action=webhook');
    expect(byPrefix.data.map((e) => e.action)).toEqual(['webhook.secret_rotated']);
    // LIKE wildcards in the prefix are literal.
    expect((await list(f.owner, 'action=_')).data).toEqual([]);
    const byActor = await list(f.owner, `actorId=${f.admin.id}`);
    expect(byActor.data.map((e) => e.action)).toEqual(['member.role_changed']);
    const future = new Date(Date.now() + 60_000).toISOString();
    expect((await list(f.owner, `from=${encodeURIComponent(future)}`)).data).toEqual([]);
    const all = await list(f.owner, 'limit=100');
    const oldest = all.data.at(-1)!;
    const upToOldest = await list(f.owner, `to=${encodeURIComponent(oldest.createdAt)}`);
    expect(upToOldest.data.map((e) => e.id)).not.toContain(oldest.id);
  });

  it('paginates with a stable keyset even when timestamps collide', async () => {
    const h = await createOrgFixture(t, 'Audit Paging');
    const at = new Date('2026-06-01T12:00:00.123456Z');
    await t.ctx.db.insert(schema.auditLogs).values(
      Array.from({ length: 25 }, (_, i) => ({
        organizationId: h.orgId,
        actorType: 'user' as const,
        actorUserId: h.owner.id,
        action: 'team.member_added',
        metadata: { i },
        createdAt: at,
      })),
    );
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page = await list(
        h.admin,
        `action=team.&limit=10${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
        h.orgId,
      );
      seen.push(...page.data.map((e) => e.id));
      cursor = page.pageInfo.nextCursor;
      pages += 1;
    } while (cursor);
    expect(pages).toBe(3);
    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
    expect([...seen].sort().reverse()).toEqual(seen);
  });

  it('API keys need the admin scope', async () => {
    const readOnly = await apiKey(f.admin.id, ['read']);
    expect((await api().as(readOnly).get(url())).statusCode).toBe(403);
    const admin = await apiKey(f.admin.id, ['admin']);
    expect((await api().as(admin).get(url())).statusCode).toBe(200);
    // A key whose creator is only a member is still denied by the role policy.
    const memberKey = await apiKey(f.member.id, ['admin']);
    expect((await api().as(memberKey).get(url())).statusCode).toBe(403);
  });

  it('validates filters', async () => {
    for (const qs of [
      'action=DROP%20TABLE',
      'action=a.b.c',
      'actorId=nope',
      'from=yesterday',
      `from=${encodeURIComponent('2026-02-01T00:00:00Z')}&to=${encodeURIComponent('2026-01-01T00:00:00Z')}`,
      'limit=101',
    ])
      expect((await api().as(f.owner).get(`${url()}?${qs}`)).statusCode, qs).toBe(400);
  });
});
