import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { addDays, todayInTimeZone } from '@nexus/shared';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { seedIssue, seedLabel, seedProject, seedTeam } from '../search/seed';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let pub: string;
let sec: string;
let bugLabel: string;
let uxLabel: string;
let openProject: string;
let hiddenProject: string;

const DAY = 86_400_000;

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([
    createOrgFixture(t, 'Analytics'),
    createOrgFixture(t, 'Analytics 2'),
  ]);
  pub = (
    await seedTeam(t, f.orgId, {
      name: 'Pub',
      key: 'PUB',
      members: [{ userId: f.member.id }, { userId: f.guest.id }],
    })
  ).id;
  sec = (
    await seedTeam(t, f.orgId, {
      name: 'Sec',
      key: 'SEC',
      visibility: 'private',
      members: [{ userId: f.owner.id }],
    })
  ).id;
  bugLabel = await seedLabel(t, { orgId: f.orgId, name: 'bug', color: '#ff0000' });
  uxLabel = await seedLabel(t, { orgId: f.orgId, name: 'ux', color: '#00ff00' });
  openProject = await seedProject(t, { orgId: f.orgId, name: 'Open', teamIds: [pub] });
  hiddenProject = await seedProject(t, { orgId: f.orgId, name: 'Hidden', teamIds: [sec] });

  // PUB: 5 non-archived issues (+1 archived), SEC: 3 issues.
  const o = f.orgId;
  await seedIssue(t, {
    orgId: o,
    teamId: pub,
    title: 'p1',
    stateType: 'backlog',
    priority: 1,
    assigneeId: f.member.id,
    labelIds: [bugLabel, uxLabel],
    projectId: openProject,
  });
  await seedIssue(t, {
    orgId: o,
    teamId: pub,
    title: 'p2',
    stateType: 'started',
    priority: 2,
    assigneeId: f.member.id,
    labelIds: [bugLabel],
  });
  await seedIssue(t, {
    orgId: o,
    teamId: pub,
    title: 'p3',
    stateType: 'started',
    priority: 0,
    projectId: hiddenProject,
  });
  await seedIssue(t, {
    orgId: o,
    teamId: pub,
    title: 'p4',
    stateType: 'completed',
    priority: 1,
    assigneeId: f.guest.id,
  });
  await seedIssue(t, { orgId: o, teamId: pub, title: 'p5', stateType: 'canceled', priority: 4 });
  await seedIssue(t, {
    orgId: o,
    teamId: pub,
    title: 'archived',
    stateType: 'started',
    archived: true,
  });
  for (const title of ['s1', 's2', 's3'])
    await seedIssue(t, {
      orgId: o,
      teamId: sec,
      title,
      stateType: 'started',
      priority: 1,
      assigneeId: f.member.id,
      labelIds: [bugLabel],
    });
  // Another org with lookalike data.
  const gTeam = (await seedTeam(t, g.orgId, { name: 'Pub', key: 'PUB' })).id;
  for (let i = 0; i < 4; i++) await seedIssue(t, { orgId: g.orgId, teamId: gTeam, title: `g${i}` });
});

const api = () => apiClient(t.app);

async function counts(user: { accessToken: string }, qs: string, orgId = f.orgId) {
  const res = await api().as(user).get(`/api/v1/orgs/${orgId}/analytics/issues?${qs}`);
  expect(res.statusCode, res.body).toBe(200);
  const data = res.json().data as {
    total: number;
    groups: Array<{ key: string | null; label: string; count: number; color: string | null }>;
  };
  return {
    total: data.total,
    map: Object.fromEntries(data.groups.map((g) => [g.label, g.count])),
    groups: data.groups,
  };
}

describe('GET /analytics/issues', () => {
  it('counts only issues in teams the caller can read', async () => {
    const asMember = await counts(f.member, `groupBy=team&teamId=${pub}`);
    expect(asMember.total).toBe(5);
    const memberAll = await counts(f.member, 'groupBy=team');
    expect(memberAll.map).toMatchObject({ Pub: 5 });
    expect(memberAll.map).not.toHaveProperty('Sec');

    const asOwner = await counts(f.owner, 'groupBy=team');
    expect(asOwner.map).toMatchObject({ Pub: 5, Sec: 3 });
    const asAdmin = await counts(f.admin, 'groupBy=team');
    expect(asAdmin.map).toMatchObject({ Pub: 5, Sec: 3 });
  });

  it('groups by state type and priority in their natural order', async () => {
    const byType = await counts(f.member, `groupBy=stateType&teamId=${pub}`);
    expect(byType.groups.map((x) => [x.key, x.count])).toEqual([
      ['backlog', 1],
      ['started', 2],
      ['completed', 1],
      ['canceled', 1],
    ]);
    const byPriority = await counts(f.member, `groupBy=priority&teamId=${pub}`);
    expect(byPriority.groups.map((x) => [x.label, x.count])).toEqual([
      ['Urgent', 2],
      ['High', 1],
      ['Low', 1],
      ['No priority', 1],
    ]);
  });

  it('groups by assignee, label, state and project', async () => {
    const byAssignee = await counts(f.member, `groupBy=assignee&teamId=${pub}`);
    expect(byAssignee.map).toEqual({ 'Member User': 2, Unassigned: 2, 'Guest User': 1 });

    const byLabel = await counts(f.member, `groupBy=label&teamId=${pub}`);
    expect(byLabel.map).toEqual({ bug: 2, ux: 1, 'No label': 3 });
    expect(byLabel.total).toBe(5); // distinct issues, not label assignments

    const byState = await counts(f.member, `groupBy=state&teamId=${pub}`);
    expect(byState.map).toMatchObject({ 'In Progress': 2 });
    const byStateAll = await counts(f.owner, 'groupBy=state');
    expect(Object.keys(byStateAll.map).some((k) => k.startsWith('SEC · '))).toBe(true);

    // p3 belongs to a project the member cannot read: counted, but anonymously.
    const byProject = await counts(f.member, `groupBy=project&teamId=${pub}`);
    expect(byProject.map).toEqual({ Open: 1, 'Restricted project': 1, 'No project': 3 });
    expect(JSON.stringify(byProject.groups)).not.toContain(hiddenProject);
    const ownerProjects = await counts(f.owner, `groupBy=project&teamId=${pub}`);
    expect(ownerProjects.map).toEqual({ Open: 1, Hidden: 1, 'No project': 3 });
  });

  it('applies filters (state types, priorities, assignee me/none, labels, project)', async () => {
    expect(
      (await counts(f.member, `groupBy=team&stateTypes=started,backlog&teamId=${pub}`)).total,
    ).toBe(3);
    expect((await counts(f.member, `groupBy=team&priorities=1,2&teamId=${pub}`)).total).toBe(3);
    expect((await counts(f.member, 'groupBy=team&assigneeId=me')).total).toBe(2); // SEC ones hidden
    expect((await counts(f.owner, `groupBy=team&assigneeId=${f.member.id}`)).total).toBe(5);
    expect((await counts(f.member, `groupBy=team&assigneeId=none&teamId=${pub}`)).total).toBe(2);
    expect((await counts(f.member, `groupBy=team&labelIds=${uxLabel}`)).total).toBe(1);
    expect((await counts(f.member, `groupBy=team&projectId=${openProject}`)).total).toBe(1);
  });

  it('guests only count their own teams', async () => {
    const asGuest = await counts(f.guest, 'groupBy=team');
    expect(asGuest.map).toEqual({ Pub: 5 });
  });

  it('team / project filters must be readable (404) and ids from other orgs are rejected', async () => {
    const url = `/api/v1/orgs/${f.orgId}/analytics/issues?groupBy=team`;
    expect((await api().as(f.member).get(`${url}&teamId=${sec}`)).statusCode).toBe(404);
    expect((await api().as(f.member).get(`${url}&projectId=${hiddenProject}`)).statusCode).toBe(
      404,
    );
    const gTeams = await t.ctx.db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(eq(schema.teams.organizationId, g.orgId));
    expect((await api().as(f.owner).get(`${url}&teamId=${gTeams[0]!.id}`)).statusCode).toBe(404);
    expect((await api().as(f.outsider).get(url)).statusCode).toBe(404);
  });

  it('validates the query', async () => {
    const url = `/api/v1/orgs/${f.orgId}/analytics/issues`;
    for (const qs of [
      '',
      'groupBy=mood',
      'groupBy=team&priorities=7',
      'groupBy=team&stateTypes=done',
      'groupBy=team&assigneeId=someone',
    ])
      expect((await api().as(f.member).get(`${url}?${qs}`)).statusCode, qs).toBe(400);
  });
});

/** Monday 00:00 UTC of the ISO week containing `d`. */
function utcWeekStart(d: Date): Date {
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY);
}

describe('GET /analytics/throughput', () => {
  it('counts created vs completed per ISO week (UTC), zero-filling empty weeks', async () => {
    const h = await createOrgFixture(t, 'Throughput');
    const team = (
      await seedTeam(t, h.orgId, { name: 'T', key: 'THR', members: [{ userId: h.member.id }] })
    ).id;
    const hidden = (await seedTeam(t, h.orgId, { name: 'H', key: 'HDN', visibility: 'private' }))
      .id;
    const thisWeek = utcWeekStart(new Date());
    const weeksAgo = (n: number, plusHours = 1) =>
      new Date(thisWeek.getTime() - n * 7 * DAY + plusHours * 3_600_000);
    // Three weeks ago: 2 created, one completed this week. Last week: 1 created+completed.
    await seedIssue(t, {
      orgId: h.orgId,
      teamId: team,
      title: 'a',
      createdAt: weeksAgo(3),
      stateType: 'completed',
      completedAt: weeksAgo(0),
    });
    await seedIssue(t, { orgId: h.orgId, teamId: team, title: 'b', createdAt: weeksAgo(3, 100) });
    await seedIssue(t, {
      orgId: h.orgId,
      teamId: team,
      title: 'c',
      createdAt: weeksAgo(1),
      stateType: 'completed',
      completedAt: weeksAgo(1, 30),
      archived: true,
    });
    // Sunday 23:30 UTC belongs to the previous ISO week.
    await seedIssue(t, {
      orgId: h.orgId,
      teamId: team,
      title: 'edge',
      createdAt: new Date(thisWeek.getTime() - 30 * 60_000),
    });
    // Outside the window and in an unreadable team.
    await seedIssue(t, { orgId: h.orgId, teamId: team, title: 'old', createdAt: weeksAgo(10) });
    await seedIssue(t, { orgId: h.orgId, teamId: hidden, title: 'hidden', createdAt: weeksAgo(1) });

    const res = await api()
      .as(h.member)
      .get(`/api/v1/orgs/${h.orgId}/analytics/throughput?weeks=4`);
    expect(res.statusCode, res.body).toBe(200);
    const { weeks, totals } = res.json().data as {
      weeks: Array<{ weekStart: string; isoWeek: string; created: number; completed: number }>;
      totals: { created: number; completed: number };
    };
    expect(weeks).toHaveLength(4);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    expect(weeks.map((w) => w.weekStart)).toEqual([3, 2, 1, 0].map((n) => iso(weeksAgo(n, 0))));
    expect(weeks.map((w) => [w.created, w.completed])).toEqual([
      [2, 0],
      [0, 0],
      [2, 1],
      [0, 1],
    ]);
    expect(totals).toEqual({ created: 4, completed: 2 });
    expect(weeks[3]!.isoWeek).toMatch(/^\d{4}-W\d{2}$/);

    const asOwner = await api()
      .as(h.owner)
      .get(`/api/v1/orgs/${h.orgId}/analytics/throughput?weeks=4`);
    expect(asOwner.json().data.totals.created).toBe(5); // includes the private team
    const filtered = await api()
      .as(h.owner)
      .get(`/api/v1/orgs/${h.orgId}/analytics/throughput?weeks=4&teamId=${hidden}`);
    expect(filtered.json().data.totals).toEqual({ created: 1, completed: 0 });
    expect(
      (
        await api()
          .as(h.member)
          .get(`/api/v1/orgs/${h.orgId}/analytics/throughput?teamId=${hidden}`)
      ).statusCode,
    ).toBe(404);
  });

  it('defaults to 12 weeks and validates the range', async () => {
    const res = await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/analytics/throughput`);
    expect(res.json().data.weeks).toHaveLength(12);
    for (const weeks of ['0', '53', 'abc'])
      expect(
        (
          await api()
            .as(f.member)
            .get(`/api/v1/orgs/${f.orgId}/analytics/throughput?weeks=${weeks}`)
        ).statusCode,
      ).toBe(400);
  });
});

describe('GET /analytics/overview', () => {
  it("uses the caller's timezone for today / this week / overdue", async () => {
    const h = await createOrgFixture(t, 'Overview');
    const team = (
      await seedTeam(t, h.orgId, {
        name: 'Ov',
        key: 'OVW',
        members: [{ userId: h.member.id }, { userId: h.viewer.id }],
      })
    ).id;
    // UTC+14 vs UTC-11: their calendar dates always differ by one day.
    const EAST = 'Pacific/Kiritimati';
    const WEST = 'Pacific/Pago_Pago';
    await t.ctx.db
      .update(schema.users)
      .set({ timezone: EAST })
      .where(eq(schema.users.id, h.member.id));
    await t.ctx.db
      .update(schema.users)
      .set({ timezone: WEST })
      .where(eq(schema.users.id, h.viewer.id));
    const westToday = todayInTimeZone(WEST);
    const o = h.orgId;
    await seedIssue(t, { orgId: o, teamId: team, title: 'due west today', dueDate: westToday });
    await seedIssue(t, {
      orgId: o,
      teamId: team,
      title: 'long overdue',
      dueDate: addDays(westToday, -30),
    });
    await seedIssue(t, {
      orgId: o,
      teamId: team,
      title: 'far future',
      dueDate: addDays(westToday, 30),
    });
    await seedIssue(t, { orgId: o, teamId: team, title: 'no due date' });
    await seedIssue(t, {
      orgId: o,
      teamId: team,
      title: 'done late',
      stateType: 'completed',
      dueDate: addDays(westToday, -3),
      completedAt: new Date(Date.now() - 2 * DAY),
    });
    await seedIssue(t, {
      orgId: o,
      teamId: team,
      title: 'done long ago',
      stateType: 'completed',
      completedAt: new Date(Date.now() - 10 * DAY),
    });
    await seedIssue(t, {
      orgId: o,
      teamId: team,
      title: 'canceled overdue',
      stateType: 'canceled',
      dueDate: addDays(westToday, -5),
    });

    const url = `/api/v1/orgs/${o}/analytics/overview?teamId=${team}`;
    const west = (await api().as(h.viewer).get(url)).json().data;
    const east = (await api().as(h.member).get(url)).json().data;

    expect(west).toMatchObject({
      timeZone: WEST,
      today: westToday,
      openIssues: 4,
      overdue: 1,
      dueThisWeek: 1,
      completedLast7Days: 1,
    });
    expect(east.today).toBe(todayInTimeZone(EAST));
    expect(east.today).not.toBe(west.today);
    // For the east user "due west today" is already yesterday → overdue.
    expect(east).toMatchObject({ openIssues: 4, overdue: 2, completedLast7Days: 1 });
    // The ISO week runs Monday..Sunday around today.
    for (const d of [west, east]) {
      expect(new Date(`${d.weekStart}T00:00:00Z`).getUTCDay()).toBe(1);
      expect(d.weekEnd).toBe(addDays(d.weekStart, 6));
      expect(d.today >= d.weekStart && d.today <= d.weekEnd).toBe(true);
    }
  });

  it('only counts readable teams and supports assignee filters', async () => {
    const asMember = (
      await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/analytics/overview`)
    ).json().data;
    const asOwner = (
      await api().as(f.owner).get(`/api/v1/orgs/${f.orgId}/analytics/overview`)
    ).json().data;
    expect(asMember.openIssues).toBe(3);
    expect(asOwner.openIssues).toBeGreaterThanOrEqual(6);
    const mine = (
      await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/analytics/overview?assigneeId=me`)
    ).json().data;
    expect(mine.openIssues).toBe(2);
    expect(
      (await api().as(f.outsider).get(`/api/v1/orgs/${f.orgId}/analytics/overview`)).statusCode,
    ).toBe(404);
    expect(
      (await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/analytics/overview?teamId=${sec}`))
        .statusCode,
    ).toBe(404);
  });
});
