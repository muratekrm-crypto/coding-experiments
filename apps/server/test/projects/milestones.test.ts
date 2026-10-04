import { asc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createProject, createTeam, projectUrl } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  [f, other] = await Promise.all([
    createOrgFixture(t, 'Milestones'),
    createOrgFixture(t, 'Milestones Other'),
  ]);
});

const api = () => apiClient(t.app);
type Milestone = projectsContract.Milestone;

async function newProject(teamIds: string[] = [f.teamId]) {
  const id = await createProject(t, f.orgId, f.member, { teamIds });
  return { id, url: `${projectUrl(f.orgId, id)}/milestones` };
}

async function addMilestones(url: string, names: string[]): Promise<Milestone[]> {
  const out: Milestone[] = [];
  for (const name of names) {
    const res = await api().as(f.member).post(url, { name });
    expect(res.statusCode).toBe(201);
    out.push(projectsContract.milestoneSchema.parse(res.json().data));
  }
  return out;
}

const orderOf = async (url: string) => {
  const res = await api().as(f.member).get(url);
  expect(res.statusCode).toBe(200);
  return (res.json().data as Milestone[]).map((m) => m.name);
};

describe('milestone CRUD', () => {
  it('creates (appended last), reads, updates, completes and deletes', async () => {
    const { id, url } = await newProject();
    const [a, b] = await addMilestones(url, ['Alpha', 'Beta']);
    expect(b!.position).toBeGreaterThan(a!.position);
    expect(a).toMatchObject({
      projectId: id,
      description: null,
      targetDate: null,
      completedAt: null,
    });

    const got = await api().as(f.viewer).get(`${url}/${a!.id}`);
    expect(got.statusCode).toBe(200);
    expect(got.json().data.name).toBe('Alpha');

    const upd = await api()
      .as(f.member)
      .patch(`${url}/${a!.id}`, { name: 'Alpha 2', description: '  ', targetDate: '2026-11-30' });
    expect(upd.statusCode).toBe(200);
    expect(upd.json().data).toMatchObject({
      name: 'Alpha 2',
      description: null,
      targetDate: '2026-11-30',
    });

    const done = await api().as(f.member).patch(`${url}/${a!.id}`, { completed: true });
    const completedAt = done.json().data.completedAt;
    expect(completedAt).toEqual(expect.any(String));
    // Completing again keeps the original completion time.
    const again = await api().as(f.member).patch(`${url}/${a!.id}`, { completed: true });
    expect(again.json().data.completedAt).toBe(completedAt);
    expect(
      (await api().as(f.member).patch(`${url}/${a!.id}`, { completed: false })).json().data
        .completedAt,
    ).toBeNull();

    const issue = await createIssue(t, f.orgId, f.teamId, { projectId: id, milestoneId: b!.id });
    expect((await api().as(f.member).delete(`${url}/${b!.id}`)).statusCode).toBe(204);
    expect((await api().as(f.member).get(`${url}/${b!.id}`)).statusCode).toBe(404);
    const [row] = await t.ctx.db
      .select({ milestoneId: schema.issues.milestoneId, projectId: schema.issues.projectId })
      .from(schema.issues)
      .where(eq(schema.issues.id, issue));
    expect(row).toEqual({ milestoneId: null, projectId: id });

    const activity = await t.ctx.db
      .select({ action: schema.activities.action, entityType: schema.activities.entityType })
      .from(schema.activities)
      .where(eq(schema.activities.projectId, id))
      .orderBy(asc(schema.activities.createdAt));
    expect(activity.filter((x) => x.entityType === 'milestone').map((x) => x.action)).toEqual(
      expect.arrayContaining(['milestone_created', 'milestone_updated', 'milestone_deleted']),
    );
  });

  it('validates input', async () => {
    const { url } = await newProject();
    const [m] = await addMilestones(url, ['Valid']);
    for (const body of [
      {},
      { name: '' },
      { name: 'x', targetDate: '2026-13-01' },
      { name: 'x', position: 1 },
    ])
      expect((await api().as(f.member).post(url, body)).statusCode, JSON.stringify(body)).toBe(400);
    expect(
      (await api().as(f.member).patch(`${url}/${m!.id}`, { completed: 'yes' })).statusCode,
    ).toBe(400);
    expect((await api().as(f.member).get(`${url}/not-a-uuid`)).statusCode).toBe(400);
  });

  it('enforces roles and tenant isolation', async () => {
    const { url } = await newProject();
    const [m] = await addMilestones(url, ['Guarded']);
    expect((await api().as(f.viewer).post(url, { name: 'v' })).statusCode).toBe(403);
    expect((await api().as(f.viewer).patch(`${url}/${m!.id}`, { name: 'v' })).statusCode).toBe(403);
    expect((await api().as(f.viewer).delete(`${url}/${m!.id}`)).statusCode).toBe(403);
    expect((await api().as(f.guest).get(url)).statusCode).toBe(404);
    expect((await api().as(f.outsider).get(url)).statusCode).toBe(404);

    // A milestone id from another project (or organization) is not found under this project.
    const otherProject = await newProject();
    const [foreign] = await addMilestones(otherProject.url, ['Elsewhere']);
    expect((await api().as(f.member).get(`${url}/${foreign!.id}`)).statusCode).toBe(404);
    expect(
      (await api().as(f.member).patch(`${url}/${foreign!.id}`, { name: 'x' })).statusCode,
    ).toBe(404);
    expect(
      (await api().as(f.member).post(`${url}/${m!.id}/move`, { afterId: foreign!.id })).statusCode,
    ).toBe(404);
    const otherOrgProject = await createProject(t, other.orgId, other.owner);
    expect(
      (
        await api()
          .as(f.owner)
          .get(`${projectUrl(f.orgId, otherOrgProject)}/milestones`)
      ).statusCode,
    ).toBe(404);
  });

  it('reports progress per milestone from readable teams only', async () => {
    const priv = await createTeam(t, f.orgId, { visibility: 'private' });
    const id = await createProject(t, f.orgId, f.admin, { teamIds: [f.teamId, priv] });
    const url = `${projectUrl(f.orgId, id)}/milestones`;
    const m = (await api().as(f.admin).post(url, { name: 'M' })).json().data as Milestone;
    await createIssue(t, f.orgId, f.teamId, {
      projectId: id,
      milestoneId: m.id,
      state: 'completed',
    });
    await createIssue(t, f.orgId, f.teamId, {
      projectId: id,
      milestoneId: m.id,
      state: 'unstarted',
    });
    await createIssue(t, f.orgId, f.teamId, {
      projectId: id,
      milestoneId: m.id,
      state: 'canceled',
    });
    await createIssue(t, f.orgId, priv, { projectId: id, milestoneId: m.id, state: 'completed' });
    await createIssue(t, f.orgId, f.teamId, { projectId: id, state: 'started' }); // no milestone

    const asAdmin = (await api().as(f.admin).get(`${url}/${m.id}`)).json().data as Milestone;
    expect(asAdmin.progress).toMatchObject({ total: 3, completed: 2, canceled: 1, percent: 67 });
    const asMember = (await api().as(f.member).get(url)).json().data as Milestone[];
    expect(asMember[0]!.progress).toMatchObject({ total: 2, completed: 1, percent: 50 });
    const project = (await api().as(f.admin).get(projectUrl(f.orgId, id))).json().data;
    expect(project.milestones[0].progress.total).toBe(3);
    expect(project.progress.total).toBe(4);
  });
});

describe('milestone reorder', () => {
  it('moves milestones with positionBetween semantics', async () => {
    const { url } = await newProject();
    const [a, b, c] = await addMilestones(url, ['A', 'B', 'C']);
    const move = (m: Milestone, afterId: string | null) =>
      api().as(f.member).post(`${url}/${m.id}/move`, { afterId });

    const r1 = await move(c!, null);
    expect(r1.statusCode).toBe(200);
    expect((r1.json().data as Milestone[]).map((m) => m.name)).toEqual(['C', 'A', 'B']);
    expect((await move(c!, b!.id)).json().data.map((m: Milestone) => m.name)).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect((await move(a!, b!.id)).json().data.map((m: Milestone) => m.name)).toEqual([
      'B',
      'A',
      'C',
    ]);
    expect(await orderOf(url)).toEqual(['B', 'A', 'C']);

    expect((await move(a!, a!.id)).statusCode).toBe(400);
    expect(
      (await api().as(f.viewer).post(`${url}/${a!.id}/move`, { afterId: null })).statusCode,
    ).toBe(403);
  });

  it('renumbers positions when the gap between neighbours is exhausted', async () => {
    const { url } = await newProject();
    const [a, b, c] = await addMilestones(url, ['A', 'B', 'C']);
    // Repeatedly moving into the same gap halves it until a rebalance is needed.
    for (let i = 0; i < 60; i++) {
      const mover = i % 2 === 0 ? c! : b!;
      const res = await api().as(f.member).post(`${url}/${mover.id}/move`, { afterId: a!.id });
      expect(res.statusCode).toBe(200);
      const positions = (res.json().data as Milestone[]).map((m) => m.position);
      expect(new Set(positions).size).toBe(3);
      expect([...positions].sort((x, y) => x - y)).toEqual(positions);
    }
    expect(await orderOf(url)).toEqual(['A', 'B', 'C']);
  });

  it('keeps a consistent order under concurrent moves and creations', async () => {
    const { url } = await newProject();
    const ms = await addMilestones(url, ['M0', 'M1', 'M2', 'M3', 'M4', 'M5']);
    const results = await Promise.all([
      // Every milestone moves at once: M0 to the top, the others after a neighbour two ahead.
      ...ms.map((m, i) =>
        api()
          .as(f.member)
          .post(`${url}/${m.id}/move`, { afterId: i === 0 ? null : ms[(i + 2) % ms.length]!.id }),
      ),
      ...['N0', 'N1', 'N2'].map((name) => api().as(f.member).post(url, { name })),
    ]);
    for (const r of results) expect([200, 201]).toContain(r.statusCode);

    const final = (await api().as(f.member).get(url)).json().data as Milestone[];
    expect(final).toHaveLength(9);
    expect(new Set(final.map((m) => m.id)).size).toBe(9);
    const positions = final.map((m) => m.position);
    expect(new Set(positions).size).toBe(9); // no ties: the order is fully determined by position
    expect([...positions].sort((x, y) => x - y)).toEqual(positions);
    const stored = await t.ctx.db
      .select({ name: schema.milestones.name })
      .from(schema.milestones)
      .where(eq(schema.milestones.projectId, final[0]!.projectId))
      .orderBy(asc(schema.milestones.position));
    expect(stored.map((s) => s.name)).toEqual(final.map((m) => m.name));
  });
});
