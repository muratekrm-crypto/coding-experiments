import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { viewsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { seedIssue, seedLabel, seedProject, seedTeam, stateId } from '../search/seed';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let pub: string;
let sec: string;
let pubState: string;
let secState: string;
let label: string;
let otherOrgLabel: string;
let openProject: string;
let hiddenProject: string;
let otherOrgMilestone: string;
let secIssue: string;

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Views'), createOrgFixture(t, 'Views Other')]);
  pub = (
    await seedTeam(t, f.orgId, { name: 'Pub', key: 'PUB', members: [{ userId: f.member.id }] })
  ).id;
  sec = (
    await seedTeam(t, f.orgId, {
      name: 'Sec',
      key: 'SEC',
      visibility: 'private',
      members: [{ userId: f.owner.id }],
    })
  ).id;
  pubState = await stateId(t, pub, 'started');
  secState = await stateId(t, sec, 'started');
  label = await seedLabel(t, { orgId: f.orgId, name: 'bug' });
  otherOrgLabel = await seedLabel(t, { orgId: g.orgId, name: 'bug' });
  openProject = await seedProject(t, { orgId: f.orgId, name: 'Open', teamIds: [pub] });
  hiddenProject = await seedProject(t, { orgId: f.orgId, name: 'Hidden', teamIds: [sec] });
  const gProject = await seedProject(t, { orgId: g.orgId, name: 'G' });
  const [ms] = await t.ctx.db
    .insert(schema.milestones)
    .values({ organizationId: g.orgId, projectId: gProject, name: 'M1' })
    .returning({ id: schema.milestones.id });
  otherOrgMilestone = ms!.id;
  secIssue = (await seedIssue(t, { orgId: f.orgId, teamId: sec, title: 'secret parent' })).id;
});

const api = () => apiClient(t.app);
const base = () => `/api/v1/orgs/${f.orgId}/views`;
const parse = (body: unknown) =>
  viewsContract.savedViewSchema.parse((body as { data: unknown }).data);

async function create(user: { accessToken: string }, body: Record<string, unknown> = {}) {
  const res = await api()
    .as(user)
    .post(base(), { name: 'My view', ...body });
  expect(res.statusCode, res.body).toBe(201);
  return parse(res.json());
}

describe('saved views', () => {
  it('creates a view with defaults', async () => {
    const view = await create(f.member);
    expect(view).toMatchObject({ teamId: null, projectId: null, shared: false, isOwner: true });
    expect(view.config).toEqual({
      layout: 'list',
      filters: {},
      sort: { field: 'updatedAt', direction: 'desc' },
      groupBy: 'none',
      visibleColumns: ['identifier', 'title', 'state', 'priority', 'assignee', 'labels', 'dueDate'],
    });
  });

  it('stores a full configuration scoped to a readable team and project', async () => {
    const config = {
      layout: 'board',
      groupBy: 'state',
      sort: { field: 'priority', direction: 'asc' },
      visibleColumns: ['identifier', 'title', 'estimate'],
      filters: {
        stateIds: [pubState],
        stateTypes: ['started', 'unstarted'],
        assigneeId: 'me',
        creatorId: f.admin.id,
        projectId: openProject,
        labelIds: [label],
        priorities: [1, 2],
        parentId: 'none',
        dueFrom: '2026-01-01',
        dueTo: '2026-12-31',
        q: 'login',
        includeArchived: false,
      },
    };
    const view = await create(f.member, {
      teamId: pub,
      projectId: openProject,
      config,
      shared: true,
    });
    expect(view.teamId).toBe(pub);
    expect(view.config).toEqual(config);
    const reread = await api().as(f.member).get(`${base()}/${view.id}`);
    expect(parse(reread.json()).config).toEqual(config);
  });

  it.each([
    ['board without groupBy', { config: { layout: 'board' } }],
    ['due range inverted', { config: { filters: { dueFrom: '2026-05-02', dueTo: '2026-05-01' } } }],
    ['invalid date', { config: { filters: { dueFrom: '2026-02-30' } } }],
    ['unknown column', { config: { visibleColumns: ['title', 'mood'] } }],
    ['duplicate columns', { config: { visibleColumns: ['title', 'title'] } }],
    ['no columns', { config: { visibleColumns: [] } }],
    ['unknown filter', { config: { filters: { color: 'red' } } }],
    ['bad sort field', { config: { sort: { field: 'title', direction: 'asc' } } }],
    ['bad priority', { config: { filters: { priorities: [5] } } }],
    ['bad assignee', { config: { filters: { assigneeId: 'everyone' } } }],
    ['blank name', { name: ' ' }],
    ['mass assignment', { ownerId: '00000000-0000-4000-8000-000000000000' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await api()
      .as(f.member)
      .post(base(), { name: 'x', ...body });
    expect(res.statusCode, res.body).toBe(400);
  });

  it('rejects a project filter that contradicts the view scope', async () => {
    const res = await api()
      .as(f.owner)
      .post(base(), {
        name: 'x',
        projectId: openProject,
        config: { filters: { projectId: hiddenProject } },
      });
    expect(res.statusCode).toBe(400);
  });

  it('rejects unreadable or foreign references with 404', async () => {
    const cases: Array<Record<string, unknown>> = [
      { teamId: sec },
      { teamId: g.teamId },
      { projectId: hiddenProject },
      { config: { filters: { stateIds: [secState] } } },
      { config: { filters: { labelIds: [otherOrgLabel] } } },
      { config: { filters: { projectId: hiddenProject } } },
      { config: { filters: { assigneeId: f.outsider.id } } },
      { config: { filters: { creatorId: g.owner.id } } },
      { config: { filters: { milestoneId: otherOrgMilestone } } },
      { config: { filters: { parentId: secIssue } } },
    ];
    for (const body of cases) {
      const res = await api()
        .as(f.member)
        .post(base(), { name: 'refs', ...body });
      expect(res.statusCode, JSON.stringify(body)).toBe(404);
    }
    // The owner can read the private team, so the same references are accepted.
    await create(f.owner, {
      teamId: sec,
      config: { filters: { stateIds: [secState], parentId: secIssue } },
    });
  });

  it('guests cannot save views', async () => {
    expect((await api().as(f.guest).post(base(), { name: 'g' })).statusCode).toBe(403);
  });

  it('private views are only visible to their owner', async () => {
    const view = await create(f.member, { name: 'Mine only' });
    for (const user of [f.owner, f.admin, f.viewer, f.guest]) {
      expect((await api().as(user).get(`${base()}/${view.id}`)).statusCode).toBe(404);
      expect((await api().as(user).delete(`${base()}/${view.id}`)).statusCode).toBe(404);
    }
  });

  it('shared views: readable by non-guests, editable by the owner and admins', async () => {
    const view = await create(f.member, { name: 'Shared', shared: true });
    expect((await api().as(f.viewer).get(`${base()}/${view.id}`)).statusCode).toBe(200);
    expect((await api().as(f.guest).get(`${base()}/${view.id}`)).statusCode).toBe(404);
    expect((await api().as(f.viewer).patch(`${base()}/${view.id}`, { name: 'x' })).statusCode).toBe(
      403,
    );
    const res = await api()
      .as(f.admin)
      .patch(`${base()}/${view.id}`, { config: { groupBy: 'priority' } });
    expect(res.statusCode, res.body).toBe(200);
    expect(parse(res.json()).config.groupBy).toBe('priority');
    expect(parse(res.json()).isOwner).toBe(false);
  });

  it('shared views scoped to a private team are hidden from people who cannot read it', async () => {
    const view = await create(f.owner, { name: 'Secret board', teamId: sec, shared: true });
    expect((await api().as(f.member).get(`${base()}/${view.id}`)).statusCode).toBe(404);
    expect((await api().as(f.admin).get(`${base()}/${view.id}`)).statusCode).toBe(200);
    const memberList = await api().as(f.member).get(`${base()}?scope=shared&limit=100`);
    expect(memberList.json().data.map((x: { id: string }) => x.id)).not.toContain(view.id);
    const adminList = await api().as(f.admin).get(`${base()}?scope=shared&limit=100`);
    expect(adminList.json().data.map((x: { id: string }) => x.id)).toContain(view.id);
    const projectView = await create(f.owner, {
      name: 'Hidden project',
      projectId: hiddenProject,
      shared: true,
    });
    expect((await api().as(f.viewer).get(`${base()}/${projectView.id}`)).statusCode).toBe(404);
  });

  it('owners keep access to their views after losing access to the team', async () => {
    const team = (
      await seedTeam(t, f.orgId, {
        name: 'Temp',
        key: 'TMP',
        visibility: 'private',
        members: [{ userId: f.member.id }],
      })
    ).id;
    const view = await create(f.member, { name: 'Temp view', teamId: team });
    await t.ctx.db
      .delete(schema.teamMembers)
      .where(and(eq(schema.teamMembers.teamId, team), eq(schema.teamMembers.userId, f.member.id)));
    expect((await api().as(f.member).get(`${base()}/${view.id}`)).statusCode).toBe(200);
    const list = await api().as(f.member).get(`${base()}?scope=mine&limit=100`);
    expect(list.json().data.map((x: { id: string }) => x.id)).toContain(view.id);
    // …but cannot move it to another unreadable team.
    expect(
      (await api().as(f.member).patch(`${base()}/${view.id}`, { teamId: sec })).statusCode,
    ).toBe(404);
    expect((await api().as(f.member).delete(`${base()}/${view.id}`)).statusCode).toBe(204);
  });

  it('lists with team / project filters and keyset pagination', async () => {
    const h = await createOrgFixture(t, 'Views List');
    const team = (
      await seedTeam(t, h.orgId, { name: 'L', key: 'LST', members: [{ userId: h.member.id }] })
    ).id;
    const url = `/api/v1/orgs/${h.orgId}/views`;
    for (const name of ['delta', 'Alpha', 'charlie', 'Bravo'])
      expect(
        (
          await api()
            .as(h.member)
            .post(url, { name, teamId: name === 'delta' ? null : team })
        ).statusCode,
      ).toBe(201);
    const names: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await api()
        .as(h.member)
        .get(`${url}?limit=3${cursor ? `&cursor=${cursor}` : ''}`);
      const page = viewsContract.savedViewPage.parse(res.json());
      names.push(...page.data.map((x) => x.name));
      cursor = page.pageInfo.nextCursor;
    } while (cursor);
    expect(names).toEqual(['Alpha', 'Bravo', 'charlie', 'delta']);
    const forTeam = await api().as(h.member).get(`${url}?teamId=${team}`);
    expect(forTeam.json().data.map((x: { name: string }) => x.name)).toEqual([
      'Alpha',
      'Bravo',
      'charlie',
    ]);
    expect((await api().as(h.member).get(`${url}?teamId=${sec}`)).statusCode).toBe(404);
    expect((await api().as(h.outsider).get(url)).statusCode).toBe(404);
  });

  it('cross-tenant view ids are 404', async () => {
    const view = await create(f.owner, { name: 'f view', shared: true });
    const res = await api().as(g.owner).get(`/api/v1/orgs/${g.orgId}/views/${view.id}`);
    expect(res.statusCode).toBe(404);
    expect(
      (await api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}/views/${view.id}`)).statusCode,
    ).toBe(404);
  });

  it('concurrent deletes: exactly one succeeds', async () => {
    const view = await create(f.member, { name: 'Doomed' });
    const results = await Promise.all(
      [1, 2, 3].map(() => api().as(f.member).delete(`${base()}/${view.id}`)),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([204, 404, 404]);
  });

  it('validates update bodies', async () => {
    const view = await create(f.member, { name: 'Upd' });
    expect((await api().as(f.member).patch(`${base()}/${view.id}`, {})).statusCode).toBe(400);
    expect(
      (
        await api()
          .as(f.member)
          .patch(`${base()}/${view.id}`, { config: { layout: 'board' } })
      ).statusCode,
    ).toBe(400);
    const ok = await api()
      .as(f.member)
      .patch(`${base()}/${view.id}`, { name: 'Renamed', shared: true });
    expect(parse(ok.json())).toMatchObject({ name: 'Renamed', shared: true });
  });
});
