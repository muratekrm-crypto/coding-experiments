import { and, eq } from 'drizzle-orm';
import { QUOTAS } from '@nexus/shared';
import { schema } from '@nexus/db';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  apiClient,
  createTestApp,
  registerUser,
  uniqueEmail,
  type TestApp,
  type TestUser,
} from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { DEFAULT_ORG_SETTINGS } from '../../src/modules/organizations/service';

/**
 * GET /api/v1/account/invitations and POST /api/v1/account/invitations/:id/accept: the
 * onboarding page lists invitations addressed to the signed-in user's verified email and
 * accepts them without the emailed link, with the same checks and effects as the token flow.
 */

let t: TestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Account Invites');
});

const api = () => apiClient(t.app);
const LIST = '/api/v1/account/invitations';
const acceptUrl = (id: string) => `/api/v1/account/invitations/${id}/accept`;

async function verify(user: TestUser): Promise<void> {
  await t.ctx.db
    .update(schema.users)
    .set({ emailVerifiedAt: new Date() })
    .where(eq(schema.users.id, user.id));
}

/** Register a verified user and invite their address to `org` (by its admin). */
async function invited(
  org: OrgFixture = f,
  role: 'member' | 'guest' | 'viewer' | 'admin' = 'member',
  options: { verified?: boolean; teamIds?: string[] } = {},
) {
  const email = uniqueEmail('acct-invite');
  const res = await api()
    .as(org.admin)
    .post(`/api/v1/orgs/${org.orgId}/invitations`, {
      email,
      role,
      teamIds: options.teamIds ?? [],
    });
  expect(res.statusCode).toBe(201);
  const user = await registerUser(t.app, { email });
  if (options.verified !== false) await verify(user);
  return { user, invitationId: res.json().data.id as string, email };
}

describe('GET /account/invitations', () => {
  it('lists open invitations for my verified email with org, role, inviter and expiry', async () => {
    const { user, invitationId } = await invited(f, 'member');
    const res = await api().as(user).get(LIST);
    expect(res.statusCode).toBe(200);
    const [inv] = res.json().data;
    expect(res.json().data).toHaveLength(1);
    expect(inv).toMatchObject({
      id: invitationId,
      organization: { id: f.orgId, slug: f.slug, icon: null },
      role: 'member',
      invitedBy: { id: f.admin.id, name: f.admin.name },
    });
    expect(new Date(inv.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(typeof inv.organization.name).toBe('string');
  });

  it('is empty while the email is unverified (anyone can register any address)', async () => {
    const { user } = await invited(f, 'member', { verified: false });
    const res = await api().as(user).get(LIST);
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([]);
  });

  it('omits expired, revoked and accepted invitations and orgs I already belong to', async () => {
    const g = await createOrgFixture(t, 'Account Invites Other');
    const { user, invitationId } = await invited(f, 'member');
    const other = await api()
      .as(g.admin)
      .post(`/api/v1/orgs/${g.orgId}/invitations`, { email: user.email, role: 'viewer' });
    expect(other.statusCode).toBe(201);
    expect((await api().as(user).get(LIST)).json().data).toHaveLength(2);

    await t.ctx.db
      .update(schema.invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.invitations.id, invitationId));
    expect((await api().as(user).get(LIST)).json().data.map((i: { id: string }) => i.id)).toEqual([
      other.json().data.id,
    ]);

    // Joined another way meanwhile: nothing to accept there any more.
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: g.orgId, userId: user.id, role: 'member' });
    expect((await api().as(user).get(LIST)).json().data).toEqual([]);

    const r = await invited(f, 'guest');
    await api().as(f.admin).delete(`/api/v1/orgs/${f.orgId}/invitations/${r.invitationId}`);
    expect((await api().as(r.user).get(LIST)).json().data).toEqual([]);
  });

  it('never lists invitations addressed to someone else', async () => {
    await invited(f, 'member');
    const stranger = await registerUser(t.app);
    await verify(stranger);
    expect((await api().as(stranger).get(LIST)).json().data).toEqual([]);
  });

  it('requires a session; API keys (org-bound) are rejected', async () => {
    expect((await api().get(LIST)).statusCode).toBe(401);
    const key = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/api-keys`, { name: 'k', scopes: ['admin'] });
    expect(key.statusCode).toBe(201);
    const asKey = { accessToken: key.json().data.key as string };
    expect((await api().as(asKey).get(LIST)).statusCode).toBe(403);
    const { invitationId } = await invited(f);
    expect((await api().as(asKey).post(acceptUrl(invitationId))).statusCode).toBe(403);
  });
});

describe('POST /account/invitations/:id/accept', () => {
  it('joins like the token flow: membership, teams, #general, audit, event; then gone', async () => {
    const { user, invitationId } = await invited(f, 'member', { teamIds: [f.teamId] });
    const res = await api().as(user).post(acceptUrl(invitationId));
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual({ organizationId: f.orgId, slug: f.slug, role: 'member' });

    const me = await api().as(user).get('/api/v1/auth/me');
    expect(
      me.json().memberships.map((m: { organizationId: string }) => m.organizationId),
    ).toContain(f.orgId);
    const team = await t.ctx.db
      .select()
      .from(schema.teamMembers)
      .where(and(eq(schema.teamMembers.teamId, f.teamId), eq(schema.teamMembers.userId, user.id)));
    expect(team).toHaveLength(1);
    const general = await t.ctx.db
      .select()
      .from(schema.channelMembers)
      .where(
        and(
          eq(schema.channelMembers.channelId, f.channelId),
          eq(schema.channelMembers.userId, user.id),
        ),
      );
    expect(general).toHaveLength(1);
    const [row] = await t.ctx.db
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.id, invitationId));
    expect(row!.acceptedAt).not.toBeNull();
    expect(row!.acceptedById).toBe(user.id);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, invitationId),
          eq(schema.auditLogs.action, 'invitation.accepted'),
        ),
      );
    expect(audit).toMatchObject({ actorUserId: user.id, organizationId: f.orgId });
    expect(audit!.metadata).toEqual({ role: 'member', via: 'account' });
    const events = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.type, 'member.joined'),
          eq(schema.outboxEvents.aggregateId, user.id),
        ),
      );
    expect(events).toHaveLength(1);
    expect(events[0]!.payload).toMatchObject({
      userId: user.id,
      role: 'member',
      invitedById: f.admin.id,
    });

    expect((await api().as(user).get(LIST)).json().data).toEqual([]);
    expect((await api().as(user).post(acceptUrl(invitationId))).statusCode).toBe(410);
  });

  it('requires a verified email (403), even for my own invitation', async () => {
    const { user, invitationId } = await invited(f, 'member', { verified: false });
    const res = await api().as(user).post(acceptUrl(invitationId));
    expect(res.statusCode).toBe(403);
    expect(res.json().error.details).toEqual({ reason: 'email_not_verified' });
    const [row] = await t.ctx.db
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.id, invitationId));
    expect(row!.acceptedAt).toBeNull();
  });

  it('someone else’s invitation, an unknown id or another org’s id is 404; bad ids are 400', async () => {
    const { invitationId } = await invited(f, 'member');
    const stranger = await registerUser(t.app);
    await verify(stranger);
    expect((await api().as(stranger).post(acceptUrl(invitationId))).statusCode).toBe(404);
    expect(
      (await api().as(stranger).post(acceptUrl('0190a3b4-0000-7000-8000-0000000000ff'))).statusCode,
    ).toBe(404);
    expect((await api().as(stranger).post(acceptUrl('not-a-uuid'))).statusCode).toBe(400);
    // The invitee can still accept it afterwards.
    const [row] = await t.ctx.db
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.id, invitationId));
    expect(row!.acceptedAt).toBeNull();
  });

  it('expired and revoked invitations are 410, like the token flow', async () => {
    const expired = await invited(f, 'member');
    await t.ctx.db
      .update(schema.invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.invitations.id, expired.invitationId));
    const a = await api().as(expired.user).post(acceptUrl(expired.invitationId));
    expect(a.statusCode).toBe(410);
    expect(a.json().error.message).toMatch(/expired/);

    const revoked = await invited(f, 'member');
    await api().as(f.admin).delete(`/api/v1/orgs/${f.orgId}/invitations/${revoked.invitationId}`);
    expect((await api().as(revoked.user).post(acceptUrl(revoked.invitationId))).statusCode).toBe(
      410,
    );
  });

  it('enforces the organizations-per-person quota (422) and leaves the invitation open', async () => {
    const { user, invitationId } = await invited(f, 'member');
    const orgs = await t.ctx.db
      .insert(schema.organizations)
      .values(
        Array.from({ length: QUOTAS.membershipsPerUser }, (_, i) => ({
          name: `Quota ${i}`,
          slug: `acct-quota-${user.id.slice(0, 8)}-${i}`,
          settings: DEFAULT_ORG_SETTINGS,
          createdById: user.id,
        })),
      )
      .returning({ id: schema.organizations.id });
    await t.ctx.db
      .insert(schema.memberships)
      .values(orgs.map((o) => ({ organizationId: o.id, userId: user.id, role: 'owner' as const })));
    const res = await api().as(user).post(acceptUrl(invitationId));
    expect(res.statusCode).toBe(422);
    expect(res.json().error.details).toEqual({
      reason: 'quota_exceeded',
      limit: QUOTAS.membershipsPerUser,
    });
    const [row] = await t.ctx.db
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.id, invitationId));
    expect(row!.acceptedAt).toBeNull();
  });

  it('a deleted organization’s invitation is neither listed nor accepted (410)', async () => {
    const g = await createOrgFixture(t, 'Account Invites Deleted');
    const { user, invitationId } = await invited(g, 'member');
    await t.ctx.db
      .update(schema.organizations)
      .set({ deletedAt: new Date() })
      .where(eq(schema.organizations.id, g.orgId));
    expect((await api().as(user).get(LIST)).json().data).toEqual([]);
    expect((await api().as(user).post(acceptUrl(invitationId))).statusCode).toBe(410);
  });

  it('concurrent accepts join once: one 200, the other 410', async () => {
    const { user, invitationId } = await invited(f, 'viewer');
    const results = await Promise.all([
      api().as(user).post(acceptUrl(invitationId)),
      api().as(user).post(acceptUrl(invitationId)),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 410]);
    const rows = await t.ctx.db
      .select()
      .from(schema.memberships)
      .where(
        and(eq(schema.memberships.organizationId, f.orgId), eq(schema.memberships.userId, user.id)),
      );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.role).toBe('viewer');
  });

  it('the token flow still records how the invitation was accepted', async () => {
    const email = uniqueEmail('token-via');
    const inv = await api().as(f.admin).post(`/api/v1/orgs/${f.orgId}/invitations`, { email });
    const [mail] = await t.ctx.db
      .select({ text: schema.emailOutbox.text })
      .from(schema.emailOutbox)
      .where(
        and(eq(schema.emailOutbox.toAddress, email), eq(schema.emailOutbox.template, 'invitation')),
      )
      .limit(1);
    const token = decodeURIComponent(/token=([A-Za-z0-9_-]+)/.exec(mail!.text)![1]!);
    const user = await registerUser(t.app, { email });
    expect((await api().as(user).post('/api/v1/invitations/accept', { token })).statusCode).toBe(
      200,
    );
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, inv.json().data.id),
          eq(schema.auditLogs.action, 'invitation.accepted'),
        ),
      );
    expect(audit!.metadata).toEqual({ role: 'member', via: 'token' });
  });
});
