import { and, eq, isNull } from 'drizzle-orm';
import { QUOTAS } from '@nexus/shared';
import { schema } from '@nexus/db';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, registerUser, uniqueEmail, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { DEFAULT_ORG_SETTINGS } from '../../src/modules/organizations/service';

/**
 * Creation quotas bound the reference-data sets that are listed without pagination. Each scope is
 * filled to its limit directly in the database, then the API must refuse the next creation with
 * 422 `quota_exceeded` and accept it again once there is room.
 */

let t: TestApp;
let f: OrgFixture;
const api = () => apiClient(t.app).as(f.owner);
const base = () => `/api/v1/orgs/${f.orgId}`;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Quota Org');
}, 60_000);

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function expectQuotaExceeded(res: { statusCode: number; json: () => any }, limit: number) {
  expect(res.statusCode).toBe(422);
  expect(res.json().error.details).toEqual({ reason: 'quota_exceeded', limit });
}

async function fresh(): Promise<OrgFixture> {
  return createOrgFixture(t, 'Quota Scope Org');
}

describe('creation quotas', () => {
  it('teams per organization (concurrent creators cannot overshoot)', async () => {
    const org = await fresh();
    const [{ n }] = (await t.ctx.db
      .select({ n: schema.teams.id })
      .from(schema.teams)
      .where(eq(schema.teams.organizationId, org.orgId))) as [{ n: string }];
    expect(n).toBeTruthy(); // the default team counts toward the quota
    const room = 3;
    await t.ctx.db.insert(schema.teams).values(
      range(QUOTAS.teamsPerOrg - 1 - room).map((i) => ({
        organizationId: org.orgId,
        name: `Filler ${i}`,
        key: `Q${i.toString(36).toUpperCase().padStart(3, '0')}`,
      })),
    );
    // `room` slots left; 8 concurrent creations → exactly `room` succeed.
    const results = await Promise.all(
      range(8).map((i) =>
        apiClient(t.app)
          .as(org.owner)
          .post(`/api/v1/orgs/${org.orgId}/teams`, { name: `Race ${i}`, key: `RC${i}` }),
      ),
    );
    expect(results.filter((r) => r.statusCode === 201)).toHaveLength(room);
    for (const r of results.filter((x) => x.statusCode !== 201)) {
      expectQuotaExceeded(r, QUOTAS.teamsPerOrg);
    }
    const all = await t.ctx.db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(eq(schema.teams.organizationId, org.orgId));
    expect(all).toHaveLength(QUOTAS.teamsPerOrg);
  });

  it('labels per organization; deleting one frees a slot', async () => {
    const org = await fresh();
    const existing = await t.ctx.db
      .select({ id: schema.labels.id })
      .from(schema.labels)
      .where(eq(schema.labels.organizationId, org.orgId));
    await t.ctx.db.insert(schema.labels).values(
      range(QUOTAS.labelsPerOrg - existing.length).map((i) => ({
        organizationId: org.orgId,
        name: `filler-${i}`,
        color: '#123456',
      })),
    );
    const as = apiClient(t.app).as(org.owner);
    const url = `/api/v1/orgs/${org.orgId}/labels`;
    expectQuotaExceeded(
      await as.post(url, { name: 'one more', color: '#654321' }),
      QUOTAS.labelsPerOrg,
    );
    const [victim] = await t.ctx.db
      .select({ id: schema.labels.id })
      .from(schema.labels)
      .where(and(eq(schema.labels.organizationId, org.orgId), eq(schema.labels.name, 'filler-0')));
    expect((await as.delete(`${url}/${victim!.id}`)).statusCode).toBe(204);
    expect((await as.post(url, { name: 'one more', color: '#654321' })).statusCode).toBe(201);
  });

  it('spaces per organization', async () => {
    const org = await fresh();
    const existing = await t.ctx.db
      .select({ id: schema.spaces.id })
      .from(schema.spaces)
      .where(eq(schema.spaces.organizationId, org.orgId));
    await t.ctx.db.insert(schema.spaces).values(
      range(QUOTAS.spacesPerOrg - existing.length).map((i) => ({
        organizationId: org.orgId,
        name: `Filler ${i}`,
      })),
    );
    const res = await apiClient(t.app)
      .as(org.owner)
      .post(`/api/v1/orgs/${org.orgId}/spaces`, { name: 'One more' });
    expectQuotaExceeded(res, QUOTAS.spacesPerOrg);
  });

  it('custom fields per organization', async () => {
    await t.ctx.db.insert(schema.customFieldDefinitions).values(
      range(QUOTAS.customFieldsPerOrg).map((i) => ({
        organizationId: f.orgId,
        name: `filler-${i}`,
        type: 'text' as const,
      })),
    );
    expectQuotaExceeded(
      await api().post(`${base()}/custom-fields`, { name: 'one more', type: 'text' }),
      QUOTAS.customFieldsPerOrg,
    );
  });

  it('issue templates per team', async () => {
    await t.ctx.db.insert(schema.issueTemplates).values(
      range(QUOTAS.issueTemplatesPerTeam).map((i) => ({
        organizationId: f.orgId,
        teamId: f.teamId,
        name: `Filler ${i}`,
      })),
    );
    expectQuotaExceeded(
      await api().post(`${base()}/teams/${f.teamId}/templates`, {
        name: 'One more',
        title: '',
        defaults: {},
      }),
      QUOTAS.issueTemplatesPerTeam,
    );
  });

  it('milestones per project', async () => {
    const project = await api().post(`${base()}/projects`, {
      name: 'Quota project',
      teamIds: [f.teamId],
    });
    expect(project.statusCode).toBe(201);
    const projectId = project.json().data.id as string;
    await t.ctx.db.insert(schema.milestones).values(
      range(QUOTAS.milestonesPerProject).map((i) => ({
        organizationId: f.orgId,
        projectId,
        name: `Filler ${i}`,
        position: i + 1,
      })),
    );
    expectQuotaExceeded(
      await api().post(`${base()}/projects/${projectId}/milestones`, { name: 'One more' }),
      QUOTAS.milestonesPerProject,
    );
  });

  it('pending invitations per organization (accepted and revoked ones do not count)', async () => {
    const org = await fresh();
    const expiresAt = new Date(Date.now() + 86_400_000);
    await t.ctx.db.insert(schema.invitations).values(
      range(QUOTAS.pendingInvitationsPerOrg).map((i) => ({
        organizationId: org.orgId,
        email: `filler-${i}-${org.orgId}@example.test`,
        role: 'member' as const,
        tokenHash: `${org.orgId.replace(/-/g, '')}${i.toString(16).padStart(32, '0')}`.slice(0, 64),
        expiresAt,
      })),
    );
    const as = apiClient(t.app).as(org.owner);
    const url = `/api/v1/orgs/${org.orgId}/invitations`;
    expectQuotaExceeded(
      await as.post(url, { email: uniqueEmail('quota'), role: 'member' }),
      QUOTAS.pendingInvitationsPerOrg,
    );
    await t.ctx.db
      .update(schema.invitations)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(schema.invitations.organizationId, org.orgId),
          eq(schema.invitations.email, `filler-0-${org.orgId}@example.test`),
        ),
      );
    expect((await as.post(url, { email: uniqueEmail('quota'), role: 'member' })).statusCode).toBe(
      201,
    );
  });

  it('organizations per person: creating one beyond the limit is refused', async () => {
    const user = await registerUser(t.app);
    const orgs = await t.ctx.db
      .insert(schema.organizations)
      .values(
        range(QUOTAS.membershipsPerUser).map((i) => ({
          name: `Filler ${i}`,
          slug: `quota-${user.id.slice(0, 8)}-${i}`,
          settings: DEFAULT_ORG_SETTINGS,
          createdById: user.id,
        })),
      )
      .returning({ id: schema.organizations.id });
    await t.ctx.db
      .insert(schema.memberships)
      .values(orgs.map((o) => ({ organizationId: o.id, userId: user.id, role: 'owner' as const })));
    expectQuotaExceeded(
      await apiClient(t.app).as(user).post('/api/v1/orgs', { name: 'One too many' }),
      QUOTAS.membershipsPerUser,
    );
  });

  it('active sessions per person: signing in revokes the least recently used session', async () => {
    const email = uniqueEmail('sessions');
    const password = 'correct horse battery staple';
    const user = await registerUser(t.app, { email, password });
    const now = Date.now();
    // Fill up to the quota with older sessions (the registration session is the most recent).
    const fillers = await t.ctx.db
      .insert(schema.sessions)
      .values(
        range(QUOTAS.sessionsPerUser - 1).map((i) => ({
          userId: user.id,
          rememberMe: false,
          lastUsedAt: new Date(now - (i + 1) * 60_000),
          expiresAt: new Date(now + 86_400_000),
        })),
      )
      .returning({ id: schema.sessions.id });
    const oldest = fillers.at(-1)!.id;

    const login = await apiClient(t.app).post('/api/v1/auth/login', { email, password });
    expect(login.statusCode).toBe(200);

    const active = await t.ctx.db
      .select({ id: schema.sessions.id, reason: schema.sessions.revokedReason })
      .from(schema.sessions)
      .where(and(eq(schema.sessions.userId, user.id), isNull(schema.sessions.revokedAt)));
    expect(active).toHaveLength(QUOTAS.sessionsPerUser);
    expect(active.map((s) => s.id)).not.toContain(oldest);
    const [evicted] = await t.ctx.db
      .select({ reason: schema.sessions.revokedReason })
      .from(schema.sessions)
      .where(eq(schema.sessions.id, oldest));
    expect(evicted!.reason).toBe('session_limit');
    // The registration session (most recently used) survives.
    expect((await apiClient(t.app).as(user).get('/api/v1/auth/me')).statusCode).toBe(200);
  });
});
