import { eq, inArray } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { issuesContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createTeam, expectError, issuesUrl, type TeamFixture } from './helpers';

let t: TestApp;
let f: OrgFixture;
let url: string;
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Issues Concurrency');
  url = issuesUrl(f.orgId);
});

async function column(
  team: TeamFixture,
  stateId: string,
): Promise<Array<{ id: string; sortOrder: number }>> {
  const res = await api()
    .as(f.owner)
    .get(`${url}?teamId=${team.id}&stateIds=${stateId}&sort=sortOrder&order=asc&limit=100`);
  expect(res.statusCode).toBe(200);
  return res
    .json()
    .data.map((i: { id: string; sortOrder: number }) => ({ id: i.id, sortOrder: i.sortOrder }));
}

describe('numbering', () => {
  it('20 concurrent creates get unique consecutive numbers', async () => {
    const team = await createTeam(t, f.orgId);
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, n) =>
        api()
          .as(f.member)
          .post(url, { teamId: team.id, title: `concurrent ${n}` }),
      ),
    );
    expect(results.every((r) => r.statusCode === 201)).toBe(true);
    const numbers = results.map((r) => r.json().data.number).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 20 }, (_, n) => n + 1));
    const identifiers = new Set(results.map((r) => r.json().data.identifier));
    expect(identifiers.size).toBe(20);
    const [teamRow] = await t.ctx.db
      .select()
      .from(schema.teams)
      .where(eq(schema.teams.id, team.id));
    expect(teamRow!.issueCounter).toBe(20);
  });
});

describe('concurrent edits', () => {
  it('version conflict path: one writer wins, the other gets 409 with the current issue', async () => {
    const team = await createTeam(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Shared' });
    const [a, b] = await Promise.all([
      api().as(f.member).patch(`${url}/${issue.id}`, { title: 'Alice', version: issue.version }),
      api().as(f.admin).patch(`${url}/${issue.id}`, { title: 'Bob', version: issue.version }),
    ]);
    const statuses = [a.statusCode, b.statusCode].sort();
    expect(statuses).toEqual([200, 409]);
    const loser = a.statusCode === 409 ? a : b;
    const winner = a.statusCode === 200 ? a : b;
    expect(loser.json().error.code).toBe('version_conflict');
    const current = issuesContract.issueSchema.parse(loser.json().error.details.current);
    expect(current.version).toBe(2);
    expect(current.title).toBe(winner.json().data.title);
    // Retrying with the current version succeeds.
    const retry = await api()
      .as(f.admin)
      .patch(`${url}/${issue.id}`, { title: 'Bob', version: current.version });
    expect(retry.statusCode).toBe(200);
    expect(retry.json().data.version).toBe(3);
    // A stale version is still rejected sequentially.
    expectError(
      await api().as(f.member).patch(`${url}/${issue.id}`, { title: 'late', version: 1 }),
      409,
      'version_conflict',
    );
  });

  it('last-write-wins path: concurrent edits of different fields both apply', async () => {
    const team = await createTeam(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'LWW' });
    const results = await Promise.all([
      api().as(f.member).patch(`${url}/${issue.id}`, { priority: 1 }),
      api().as(f.admin).patch(`${url}/${issue.id}`, { estimate: 5 }),
      api().as(f.owner).patch(`${url}/${issue.id}`, { dueDate: '2027-01-01' }),
    ]);
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const final = (await api().as(f.member).get(`${url}/${issue.id}`)).json().data;
    expect(final).toMatchObject({ priority: 1, estimate: 5, dueDate: '2027-01-01', version: 4 });
  });

  it('last-write-wins on the same field: the final value is one of the writes, version counts both', async () => {
    const team = await createTeam(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Same field' });
    await Promise.all([
      api().as(f.member).patch(`${url}/${issue.id}`, { title: 'one' }),
      api().as(f.admin).patch(`${url}/${issue.id}`, { title: 'two' }),
    ]);
    const final = (await api().as(f.member).get(`${url}/${issue.id}`)).json().data;
    expect(['one', 'two']).toContain(final.title);
    expect(final.version).toBe(3);
  });
});

describe('board moves', () => {
  it('moves within and across columns relative to anchors', async () => {
    const team = await createTeam(t, f.orgId);
    const issues = [];
    for (const title of ['A', 'B', 'C'])
      issues.push(
        await createIssue(t, f.orgId, f.member, {
          teamId: team.id,
          title,
          stateId: team.states.todo,
        }),
      );
    const [A, B, C] = issues as [any, any, any];
    // Newest first by default.
    expect((await column(team, team.states.todo)).map((x) => x.id)).toEqual([C.id, B.id, A.id]);
    // A between C and B.
    const r = await api().as(f.member).post(`${url}/${A.id}/move`, {
      stateId: team.states.todo,
      beforeIssueId: C.id,
      afterIssueId: B.id,
    });
    expect(r.statusCode).toBe(200);
    expect(r.json().data.version).toBe(2);
    expect((await column(team, team.states.todo)).map((x) => x.id)).toEqual([C.id, A.id, B.id]);
    // C to the bottom: directly below B (the current last).
    await api()
      .as(f.member)
      .post(`${url}/${C.id}/move`, { stateId: team.states.todo, beforeIssueId: B.id });
    expect((await column(team, team.states.todo)).map((x) => x.id)).toEqual([A.id, B.id, C.id]);
    // B to the top of "In Progress" (empty column) — state change maintains startedAt.
    const moved = await api()
      .as(f.member)
      .post(`${url}/${B.id}/move`, { stateId: team.states.inProgress });
    expect(moved.json().data.state.id).toBe(team.states.inProgress);
    expect(moved.json().data.startedAt).not.toBeNull();
    // Anchor must be in the target column.
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${A.id}/move`, { stateId: team.states.inProgress, afterIssueId: C.id }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${A.id}/move`, { stateId: team.states.todo, beforeIssueId: A.id }),
      400,
    );
    const other = await createTeam(t, f.orgId);
    expectError(
      await api().as(f.member).post(`${url}/${A.id}/move`, { stateId: other.states.todo }),
      400,
    );
  });

  it('simultaneous drops into the same gap produce distinct, ordered positions', async () => {
    const team = await createTeam(t, f.orgId);
    const top = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'top',
      stateId: team.states.todo,
    });
    const bottom = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'bottom',
      stateId: team.states.todo,
    });
    // Order: bottom (newest) then top; make it top, bottom.
    await api()
      .as(f.member)
      .post(`${url}/${top.id}/move`, { stateId: team.states.todo, afterIssueId: bottom.id });
    const movers = [];
    for (let n = 0; n < 8; n++)
      movers.push(await createIssue(t, f.orgId, f.member, { teamId: team.id, title: `m${n}` }));
    const results = await Promise.all(
      movers.map((m) =>
        api().as(f.member).post(`${url}/${m.id}/move`, {
          stateId: team.states.todo,
          beforeIssueId: top.id,
          afterIssueId: bottom.id,
        }),
      ),
    );
    expect(results.map((r) => r.statusCode)).toEqual(Array(8).fill(200));
    const col = await column(team, team.states.todo);
    expect(col).toHaveLength(10);
    expect(col[0]!.id).toBe(top.id);
    expect(col.at(-1)!.id).toBe(bottom.id);
    expect(new Set(col.map((x) => x.sortOrder)).size).toBe(10);
  });

  it('concurrent moves of the same issue serialize (both apply, version counts both)', async () => {
    const team = await createTeam(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'pingpong' });
    const results = await Promise.all([
      api().as(f.member).post(`${url}/${issue.id}/move`, { stateId: team.states.inProgress }),
      api().as(f.admin).post(`${url}/${issue.id}/move`, { stateId: team.states.done }),
      api().as(f.owner).post(`${url}/${issue.id}/move`, { stateId: team.states.todo }),
    ]);
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const final = (await api().as(f.member).get(`${url}/${issue.id}`)).json().data;
    expect(final.version).toBe(4);
    expect([team.states.inProgress, team.states.done, team.states.todo]).toContain(final.state.id);
  });

  it('rebalances the column when the gap has collapsed', async () => {
    const team = await createTeam(t, f.orgId);
    const created = [];
    for (let n = 0; n < 4; n++)
      created.push(
        await createIssue(t, f.orgId, f.member, {
          teamId: team.id,
          title: `r${n}`,
          stateId: team.states.todo,
        }),
      );
    // Collapse every position onto the same value.
    await t.ctx.db
      .update(schema.issues)
      .set({ sortOrder: 7 })
      .where(
        inArray(
          schema.issues.id,
          created.map((c) => c.id),
        ),
      );
    const before = await column(team, team.states.todo); // ordered by id on ties
    const moved = created.find((c) => c.id !== before[0]!.id && c.id !== before[1]!.id)!;
    const res = await api().as(f.member).post(`${url}/${moved.id}/move`, {
      stateId: team.states.todo,
      beforeIssueId: before[0]!.id,
      afterIssueId: before[1]!.id,
    });
    expect(res.statusCode).toBe(200);
    const after = await column(team, team.states.todo);
    expect(after.map((x) => x.id).slice(0, 3)).toEqual([before[0]!.id, moved.id, before[1]!.id]);
    expect(new Set(after.map((x) => x.sortOrder)).size).toBe(4);
    // Neighbours were renumbered without a version bump.
    const [neighbour] = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(eq(schema.issues.id, before[0]!.id));
    expect(neighbour!.version).toBe(1);
  });
});
