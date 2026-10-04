import { and, eq, inArray } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { workflowsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createTeamAs, insertIssue, stateIdByName } from './helpers';

let t: TestApp;
let f: OrgFixture;
let rt: RecordingRealtimePublisher;
beforeAll(async () => {
  rt = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime: rt } });
  f = await createOrgFixture(t, 'Workflow');
});

const api = () => apiClient(t.app);
const statesUrl = (teamId: string, org: OrgFixture = f) =>
  `/api/v1/orgs/${org.orgId}/teams/${teamId}/states`;

type State = workflowsContract.WorkflowState;
const parseStates = (body: unknown): State[] =>
  workflowsContract.workflowStateSchema.array().parse((body as { data: unknown }).data);

async function listStates(teamId: string): Promise<State[]> {
  const res = await api().as(f.admin).get(statesUrl(teamId));
  expect(res.statusCode).toBe(200);
  return parseStates(res.json());
}

const qa = { name: 'QA', type: 'started', color: '#123456' } as const;

describe('list and create states', () => {
  it('lists states in canonical order with issue counts (archived issues included)', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const review = await stateIdByName(t, team.id, 'In Review');
    await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: review });
    await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: review, archived: true });
    // Insert a state out of order: canonical order is by type group, then position.
    await api().as(f.admin).post(statesUrl(team.id), {
      name: 'Triage',
      type: 'backlog',
      color: '#000000',
      position: -1,
    });
    const states = await listStates(team.id);
    expect(states.map((s) => s.name)).toEqual([
      'Triage',
      'Backlog',
      'Todo',
      'In Progress',
      'In Review',
      'Done',
      'Canceled',
    ]);
    expect(states.find((s) => s.id === review)!.issueCount).toBe(2);
    expect(states.filter((s) => s.isDefault).map((s) => s.name)).toEqual(['Backlog']);
  });

  it('creates a state at the end of its group and publishes to the team room', async () => {
    const team = await createTeamAs(t, f.orgId, f.member);
    rt.published.length = 0;
    const res = await api().as(f.member).post(statesUrl(team.id), qa);
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json().data).toMatchObject({ ...qa, position: 2, isDefault: false, issueCount: 0 });
    const event = rt.published.find((p) => p.event.type === 'workflow.updated');
    expect(event?.rooms).toEqual([`team:${team.id}`]);
    expect((event?.event.data as { states: State[] }).states).toHaveLength(7);
  });

  it('a new default state replaces the previous default; it must be backlog/unstarted', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const bad = await api()
      .as(f.admin)
      .post(statesUrl(team.id), { ...qa, isDefault: true });
    expect(bad.statusCode).toBe(422);
    expect(bad.json().error.details.violations).toContainEqual({ code: 'default_not_initial' });

    const ok = await api().as(f.admin).post(statesUrl(team.id), {
      name: 'Inbox',
      type: 'unstarted',
      color: '#000000',
      isDefault: true,
    });
    expect(ok.statusCode).toBe(201);
    const states = await listStates(team.id);
    expect(states.filter((s) => s.isDefault).map((s) => s.name)).toEqual(['Inbox']);
  });

  it('validates the body and rejects duplicate names case-insensitively', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    for (const body of [
      { ...qa, color: 'blue' },
      { ...qa, type: 'doing' },
      { ...qa, name: '' },
      { ...qa, name: 'x'.repeat(41) },
      { ...qa, teamId: f.teamId },
    ]) {
      const res = await api().as(f.admin).post(statesUrl(team.id), body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
    const dup = await api()
      .as(f.admin)
      .post(statesUrl(team.id), { ...qa, name: 'in progress' });
    expect(dup.statusCode).toBe(409);
  });

  it('only team managers may change the workflow', async () => {
    const team = await createTeamAs(t, f.orgId, f.member); // f.member leads it
    const priv = await createTeamAs(t, f.orgId, f.admin, { visibility: 'private' });
    await addTeamMember(t, f.orgId, team.id, f.guest.id);
    await addTeamMember(t, f.orgId, team.id, f.viewer.id);
    const other = await createOrgFixture(t, 'WorkflowOther');

    expect((await api().as(f.guest).get(statesUrl(team.id))).statusCode).toBe(200);
    expect((await api().as(f.viewer).get(statesUrl(team.id))).statusCode).toBe(200);
    for (const [user, status] of [
      [f.guest, 403],
      [f.viewer, 403],
      [other.owner, 404],
      [f.outsider, 404],
    ] as const) {
      const res = await api()
        .as(user)
        .post(statesUrl(team.id), { ...qa, name: `QA ${status}` });
      expect(res.statusCode).toBe(status);
    }
    // A plain org member who is not on the team: 403 on a public team, 404 on a private one.
    const lead2 = await createTeamAs(t, f.orgId, f.admin);
    expect((await api().as(f.member).post(statesUrl(lead2.id), qa)).statusCode).toBe(403);
    expect((await api().as(f.member).post(statesUrl(priv.id), qa)).statusCode).toBe(404);
    expect((await api().as(f.member).get(statesUrl(priv.id))).statusCode).toBe(404);

    expect((await api().as(f.member).post(statesUrl(team.id), qa)).statusCode).toBe(201);
    expect(
      (
        await api()
          .as(f.admin)
          .post(statesUrl(team.id), { ...qa, name: 'Admin QA' })
      ).statusCode,
    ).toBe(201);
  });

  it('concurrent creation of the same state name: exactly one succeeds', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const results = await Promise.all(
      [0, 1, 2, 3].map(() =>
        api()
          .as(f.admin)
          .post(statesUrl(team.id), { ...qa, name: 'Racing' }),
      ),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409, 409, 409]);
    expect((await listStates(team.id)).filter((s) => s.name === 'Racing')).toHaveLength(1);
  });
});

describe('update, reorder and default', () => {
  it('renames and recolors; validates the resulting workflow', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const todo = await stateIdByName(t, team.id, 'Todo');
    const res = await api()
      .as(f.admin)
      .patch(`${statesUrl(team.id)}/${todo}`, { name: 'Ready', color: '#ABCDEF' });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ id: todo, name: 'Ready', color: '#ABCDEF' });

    const dup = await api()
      .as(f.admin)
      .patch(`${statesUrl(team.id)}/${todo}`, { name: 'DONE' });
    expect(dup.statusCode).toBe(409);

    // The default state cannot become a started state.
    const backlog = await stateIdByName(t, team.id, 'Backlog');
    const def = await api()
      .as(f.admin)
      .patch(`${statesUrl(team.id)}/${backlog}`, { type: 'started' });
    expect(def.statusCode).toBe(422);
    // The only completed state cannot be retyped away.
    const done = await stateIdByName(t, team.id, 'Done');
    const last = await api()
      .as(f.admin)
      .patch(`${statesUrl(team.id)}/${done}`, { type: 'canceled' });
    expect(last.statusCode).toBe(422);
    expect(last.json().error.details.violations).toContainEqual({
      code: 'missing_group',
      group: 'completed',
    });
    // An empty update changes nothing and is rejected as such (uniform PATCH contract).
    const empty = await api()
      .as(f.admin)
      .patch(`${statesUrl(team.id)}/${done}`, {});
    expect(empty.statusCode).toBe(400);
    expect(empty.json().error.code).toBe('validation_error');
  });

  it('retyping a state moves its issues into the new category (timestamps + events)', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const review = await stateIdByName(t, team.id, 'In Review');
    const issue = await insertIssue(t, { orgId: f.orgId, teamId: team.id, stateId: review });
    const res = await api()
      .as(f.admin)
      .patch(`${statesUrl(team.id)}/${review}`, { type: 'completed' });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data).toMatchObject({ type: 'completed', position: 1, issueCount: 1 });

    const [row] = await t.ctx.db.select().from(schema.issues).where(eq(schema.issues.id, issue.id));
    expect(row!.completedAt).not.toBeNull();
    expect(row!.version).toBe(2);
    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, issue.id),
          eq(schema.outboxEvents.type, 'issue.updated'),
        ),
      );
    expect(event!.payload).toMatchObject({
      changedFields: ['stateType'],
      issue: { stateId: review, stateType: 'completed' },
      previous: { stateId: review, stateType: 'started' },
    });
  });

  it('reorders states within their groups', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const states = await listStates(team.id);
    const ids = states.map((s) => s.id);
    const progress = ids[2]!;
    const review = ids[3]!;
    const order = [ids[0]!, ids[1]!, review, progress, ids[4]!, ids[5]!];
    const res = await api()
      .as(f.admin)
      .post(`${statesUrl(team.id)}/reorder`, { stateIds: order });
    expect(res.statusCode, res.body).toBe(200);
    expect(parseStates(res.json()).map((s) => s.id)).toEqual(order);

    for (const stateIds of [
      ids.slice(1),
      [...ids.slice(1), ids[1]!],
      [...ids.slice(1), f.teamId],
    ]) {
      const bad = await api()
        .as(f.admin)
        .post(`${statesUrl(team.id)}/reorder`, { stateIds });
      expect(bad.statusCode).toBe(422);
    }
    expect(
      (
        await api()
          .as(f.admin)
          .post(`${statesUrl(team.id)}/reorder`, { stateIds: ['x'] })
      ).statusCode,
    ).toBe(400);
  });

  it('sets the default state (initial states only)', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const todo = await stateIdByName(t, team.id, 'Todo');
    const done = await stateIdByName(t, team.id, 'Done');
    const bad = await api()
      .as(f.admin)
      .post(`${statesUrl(team.id)}/${done}/default`);
    expect(bad.statusCode).toBe(422);
    const res = await api()
      .as(f.admin)
      .post(`${statesUrl(team.id)}/${todo}/default`);
    expect(res.statusCode).toBe(200);
    expect(
      parseStates(res.json())
        .filter((s) => s.isDefault)
        .map((s) => s.id),
    ).toEqual([todo]);
  });
});

describe('delete states', () => {
  it('rejects deleting the default state or the last state of a required group', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    for (const name of ['Backlog', 'Done', 'Canceled']) {
      const id = await stateIdByName(t, team.id, name);
      const res = await api()
        .as(f.admin)
        .delete(`${statesUrl(team.id)}/${id}`);
      expect(res.statusCode, name).toBe(422);
    }
    // Deleting one of two started states is fine; the other is then the last one.
    const progress = await stateIdByName(t, team.id, 'In Progress');
    const review = await stateIdByName(t, team.id, 'In Review');
    const ok = await api()
      .as(f.admin)
      .delete(`${statesUrl(team.id)}/${progress}`);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data).toEqual({ movedIssues: 0 });
    expect(
      (
        await api()
          .as(f.admin)
          .delete(`${statesUrl(team.id)}/${review}`)
      ).statusCode,
    ).toBe(422);
  });

  it('requires a replacement when issues use the state and moves them atomically', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const review = await stateIdByName(t, team.id, 'In Review');
    const done = await stateIdByName(t, team.id, 'Done');
    const label = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/labels`, { name: `wf-${team.key}`, color: '#ff0000' });
    const labelId = label.json().data.id as string;
    const a = await insertIssue(t, {
      orgId: f.orgId,
      teamId: team.id,
      stateId: review,
      labelIds: [labelId],
    });
    const b = await insertIssue(t, {
      orgId: f.orgId,
      teamId: team.id,
      stateId: review,
      archived: true,
    });
    const template = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/teams/${team.id}/templates`, {
        name: 'Review template',
        defaults: { stateId: review, priority: 2 },
      });
    expect(template.statusCode, template.body).toBe(201);

    const missing = await api()
      .as(f.admin)
      .delete(`${statesUrl(team.id)}/${review}`);
    expect(missing.statusCode).toBe(422);
    expect(missing.json().error.details).toEqual({ issueCount: 2 });
    const self = await api()
      .as(f.admin)
      .delete(`${statesUrl(team.id)}/${review}?replacementStateId=${review}`);
    expect(self.statusCode).toBe(422);
    const foreignState = await stateIdByName(t, f.teamId, 'Done');
    const foreign = await api()
      .as(f.admin)
      .delete(`${statesUrl(team.id)}/${review}?replacementStateId=${foreignState}`);
    expect(foreign.statusCode).toBe(404);

    rt.published.length = 0;
    const res = await api()
      .as(f.admin)
      .delete(`${statesUrl(team.id)}/${review}?replacementStateId=${done}`);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data).toEqual({ movedIssues: 2 });

    const issues = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(inArray(schema.issues.id, [a.id, b.id]));
    expect(issues.map((i) => i.stateId)).toEqual([done, done]);
    expect(issues.every((i) => i.completedAt !== null)).toBe(true);
    expect(
      await t.ctx.db
        .select()
        .from(schema.workflowStates)
        .where(eq(schema.workflowStates.id, review)),
    ).toEqual([]);

    const events = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.type, 'issue.updated'),
          inArray(schema.outboxEvents.aggregateId, [a.id, b.id]),
        ),
      );
    expect(events).toHaveLength(2);
    const eventA = events.find((e) => e.aggregateId === a.id)!;
    expect(eventA.payload).toMatchObject({
      changedFields: ['stateId'],
      issue: { stateId: done, stateType: 'completed', stateName: 'Done', labelIds: [labelId] },
      previous: { stateId: review, stateType: 'started', stateName: 'In Review' },
    });
    const tpl = await api()
      .as(f.admin)
      .get(`/api/v1/orgs/${f.orgId}/teams/${team.id}/templates/${template.json().data.id}`);
    expect(tpl.json().data.defaults).toEqual({ priority: 2 });
    expect(rt.published.map((p) => p.event.type)).toEqual(
      expect.arrayContaining(['workflow.updated', 'issues.state_moved']),
    );
  });

  it('concurrent deletes cannot remove every started state', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const progress = await stateIdByName(t, team.id, 'In Progress');
    const review = await stateIdByName(t, team.id, 'In Review');
    const results = await Promise.all(
      [progress, review].map((id) =>
        api()
          .as(f.admin)
          .delete(`${statesUrl(team.id)}/${id}`),
      ),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 422]);
    const remaining = (await listStates(team.id)).filter((s) => s.type === 'started');
    expect(remaining).toHaveLength(1);
  });

  it('state and team ids of another organization are 404', async () => {
    const g = await createOrgFixture(t, 'WorkflowTenant');
    const team = await createTeamAs(t, f.orgId, f.admin);
    const foreignState = await stateIdByName(t, g.teamId, 'Todo');
    for (const [method, url] of [
      ['patch', `${statesUrl(team.id)}/${foreignState}`],
      ['delete', `${statesUrl(team.id)}/${foreignState}`],
      ['post', `${statesUrl(team.id)}/${foreignState}/default`],
      ['post', statesUrl(g.teamId)],
      ['delete', `${statesUrl(g.teamId)}/${foreignState}`],
    ] as const) {
      const client = api().as(f.owner);
      const res =
        method === 'delete'
          ? await client.delete(url)
          : await client[method](url, method === 'post' ? qa : { name: 'pwned' });
      expect(res.statusCode, `${method} ${url}`).toBe(404);
    }
    expect((await api().as(f.admin).get(statesUrl(g.teamId))).statusCode).toBe(404);
  });
});
