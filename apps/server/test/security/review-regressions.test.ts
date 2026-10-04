import { randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { safeRedirectPath } from '../../src/auth/oauth';
import {
  apiClient,
  createTestApp,
  registerUser,
  uniqueEmail,
  type TestApp,
  type TestUser,
} from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { gql } from '../graphql/helpers';
import { createTeam } from '../issues/helpers';

/**
 * Regression tests for the vulnerabilities fixed in the security review
 * (docs/reviews/security-review.md, findings SR-01 … SR-11). Each test fails without its fix.
 */

let t: TestApp;
let f: OrgFixture;
const api = () => apiClient(t.app);
const base = () => `/api/v1/orgs/${f.orgId}`;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Review Regressions');
}, 60_000);

function cookie(res: { cookies: Array<{ name: string; value: string }> }, name: string) {
  return res.cookies.find((c) => c.name === name)?.value;
}

/** Run the dev OAuth provider flow for `email`; returns the callback response. */
async function devOAuth(email: string, redirectTo = '/') {
  const start = await t.app.inject({
    method: 'GET',
    url: `/api/v1/auth/oauth/dev/start?redirectTo=${encodeURIComponent(redirectTo)}`,
  });
  expect(start.statusCode).toBe(302);
  const binding = cookie(start, 'nx_oauth')!;
  const state = new URL(start.headers.location as string).searchParams.get('state')!;
  const code = Buffer.from(JSON.stringify({ email, name: 'Real Owner' })).toString('base64url');
  return t.app.inject({
    method: 'GET',
    url: `/api/v1/auth/oauth/dev/callback?code=${code}&state=${state}`,
    headers: { cookie: `nx_oauth=${binding}` },
  });
}

describe('SR-01 open redirect through dot-segment normalization', () => {
  const hostile = [
    '/..//evil.example/x',
    '/.//evil.example',
    '/a/..//evil.example',
    '/%2e%2e//evil.example',
    '/%2E%2E//evil.example?next=1',
  ];

  it('safeRedirectPath never returns a protocol-relative path', () => {
    for (const value of hostile) expect(safeRedirectPath(value), value).toBe('/');
    expect(safeRedirectPath('/acme/inbox?x=1#y')).toBe('/acme/inbox?x=1#y');
    expect(safeRedirectPath('/acme/./docs/../inbox')).toBe('/acme/inbox');
  });

  it.each(hostile)(
    'the OAuth callback stays on the app origin for redirectTo=%s',
    async (value) => {
      const cb = await devOAuth(uniqueEmail('redir'), value);
      expect(cb.statusCode).toBe(302);
      expect(new URL(cb.headers.location as string).origin).toBe('http://localhost:3000');
      expect(cb.headers.location).toBe('http://localhost:3000/');
    },
  );
});

describe('SR-02 pre-account takeover of unverified accounts', () => {
  async function attackerPreRegisters(email: string): Promise<TestUser> {
    const attacker = await registerUser(t.app, { email, password: 'attacker chosen secret 1' });
    expect((await api().as(attacker).get('/api/v1/auth/me')).statusCode).toBe(200);
    // The attacker can even mint a credential that would outlive the session.
    const org = await api()
      .as(attacker)
      .post('/api/v1/orgs', { name: `Trap ${randomBytes(3).toString('hex')}` });
    const key = await api()
      .as(attacker)
      .post(`/api/v1/orgs/${org.json().data.id}/api-keys`, { name: 'k', scopes: ['read'] });
    expect(key.statusCode).toBe(201);
    return { ...attacker, refreshToken: key.json().data.key as string };
  }

  async function expectAttackerLockedOut(attacker: TestUser, email: string) {
    expect((await api().as(attacker).get('/api/v1/auth/me')).statusCode).toBe(401);
    const login = await api().post('/api/v1/auth/login', {
      email,
      password: attacker.password,
      tokenTransport: 'body',
    });
    expect(login.statusCode).toBe(401);
    // refreshToken holds the attacker's API key here.
    expect(
      (await api().as({ accessToken: attacker.refreshToken }).get('/api/v1/orgs')).statusCode,
    ).toBe(401);
    const [audit] = await t.ctx.db
      .select({ metadata: schema.auditLogs.metadata })
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.action, 'auth.unverified_account_claimed'),
          eq(schema.auditLogs.targetId, attacker.id),
        ),
      )
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(1);
    expect(audit?.metadata).toMatchObject({ localLoginDisabled: true, keysRevoked: 1 });
    expect((audit?.metadata as { devicesSignedOut: number }).devicesSignedOut).toBeGreaterThan(0);
  }

  it('signing in with a provider that verified the address evicts the registrant', async () => {
    const email = uniqueEmail('victim');
    const attacker = await attackerPreRegisters(email);
    const cb = await devOAuth(email);
    expect(cb.statusCode).toBe(302);
    expect(cb.headers.location).not.toContain('error');
    const victimAt = cookie(cb, 'nx_at')!;
    const me = await t.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: `nx_at=${victimAt}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user).toMatchObject({
      id: attacker.id,
      emailVerified: true,
      hasPassword: false,
    });
    await expectAttackerLockedOut(attacker, email);
  });

  it('signing in with a magic link (first proof of the mailbox) evicts the registrant', async () => {
    const email = uniqueEmail('victim-ml');
    const attacker = await attackerPreRegisters(email);
    expect((await api().post('/api/v1/auth/magic-link', { email })).statusCode).toBe(202);
    const [mail] = await t.ctx.db
      .select({ text: schema.emailOutbox.text })
      .from(schema.emailOutbox)
      .where(
        and(eq(schema.emailOutbox.toAddress, email), eq(schema.emailOutbox.template, 'magic_link')),
      )
      .orderBy(desc(schema.emailOutbox.createdAt))
      .limit(1);
    const token = decodeURIComponent(/token=([A-Za-z0-9_-]+)/.exec(mail!.text)![1]!);
    const login = await api().post('/api/v1/auth/magic-link/verify', {
      token,
      tokenTransport: 'body',
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().user).toMatchObject({ emailVerified: true, hasPassword: false });
    await expectAttackerLockedOut(attacker, email);
    // The new session itself works.
    expect(
      (await api().as({ accessToken: login.json().accessToken }).get('/api/v1/auth/me')).statusCode,
    ).toBe(200);
  });

  it('verified accounts are left alone (password and other sessions survive an OAuth link)', async () => {
    const user = await registerUser(t.app, { email: uniqueEmail('verified') });
    await t.ctx.db
      .update(schema.users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(schema.users.id, user.id));
    expect((await devOAuth(user.email)).statusCode).toBe(302);
    expect((await api().as(user).get('/api/v1/auth/me')).statusCode).toBe(200);
    const login = await api().post('/api/v1/auth/login', {
      email: user.email,
      password: user.password,
    });
    expect(login.statusCode).toBe(200);
  });
});

describe('SR-03 member directory search does not match hidden emails', () => {
  it('guests and viewers can search names but not email addresses', async () => {
    const localPart = f.owner.email.split('@')[0]!;
    for (const user of [f.guest, f.viewer]) {
      const res = await api()
        .as(user)
        .get(`${base()}/members?q=${encodeURIComponent(localPart)}`);
      expect(res.statusCode).toBe(200);
      expect(res.json().data).toEqual([]);
      const byName = await api().as(user).get(`${base()}/members?q=Owner`);
      expect(byName.json().data.map((m: { userId: string }) => m.userId)).toContain(f.owner.id);
      expect(
        byName.json().data.find((m: { userId: string }) => m.userId === f.owner.id).email,
      ).toBeNull();
    }
    const member = await api()
      .as(f.member)
      .get(`${base()}/members?q=${encodeURIComponent(localPart)}`);
    expect(member.json().data.map((m: { userId: string }) => m.userId)).toEqual([f.owner.id]);
  });
});

describe('SR-04 invitations cannot place invitees in teams the inviter may not manage', () => {
  it('a member allowed to invite cannot target a private team or a team they do not lead', async () => {
    const g = await createOrgFixture(t, 'Invite Teams');
    expect(
      (
        await api()
          .as(g.admin)
          .patch(`/api/v1/orgs/${g.orgId}`, { settings: { allowMemberInvites: true } })
      ).statusCode,
    ).toBe(200);
    const privateTeam = await createTeam(t, g.orgId, { visibility: 'private' });
    const ledTeam = await createTeam(t, g.orgId, { members: [{ id: g.member.id, role: 'lead' }] });
    const invite = (user: TestUser, teamIds: string[]) =>
      api()
        .as(user)
        .post(`/api/v1/orgs/${g.orgId}/invitations`, {
          email: uniqueEmail('alt'),
          role: 'member',
          teamIds,
        });
    expect((await invite(g.member, [privateTeam.id])).statusCode).toBe(404);
    expect((await invite(g.member, [g.teamId])).statusCode).toBe(403);
    expect((await invite(g.member, [ledTeam.id])).statusCode).toBe(201);
    expect((await invite(g.admin, [privateTeam.id])).statusCode).toBe(201);
    const pending = await t.ctx.db
      .select({ teamIds: schema.invitations.teamIds })
      .from(schema.invitations)
      .where(
        and(
          eq(schema.invitations.organizationId, g.orgId),
          eq(schema.invitations.invitedById, g.member.id),
        ),
      );
    expect(pending.flatMap((p) => p.teamIds)).toEqual([ledTeam.id]);
  });
});

describe('SR-06 ownership transfer password check is throttled', () => {
  it('answers 429 after 10 wrong passwords in 15 minutes', async () => {
    const rt = await createTestApp({ rateLimit: true });
    const g = await createOrgFixture(rt, 'Transfer Throttle');
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await apiClient(rt.app)
        .as(g.owner)
        .post(`/api/v1/orgs/${g.orgId}/transfer-ownership`, {
          newOwnerUserId: g.admin.id,
          password: `wrong guess ${i}`,
        });
      statuses.push(res.statusCode);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(400));
    expect(statuses[10]).toBe(429);
  });
});

describe('SR-07 saved views of concealed teams answer 404, not 403', () => {
  it('update and delete of a shared view in a private team look like an unknown view', async () => {
    const privateTeam = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [{ id: f.owner.id, role: 'lead' }],
    });
    const view = await api()
      .as(f.owner)
      .post(`${base()}/views`, { name: 'Hidden view', teamId: privateTeam.id, shared: true });
    expect(view.statusCode).toBe(201);
    const id = view.json().data.id as string;
    for (const user of [f.member, f.viewer]) {
      expect((await api().as(user).patch(`${base()}/views/${id}`, { name: 'x' })).statusCode).toBe(
        404,
      );
      expect((await api().as(user).delete(`${base()}/views/${id}`)).statusCode).toBe(404);
    }
    expect((await api().as(f.owner).get(`${base()}/views/${id}`)).statusCode).toBe(200);
  });
});

describe('SR-08 automation rules only reference projects their author can read', () => {
  it('a team lead cannot move issues into (or probe) a project of a private team', async () => {
    const led = await createTeam(t, f.orgId, { members: [{ id: f.member.id, role: 'lead' }] });
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const hidden = await api()
      .as(f.owner)
      .post(`${base()}/projects`, { name: 'Hidden project', teamIds: [privateTeam.id] });
    const visible = await api()
      .as(f.owner)
      .post(`${base()}/projects`, { name: 'Visible project', teamIds: [led.id] });
    const rule = (projectId: string) => ({
      name: 'mover',
      teamId: led.id,
      rule: {
        trigger: 'issue.created',
        conditions: [],
        actions: [{ type: 'move_to_project', projectId }],
      },
    });
    const denied = await api()
      .as(f.member)
      .post(`${base()}/automations`, rule(hidden.json().data.id));
    expect(denied.statusCode).toBe(400);
    const unknown = await api()
      .as(f.member)
      .post(`${base()}/automations`, rule(crypto.randomUUID()));
    // Indistinguishable from an unknown project.
    expect(denied.json().error.details).toEqual(unknown.json().error.details);
    expect(
      (await api().as(f.member).post(`${base()}/automations`, rule(visible.json().data.id)))
        .statusCode,
    ).toBe(201);
  });
});

describe('SR-09 issues do not reveal projects / milestones the reader cannot see', () => {
  it('REST and GraphQL report null for a project of a private team on a public issue', async () => {
    const MARK = `XPRJ${randomBytes(5).toString('hex')}`;
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const project = await api()
      .as(f.owner)
      .post(`${base()}/projects`, { name: `${MARK} project`, teamIds: [privateTeam.id] });
    const projectId = project.json().data.id as string;
    const milestone = await api()
      .as(f.owner)
      .post(`${base()}/projects/${projectId}/milestones`, { name: `${MARK} milestone` });
    const issue = await api().as(f.owner).post(`${base()}/issues`, {
      teamId: f.teamId,
      title: 'Public issue in a private project',
      projectId,
      milestoneId: milestone.json().data.id,
    });
    expect(issue.statusCode).toBe(201);
    const id = issue.json().data.id as string;

    const one = await api().as(f.member).get(`${base()}/issues/${id}`);
    expect(one.statusCode).toBe(200);
    expect(one.json().data).toMatchObject({ project: null, milestone: null });
    const list = await api().as(f.member).get(`${base()}/issues?teamId=${f.teamId}&limit=100`);
    expect(list.body).not.toContain(MARK);
    const res = await gql(
      t,
      f.member,
      'query($org: ID!, $id: ID!) { organization(id: $org) { issue(id: $id) { project { name } milestone { name } } } }',
      { org: f.orgId, id },
    );
    expect(res.errors).toEqual([]);
    expect(res.data.organization.issue).toEqual({ project: null, milestone: null });
    // Readers of the project still see both.
    const owner = await api().as(f.owner).get(`${base()}/issues/${id}`);
    expect(owner.json().data.project.name).toBe(`${MARK} project`);
    expect(owner.json().data.milestone.name).toBe(`${MARK} milestone`);
  });
});

describe('SR-11 read-only API keys cannot change state', () => {
  it('self-service writes (leave, watch, favorites, read markers) need a write scope', async () => {
    const created = await api()
      .as(f.member)
      .post(`${base()}/api-keys`, { name: 'reader', scopes: ['read'] });
    const key = { accessToken: created.json().data.key as string };
    const issue = await api()
      .as(f.owner)
      .post(`${base()}/issues`, { teamId: f.teamId, title: 'w' });
    const issueId = issue.json().data.id as string;
    expect((await api().as(key).get(`${base()}/issues/${issueId}`)).statusCode).toBe(200);
    for (const [method, path] of [
      ['PUT', `/issues/${issueId}/watchers/me`],
      ['POST', `/teams/${f.teamId}/leave`],
      ['POST', `/channels/${f.channelId}/leave`],
      ['POST', '/channels/read-all'],
    ] as const) {
      const res = await api().as(key).request(method, `${base()}${path}`, {});
      expect(res.statusCode, `${method} ${path}`).toBe(403);
    }
    const write = await api()
      .as(f.member)
      .post(`${base()}/api-keys`, { name: 'writer', scopes: ['issues:write'] });
    const writer = { accessToken: write.json().data.key as string };
    expect(
      (await api().as(writer).request('PUT', `${base()}/issues/${issueId}/watchers/me`, {}))
        .statusCode,
    ).toBe(200);
  });
});
