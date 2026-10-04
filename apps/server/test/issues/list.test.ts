import { beforeAll, describe, expect, it } from 'vitest';
import { issuesContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { inArray } from 'drizzle-orm';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createProject,
  createTeam,
  expectError,
  issuesUrl,
  type TeamFixture,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let team: TeamFixture;
let team2: TeamFixture;
let url: string;
let label: string;
let project: { id: string; milestoneId: string };
const ids: Record<string, string> = {};
const api = () => apiClient(t.app);

/**
 * Fixture: 12 issues over two teams with varied priority / due date / assignee / labels, and
 * duplicated updated_at / priority values to exercise keyset tie-breaking.
 */
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Issues List');
  team = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
  team2 = await createTeam(t, f.orgId);
  url = issuesUrl(f.orgId);
  label = await createLabel(t, f.orgId, { name: 'bug' });
  project = await createProject(t, f.orgId, { teamIds: [team.id] });
  const specs: Array<[string, Record<string, unknown>]> = [
    [
      'a',
      {
        teamId: team.id,
        priority: 1,
        dueDate: '2026-03-01',
        assigneeId: f.member.id,
        labelIds: [label],
      },
    ],
    ['b', { teamId: team.id, priority: 0, dueDate: '2026-03-05', assigneeId: f.member.id }],
    ['c', { teamId: team.id, priority: 4, stateId: team.states.inProgress, projectId: project.id }],
    ['d', { teamId: team.id, priority: 2, dueDate: '2026-03-05', labelIds: [label] }],
    ['e', { teamId: team.id, priority: 3, stateId: team.states.done, assigneeId: f.admin.id }],
    ['f', { teamId: team.id, priority: 2 }],
    ['g', { teamId: team2.id, priority: 1, dueDate: '2026-04-10', assigneeId: f.member.id }],
    ['h', { teamId: team2.id, priority: 0 }],
    ['i', { teamId: team2.id, priority: 3, dueDate: '2026-02-28' }],
    ['j', { teamId: team2.id, priority: 4, projectId: project.id, labelIds: [label] }],
    ['k', { teamId: team.id, priority: 1, stateId: team.states.todo }],
    ['l', { teamId: team.id, priority: 2, dueDate: '2026-03-01' }],
  ];
  for (const [key, body] of specs) {
    const issue = await createIssue(t, f.orgId, f.member, { title: `Issue ${key} title`, ...body });
    ids[key] = issue.id;
  }
  const sub = await createIssue(t, f.orgId, f.member, {
    teamId: team.id,
    title: 'Sub of a',
    parentId: ids.a,
  });
  ids.sub = sub.id;
  // Tie the updated_at of several rows to exercise the id tie-breaker.
  await t.ctx.db
    .update(schema.issues)
    .set({ updatedAt: new Date('2026-01-01T00:00:00.123Z') })
    .where(inArray(schema.issues.id, [ids.b!, ids.c!, ids.d!, ids.e!]));
  await api().as(f.member).post(`${url}/${ids.h}/archive`);
});

async function all(query: string): Promise<string[]> {
  const seen: string[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 50; page++) {
    const res = await api()
      .as(f.owner)
      .get(`${url}?${query}&limit=3${cursor ? `&cursor=${cursor}` : ''}`);
    expect(res.statusCode, res.body).toBe(200);
    const body = issuesContract.issuePage.parse(res.json());
    seen.push(...body.data.map((i) => i.id));
    if (!body.pageInfo.hasMore) break;
    cursor = body.pageInfo.nextCursor;
  }
  return seen;
}

const keyOf = (id: string) => Object.entries(ids).find(([, v]) => v === id)?.[0];

describe('keyset pagination', () => {
  const sorts = ['updatedAt', 'createdAt', 'priority', 'dueDate', 'sortOrder', 'number'] as const;
  for (const sort of sorts) {
    for (const order of ['asc', 'desc'] as const) {
      it(`${sort} ${order}: pages cover every issue once, in order`, async () => {
        const paged = await all(`sort=${sort}&order=${order}`);
        const once = await api().as(f.owner).get(`${url}?sort=${sort}&order=${order}&limit=100`);
        const full = once.json().data.map((i: { id: string }) => i.id);
        expect(paged).toEqual(full);
        expect(new Set(paged).size).toBe(paged.length);
        expect(paged).toHaveLength(12); // 13 created, 1 archived
      });
    }
  }

  it('priority sorts urgent first and "no priority" last', async () => {
    const res = await api().as(f.owner).get(`${url}?sort=priority&order=asc&limit=100`);
    const priorities = res.json().data.map((i: { priority: number }) => i.priority);
    const rank = (p: number) => (p === 0 ? 5 : p);
    expect([...priorities].sort((a, b) => rank(a) - rank(b))).toEqual(priorities);
    expect(priorities.at(-1)).toBe(0);
  });

  it('due date sorts put issues without a due date last in both directions', async () => {
    for (const order of ['asc', 'desc']) {
      const res = await api().as(f.owner).get(`${url}?sort=dueDate&order=${order}&limit=100`);
      const dues: Array<string | null> = res
        .json()
        .data.map((i: { dueDate: string | null }) => i.dueDate);
      const firstNull = dues.indexOf(null);
      expect(dues.slice(firstNull).every((d) => d === null)).toBe(true);
      const dated = dues.slice(0, firstNull) as string[];
      const sorted = [...dated].sort();
      expect(dated).toEqual(order === 'asc' ? sorted : sorted.reverse());
    }
  });

  it('rejects malformed or mismatched cursors and oversize limits', async () => {
    const first = await api().as(f.owner).get(`${url}?sort=priority&limit=2`);
    const cursor = first.json().pageInfo.nextCursor;
    expectError(await api().as(f.owner).get(`${url}?sort=updatedAt&cursor=${cursor}`), 400);
    expectError(await api().as(f.owner).get(`${url}?cursor=garbage`), 400);
    expectError(await api().as(f.owner).get(`${url}?limit=101`), 400);
    expectError(await api().as(f.owner).get(`${url}?sort=title`), 400);
  });
});

describe('filters', () => {
  const list = async (query: string) => {
    const res = await api().as(f.member).get(`${url}?${query}&limit=100`);
    expect(res.statusCode, res.body).toBe(200);
    return res
      .json()
      .data.map((i: { id: string }) => keyOf(i.id))
      .sort();
  };

  it('filters by team, state, state type, assignee (me / none), creator, project, label, priority', async () => {
    expect(await list(`teamId=${team2.id}`)).toEqual(['g', 'i', 'j']);
    expect(await list(`teamId=${team2.id}&includeArchived=true`)).toEqual(['g', 'h', 'i', 'j']);
    expect(await list(`stateIds=${team.states.inProgress},${team.states.done}`)).toEqual([
      'c',
      'e',
    ]);
    expect(await list('stateTypes=started,completed')).toEqual(['c', 'e']);
    expect(await list('assigneeId=me')).toEqual(['a', 'b', 'g']);
    expect(await list(`assigneeId=${f.admin.id}`)).toEqual(['e']);
    expect((await list('assigneeId=none')).length).toBe(8);
    expect((await list('creatorId=me')).length).toBe(12);
    expect(await list(`projectId=${project.id}`)).toEqual(['c', 'j']);
    expect(await list(`labelIds=${label}`)).toEqual(['a', 'd', 'j']);
    expect(await list('priorities=1,4')).toEqual(['a', 'c', 'g', 'j', 'k']);
    expect(await list(`parentId=${ids.a}`)).toEqual(['sub']);
    expect((await list('parentId=none')).includes('sub')).toBe(false);
  });

  it('filters by due range and searches title / identifier', async () => {
    expect(await list('dueFrom=2026-03-01&dueTo=2026-03-05')).toEqual(['a', 'b', 'd', 'l']);
    expect(await list('q=issue%20g%20title')).toEqual(['g']);
    const g = (await api().as(f.member).get(`${url}/${ids.g}`)).json().data;
    expect(await list(`q=${g.identifier}`)).toEqual(['g']);
    expect(await list(`q=${g.identifier.toLowerCase()}`)).toEqual(['g']);
    expect(await list('q=%25')).toEqual([]); // LIKE wildcards are escaped
  });

  it('validates filter values', async () => {
    expectError(await api().as(f.member).get(`${url}?assigneeId=someone`), 400);
    expectError(await api().as(f.member).get(`${url}?priorities=9`), 400);
    expectError(await api().as(f.member).get(`${url}?stateTypes=done`), 400);
    expectError(await api().as(f.member).get(`${url}?dueFrom=2026-13-01`), 400);
  });

  it('summaries carry labels, project, parent and sub-issue counts', async () => {
    const res = await api().as(f.member).get(`${url}?teamId=${team.id}&limit=100`);
    const a = res.json().data.find((i: { id: string }) => i.id === ids.a);
    expect(a.labels.map((l: { id: string }) => l.id)).toEqual([label]);
    expect(a.subIssues).toEqual({ total: 1, completed: 0 });
    const c = res.json().data.find((i: { id: string }) => i.id === ids.c);
    expect(c.project).toMatchObject({ id: project.id, name: 'Project' });
    const sub = res.json().data.find((i: { id: string }) => i.id === ids.sub);
    expect(sub.parent).toMatchObject({ id: ids.a, title: 'Issue a title' });
  });
});

describe('counts', () => {
  const counts = async (query: string) => {
    const res = await api().as(f.member).get(`${url}/counts?${query}`);
    expect(res.statusCode, res.body).toBe(200);
    return issuesContract.issueCountsResponse.parse(res.json());
  };

  it('groups by state, assignee, priority, project and label', async () => {
    const byState = await counts(`groupBy=state&teamId=${team.id}`);
    expect(byState.total).toBe(9);
    expect(byState.data.find((d) => d.key === team.states.backlog)?.count).toBe(6);
    expect(byState.data.find((d) => d.key === team.states.done)?.count).toBe(1);

    const byAssignee = await counts('groupBy=assignee');
    expect(byAssignee.data.find((d) => d.key === f.member.id)?.count).toBe(3);
    expect(byAssignee.data.find((d) => d.key === null)?.count).toBe(8);

    const byPriority = await counts('groupBy=priority');
    expect(byPriority.data.find((d) => d.key === '2')?.count).toBe(3);
    expect(byPriority.data.reduce((s, d) => s + d.count, 0)).toBe(byPriority.total);

    const byProject = await counts('groupBy=project');
    expect(byProject.data.find((d) => d.key === project.id)?.count).toBe(2);

    const byLabel = await counts('groupBy=label');
    expect(byLabel.data.find((d) => d.key === label)?.count).toBe(3);
    expect(byLabel.data.find((d) => d.key === null)?.count).toBe(byLabel.total - 3);

    const filtered = await counts('groupBy=state&assigneeId=me');
    expect(filtered.total).toBe(3);
    expectError(await api().as(f.member).get(`${url}/counts?groupBy=color`), 400);
  });
});

describe('calendar', () => {
  const cal = (q: string) => api().as(f.member).get(`/api/v1/orgs/${f.orgId}/calendar/issues?${q}`);

  it('returns issues due within the range, ordered by date', async () => {
    const res = await cal('from=2026-03-01&to=2026-03-31');
    expect(res.statusCode).toBe(200);
    const body = issuesContract.calendarResponse.parse(res.json());
    expect(body.truncated).toBe(false);
    expect(body.data.map((i) => keyOf(i.id))).toEqual(['a', 'l', 'd', 'b']);
    expect(body.data.map((i) => i.dueDate)).toEqual([
      '2026-03-01',
      '2026-03-01',
      '2026-03-05',
      '2026-03-05',
    ]);
    const mine = issuesContract.calendarResponse.parse(
      (await cal(`from=2026-01-01&to=2026-12-31&assigneeId=me`)).json(),
    );
    expect(mine.data.map((i) => keyOf(i.id))).toEqual(['a', 'b', 'g']);
    const teamOnly = issuesContract.calendarResponse.parse(
      (await cal(`from=2026-01-01&to=2026-12-31&teamId=${team2.id}`)).json(),
    );
    expect(teamOnly.data.map((i) => keyOf(i.id))).toEqual(['i', 'g']);
  });

  it('filters by project (project calendar tab)', async () => {
    const inProject = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Project due',
      dueDate: '2027-07-07',
      projectId: project.id,
    });
    const outside = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Not in project',
      dueDate: '2027-07-08',
    });
    const all = issuesContract.calendarResponse.parse(
      (await cal('from=2027-07-01&to=2027-07-31')).json(),
    );
    expect(all.data.map((i) => i.id)).toEqual([inProject.id, outside.id]);
    const scoped = issuesContract.calendarResponse.parse(
      (await cal(`from=2027-07-01&to=2027-07-31&projectId=${project.id}`)).json(),
    );
    expect(scoped.data.map((i) => i.id)).toEqual([inProject.id]);
    expectError(await cal('from=2027-07-01&to=2027-07-31&projectId=nope'), 400);
  });

  it('validates the range', async () => {
    expectError(await cal('from=2026-03-31&to=2026-03-01'), 400);
    expectError(await cal('from=2026-01-01&to=2027-06-01'), 400);
    expectError(await cal('from=2026-01-01'), 400);
  });
});
