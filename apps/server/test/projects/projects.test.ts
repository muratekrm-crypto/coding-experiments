import { randomBytes } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { ApiKeyScope } from '@nexus/shared';
import { sha256Hex } from '../../src/lib/crypto';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createProject,
  createTeam,
  doc,
  eventsFor,
  projectsUrl,
  projectUrl,
  waitForLockWait,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
const rt = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime: rt } });
  [f, other] = await Promise.all([
    createOrgFixture(t, 'Projects'),
    createOrgFixture(t, 'Projects Other'),
  ]);
});

const api = () => apiClient(t.app);
const detail = (body: unknown) => projectsContract.projectDetailSchema.parse(body);

describe('create', () => {
  it('creates a project; the creator and the lead become members; emits and publishes', async () => {
    const res = await api()
      .as(f.member)
      .post(projectsUrl(f.orgId), {
        name: '  Launch 🚀  ',
        description: doc('Ship the thing'),
        icon: '🚀',
        color: '#ff8800',
        status: 'started',
        leadId: f.admin.id,
        teamIds: [f.teamId, f.teamId],
        memberIds: [f.viewer.id],
        startDate: '2026-03-01',
        targetDate: '2026-03-29',
      });
    expect(res.statusCode).toBe(201);
    const p = detail(res.json().data);
    expect(p).toMatchObject({
      name: 'Launch 🚀',
      status: 'started',
      health: null,
      leadId: f.admin.id,
      lead: { id: f.admin.id, name: f.admin.name },
      startDate: '2026-03-01',
      targetDate: '2026-03-29',
      teamIds: [f.teamId],
      createdById: f.member.id,
      archivedAt: null,
      completedAt: null,
      milestones: [],
      dependencies: { dependsOn: [], dependents: [] },
      permissions: { canUpdate: true, canDelete: true },
    });
    expect(p.description).toEqual(doc('Ship the thing'));
    expect(p.progress).toMatchObject({ total: 0, completed: 0, percent: 0 });
    expect(p.members.map((m) => m.id).sort()).toEqual(
      [f.member.id, f.admin.id, f.viewer.id].sort(),
    );

    const [created] = await eventsFor(t, 'project.created', p.id);
    expect(created!.payload).toEqual({
      project: { id: p.id, name: 'Launch 🚀', leadId: f.admin.id, teamIds: [f.teamId] },
    });
    const activity = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(eq(schema.activities.projectId, p.id));
    expect(activity.map((a) => a.action)).toEqual(['created']);
    const published = rt.published.find(
      (e) =>
        e.event.type === 'project.created' &&
        (e.event.data as { project: { id: string } }).project.id === p.id,
    );
    expect(published?.rooms).toEqual(
      expect.arrayContaining([`team:${f.teamId}`, `user:${f.member.id}`, `user:${f.admin.id}`]),
    );
    expect(published?.rooms.some((r) => r.startsWith('org:'))).toBe(false);
  });

  it('marks projects created as completed with completedAt', async () => {
    const res = await api()
      .as(f.member)
      .post(projectsUrl(f.orgId), { name: 'Done already', status: 'completed' });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.completedAt).toEqual(expect.any(String));
  });

  it('validates the body (dates, unknown fields, rich text, colors)', async () => {
    const bad = [
      {},
      { name: '' },
      { name: 'x', startDate: '2026-05-02', targetDate: '2026-05-01' },
      { name: 'x', targetDate: '2026-02-30' },
      { name: 'x', startDate: '2026-1-01' },
      { name: 'x', createdById: f.owner.id },
      { name: 'x', description: '<b>html</b>' },
      { name: 'x', description: { type: 'doc', content: [{ type: 'script' }] } },
      { name: 'x', color: 'red' },
      { name: 'x', status: 'backlog' },
      { name: 'x', teamIds: ['not-a-uuid'] },
    ];
    for (const body of bad) {
      const res = await api().as(f.member).post(projectsUrl(f.orgId), body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
      expect(res.json().error.code).toBe('validation_error');
    }
    // Same-day start and target are fine.
    const ok = await api().as(f.member).post(projectsUrl(f.orgId), {
      name: 'One day',
      startDate: '2026-05-01',
      targetDate: '2026-05-01',
    });
    expect(ok.statusCode).toBe(201);
  });

  it('enforces who may create (guest/viewer 403, outsider 404)', async () => {
    const body = { name: 'Role check' };
    expect((await api().as(f.guest).post(projectsUrl(f.orgId), body)).statusCode).toBe(403);
    expect((await api().as(f.viewer).post(projectsUrl(f.orgId), body)).statusCode).toBe(403);
    expect((await api().as(f.outsider).post(projectsUrl(f.orgId), body)).statusCode).toBe(404);
    for (const role of ['owner', 'admin', 'member'] as const)
      expect((await api().as(f[role]).post(projectsUrl(f.orgId), body)).statusCode).toBe(201);
  });

  it('rejects cross-tenant and unreadable references with 404, archived teams with 422', async () => {
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const archivedTeam = await createTeam(t, f.orgId, { archived: true });
    const cases: Array<[Record<string, unknown>, number]> = [
      [{ teamIds: [other.teamId] }, 404],
      [{ leadId: other.owner.id }, 404],
      [{ leadId: f.outsider.id }, 404],
      [{ memberIds: [other.member.id] }, 404],
      [{ teamIds: [privateTeam] }, 404], // the member cannot read this private team
      [{ teamIds: [archivedTeam] }, 422],
    ];
    for (const [extra, status] of cases) {
      const res = await api()
        .as(f.member)
        .post(projectsUrl(f.orgId), { name: 'Bad refs', ...extra });
      expect(res.statusCode, JSON.stringify(extra)).toBe(status);
    }
    // Admins can read the private team, so they can link it.
    expect(
      (
        await api()
          .as(f.admin)
          .post(projectsUrl(f.orgId), { name: 'Private ok', teamIds: [privateTeam] })
      ).statusCode,
    ).toBe(201);
  });
});

describe('read', () => {
  it('applies project visibility: guests only via explicit membership or team', async () => {
    const id = await createProject(t, f.orgId, f.member, { teamIds: [f.teamId] });
    const url = projectUrl(f.orgId, id);
    expect((await api().as(f.viewer).get(url)).statusCode).toBe(200);
    expect((await api().as(f.guest).get(url)).statusCode).toBe(404);
    expect((await api().as(f.outsider).get(url)).statusCode).toBe(404);

    // Explicit membership grants the guest read access (read-only: guests cannot edit).
    const add = await api().as(f.member).post(`${url}/members`, { userId: f.guest.id });
    expect(add.statusCode).toBe(200);
    const asGuest = await api().as(f.guest).get(url);
    expect(asGuest.statusCode).toBe(200);
    expect(asGuest.json().data.permissions).toEqual({ canUpdate: false, canDelete: false });
    expect((await api().as(f.guest).patch(url, { name: 'guest edit' })).statusCode).toBe(403);
    expect((await api().as(f.member).delete(`${url}/members/${f.guest.id}`)).statusCode).toBe(204);
    expect((await api().as(f.guest).get(url)).statusCode).toBe(404);

    // Team membership grants it too.
    const g2 = await createOrgFixture(t, 'Guest via team');
    const team = await createTeam(t, g2.orgId, { visibility: 'private' });
    const pid = await createProject(t, g2.orgId, g2.admin, { teamIds: [team] });
    expect((await api().as(g2.guest).get(projectUrl(g2.orgId, pid))).statusCode).toBe(404);
    await addTeamMember(t, g2.orgId, team, g2.guest.id);
    expect((await api().as(g2.guest).get(projectUrl(g2.orgId, pid))).statusCode).toBe(200);
  });

  it('team-less projects are visible to members and viewers but not guests', async () => {
    const id = await createProject(t, f.orgId, f.admin);
    for (const [user, status] of [
      [f.member, 200],
      [f.viewer, 200],
      [f.guest, 404],
    ] as const)
      expect((await api().as(user).get(projectUrl(f.orgId, id))).statusCode).toBe(status);
  });

  it("returns 404 for another organization's project id and for malformed ids", async () => {
    const foreign = await createProject(t, other.orgId, other.owner);
    expect((await api().as(f.owner).get(projectUrl(f.orgId, foreign))).statusCode).toBe(404);
    expect(
      (await api().as(f.owner).patch(projectUrl(f.orgId, foreign), { name: 'hijack' })).statusCode,
    ).toBe(404);
    expect((await api().as(f.owner).get(projectUrl(f.orgId, 'nope'))).statusCode).toBe(400);
  });

  it('reports progress from readable teams only (private-team issues stay hidden)', async () => {
    const g = await createOrgFixture(t, 'Progress');
    const pub = await createTeam(t, g.orgId);
    const priv = await createTeam(t, g.orgId, { visibility: 'private' });
    const id = await createProject(t, g.orgId, g.admin, { teamIds: [pub, priv] });
    await createIssue(t, g.orgId, pub, { projectId: id, state: 'completed' });
    await createIssue(t, g.orgId, pub, { projectId: id, state: 'started' });
    await createIssue(t, g.orgId, pub, { projectId: id, state: 'canceled' });
    await createIssue(t, g.orgId, pub, { projectId: id, state: 'backlog', archived: true });
    await createIssue(t, g.orgId, priv, { projectId: id, state: 'completed' });
    await createIssue(t, g.orgId, priv, { projectId: id, state: 'unstarted' });

    const asAdmin = (await api().as(g.admin).get(projectUrl(g.orgId, id))).json().data;
    expect(asAdmin.progress).toEqual({
      total: 4,
      completed: 2,
      started: 1,
      canceled: 1,
      percent: 50,
      scopeByState: { backlog: 0, unstarted: 1, started: 1, completed: 2, canceled: 1 },
    });
    const asMember = (await api().as(g.member).get(projectUrl(g.orgId, id))).json().data;
    expect(asMember.progress).toMatchObject({ total: 2, completed: 1, started: 1, percent: 50 });
    // The member cannot see the private team in the project's team list either.
    expect(asMember.teamIds).toEqual([pub]);
    expect(asMember.teams.map((x: { id: string }) => x.id)).toEqual([pub]);
  });
});

describe('list', () => {
  let g: OrgFixture;
  let teamA: string;
  let privateTeam: string;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    g = await createOrgFixture(t, 'Listing');
    teamA = await createTeam(t, g.orgId);
    privateTeam = await createTeam(t, g.orgId, { visibility: 'private' });
    ids.alpha = await createProject(t, g.orgId, g.admin, {
      name: 'Alpha',
      status: 'started',
      teamIds: [teamA],
      leadId: g.member.id,
    });
    ids.beta = await createProject(t, g.orgId, g.admin, { name: 'beta', status: 'planned' });
    ids.gamma = await createProject(t, g.orgId, g.admin, {
      name: 'Gamma',
      status: 'started',
      teamIds: [privateTeam],
    });
    ids.delta = await createProject(t, g.orgId, g.admin, { name: 'Delta 100%', status: 'paused' });
    ids.epsilon = await createProject(t, g.orgId, g.admin, { name: 'Epsilon', status: 'canceled' });
    await api()
      .as(g.admin)
      .post(`${projectUrl(g.orgId, ids.epsilon)}/archive`);
  });

  const list = async (user: OrgFixture['member'], qs = '') => {
    const res = await api()
      .as(user)
      .get(`${projectsUrl(g.orgId)}${qs}`);
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as {
      data: Array<{ id: string; name: string }>;
      pageInfo: { nextCursor: string | null; hasMore: boolean };
    };
  };
  const names = (r: { data: Array<{ name: string }> }) => r.data.map((p) => p.name).sort();

  it('lists only readable, non-archived projects by default', async () => {
    expect(names(await list(g.admin))).toEqual(['Alpha', 'Delta 100%', 'Gamma', 'beta']);
    expect(names(await list(g.member))).toEqual(['Alpha', 'Delta 100%', 'beta']);
    expect(names(await list(g.guest))).toEqual([]);
    expect(names(await list(g.admin, '?includeArchived=true'))).toContain('Epsilon');
  });

  it('filters by status, team, lead and name', async () => {
    expect(names(await list(g.admin, '?status=started'))).toEqual(['Alpha', 'Gamma']);
    expect(names(await list(g.admin, '?status=started,paused'))).toEqual([
      'Alpha',
      'Delta 100%',
      'Gamma',
    ]);
    expect(names(await list(g.member, `?teamId=${teamA}`))).toEqual(['Alpha']);
    expect(names(await list(g.admin, `?leadId=${g.member.id}`))).toEqual(['Alpha']);
    expect(names(await list(g.admin, '?q=ALP'))).toEqual(['Alpha']);
    // LIKE wildcards are escaped.
    expect(names(await list(g.admin, '?q=100%25'))).toEqual(['Delta 100%']);
    expect(names(await list(g.admin, '?q=%25'))).toEqual(['Delta 100%']);
    // Filtering by a private team the caller cannot read reveals nothing.
    expect(names(await list(g.member, `?teamId=${privateTeam}`))).toEqual([]);
    expect(
      (
        await api()
          .as(g.admin)
          .get(`${projectsUrl(g.orgId)}?status=bogus`)
      ).statusCode,
    ).toBe(400);
  });

  it('paginates with keyset cursors for every sort order', async () => {
    for (const sort of ['updated', 'created', 'name'] as const) {
      const seen: string[] = [];
      let cursor: string | null = null;
      let pages = 0;
      do {
        const qs: string = `?sort=${sort}&limit=2&includeArchived=true${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
        const page = await list(g.admin, qs);
        seen.push(...page.data.map((p) => p.name));
        cursor = page.pageInfo.nextCursor;
        expect(page.pageInfo.hasMore).toBe(cursor !== null);
        pages += 1;
      } while (cursor && pages < 10);
      expect(seen).toHaveLength(5);
      expect(new Set(seen).size).toBe(5);
      if (sort === 'name')
        expect(seen).toEqual(['Alpha', 'beta', 'Delta 100%', 'Epsilon', 'Gamma']);
      if (sort === 'created')
        expect(seen).toEqual(['Epsilon', 'Delta 100%', 'Gamma', 'beta', 'Alpha']);
    }
    // A garbage cursor restarts from the first page instead of failing.
    expect((await list(g.admin, '?cursor=garbage!!')).data.length).toBeGreaterThan(0);
  });
});

describe('update', () => {
  it('updates fields, records tracked activity and emits project.updated', async () => {
    const id = await createProject(t, f.orgId, f.member, {
      startDate: '2026-05-01',
      targetDate: '2026-06-01',
    });
    const url = projectUrl(f.orgId, id);
    const res = await api()
      .as(f.member)
      .patch(url, { status: 'started', leadId: f.viewer.id, targetDate: '2026-06-15', icon: null });
    expect(res.statusCode).toBe(200);
    const p = detail(res.json().data);
    expect(p).toMatchObject({ status: 'started', leadId: f.viewer.id, targetDate: '2026-06-15' });
    // The new lead was added to the explicit members.
    expect(p.members.map((m) => m.id)).toContain(f.viewer.id);

    const activity = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(and(eq(schema.activities.entityId, id), eq(schema.activities.action, 'updated')));
    expect(activity[0]!.changes).toEqual({
      status: { from: 'planned', to: 'started' },
      leadId: { from: null, to: f.viewer.id },
      targetDate: { from: '2026-06-01', to: '2026-06-15' },
    });
    const [ev] = await eventsFor(t, 'project.updated', id);
    expect(ev!.payload).toMatchObject({
      project: { id, leadId: f.viewer.id },
      changedFields: expect.arrayContaining(['status', 'leadId', 'targetDate']),
    });
    expect(
      rt.published.some(
        (e) => e.event.type === 'project.updated' && e.rooms.includes(`project:${id}`),
      ),
    ).toBe(true);

    const done = await api().as(f.member).patch(url, { status: 'completed' });
    expect(done.json().data.completedAt).toEqual(expect.any(String));
    const reopened = await api().as(f.member).patch(url, { status: 'started' });
    expect(reopened.json().data.completedAt).toBeNull();
  });

  it('validates date order against the stored dates', async () => {
    const id = await createProject(t, f.orgId, f.member, {
      startDate: '2026-05-01',
      targetDate: '2026-06-01',
    });
    const url = projectUrl(f.orgId, id);
    expect((await api().as(f.member).patch(url, { targetDate: '2026-04-30' })).statusCode).toBe(
      400,
    );
    expect((await api().as(f.member).patch(url, { startDate: '2026-06-02' })).statusCode).toBe(400);
    expect(
      (await api().as(f.member).patch(url, { startDate: '2026-07-01', targetDate: '2026-06-01' }))
        .statusCode,
    ).toBe(400);
    // Clearing the start date then moving the target earlier is fine.
    expect((await api().as(f.member).patch(url, { startDate: null })).statusCode).toBe(200);
    expect((await api().as(f.member).patch(url, { targetDate: '2026-01-01' })).statusCode).toBe(
      200,
    );
  });

  it('rejects leads from outside the organization and enforces roles', async () => {
    const id = await createProject(t, f.orgId, f.admin, { teamIds: [f.teamId] });
    const url = projectUrl(f.orgId, id);
    expect((await api().as(f.member).patch(url, { leadId: other.member.id })).statusCode).toBe(404);
    expect((await api().as(f.member).patch(url, { leadId: f.outsider.id })).statusCode).toBe(404);
    expect((await api().as(f.viewer).patch(url, { name: 'v' })).statusCode).toBe(403);
    expect((await api().as(f.guest).patch(url, { name: 'g' })).statusCode).toBe(404);
    expect((await api().as(f.outsider).patch(url, { name: 'o' })).statusCode).toBe(404);
    expect((await api().as(f.member).patch(url, { unknown: 1 })).statusCode).toBe(400);
  });
});

describe('archive', () => {
  it('archives and unarchives idempotently; archived projects are read-only', async () => {
    const id = await createProject(t, f.orgId, f.member);
    const url = projectUrl(f.orgId, id);
    expect((await api().as(f.viewer).post(`${url}/archive`)).statusCode).toBe(403);
    const a1 = await api().as(f.member).post(`${url}/archive`);
    expect(a1.statusCode).toBe(200);
    expect(a1.json().data.archivedAt).toEqual(expect.any(String));
    expect(a1.json().data.permissions.canUpdate).toBe(false);
    const a2 = await api().as(f.member).post(`${url}/archive`);
    expect(a2.json().data.archivedAt).toBe(a1.json().data.archivedAt);

    const edit = await api().as(f.member).patch(url, { name: 'x' });
    expect(edit.statusCode).toBe(422);
    expect((await api().as(f.member).post(`${url}/milestones`, { name: 'M' })).statusCode).toBe(
      422,
    );
    const listed = await api().as(f.member).get(projectsUrl(f.orgId));
    expect(listed.json().data.map((p: { id: string }) => p.id)).not.toContain(id);

    const u = await api().as(f.member).post(`${url}/unarchive`);
    expect(u.statusCode).toBe(200);
    expect(u.json().data.archivedAt).toBeNull();
    expect((await api().as(f.member).patch(url, { name: 'x' })).statusCode).toBe(200);
    const actions = (
      await t.ctx.db
        .select({ action: schema.activities.action })
        .from(schema.activities)
        .where(eq(schema.activities.entityId, id))
    ).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['archived', 'unarchived']));
  });
});

describe('realtime audience', () => {
  const published = (type: string, projectId: string) =>
    rt.published.filter((e) => {
      const data = e.event.data as { project?: { id: string }; projectId?: string };
      return e.event.type === type && (data.project?.id ?? data.projectId) === projectId;
    });
  const sorted = (rooms: readonly string[]) => [...rooms].sort();

  it('announces renames, archive, restore and deletion to every reader room (pickers refresh); other edits stay in the project room', async () => {
    const teamId = await createTeam(t, f.orgId, { members: [{ userId: f.guest.id }] });
    const id = await createProject(t, f.orgId, f.member, {
      name: 'Audience',
      teamIds: [teamId],
      memberIds: [f.viewer.id],
    });
    const url = projectUrl(f.orgId, id);
    const readers = sorted([
      `project:${id}`,
      `team:${teamId}`,
      `user:${f.member.id}`,
      `user:${f.viewer.id}`,
    ]);

    expect((await api().as(f.member).patch(url, { targetDate: '2026-12-01' })).statusCode).toBe(
      200,
    );
    expect(published('project.updated', id).at(-1)?.rooms).toEqual([`project:${id}`]);

    expect((await api().as(f.member).patch(url, { name: 'Audience 2' })).statusCode).toBe(200);
    const renamed = published('project.updated', id).at(-1)!;
    expect(sorted(renamed.rooms)).toEqual(readers);
    expect(renamed.event.data).toMatchObject({
      project: { id, name: 'Audience 2' },
      changedFields: ['name'],
    });

    expect((await api().as(f.member).post(`${url}/archive`)).statusCode).toBe(200);
    expect(sorted(published('project.archived', id).at(-1)!.rooms)).toEqual(readers);
    expect((await api().as(f.member).post(`${url}/unarchive`)).statusCode).toBe(200);
    expect(sorted(published('project.unarchived', id).at(-1)!.rooms)).toEqual(readers);

    // The links cascade with the project: the audience is read before the delete.
    expect((await api().as(f.member).delete(url, { confirmName: 'Audience 2' })).statusCode).toBe(
      204,
    );
    expect(sorted(published('project.deleted', id).at(-1)!.rooms)).toEqual(readers);

    // Never the org room (guests could not read a team-less project) nor anyone else.
    for (const e of [
      ...published('project.updated', id),
      ...published('project.archived', id),
      ...published('project.deleted', id),
    ])
      expect(e.rooms.every((r) => readers.includes(r))).toBe(true);
  });

  it('a team-less project is announced to its explicit members only', async () => {
    const id = await createProject(t, f.orgId, f.admin, { name: 'Solo' });
    await api()
      .as(f.admin)
      .post(`${projectUrl(f.orgId, id)}/archive`);
    expect(sorted(published('project.archived', id).at(-1)!.rooms)).toEqual(
      sorted([`project:${id}`, `user:${f.admin.id}`]),
    );
  });
});

describe('delete', () => {
  it('requires typing the project name', async () => {
    const id = await createProject(t, f.orgId, f.member, { name: 'Täst project' });
    const url = projectUrl(f.orgId, id);
    expect((await api().as(f.member).delete(url, { confirmName: 'wrong' })).statusCode).toBe(400);
    expect((await api().as(f.member).delete(url)).statusCode).toBe(400);
    expect((await api().as(f.member).delete(url, {})).statusCode).toBe(400);
    // NFC-equivalent input (decomposed ä) and surrounding spaces still match.
    expect(
      (await api().as(f.member).delete(url, { confirmName: ' Täst project ' })).statusCode,
    ).toBe(204);
  });

  it('member cannot delete projects they neither created nor lead', async () => {
    const byAdmin = await createProject(t, f.orgId, f.admin, { name: 'Admin owned' });
    const led = await createProject(t, f.orgId, f.admin, {
      name: 'Member led',
      leadId: f.member.id,
    });
    const mine = await createProject(t, f.orgId, f.member, { name: 'Member made' });
    const del = (user: OrgFixture['member'], id: string, name: string) =>
      api().as(user).delete(projectUrl(f.orgId, id), { confirmName: name });

    expect((await del(f.member, byAdmin, 'Admin owned')).statusCode).toBe(403);
    expect((await del(f.viewer, byAdmin, 'Admin owned')).statusCode).toBe(403);
    expect((await del(f.guest, byAdmin, 'Admin owned')).statusCode).toBe(404);
    expect((await del(f.outsider, byAdmin, 'Admin owned')).statusCode).toBe(404);
    const asMember = await api().as(f.member).get(projectUrl(f.orgId, byAdmin));
    expect(asMember.json().data.permissions.canDelete).toBe(false);

    expect((await del(f.member, led, 'Member led')).statusCode).toBe(204);
    expect((await del(f.member, mine, 'Member made')).statusCode).toBe(204);
    expect((await del(f.admin, byAdmin, 'Admin owned')).statusCode).toBe(204);
  });

  it('detaches issues, cascades project data, audits, emits and keeps activity history', async () => {
    const id = await createProject(t, f.orgId, f.owner, { name: 'Doomed', teamIds: [f.teamId] });
    const url = projectUrl(f.orgId, id);
    const ms = (await api().as(f.owner).post(`${url}/milestones`, { name: 'M1' })).json().data;
    const issue = await createIssue(t, f.orgId, f.teamId, { projectId: id, milestoneId: ms.id });
    await api()
      .as(f.owner)
      .post(`${url}/updates`, { health: 'at_risk', body: doc('Heads up') });
    const before = await t.ctx.db
      .select({ id: schema.activities.id })
      .from(schema.activities)
      .where(eq(schema.activities.projectId, id));
    expect(before.length).toBeGreaterThan(0);

    const res = await api().as(f.owner).delete(url, { confirmName: 'Doomed' });
    expect(res.statusCode).toBe(204);
    expect((await api().as(f.owner).get(url)).statusCode).toBe(404);

    const [row] = await t.ctx.db
      .select({ projectId: schema.issues.projectId, milestoneId: schema.issues.milestoneId })
      .from(schema.issues)
      .where(eq(schema.issues.id, issue));
    expect(row).toEqual({ projectId: null, milestoneId: null });
    const leftovers = await Promise.all([
      t.ctx.db.select().from(schema.milestones).where(eq(schema.milestones.projectId, id)),
      t.ctx.db.select().from(schema.projectUpdates).where(eq(schema.projectUpdates.projectId, id)),
      t.ctx.db.select().from(schema.projectMembers).where(eq(schema.projectMembers.projectId, id)),
      t.ctx.db.select().from(schema.projectTeams).where(eq(schema.projectTeams.projectId, id)),
    ]);
    expect(leftovers.map((r) => r.length)).toEqual([0, 0, 0, 0]);
    // Regression: append-only activity rows survive (their project reference is nulled).
    const after = await t.ctx.db
      .select({ id: schema.activities.id, projectId: schema.activities.projectId })
      .from(schema.activities)
      .where(eq(schema.activities.entityId, id));
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((a) => a.projectId === null)).toBe(true);

    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(eq(schema.auditLogs.action, 'project.deleted'), eq(schema.auditLogs.targetId, id)),
      );
    expect(audit!.metadata).toMatchObject({ name: 'Doomed', teamIds: [f.teamId] });
    const [ev] = await eventsFor(t, 'project.deleted', id);
    expect(ev!.payload).toEqual({ project: { id, name: 'Doomed' } });
    expect(
      rt.published.some(
        (e) => e.event.type === 'project.deleted' && e.rooms.includes(`project:${id}`),
      ),
    ).toBe(true);
  });

  it('an edit waiting on a concurrent delete returns 404 cleanly', async () => {
    const id = await createProject(t, f.orgId, f.member, { name: 'Race' });
    const client = await t.ctx.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM projects WHERE id = $1', [id]);
      const edit = api().as(f.member).patch(projectUrl(f.orgId, id), { name: 'Too late' });
      await waitForLockWait(t);
      await client.query('COMMIT');
      const res = await edit;
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe('not_found');
    } finally {
      client.release();
    }
  });

  it('concurrent edits and a delete never fail with server errors', async () => {
    const id = await createProject(t, f.orgId, f.member, { name: 'Busy' });
    const url = projectUrl(f.orgId, id);
    const results = await Promise.all([
      ...Array.from({ length: 6 }, (_, i) =>
        api()
          .as(f.member)
          .patch(url, { description: doc(`edit ${i}`) }),
      ),
      api().as(f.member).delete(url, { confirmName: 'Busy' }),
      ...Array.from({ length: 6 }, (_, i) =>
        api()
          .as(f.member)
          .post(`${url}/milestones`, { name: `m${i}` }),
      ),
    ]);
    const deleteRes = results[6]!;
    expect(deleteRes.statusCode).toBe(204);
    for (const r of results) expect([200, 201, 204, 404]).toContain(r.statusCode);
    expect((await api().as(f.member).get(url)).statusCode).toBe(404);
  });
});

describe('API keys', () => {
  async function apiKey(createdById: string, scopes: ApiKeyScope[]) {
    const prefix = randomBytes(6).toString('hex');
    const raw = `nxk_${prefix}_${randomBytes(24).toString('hex')}`;
    await t.ctx.db.insert(schema.apiKeys).values({
      organizationId: f.orgId,
      createdById,
      name: `key ${prefix}`,
      prefix,
      keyHash: sha256Hex(raw),
      scopes,
    });
    return apiClient(t.app, { token: raw });
  }

  it('read-scoped keys can read but not write (leaving a project included)', async () => {
    const id = await createProject(t, f.orgId, f.member, { teamIds: [f.teamId] });
    const url = projectUrl(f.orgId, id);
    const key = await apiKey(f.member.id, ['read']);
    expect((await key.get(projectsUrl(f.orgId))).statusCode).toBe(200);
    expect((await key.get(url)).statusCode).toBe(200);
    expect(
      (await key.get(`/api/v1/orgs/${f.orgId}/calendar/projects?from=2026-01-01&to=2026-01-31`))
        .statusCode,
    ).toBe(200);
    expect((await key.post(projectsUrl(f.orgId), { name: 'via key' })).statusCode).toBe(403);
    expect((await key.patch(url, { name: 'via key' })).statusCode).toBe(403);
    expect((await key.delete(`${url}/members/${f.member.id}`)).statusCode).toBe(403);
    expect(
      (await api().as(f.member).get(`${url}/members`)).json().data.map((u: { id: string }) => u.id),
    ).toContain(f.member.id);
  });

  it("projects:write keys act with their creator's role", async () => {
    const id = await createProject(t, f.orgId, f.member, { teamIds: [f.teamId] });
    const url = projectUrl(f.orgId, id);
    const writer = await apiKey(f.member.id, ['projects:write']);
    expect((await writer.post(projectsUrl(f.orgId), { name: 'via key' })).statusCode).toBe(201);
    expect((await writer.patch(url, { name: 'Renamed by key' })).statusCode).toBe(200);
    expect((await writer.delete(`${url}/members/${f.member.id}`)).statusCode).toBe(204);
    // The viewer's key cannot exceed the viewer's role.
    const viewerKey = await apiKey(f.viewer.id, ['projects:write']);
    expect((await viewerKey.post(projectsUrl(f.orgId), { name: 'nope' })).statusCode).toBe(403);
  });
});
