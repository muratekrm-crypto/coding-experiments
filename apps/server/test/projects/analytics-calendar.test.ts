import { beforeAll, describe, expect, it } from 'vitest';
import { addDays, todayInTimeZone } from '@nexus/shared';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { weekSeries, weekStartOf } from '../../src/modules/projects/weeks';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createProject, createTeam, projectUrl } from './helpers';

let t: TestApp;
let other: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  other = await createOrgFixture(t, 'Analytics Other');
});

const api = () => apiClient(t.app);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('project analytics', () => {
  let g: OrgFixture;
  let projectId: string;
  let url: string;
  /** Issues as the test inserted them, to derive the expected numbers independently. */
  const issues: Array<{
    team: 'pub' | 'priv';
    state: 'backlog' | 'unstarted' | 'started' | 'completed' | 'canceled';
    assignee: string | null;
    createdAt: Date;
    completedAt: Date | null;
    archived: boolean;
  }> = [];

  beforeAll(async () => {
    g = await createOrgFixture(t, 'Analytics');
    const pub = await createTeam(t, g.orgId);
    const priv = await createTeam(t, g.orgId, { visibility: 'private' });
    projectId = await createProject(t, g.orgId, g.admin, { teamIds: [pub, priv] });
    url = `${projectUrl(g.orgId, projectId)}/analytics`;
    const now = Date.now();
    // Sunday 23:30 UTC two weeks back: Monday in Europe/Berlin, so it changes week by zone.
    const mondayUtc = weekSeries(todayInTimeZone('UTC'), 3)[1]!;
    const sundayNight = new Date(Date.parse(`${mondayUtc}T00:00:00Z`) - 30 * 60_000);
    const add = (row: (typeof issues)[number]) => issues.push(row);
    add({
      team: 'pub',
      state: 'completed',
      assignee: g.member.id,
      createdAt: new Date(now - HOUR),
      completedAt: new Date(now - 30 * 60_000),
      archived: false,
    });
    add({
      team: 'pub',
      state: 'started',
      assignee: g.member.id,
      createdAt: new Date(now - 8 * DAY),
      completedAt: null,
      archived: false,
    });
    add({
      team: 'pub',
      state: 'unstarted',
      assignee: g.viewer.id,
      createdAt: sundayNight,
      completedAt: null,
      archived: false,
    });
    add({
      team: 'pub',
      state: 'backlog',
      assignee: null,
      createdAt: new Date(now - 20 * DAY),
      completedAt: null,
      archived: false,
    });
    add({
      team: 'pub',
      state: 'canceled',
      assignee: g.viewer.id,
      createdAt: new Date(now - 2 * DAY),
      completedAt: null,
      archived: false,
    });
    add({
      team: 'pub',
      state: 'completed',
      assignee: g.viewer.id,
      createdAt: new Date(now - 3 * DAY),
      completedAt: sundayNight,
      archived: true,
    });
    add({
      team: 'pub',
      state: 'completed',
      assignee: g.member.id,
      createdAt: new Date(now - 400 * DAY),
      completedAt: new Date(now - 300 * DAY),
      archived: false,
    });
    // Reopened: has a stale completedAt but is no longer completed.
    add({
      team: 'pub',
      state: 'started',
      assignee: null,
      createdAt: new Date(now - 2 * HOUR),
      completedAt: new Date(now - HOUR),
      archived: false,
    });
    add({
      team: 'priv',
      state: 'completed',
      assignee: g.admin.id,
      createdAt: new Date(now - DAY),
      completedAt: new Date(now - HOUR),
      archived: false,
    });
    for (const i of issues) {
      await createIssue(t, g.orgId, i.team === 'pub' ? pub : priv, {
        projectId,
        state: i.state,
        assigneeId: i.assignee,
        createdAt: i.createdAt,
        completedAt: i.completedAt,
        archived: i.archived,
      });
    }
    // Noise: another project and an issue without a project.
    const elsewhere = await createProject(t, g.orgId, g.admin, { teamIds: [pub] });
    await createIssue(t, g.orgId, pub, { projectId: elsewhere, state: 'completed' });
    await createIssue(t, g.orgId, pub, { state: 'completed' });
  });

  function expected(visibleTeams: Array<'pub' | 'priv'>, weeks: number, timeZone: string) {
    const visible = issues.filter((i) => visibleTeams.includes(i.team));
    const live = visible.filter((i) => !i.archived);
    const byStateType = { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 };
    for (const i of live) byStateType[i.state] += 1;
    const series = weekSeries(todayInTimeZone(timeZone), weeks);
    const week = (d: Date) => weekStartOf(todayInTimeZone(timeZone, d));
    const weekly = series.map((weekStart) => ({
      weekStart,
      created: visible.filter((i) => week(i.createdAt) === weekStart).length,
      completed: visible.filter(
        (i) => i.state === 'completed' && i.completedAt && week(i.completedAt) === weekStart,
      ).length,
    }));
    return { byStateType, weekly };
  }

  it('counts by state type, by assignee, and weekly created vs completed', async () => {
    const res = await api().as(g.admin).get(`${url}?weeks=4`);
    expect(res.statusCode).toBe(200);
    const a = projectsContract.projectAnalyticsSchema.parse(res.json().data);
    const exp = expected(['pub', 'priv'], 4, 'UTC');
    expect(a).toMatchObject({ projectId, weeks: 4, timeZone: 'UTC' });
    expect(a.byStateType).toEqual(exp.byStateType);
    expect(a.byStateType).toEqual({
      backlog: 1,
      unstarted: 1,
      started: 2,
      completed: 3,
      canceled: 1,
    });
    expect(a.progress).toMatchObject({ total: 7, completed: 3, canceled: 1, percent: 43 });
    expect(a.weekly).toEqual(exp.weekly);
    expect(a.weekly.reduce((n, w) => n + w.created, 0)).toBeGreaterThanOrEqual(5);

    expect(
      a.byAssignee.map((x) => [x.assignee?.id ?? null, x.total, x.completed, x.started]),
    ).toEqual([
      [g.member.id, 3, 2, 1],
      [null, 2, 0, 1],
      [g.admin.id, 1, 1, 0], // ties are ordered by name
      [g.viewer.id, 1, 0, 0], // canceled and archived issues are out of scope
    ]);
    expect(a.byAssignee[0]!.assignee).toMatchObject({ id: g.member.id, name: g.member.name });
  });

  it('only counts issues in teams the caller can read', async () => {
    const res = await api().as(g.member).get(`${url}?weeks=4`);
    expect(res.statusCode).toBe(200);
    const a = res.json().data as projectsContract.ProjectAnalytics;
    const exp = expected(['pub'], 4, 'UTC');
    expect(a.byStateType).toEqual(exp.byStateType);
    expect(a.weekly).toEqual(exp.weekly);
    expect(a.byAssignee.map((x) => x.assignee?.id ?? null)).not.toContain(g.admin.id);
  });

  it('buckets weeks in the requested time zone', async () => {
    const utc = (await api().as(g.admin).get(`${url}?weeks=6&timeZone=UTC`)).json().data;
    const berlin = (await api().as(g.admin).get(`${url}?weeks=6&timeZone=Europe/Berlin`)).json()
      .data;
    expect(utc.weekly).toEqual(expected(['pub', 'priv'], 6, 'UTC').weekly);
    expect(berlin.weekly).toEqual(expected(['pub', 'priv'], 6, 'Europe/Berlin').weekly);
    expect(berlin.timeZone).toBe('Europe/Berlin');
    // The Sunday-night issue moves to the following week in Berlin.
    expect(utc.weekly).not.toEqual(berlin.weekly);
  });

  it('defaults to 12 weeks and validates the query', async () => {
    const res = await api().as(g.admin).get(url);
    expect(res.json().data.weekly).toHaveLength(12);
    expect(res.json().data.weekly.at(-1).weekStart).toBe(weekStartOf(todayInTimeZone('UTC')));
    for (const qs of [
      'weeks=0',
      'weeks=27',
      'weeks=abc',
      'timeZone=Mars/Olympus',
      'timeZone=%2B05:00',
    ])
      expect((await api().as(g.admin).get(`${url}?${qs}`)).statusCode, qs).toBe(400);
    expect((await api().as(g.admin).get(`${url}?weeks=26`)).json().data.weekly).toHaveLength(26);
  });

  it('enforces read access', async () => {
    expect((await api().as(g.viewer).get(url)).statusCode).toBe(200);
    expect((await api().as(g.guest).get(url)).statusCode).toBe(404);
    expect((await api().as(g.outsider).get(url)).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(other.owner)
          .get(`/api/v1/orgs/${other.orgId}/projects/${projectId}/analytics`)
      ).statusCode,
    ).toBe(404);
  });

  it('returns zeros for a project without issues', async () => {
    const empty = await createProject(t, g.orgId, g.admin);
    const a = (
      await api()
        .as(g.member)
        .get(`${projectUrl(g.orgId, empty)}/analytics?weeks=2`)
    ).json().data as projectsContract.ProjectAnalytics;
    expect(a.byAssignee).toEqual([]);
    expect(a.progress.total).toBe(0);
    expect(a.weekly.map((w) => [w.created, w.completed])).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(addDays(a.weekly[0]!.weekStart, 7)).toBe(a.weekly[1]!.weekStart);
  });
});

describe('project calendar', () => {
  let g: OrgFixture;
  const ids: Record<string, string> = {};
  const calUrl = (from: string, to: string) =>
    `/api/v1/orgs/${g.orgId}/calendar/projects?from=${from}&to=${to}`;

  beforeAll(async () => {
    g = await createOrgFixture(t, 'Calendar');
    const priv = await createTeam(t, g.orgId, { visibility: 'private' });
    const mk = async (key: string, body: Record<string, unknown>) => {
      ids[key] = await createProject(t, g.orgId, g.admin, { name: key, ...body });
    };
    await mk('boundary-end', { startDate: '2026-03-01', targetDate: '2026-03-31' });
    await mk('day-before', { startDate: '2026-03-01', targetDate: '2026-03-30' });
    await mk('start-only', { startDate: '2026-04-10' });
    await mk('target-only', { targetDate: '2026-04-30' });
    await mk('spanning', { startDate: '2026-01-01', targetDate: '2026-12-31' });
    await mk('after', { startDate: '2026-05-01', targetDate: '2026-05-31' });
    await mk('milestone-only', {});
    await mk('archived', { startDate: '2026-04-01', targetDate: '2026-04-02' });
    await mk('private', { startDate: '2026-04-05', targetDate: '2026-04-06', teamIds: [priv] });
    await mk('undated', {});
    const ms = (key: string, name: string, targetDate: string) =>
      api()
        .as(g.admin)
        .post(`${projectUrl(g.orgId, ids[key]!)}/milestones`, { name, targetDate });
    await ms('milestone-only', 'Beta', '2026-04-15');
    await ms('boundary-end', 'Last day', '2026-03-31');
    await ms('boundary-end', 'Earlier', '2026-03-15');
    await ms('undated', 'Way later', '2026-06-01');
    await api()
      .as(g.admin)
      .post(`${projectUrl(g.orgId, ids.archived!)}/archive`);
  });

  it('returns projects whose span or milestones overlap the inclusive range', async () => {
    const res = await api().as(g.admin).get(calUrl('2026-03-31', '2026-04-30'));
    expect(res.statusCode).toBe(200);
    const body = projectsContract.projectCalendarResponse.parse(res.json());
    expect(body.truncated).toBe(false);
    expect(body.data.map((d) => d.project.name)).toEqual([
      'spanning',
      'boundary-end',
      'private',
      'start-only',
      'target-only',
      'milestone-only',
    ]);
    const byName = new Map(body.data.map((d) => [d.project.name, d]));
    expect(byName.get('boundary-end')!.milestones.map((m) => [m.name, m.targetDate])).toEqual([
      ['Last day', '2026-03-31'],
    ]);
    expect(byName.get('milestone-only')!.milestones.map((m) => m.targetDate)).toEqual([
      '2026-04-15',
    ]);
    // Calendar dates come back exactly as stored (no time zone shifting around DST changes).
    expect(byName.get('boundary-end')!.project).toMatchObject({
      startDate: '2026-03-01',
      targetDate: '2026-03-31',
      archived: false,
    });
  });

  it('applies read access (private team projects hidden from non-members)', async () => {
    const asMember = await api().as(g.member).get(calUrl('2026-03-31', '2026-04-30'));
    expect(
      asMember.json().data.map((d: { project: { name: string } }) => d.project.name),
    ).not.toContain('private');
    const asGuest = await api().as(g.guest).get(calUrl('2026-03-31', '2026-04-30'));
    expect(asGuest.json().data).toEqual([]);
    expect((await api().as(g.outsider).get(calUrl('2026-03-31', '2026-04-30'))).statusCode).toBe(
      404,
    );
  });

  it('validates the range', async () => {
    const bad = [
      calUrl('2026-05-01', '2026-04-30'),
      calUrl('2026-01-01', '2027-01-02'), // 367 days
      calUrl('2026-02-30', '2026-03-01'),
      `/api/v1/orgs/${g.orgId}/calendar/projects?from=2026-01-01`,
      calUrl('2026-01-01T00:00:00Z', '2026-02-01'),
    ];
    for (const u of bad) expect((await api().as(g.admin).get(u)).statusCode, u).toBe(400);
    // Exactly 366 days (a leap year) is allowed; a single day too.
    expect((await api().as(g.admin).get(calUrl('2028-01-01', '2028-12-31'))).statusCode).toBe(200);
    const single = await api().as(g.admin).get(calUrl('2026-04-10', '2026-04-10'));
    expect(single.json().data.map((d: { project: { name: string } }) => d.project.name)).toEqual([
      'spanning',
      'start-only',
    ]);
  });

  it('caps the response and reports truncation', async () => {
    const h = await createOrgFixture(t, 'Calendar cap');
    const n = projectsContract.CALENDAR_MAX_PROJECTS + 1;
    await t.ctx.db.insert(schema.projects).values(
      Array.from({ length: n }, (_, i) => ({
        organizationId: h.orgId,
        name: `Bulk ${i}`,
        startDate: '2026-04-01',
        targetDate: '2026-04-02',
      })),
    );
    const res = await api()
      .as(h.owner)
      .get(`/api/v1/orgs/${h.orgId}/calendar/projects?from=2026-04-01&to=2026-04-01`);
    expect(res.statusCode).toBe(200);
    expect(res.json().truncated).toBe(true);
    expect(res.json().data).toHaveLength(projectsContract.CALENDAR_MAX_PROJECTS);
  });
});
