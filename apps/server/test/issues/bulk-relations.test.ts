import { beforeAll, describe, expect, it } from 'vitest';
import { issuesContract } from '@nexus/shared/contracts';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  activitiesOf,
  createIssue,
  createLabel,
  createProject,
  createTeam,
  expectError,
  issuesUrl,
  outboxEvents,
  type TeamFixture,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let url: string;
let shared: TeamFixture; // guest + member belong
let privateTeam: TeamFixture; // only the owner can see it (admins too)
let publicTeam: TeamFixture; // guest is not a member
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Issues Bulk');
  url = issuesUrl(f.orgId);
  shared = await createTeam(t, f.orgId, { members: [{ id: f.guest.id }, { id: f.member.id }] });
  privateTeam = await createTeam(t, f.orgId, {
    visibility: 'private',
    members: [{ id: f.owner.id }],
  });
  publicTeam = await createTeam(t, f.orgId);
});

describe('bulk update', () => {
  it('mixed permissions: guest updates only issues in their teams; one transaction for the rest', async () => {
    const mine1 = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 's1' });
    const mine2 = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 's2' });
    const hidden = await createIssue(t, f.orgId, f.owner, { teamId: privateTeam.id, title: 'p' });
    const pub = await createIssue(t, f.orgId, f.owner, { teamId: publicTeam.id, title: 'pub' });
    const missing = crypto.randomUUID();
    const res = await api()
      .as(f.guest)
      .post(`${url}/bulk`, {
        issueIds: [mine1.id, hidden.id, pub.id, mine2.id, missing],
        patch: { priority: 1, stateId: shared.states.inProgress },
      });
    expect(res.statusCode).toBe(200);
    const body = issuesContract.bulkUpdateResponse.parse(res.json());
    expect(body.updated).toEqual([mine1.id, mine2.id]);
    expect(body.failed).toEqual([
      { id: hidden.id, code: 'not_found' },
      { id: pub.id, code: 'not_found' },
      { id: missing, code: 'not_found' },
    ]);
    const after = (await api().as(f.member).get(`${url}/${mine1.id}`)).json().data;
    expect(after).toMatchObject({
      priority: 1,
      version: 2,
      state: { id: shared.states.inProgress },
    });
    expect(after.startedAt).not.toBeNull();
    const untouched = (await api().as(f.owner).get(`${url}/${pub.id}`)).json().data;
    expect(untouched).toMatchObject({ priority: 0, version: 1 });
    const ev = (await outboxEvents(t, mine1.id)).at(-1)!;
    expect(ev.type).toBe('issue.updated');
    expect(ev.payload).toMatchObject({ changedFields: ['stateId', 'priority'] });
  });

  it('per-issue validation failures leave other issues updated', async () => {
    const otherTeam = await createTeam(t, f.orgId);
    const teamLabel = await createLabel(t, f.orgId, { teamId: shared.id });
    const a = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'a' });
    const b = await createIssue(t, f.orgId, f.member, { teamId: otherTeam.id, title: 'b' });
    const res = await api()
      .as(f.member)
      .post(`${url}/bulk`, {
        issueIds: [a.id, b.id],
        patch: { stateId: shared.states.done },
      });
    expect(res.json()).toEqual({ updated: [a.id], failed: [{ id: b.id, code: 'invalid_state' }] });
    const labels = await api()
      .as(f.member)
      .post(`${url}/bulk`, { issueIds: [a.id, b.id], patch: { addLabelIds: [teamLabel] } });
    expect(labels.json()).toEqual({
      updated: [a.id],
      failed: [{ id: b.id, code: 'invalid_label' }],
    });
    const assign = await api()
      .as(f.member)
      .post(`${url}/bulk`, { issueIds: [a.id, b.id], patch: { assigneeId: f.guest.id } });
    expect(assign.json()).toEqual({
      updated: [a.id],
      failed: [{ id: b.id, code: 'invalid_assignee' }],
    });
  });

  it('archives / restores, moves to a project and edits labels in bulk', async () => {
    const project = await createProject(t, f.orgId);
    const [l1, l2] = [await createLabel(t, f.orgId), await createLabel(t, f.orgId)];
    const issues = [];
    for (let n = 0; n < 3; n++)
      issues.push(
        await createIssue(t, f.orgId, f.member, {
          teamId: shared.id,
          title: `bulk ${n}`,
          labelIds: [l1],
        }),
      );
    const issueIds = issues.map((i) => i.id);
    const res = await api()
      .as(f.member)
      .post(`${url}/bulk`, {
        issueIds,
        patch: {
          projectId: project.id,
          milestoneId: project.milestoneId,
          addLabelIds: [l2],
          removeLabelIds: [l1],
          archive: true,
        },
      });
    expect(res.json().updated).toEqual(issueIds);
    for (const id of issueIds) {
      const issue = (await api().as(f.member).get(`${url}/${id}`)).json().data;
      expect(issue.project.id).toBe(project.id);
      expect(issue.milestone.id).toBe(project.milestoneId);
      expect(issue.labels.map((l: { id: string }) => l.id)).toEqual([l2]);
      expect(issue.archivedAt).not.toBeNull();
      const types = (await outboxEvents(t, id)).map((e) => e.type);
      expect(types).toEqual(['issue.created', 'issue.updated', 'issue.archived']);
    }
    const restore = await api()
      .as(f.member)
      .post(`${url}/bulk`, { issueIds, patch: { archive: false } });
    expect(restore.json().updated).toEqual(issueIds);
  });

  it('validates the payload', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'v' });
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/bulk`, { issueIds: [], patch: { priority: 1 } }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/bulk`, { issueIds: [issue.id], patch: {} }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/bulk`, {
          issueIds: Array.from({ length: 101 }, () => crypto.randomUUID()),
          patch: { priority: 1 },
        }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/bulk`, { issueIds: [issue.id], patch: { title: 'no' } }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/bulk`, { issueIds: [issue.id], patch: { stateId: crypto.randomUUID() } }),
      404,
    );
  });
});

describe('relations', () => {
  it('adds relations in both directions and exposes the reverse view', async () => {
    const a = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'blocker' });
    const b = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'blocked' });
    const c = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'dupe' });
    const r1 = await api()
      .as(f.member)
      .post(`${url}/${a.id}/relations`, { type: 'blocks', relatedIssueId: b.identifier });
    expect(r1.statusCode).toBe(201);
    const rel = issuesContract.relationResponse.parse(r1.json()).data;
    expect(rel).toMatchObject({ type: 'blocks', issue: { id: b.id, identifier: b.identifier } });
    const r2 = await api()
      .as(f.member)
      .post(`${url}/${a.id}/relations`, { type: 'duplicated_by', relatedIssueId: c.id });
    expect(r2.json().data.type).toBe('duplicated_by');

    const aView = (await api().as(f.member).get(`${url}/${a.id}`)).json().data.relations;
    expect(aView.map((r: { type: string }) => r.type).sort()).toEqual(['blocks', 'duplicated_by']);
    const bView = (await api().as(f.member).get(`${url}/${b.id}`)).json().data.relations;
    expect(bView).toEqual([
      { id: rel.id, type: 'blocked_by', issue: expect.objectContaining({ id: a.id }) },
    ]);
    const cView = (await api().as(f.member).get(`${url}/${c.id}`)).json().data.relations;
    expect(cView[0].type).toBe('duplicates');

    // Both sides are notified as a dependency change.
    for (const id of [a.id, b.id]) {
      const ev = (await outboxEvents(t, id)).find((e) => e.type === 'issue.updated');
      expect(ev?.payload).toMatchObject({ changedFields: ['relations'] });
    }
    expect((await activitiesOf(t, b.id)).map((x) => x.action)).toContain('relation_added');
  });

  it('rejects self, duplicate and inverse relations', async () => {
    const a = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'x' });
    const b = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'y' });
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${a.id}/relations`, { type: 'relates', relatedIssueId: a.id }),
      400,
    );
    expect(
      (
        await api()
          .as(f.member)
          .post(`${url}/${a.id}/relations`, { type: 'relates', relatedIssueId: b.id })
      ).statusCode,
    ).toBe(201);
    // relates is symmetric.
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${b.id}/relations`, { type: 'relates', relatedIssueId: a.id }),
      409,
      'already_exists',
    );
    expect(
      (
        await api()
          .as(f.member)
          .post(`${url}/${a.id}/relations`, { type: 'blocks', relatedIssueId: b.id })
      ).statusCode,
    ).toBe(201);
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${a.id}/relations`, { type: 'blocks', relatedIssueId: b.id }),
      409,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${a.id}/relations`, { type: 'blocked_by', relatedIssueId: b.id }),
      409,
    );
    expectError(
      await api()
        .as(f.member)
        .post(`${url}/${a.id}/relations`, { type: 'parent', relatedIssueId: b.id }),
      400,
    );
  });

  it('removes a relation from either side, 404 for unrelated issues', async () => {
    const a = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'r1' });
    const b = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'r2' });
    const c = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'r3' });
    const rel = (
      await api()
        .as(f.member)
        .post(`${url}/${a.id}/relations`, { type: 'blocks', relatedIssueId: b.id })
    ).json().data;
    expectError(await api().as(f.member).delete(`${url}/${c.id}/relations/${rel.id}`), 404);
    expectError(await api().as(f.viewer).delete(`${url}/${b.id}/relations/${rel.id}`), 403);
    expect((await api().as(f.member).delete(`${url}/${b.id}/relations/${rel.id}`)).statusCode).toBe(
      204,
    );
    expect((await api().as(f.member).get(`${url}/${a.id}`)).json().data.relations).toEqual([]);
    expectError(await api().as(f.member).delete(`${url}/${b.id}/relations/${rel.id}`), 404);
    const removed = (await activitiesOf(t, a.id)).map((x) => x.action);
    expect(removed).toContain('relation_removed');
  });

  it('concurrent opposite "relates" requests create a single relation', async () => {
    const a = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'c1' });
    const b = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'c2' });
    const results = await Promise.all([
      api()
        .as(f.member)
        .post(`${url}/${a.id}/relations`, { type: 'relates', relatedIssueId: b.id }),
      api().as(f.owner).post(`${url}/${b.id}/relations`, { type: 'relates', relatedIssueId: a.id }),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect((await api().as(f.member).get(`${url}/${a.id}`)).json().data.relations).toHaveLength(1);
  });
});

describe('watchers', () => {
  it('subscribe / unsubscribe self and list watchers', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: shared.id, title: 'watch' });
    const w = await api().as(f.viewer).put(`${url}/${issue.id}/watchers/me`);
    expect(w.json()).toEqual({ data: { isWatching: true, watcherCount: 2 } });
    // Idempotent.
    expect(
      (await api().as(f.viewer).put(`${url}/${issue.id}/watchers/me`)).json().data.watcherCount,
    ).toBe(2);
    const list = issuesContract.watchersResponse.parse(
      (await api().as(f.member).get(`${url}/${issue.id}/watchers`)).json(),
    );
    expect(list.data.map((u) => u.id).sort()).toEqual([f.member.id, f.viewer.id].sort());
    const detail = (await api().as(f.viewer).get(`${url}/${issue.id}`)).json().data;
    expect(detail).toMatchObject({ isWatching: true, watcherCount: 2 });
    const u = await api().as(f.viewer).delete(`${url}/${issue.id}/watchers/me`);
    expect(u.json()).toEqual({ data: { isWatching: false, watcherCount: 1 } });
    expectError(await api().as(f.outsider).put(`${url}/${issue.id}/watchers/me`), 404);
  });
});
