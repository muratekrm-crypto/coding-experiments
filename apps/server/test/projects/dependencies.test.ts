import { and, eq, or } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createProject, createTeam, projectUrl } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  [f, other] = await Promise.all([
    createOrgFixture(t, 'Dependencies'),
    createOrgFixture(t, 'Dependencies Other'),
  ]);
});

const api = () => apiClient(t.app);
const depUrl = (projectId: string) => `${projectUrl(f.orgId, projectId)}/dependencies`;
const add = (from: string, to: string, as = f.member) =>
  api().as(as).post(depUrl(from), { dependsOnProjectId: to });

async function projects(n: number, body: Record<string, unknown> = { teamIds: [f.teamId] }) {
  return Promise.all(Array.from({ length: n }, () => createProject(t, f.orgId, f.member, body)));
}

describe('project dependencies', () => {
  it('adds and lists edges in both directions, then removes them', async () => {
    const [a, b] = await projects(2);
    const res = await add(a!, b!);
    expect(res.statusCode).toBe(201);
    const deps = projectsContract.projectDependenciesSchema.parse(res.json().data);
    expect(deps.dependsOn.map((d) => d.project.id)).toEqual([b]);
    expect(deps.dependents).toEqual([]);

    const fromB = (await api().as(f.viewer).get(depUrl(b!))).json().data;
    expect(fromB.dependents.map((d: { project: { id: string } }) => d.project.id)).toEqual([a]);
    const detail = (await api().as(f.member).get(projectUrl(f.orgId, a!))).json().data;
    expect(detail.dependencies.dependsOn).toHaveLength(1);

    expect((await add(a!, b!)).statusCode).toBe(409);
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${depUrl(a!)}/${b}`)
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${depUrl(a!)}/${b}`)
      ).statusCode,
    ).toBe(404);
    expect((await api().as(f.member).get(depUrl(a!))).json().data.dependsOn).toEqual([]);
    const actions = (
      await t.ctx.db
        .select({ action: schema.activities.action })
        .from(schema.activities)
        .where(eq(schema.activities.entityId, a!))
    ).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['dependency_added', 'dependency_removed']));
  });

  it('rejects self-dependencies and cycles of any length', async () => {
    const [a, b, c, d] = await projects(4);
    const self = await add(a!, a!);
    expect(self.statusCode).toBe(422);
    expect(self.json().error.details.reason).toBe('self_dependency');

    expect((await add(a!, b!)).statusCode).toBe(201);
    expect((await add(b!, c!)).statusCode).toBe(201);
    expect((await add(c!, d!)).statusCode).toBe(201);
    const direct = await add(b!, a!);
    expect(direct.statusCode).toBe(422);
    expect(direct.json().error.details).toEqual({ reason: 'cycle', cycle: [b, a, b] });
    const long = await add(d!, a!);
    expect(long.statusCode).toBe(422);
    expect(long.json().error.details.cycle).toEqual([d, a, b, c, d]);
    // Diamonds are fine (no cycle).
    expect((await add(a!, d!)).statusCode).toBe(201);
  });

  it('does not reveal unreadable projects in the cycle path', async () => {
    const priv = await createTeam(t, f.orgId, { visibility: 'private' });
    const hidden = await createProject(t, f.orgId, f.admin, { teamIds: [priv] });
    const [a, b] = await projects(2);
    // Admin wires a → hidden → b.
    expect((await add(a!, hidden, f.admin)).statusCode).toBe(201);
    expect((await add(hidden, b!, f.admin)).statusCode).toBe(201);
    const res = await add(b!, a!);
    expect(res.statusCode).toBe(422);
    expect(res.json().error.details.cycle).toEqual([b, a, null, b]);
    // The member does not see the hidden project in a's dependency list either.
    expect((await api().as(f.member).get(depUrl(a!))).json().data.dependsOn).toEqual([]);
    // ...and cannot add or remove edges that point at it.
    expect((await add(b!, hidden)).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${depUrl(a!)}/${hidden}`)
      ).statusCode,
    ).toBe(404);
  });

  it('rejects projects from another organization and enforces roles', async () => {
    const [a, b] = await projects(2);
    const foreign = await createProject(t, other.orgId, other.owner);
    expect((await add(a!, foreign)).statusCode).toBe(404);
    expect((await add(a!, foreign, f.owner)).statusCode).toBe(404);
    expect((await add(a!, 'not-a-uuid')).statusCode).toBe(400);
    expect((await add(a!, b!, f.viewer)).statusCode).toBe(403);
    expect((await add(a!, b!, f.guest)).statusCode).toBe(404);
    expect((await add(a!, b!, f.outsider)).statusCode).toBe(404);
    expect(
      (await api().as(f.member).post(depUrl(a!), { dependsOnProjectId: b, extra: true }))
        .statusCode,
    ).toBe(400);
    const stored = await t.ctx.db
      .select()
      .from(schema.projectDependencies)
      .where(eq(schema.projectDependencies.projectId, a!));
    expect(stored).toEqual([]);
  });

  it('concurrent opposite edges: exactly one wins, the graph stays acyclic', async () => {
    for (let round = 0; round < 3; round++) {
      const [a, b] = await projects(2);
      const [r1, r2] = await Promise.all([add(a!, b!), add(b!, a!)]);
      expect([r1!.statusCode, r2!.statusCode].sort()).toEqual([201, 422]);
      const edges = await t.ctx.db
        .select()
        .from(schema.projectDependencies)
        .where(
          or(
            and(
              eq(schema.projectDependencies.projectId, a!),
              eq(schema.projectDependencies.dependsOnProjectId, b!),
            ),
            and(
              eq(schema.projectDependencies.projectId, b!),
              eq(schema.projectDependencies.dependsOnProjectId, a!),
            ),
          ),
        );
      expect(edges).toHaveLength(1);
    }
  });

  it('edges disappear with a deleted project', async () => {
    const [a, b] = await projects(2);
    expect((await add(a!, b!)).statusCode).toBe(201);
    const name = (await api().as(f.member).get(projectUrl(f.orgId, b!))).json().data.name;
    expect(
      (await api().as(f.member).delete(projectUrl(f.orgId, b!), { confirmName: name })).statusCode,
    ).toBe(204);
    expect((await api().as(f.member).get(depUrl(a!))).json().data.dependsOn).toEqual([]);
  });
});
