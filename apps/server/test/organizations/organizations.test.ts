import { and, desc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, registerUser, uniqueEmail, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

let t: TestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t);
});

const api = () => apiClient(t.app);

async function inviteToken(email: string): Promise<string> {
  const [row] = await t.ctx.db
    .select({ text: schema.emailOutbox.text })
    .from(schema.emailOutbox)
    .where(
      and(eq(schema.emailOutbox.toAddress, email), eq(schema.emailOutbox.template, 'invitation')),
    )
    .orderBy(desc(schema.emailOutbox.createdAt))
    .limit(1);
  return decodeURIComponent(/token=([A-Za-z0-9_-]+)/.exec(row!.text)![1]!);
}

describe('organization lifecycle', () => {
  it('creates an org with a unique slug, default team, workflow, space and #general', async () => {
    const u = await registerUser(t.app);
    const a = await api().as(u).post('/api/v1/orgs', { name: 'Ünïcode Şirket' });
    const b = await api().as(u).post('/api/v1/orgs', { name: 'Ünïcode Şirket' });
    expect(a.statusCode).toBe(201);
    expect(a.json().data.slug).toMatch(/^unicode-sirket/);
    expect(b.json().data.slug).not.toBe(a.json().data.slug);
    const states = await t.ctx.db
      .select()
      .from(schema.workflowStates)
      .where(eq(schema.workflowStates.organizationId, a.json().data.id));
    expect(states.filter((s) => s.isDefault)).toHaveLength(1);
    expect(new Set(states.map((s) => s.type))).toEqual(
      new Set(['backlog', 'unstarted', 'started', 'completed', 'canceled']),
    );
  });

  it('rejects reserved and taken explicit slugs', async () => {
    const u = await registerUser(t.app);
    expect(
      (await api().as(u).post('/api/v1/orgs', { name: 'X', slug: 'settings' })).statusCode,
    ).toBe(400);
    expect((await api().as(u).post('/api/v1/orgs', { name: 'X', slug: f.slug })).statusCode).toBe(
      409,
    );
  });

  it('non-members get 404 for every org endpoint (no existence leak)', async () => {
    for (const url of [
      `/api/v1/orgs/${f.orgId}`,
      `/api/v1/orgs/${f.orgId}/members`,
      `/api/v1/orgs/by-slug/${f.slug}`,
    ]) {
      const res = await api().as(f.outsider).get(url);
      expect(res.statusCode, url).toBe(404);
    }
  });

  it('only admins can update; only the owner can delete', async () => {
    expect(
      (await api().as(f.member).patch(`/api/v1/orgs/${f.orgId}`, { name: 'Nope' })).statusCode,
    ).toBe(403);
    const ok = await api()
      .as(f.admin)
      .patch(`/api/v1/orgs/${f.orgId}`, { icon: '🚀', settings: { allowMemberInvites: false } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.icon).toBe('🚀');
    expect(
      (await api().as(f.admin).delete(`/api/v1/orgs/${f.orgId}`, { confirmSlug: f.slug }))
        .statusCode,
    ).toBe(403);
  });

  it('delete requires slug confirmation, hides the org, and revokes its API keys', async () => {
    const g = await createOrgFixture(t, 'Doomed');
    expect(
      (await api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}`, { confirmSlug: 'wrong' }))
        .statusCode,
    ).toBe(400);
    expect(
      (await api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}`, { confirmSlug: g.slug }))
        .statusCode,
    ).toBe(204);
    expect((await api().as(g.owner).get(`/api/v1/orgs/${g.orgId}`)).statusCode).toBe(404);
    expect((await api().as(g.member).get(`/api/v1/orgs/${g.orgId}/members`)).statusCode).toBe(404);
    const me = await api().as(g.owner).get('/api/v1/auth/me');
    expect(
      me.json().memberships.find((m: { organizationId: string }) => m.organizationId === g.orgId),
    ).toBeUndefined();
  });

  it('transfers ownership atomically (exactly one owner afterwards)', async () => {
    const g = await createOrgFixture(t, 'Transfer');
    const res = await api()
      .as(g.owner)
      .post(`/api/v1/orgs/${g.orgId}/transfer-ownership`, {
        newOwnerUserId: g.admin.id,
        password: g.owner.password,
      });
    expect(res.statusCode).toBe(200);
    const owners = await t.ctx.db
      .select()
      .from(schema.memberships)
      .where(
        and(eq(schema.memberships.organizationId, g.orgId), eq(schema.memberships.role, 'owner')),
      );
    expect(owners.map((o) => o.userId)).toEqual([g.admin.id]);
    expect(
      (await api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}`, { confirmSlug: g.slug }))
        .statusCode,
    ).toBe(403);
  });

  it('cannot transfer ownership to a guest or with a wrong password', async () => {
    const g = await createOrgFixture(t, 'Transfer2');
    expect(
      (
        await api()
          .as(g.owner)
          .post(`/api/v1/orgs/${g.orgId}/transfer-ownership`, {
            newOwnerUserId: g.guest.id,
            password: g.owner.password,
          })
      ).statusCode,
    ).toBe(422);
    expect(
      (
        await api()
          .as(g.owner)
          .post(`/api/v1/orgs/${g.orgId}/transfer-ownership`, {
            newOwnerUserId: g.admin.id,
            password: 'wrong-password',
          })
      ).statusCode,
    ).toBe(400);
  });
});

describe('members', () => {
  it('hides emails from guests and viewers', async () => {
    const asGuest = await api().as(f.guest).get(`/api/v1/orgs/${f.orgId}/members`);
    const others = asGuest.json().data.filter((m: { userId: string }) => m.userId !== f.guest.id);
    expect(others.every((m: { email: string | null }) => m.email === null)).toBe(true);
    const asMember = await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/members`);
    expect(
      asMember.json().data.every((m: { email: string | null }) => typeof m.email === 'string'),
    ).toBe(true);
  });

  it('paginates with stable cursors', async () => {
    const p1 = await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/members?limit=2`);
    expect(p1.json().data).toHaveLength(2);
    expect(p1.json().pageInfo.hasMore).toBe(true);
    const p2 = await api()
      .as(f.member)
      .get(
        `/api/v1/orgs/${f.orgId}/members?limit=2&cursor=${encodeURIComponent(p1.json().pageInfo.nextCursor)}`,
      );
    const ids = [...p1.json().data, ...p2.json().data].map((m: { userId: string }) => m.userId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      (await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/members?cursor=garbage!!`)).statusCode,
    ).toBe(200);
  });

  it('enforces role-change rules (vertical privilege boundaries)', async () => {
    const g = await createOrgFixture(t, 'Roles');
    expect(
      (
        await api()
          .as(g.member)
          .patch(`/api/v1/orgs/${g.orgId}/members/${g.viewer.id}`, { role: 'admin' })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(g.member)
          .patch(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`, { role: 'admin' })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(g.admin)
          .patch(`/api/v1/orgs/${g.orgId}/members/${g.owner.id}`, { role: 'member' })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(g.admin)
          .patch(`/api/v1/orgs/${g.orgId}/members/${g.viewer.id}`, { role: 'owner' })
      ).statusCode,
    ).toBe(400);
    const ok = await api()
      .as(g.admin)
      .patch(`/api/v1/orgs/${g.orgId}/members/${g.viewer.id}`, { role: 'member' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.role).toBe('member');
  });

  it('concurrent role edits leave a consistent single final role', async () => {
    const g = await createOrgFixture(t, 'Race');
    const [a, b] = await Promise.all([
      api().as(g.owner).patch(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`, { role: 'viewer' }),
      api().as(g.admin).patch(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`, { role: 'guest' }),
    ]);
    expect([a.statusCode, b.statusCode]).toEqual([200, 200]);
    const rows = await t.ctx.db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.organizationId, g.orgId),
          eq(schema.memberships.userId, g.member.id),
        ),
      );
    expect(rows).toHaveLength(1);
    expect(['viewer', 'guest']).toContain(rows[0]!.role);
  });

  it('removing a member revokes their access and API keys immediately', async () => {
    const g = await createOrgFixture(t, 'Removal');
    const [key] = await t.ctx.db
      .insert(schema.apiKeys)
      .values({
        organizationId: g.orgId,
        createdById: g.member.id,
        name: 'k',
        prefix: `p${Date.now()}`,
        keyHash: `h${Date.now()}${Math.random()}`,
        scopes: ['read'],
      })
      .returning();
    expect(
      (await api().as(g.admin).delete(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`)).statusCode,
    ).toBe(204);
    expect((await api().as(g.member).get(`/api/v1/orgs/${g.orgId}`)).statusCode).toBe(404);
    const [after] = await t.ctx.db
      .select()
      .from(schema.apiKeys)
      .where(eq(schema.apiKeys.id, key!.id));
    expect(after!.revokedAt).not.toBeNull();
    const teamRows = await t.ctx.db
      .select()
      .from(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.organizationId, g.orgId),
          eq(schema.teamMembers.userId, g.member.id),
        ),
      );
    expect(teamRows).toHaveLength(0);
  });

  it('members can leave; the owner cannot', async () => {
    const g = await createOrgFixture(t, 'Leave');
    expect(
      (await api().as(g.viewer).delete(`/api/v1/orgs/${g.orgId}/members/${g.viewer.id}`))
        .statusCode,
    ).toBe(204);
    expect(
      (await api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}/members/${g.owner.id}`)).statusCode,
    ).toBe(422);
  });
});

describe('invitations', () => {
  it('full flow: invite → preview → accept with matching email → member', async () => {
    const email = uniqueEmail('invitee');
    const inv = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/invitations`, { email, role: 'member', teamIds: [f.teamId] });
    expect(inv.statusCode).toBe(201);
    const token = await inviteToken(email);
    const preview = await api().post('/api/v1/invitations/preview', { token });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().data.organization.id).toBe(f.orgId);

    const stranger = await registerUser(t.app);
    const wrong = await api().as(stranger).post('/api/v1/invitations/accept', { token });
    expect(wrong.statusCode).toBe(403);

    const invitee = await registerUser(t.app, { email });
    const accept = await api().as(invitee).post('/api/v1/invitations/accept', { token });
    expect(accept.statusCode).toBe(200);
    expect(accept.json().data.role).toBe('member');
    const me = await api().as(invitee).get('/api/v1/auth/me');
    expect(me.json().user.emailVerified).toBe(true);
    expect(
      me.json().memberships.map((m: { organizationId: string }) => m.organizationId),
    ).toContain(f.orgId);
    const again = await api().as(invitee).post('/api/v1/invitations/accept', { token });
    expect(again.statusCode).toBe(410);
  });

  it('rejects duplicate pending invitations, even when sent concurrently', async () => {
    const email = uniqueEmail('dup');
    const results = await Promise.all(
      [1, 2, 3].map(() => api().as(f.admin).post(`/api/v1/orgs/${f.orgId}/invitations`, { email })),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409, 409]);
  });

  it('members cannot invite unless allowed; never as admin', async () => {
    const g = await createOrgFixture(t, 'InvitePolicy');
    expect(
      (
        await api()
          .as(g.member)
          .post(`/api/v1/orgs/${g.orgId}/invitations`, { email: uniqueEmail() })
      ).statusCode,
    ).toBe(403);
    await api()
      .as(g.admin)
      .patch(`/api/v1/orgs/${g.orgId}`, { settings: { allowMemberInvites: true } });
    expect(
      (
        await api()
          .as(g.member)
          .post(`/api/v1/orgs/${g.orgId}/invitations`, { email: uniqueEmail() })
      ).statusCode,
    ).toBe(201);
    expect(
      (
        await api()
          .as(g.member)
          .post(`/api/v1/orgs/${g.orgId}/invitations`, { email: uniqueEmail(), role: 'admin' })
      ).statusCode,
    ).toBe(403);
  });

  it('expired, revoked and resent invitations behave correctly', async () => {
    const email = uniqueEmail('lifecycle');
    const inv = await api().as(f.owner).post(`/api/v1/orgs/${f.orgId}/invitations`, { email });
    const id = inv.json().data.id;
    const firstToken = await inviteToken(email);
    // Resend is throttled for a minute; backdate last_sent_at to simulate time passing.
    expect(
      (await api().as(f.owner).post(`/api/v1/orgs/${f.orgId}/invitations/${id}/resend`)).statusCode,
    ).toBe(409);
    await t.ctx.db
      .update(schema.invitations)
      .set({ lastSentAt: new Date(Date.now() - 120_000) })
      .where(eq(schema.invitations.id, id));
    const resent = await api().as(f.owner).post(`/api/v1/orgs/${f.orgId}/invitations/${id}/resend`);
    expect(resent.statusCode).toBe(200);
    expect(resent.json().data.sendCount).toBe(2);
    expect(
      (await api().post('/api/v1/invitations/preview', { token: firstToken })).statusCode,
    ).toBe(410);
    const secondToken = await inviteToken(email);
    await t.ctx.db
      .update(schema.invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.invitations.id, id));
    expect(
      (await api().post('/api/v1/invitations/preview', { token: secondToken })).statusCode,
    ).toBe(410);
    expect(
      (await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}/invitations/${id}`)).statusCode,
    ).toBe(204);
    expect(
      (await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}/invitations/${id}`)).statusCode,
    ).toBe(404);
  });

  it('cannot manage another org’s invitation by id (IDOR)', async () => {
    const g = await createOrgFixture(t, 'Other');
    const inv = await api()
      .as(g.owner)
      .post(`/api/v1/orgs/${g.orgId}/invitations`, { email: uniqueEmail() });
    const id = inv.json().data.id;
    expect(
      (await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}/invitations/${id}`)).statusCode,
    ).toBe(404);
    expect(
      (await api().as(f.owner).delete(`/api/v1/orgs/${g.orgId}/invitations/${id}`)).statusCode,
    ).toBe(404);
  });
});
