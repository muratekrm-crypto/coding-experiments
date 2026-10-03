import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { teamsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { ApiKeyScope } from '@nexus/shared';
import { randomToken, sha256Hex } from '../../src/lib/crypto';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { insertIssue, stateIdByName, uniqueTeamKey } from './helpers';

let t: TestApp;
let f: OrgFixture;
let rt: RecordingRealtimePublisher;
beforeAll(async () => {
  rt = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime: rt } });
  f = await createOrgFixture(t, 'Teams');
});

const api = () => apiClient(t.app);
const teamsUrl = (orgId = f.orgId) => `/api/v1/orgs/${orgId}/teams`;

async function createTeam(
  as: { accessToken: string },
  body: Record<string, unknown> = {},
  org: OrgFixture = f,
) {
  const res = await api()
    .as(as)
    .post(teamsUrl(org.orgId), {
      name: `Team ${uniqueTeamKey()}`,
      key: uniqueTeamKey(),
      ...body,
    });
  expect(res.statusCode, res.body).toBe(201);
  return teamsContract.teamSchema.parse(res.json().data);
}

describe('create team', () => {
  it('creates a team with the creator as lead and the default workflow', async () => {
    const key = uniqueTeamKey('E');
    const res = await api().as(f.member).post(teamsUrl(), {
      name: '  Platform  ',
      key: key.toLowerCase(),
      description: 'Owns the platform',
      color: '#112233',
      icon: '🛠️',
    });
    expect(res.statusCode, res.body).toBe(201);
    const team = res.json().data;
    expect(team).toMatchObject({
      name: 'Platform',
      key,
      visibility: 'public',
      myRole: 'lead',
      memberCount: 1,
      archivedAt: null,
      issueCounts: { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 },
    });
    const states = await api().as(f.member).get(`${teamsUrl()}/${team.id}/states`);
    expect(states.json().data.map((s: { name: string }) => s.name)).toEqual([
      'Backlog',
      'Todo',
      'In Progress',
      'In Review',
      'Done',
      'Canceled',
    ]);
    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, team.id),
          eq(schema.outboxEvents.type, 'team.created'),
        ),
      );
    expect(event?.payload).toEqual({ team: { id: team.id, name: 'Platform', key } });
    expect(rt.controls).toContainEqual({ type: 'revalidate', userId: f.member.id, orgId: f.orgId });
  });

  it('validates the body (key format, colors, unknown fields)', async () => {
    for (const body of [
      { name: 'Bad key', key: '1AB' },
      { name: 'Bad key', key: 'A' },
      { name: 'Bad key', key: 'TOOLONG' },
      { name: 'Bad key', key: 'A-B' },
      { name: 'Bad color', key: uniqueTeamKey(), color: 'red' },
      { name: '', key: uniqueTeamKey() },
      { name: 'Mass assign', key: uniqueTeamKey(), issueCounter: 99 },
      { name: 'Bad visibility', key: uniqueTeamKey(), visibility: 'secret' },
    ]) {
      const res = await api().as(f.admin).post(teamsUrl(), body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it('only owners, admins and members may create teams; outsiders get 404', async () => {
    for (const user of [f.guest, f.viewer]) {
      const res = await api().as(user).post(teamsUrl(), { name: 'Nope', key: uniqueTeamKey() });
      expect(res.statusCode).toBe(403);
    }
    const res = await api().as(f.outsider).post(teamsUrl(), { name: 'Nope', key: uniqueTeamKey() });
    expect(res.statusCode).toBe(404);
  });

  it('rejects duplicate keys and (case-insensitive) names with 409', async () => {
    const team = await createTeam(f.admin, { name: 'Unique Name' });
    const dupKey = await api()
      .as(f.admin)
      .post(teamsUrl(), { name: 'Other', key: team.key.toLowerCase() });
    expect(dupKey.statusCode).toBe(409);
    expect(dupKey.json().error.message).toMatch(/key/);
    const dupName = await api()
      .as(f.admin)
      .post(teamsUrl(), { name: 'UNIQUE name', key: uniqueTeamKey() });
    expect(dupName.statusCode).toBe(409);
    expect(dupName.json().error.message).toMatch(/name/);
  });

  it('concurrent creation of teams with the same key: exactly one succeeds', async () => {
    const key = uniqueTeamKey('C');
    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((i) =>
        api()
          .as(f.member)
          .post(teamsUrl(), { name: `Race ${key} ${i}`, key }),
      ),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409, 409, 409, 409]);
    const rows = await t.ctx.db
      .select()
      .from(schema.teams)
      .where(and(eq(schema.teams.organizationId, f.orgId), eq(schema.teams.key, key)));
    expect(rows).toHaveLength(1);
    const members = await t.ctx.db
      .select()
      .from(schema.teamMembers)
      .where(eq(schema.teamMembers.teamId, rows[0]!.id));
    expect(members).toHaveLength(1);
  });
});

describe('visibility', () => {
  it('private teams are invisible (404) to non-members but visible to admins', async () => {
    const team = await createTeam(f.member, { visibility: 'private' });
    const url = `${teamsUrl()}/${team.id}`;
    const g = await createOrgFixture(t, 'PrivateOther');
    await addTeamMember(t, f.orgId, team.id, f.viewer.id);

    for (const user of [f.guest, f.outsider, g.owner]) {
      expect((await api().as(user).get(url)).statusCode).toBe(404);
      expect((await api().as(user).get(`${url}/members`)).statusCode).toBe(404);
      expect((await api().as(user).get(`${url}/states`)).statusCode).toBe(404);
    }
    const viewer = await api().as(f.viewer).get(url);
    expect(viewer.statusCode).toBe(200);
    expect(viewer.json().data.myRole).toBe('member');

    const admin = await api().as(f.admin).get(url);
    expect(admin.statusCode).toBe(200);
    expect(admin.json().data.myRole).toBeNull();
    const adminList = await api().as(f.admin).get(teamsUrl());
    expect(adminList.json().data.map((x: { id: string }) => x.id)).toContain(team.id);

    // A plain org member who is not on the team cannot see it anywhere.
    const g2 = await createOrgFixture(t, 'PrivateList');
    const hidden = await createTeam(g2.admin, { visibility: 'private' }, g2);
    expect(
      (
        await api()
          .as(g2.member)
          .get(`${teamsUrl(g2.orgId)}/${hidden.id}`)
      ).statusCode,
    ).toBe(404);
    const memberList = await api().as(g2.member).get(teamsUrl(g2.orgId));
    expect(memberList.json().data.map((x: { id: string }) => x.id)).not.toContain(hidden.id);
    expect(memberList.json().data.map((x: { id: string }) => x.id)).toContain(g2.teamId);
  });

  it('guests only see the teams they belong to', async () => {
    const g = await createOrgFixture(t, 'Guests');
    const before = await api().as(g.guest).get(teamsUrl(g.orgId));
    expect(before.statusCode).toBe(200);
    expect(before.json().data).toEqual([]);
    expect(
      (
        await api()
          .as(g.guest)
          .get(`${teamsUrl(g.orgId)}/${g.teamId}`)
      ).statusCode,
    ).toBe(404);

    const team = await createTeam(g.admin, { visibility: 'private' }, g);
    await addTeamMember(t, g.orgId, team.id, g.guest.id);
    const after = await api().as(g.guest).get(teamsUrl(g.orgId));
    expect(after.json().data.map((x: { id: string }) => x.id)).toEqual([team.id]);
  });

  it('`mine` lists only the caller’s teams', async () => {
    const g = await createOrgFixture(t, 'Mine');
    const team = await createTeam(g.member, {}, g);
    const all = await api().as(g.member).get(teamsUrl(g.orgId));
    const mine = await api()
      .as(g.member)
      .get(`${teamsUrl(g.orgId)}?mine=true`);
    expect(
      all
        .json()
        .data.map((x: { id: string }) => x.id)
        .sort(),
    ).toEqual([g.teamId, team.id].sort());
    expect(mine.json().data.map((x: { id: string }) => x.id)).toEqual([team.id]);
  });
});

describe('update team', () => {
  it('lead (member role) may update; plain team members and non-leads may not', async () => {
    const team = await createTeam(f.member);
    const url = `${teamsUrl()}/${team.id}`;
    await addTeamMember(t, f.orgId, team.id, f.viewer.id);
    expect((await api().as(f.viewer).patch(url, { name: 'Viewer edit' })).statusCode).toBe(403);
    const ok = await api().as(f.member).patch(url, { description: 'Lead edit', icon: null });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.description).toBe('Lead edit');
    // A blank description is stored as "no description".
    const blank = await api().as(f.member).patch(url, { description: '  \n ' });
    expect(blank.json().data.description).toBeNull();
    const admin = await api().as(f.admin).patch(url, { color: '#abcdef' });
    expect(admin.statusCode).toBe(200);
    expect(admin.json().data.myRole).toBeNull();

    const other = await createTeam(f.admin);
    await addTeamMember(t, f.orgId, other.id, f.member.id, 'member');
    expect(
      (await api().as(f.member).patch(`${teamsUrl()}/${other.id}`, { name: 'x' })).statusCode,
    ).toBe(403);
    expect((await api().as(f.guest).patch(url, { name: 'x' })).statusCode).toBe(404);
  });

  it('changes key and visibility; audits visibility; revalidates users losing access', async () => {
    const g = await createOrgFixture(t, 'Visibility');
    const team = await createTeam(g.member, {}, g);
    const url = `${teamsUrl(g.orgId)}/${team.id}`;
    const newKey = uniqueTeamKey('K');
    rt.controls.length = 0;
    const res = await api()
      .as(g.member)
      .patch(url, { key: newKey.toLowerCase(), visibility: 'private' });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ key: newKey, visibility: 'private' });

    const audits = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.organizationId, g.orgId),
          eq(schema.auditLogs.action, 'team.visibility_changed'),
        ),
      );
    expect(audits).toHaveLength(1);
    expect(audits[0]!.metadata).toEqual({ from: 'public', to: 'private' });

    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, team.id),
          eq(schema.outboxEvents.type, 'team.updated'),
        ),
      );
    expect((event!.payload as { changedFields: string[] }).changedFields.sort()).toEqual([
      'key',
      'visibility',
    ]);
    // The viewer (not on the team) loses access; the lead and the admins keep it.
    const revalidated = rt.controls
      .filter((c) => c.type === 'revalidate')
      .map((c) => (c as { userId: string }).userId);
    expect(revalidated).toContain(g.viewer.id);
    expect(revalidated).not.toContain(g.member.id);
    expect(revalidated).not.toContain(g.admin.id);
    expect((await api().as(g.viewer).get(url)).statusCode).toBe(404);
    expect(
      rt.published.some(
        (p) => p.rooms.includes(`team:${team.id}`) && p.event.type === 'team.updated',
      ),
    ).toBe(true);
  });

  it('a no-op update writes nothing', async () => {
    const team = await createTeam(f.admin, { name: 'Same Name Team' });
    const res = await api()
      .as(f.admin)
      .patch(`${teamsUrl()}/${team.id}`, { name: 'Same Name Team' });
    expect(res.statusCode).toBe(200);
    const events = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, team.id),
          eq(schema.outboxEvents.type, 'team.updated'),
        ),
      );
    expect(events).toHaveLength(0);
  });

  it('rejects a key already used by another team with 409', async () => {
    const a = await createTeam(f.admin);
    const b = await createTeam(f.admin);
    const res = await api().as(f.admin).patch(`${teamsUrl()}/${b.id}`, { key: a.key });
    expect(res.statusCode).toBe(409);
  });
});

describe('archive', () => {
  it('archived teams are read-only and hidden from the default list', async () => {
    const g = await createOrgFixture(t, 'Archive');
    const team = await createTeam(g.member, {}, g);
    const url = `${teamsUrl(g.orgId)}/${team.id}`;
    expect((await api().as(g.viewer).post(`${url}/archive`)).statusCode).toBe(403);
    const archived = await api().as(g.member).post(`${url}/archive`);
    expect(archived.statusCode).toBe(200);
    expect(archived.json().data.archivedAt).not.toBeNull();
    // Idempotent.
    expect((await api().as(g.member).post(`${url}/archive`)).statusCode).toBe(200);

    expect((await api().as(g.member).get(url)).statusCode).toBe(200);
    expect((await api().as(g.member).patch(url, { name: 'Renamed' })).statusCode).toBe(422);
    expect(
      (await api().as(g.admin).post(`${url}/members`, { userId: g.viewer.id })).statusCode,
    ).toBe(422);
    expect(
      (
        await api()
          .as(g.owner)
          .post(`${url}/states`, { name: 'QA', type: 'started', color: '#123456' })
      ).statusCode,
    ).toBe(422);
    expect((await api().as(g.viewer).post(`${url}/join`)).statusCode).toBe(422);

    const list = await api().as(g.member).get(teamsUrl(g.orgId));
    expect(list.json().data.map((x: { id: string }) => x.id)).not.toContain(team.id);
    const withArchived = await api()
      .as(g.member)
      .get(`${teamsUrl(g.orgId)}?includeArchived=true`);
    expect(withArchived.json().data.map((x: { id: string }) => x.id)).toContain(team.id);

    const restored = await api().as(g.member).post(`${url}/unarchive`);
    expect(restored.statusCode).toBe(200);
    expect(restored.json().data.archivedAt).toBeNull();
    expect((await api().as(g.member).patch(url, { name: 'Renamed' })).statusCode).toBe(200);

    const actions = (
      await t.ctx.db
        .select({ action: schema.auditLogs.action })
        .from(schema.auditLogs)
        .where(
          and(eq(schema.auditLogs.organizationId, g.orgId), eq(schema.auditLogs.targetId, team.id)),
        )
    ).map((r) => r.action);
    expect(actions.filter((a) => a === 'team.archived')).toHaveLength(1);
    expect(actions).toContain('team.unarchived');
  });
});

describe('issue counts and tenancy', () => {
  it('counts non-archived issues by state type', async () => {
    const team = await createTeam(f.admin);
    const todo = await stateIdByName(t, team.id, 'Todo');
    const doing = await stateIdByName(t, team.id, 'In Progress');
    const review = await stateIdByName(t, team.id, 'In Review');
    await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: todo });
    await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: doing });
    await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: review });
    await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: review, archived: true });
    const res = await api().as(f.admin).get(`${teamsUrl()}/${team.id}`);
    expect(res.json().data.issueCounts).toEqual({
      backlog: 0,
      unstarted: 1,
      started: 2,
      completed: 0,
      canceled: 0,
    });
    const list = await api().as(f.admin).get(teamsUrl());
    const listed = list.json().data.find((x: { id: string }) => x.id === team.id);
    expect(listed.issueCounts.started).toBe(2);
  });

  it('team ids of another organization are 404 everywhere, even for its own admins', async () => {
    const g = await createOrgFixture(t, 'Tenant');
    const foreign = `${teamsUrl()}/${g.teamId}`;
    for (const [method, url, body] of [
      ['get', foreign, undefined],
      ['patch', foreign, { name: 'pwned' }],
      ['post', `${foreign}/archive`, {}],
      ['get', `${foreign}/members`, undefined],
      ['post', `${foreign}/members`, { userId: f.member.id }],
      ['post', `${foreign}/join`, {}],
      ['get', `${foreign}/states`, undefined],
      ['get', `${foreign}/templates`, undefined],
    ] as const) {
      const client = api().as(f.owner);
      const res =
        method === 'get' ? await client.get(url) : await client[method](url, body as object);
      expect(res.statusCode, `${method} ${url}`).toBe(404);
    }
    // g's owner is not a member of f's org at all.
    expect((await api().as(g.owner).get(`${teamsUrl()}/${f.teamId}`)).statusCode).toBe(404);
    expect((await api().as(f.owner).get(`${teamsUrl()}/not-a-uuid`)).statusCode).toBe(400);
  });
});

describe('API keys', () => {
  /** Insert an org API key for `userId` directly (the api-keys module owns issuance). */
  async function apiKeyFor(
    userId: string,
    scopes: ApiKeyScope[],
  ): Promise<{ accessToken: string }> {
    const prefix = randomToken(6)
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 8);
    const raw = `nxk_${prefix}_${randomToken(24)}`;
    await t.ctx.db.insert(schema.apiKeys).values({
      organizationId: f.orgId,
      createdById: userId,
      name: 'test key',
      prefix,
      keyHash: sha256Hex(raw),
      scopes,
    });
    return { accessToken: raw };
  }

  it('read-only keys list teams and configuration but cannot change them', async () => {
    const readKey = await apiKeyFor(f.admin.id, ['read']);
    const writeKey = await apiKeyFor(f.admin.id, ['teams:write']);
    const issuesKey = await apiKeyFor(f.admin.id, ['issues:write']);
    expect((await api().as(readKey).get(teamsUrl())).statusCode).toBe(200);
    expect((await api().as(readKey).get(`/api/v1/orgs/${f.orgId}/labels`)).statusCode).toBe(200);
    expect((await api().as(readKey).get(`${teamsUrl()}/${f.teamId}/states`)).statusCode).toBe(200);
    const body = { name: `Key team ${uniqueTeamKey()}`, key: uniqueTeamKey() };
    expect((await api().as(readKey).post(teamsUrl(), body)).statusCode).toBe(403);
    expect((await api().as(issuesKey).post(teamsUrl(), body)).statusCode).toBe(403);
    const label = { name: `key-label-${uniqueTeamKey()}`, color: '#000000' };
    expect(
      (await api().as(issuesKey).post(`/api/v1/orgs/${f.orgId}/labels`, label)).statusCode,
    ).toBe(403);
    expect((await api().as(writeKey).post(teamsUrl(), body)).statusCode).toBe(201);
    expect(
      (await api().as(writeKey).post(`/api/v1/orgs/${f.orgId}/labels`, label)).statusCode,
    ).toBe(201);
  });
});
