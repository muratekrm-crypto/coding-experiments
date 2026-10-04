import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createProject,
  createTeam,
  defaultTeam,
  expectError,
  issuesUrl,
  type TeamFixture,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture; // another tenant
let team: TeamFixture; // public default team, only the owner is a member
let privateTeam: TeamFixture; // private, member is a team member
let guestTeam: TeamFixture; // public team the guest belongs to
let url: string;
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Authz A'), createOrgFixture(t, 'Authz B')]);
  team = await defaultTeam(t, f);
  privateTeam = await createTeam(t, f.orgId, {
    visibility: 'private',
    members: [{ id: f.member.id }],
  });
  guestTeam = await createTeam(t, f.orgId, { members: [{ id: f.guest.id }] });
  url = issuesUrl(f.orgId);
});

describe('role boundaries on a public team', () => {
  const expectations: Record<
    'owner' | 'admin' | 'member' | 'guest' | 'viewer' | 'none',
    { read: number; create: number; update: number; deleteOwn: number | null }
  > = {
    owner: { read: 200, create: 201, update: 200, deleteOwn: 204 },
    admin: { read: 200, create: 201, update: 200, deleteOwn: 204 },
    member: { read: 200, create: 201, update: 200, deleteOwn: 204 },
    guest: { read: 404, create: 404, update: 404, deleteOwn: null },
    viewer: { read: 200, create: 403, update: 403, deleteOwn: null },
    none: { read: 404, create: 404, update: 404, deleteOwn: null },
  };

  for (const [role, exp] of Object.entries(expectations)) {
    it(`${role}: read ${exp.read}, create ${exp.create}, update ${exp.update}`, async () => {
      const user: TestUser = f.byRole[role as keyof typeof expectations];
      const issue = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'matrix' });
      expect((await api().as(user).get(`${url}/${issue.id}`)).statusCode).toBe(exp.read);
      expect((await api().as(user).get(`${url}/${issue.identifier}`)).statusCode).toBe(exp.read);
      const created = await api().as(user).post(url, { teamId: team.id, title: 'mine' });
      expect(created.statusCode).toBe(exp.create);
      expect(
        (await api().as(user).patch(`${url}/${issue.id}`, { title: 'edited' })).statusCode,
      ).toBe(exp.update);
      for (const action of ['archive', 'restore']) {
        expect((await api().as(user).post(`${url}/${issue.id}/${action}`)).statusCode).toBe(
          exp.update,
        );
      }
      expect(
        (await api().as(user).post(`${url}/${issue.id}/move`, { stateId: team.states.todo }))
          .statusCode,
      ).toBe(exp.update);
      if (exp.deleteOwn !== null) {
        expect((await api().as(user).delete(`${url}/${created.json().data.id}`)).statusCode).toBe(
          exp.deleteOwn,
        );
      }
      // Watching only needs read access.
      expect((await api().as(user).put(`${url}/${issue.id}/watchers/me`)).statusCode).toBe(
        exp.read,
      );
    });
  }

  it('viewer is strictly read-only (relations, duplicate, delete, bulk)', async () => {
    const a = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'v1' });
    const b = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'v2' });
    expectError(
      await api()
        .as(f.viewer)
        .post(`${url}/${a.id}/relations`, { type: 'blocks', relatedIssueId: b.id }),
      403,
    );
    expectError(await api().as(f.viewer).post(`${url}/${a.id}/duplicate`, {}), 403);
    expectError(await api().as(f.viewer).delete(`${url}/${a.id}`), 403);
    const bulk = await api()
      .as(f.viewer)
      .post(`${url}/bulk`, { issueIds: [a.id, b.id], patch: { priority: 1 } });
    expect(bulk.statusCode).toBe(200);
    expect(bulk.json()).toEqual({
      updated: [],
      failed: [
        { id: a.id, code: 'forbidden' },
        { id: b.id, code: 'forbidden' },
      ],
    });
  });

  it('members may only delete their own issues unless they lead the team', async () => {
    const lead = await createTeam(t, f.orgId, { members: [{ id: f.member.id, role: 'lead' }] });
    const other = await createIssue(t, f.orgId, f.admin, { teamId: lead.id, title: 'admin' });
    expect((await api().as(f.member).delete(`${url}/${other.id}`)).statusCode).toBe(204);
    const notLead = await createIssue(t, f.orgId, f.admin, { teamId: team.id, title: 'admin2' });
    expectError(await api().as(f.member).delete(`${url}/${notLead.id}`), 403);
  });
});

describe('guests', () => {
  it('work only inside teams they belong to', async () => {
    const own = await createIssue(t, f.orgId, f.guest, { teamId: guestTeam.id, title: 'guest' });
    expect(own.creator?.id).toBe(f.guest.id);
    const elsewhere = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'hidden' });
    expectError(await api().as(f.guest).get(`${url}/${elsewhere.id}`), 404);
    const list = await api().as(f.guest).get(url);
    expect(list.statusCode).toBe(200);
    const teams = new Set(list.json().data.map((i: { team: { id: string } }) => i.team.id));
    expect([...teams]).toEqual([guestTeam.id]);
    expectError(await api().as(f.guest).get(`${url}?teamId=${team.id}`), 404);
    // Guests can be assigned issues of teams they belong to.
    const assigned = await api().as(f.owner).patch(`${url}/${own.id}`, { assigneeId: f.guest.id });
    expect(assigned.statusCode).toBe(200);
    // A guest cannot set a parent from a team they cannot read.
    expectError(await api().as(f.guest).patch(`${url}/${own.id}`, { parentId: elsewhere.id }), 404);
  });
});

describe('private teams', () => {
  it('private-team issues are invisible to non-members: lists, counts, calendar, by id/identifier', async () => {
    const secret = await createIssue(t, f.orgId, f.member, {
      teamId: privateTeam.id,
      title: 'Top secret',
      dueDate: '2030-01-15',
    });
    for (const user of [f.viewer, f.guest]) {
      expectError(await api().as(user).get(`${url}/${secret.id}`), 404);
      expectError(await api().as(user).get(`${url}/${secret.identifier}`), 404);
      expectError(await api().as(user).patch(`${url}/${secret.id}`, { title: 'x' }), 404);
      expectError(await api().as(user).get(`${url}/${secret.id}/watchers`), 404);
      const list = await api().as(user).get(`${url}?q=secret&limit=100`);
      expect(list.json().data.map((i: { id: string }) => i.id)).not.toContain(secret.id);
      const counts = await api().as(user).get(`${url}/counts?groupBy=state&teamId=${team.id}`);
      expect(counts.statusCode).toBe(user === f.guest ? 404 : 200);
      const cal = await api()
        .as(user)
        .get(`/api/v1/orgs/${f.orgId}/calendar/issues?from=2030-01-01&to=2030-01-31`);
      expect(cal.json().data.map((i: { id: string }) => i.id)).not.toContain(secret.id);
      expectError(await api().as(user).get(`${url}?teamId=${privateTeam.id}`), 404);
    }
    // Team members and org admins see it.
    for (const user of [f.member, f.admin, f.owner]) {
      expect((await api().as(user).get(`${url}/${secret.identifier}`)).statusCode).toBe(200);
      const cal = await api()
        .as(user)
        .get(`/api/v1/orgs/${f.orgId}/calendar/issues?from=2030-01-01&to=2030-01-31`);
      expect(cal.json().data.map((i: { id: string }) => i.id)).toContain(secret.id);
    }
  });

  it('cross-references into a private team are hidden from public issues', async () => {
    const secretParent = await createIssue(t, f.orgId, f.member, {
      teamId: privateTeam.id,
      title: 'secret parent',
    });
    const child = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'public child',
      parentId: secretParent.id,
    });
    await api()
      .as(f.member)
      .post(`${url}/${child.id}/relations`, { type: 'blocks', relatedIssueId: secretParent.id });
    const asViewer = (await api().as(f.viewer).get(`${url}/${child.id}`)).json().data;
    expect(asViewer.parent).toBeNull();
    expect(asViewer.relations).toEqual([]);
    const asMember = (await api().as(f.member).get(`${url}/${child.id}`)).json().data;
    expect(asMember.parent.id).toBe(secretParent.id);
    expect(asMember.relations).toHaveLength(1);
    // Someone who can edit the public issue but cannot read the private one cannot link it.
    const closedTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const closed = await createIssue(t, f.orgId, f.owner, {
      teamId: closedTeam.id,
      title: 'closed',
    });
    expectError(
      await api().as(f.member).post(`${url}/${child.id}/relations`, {
        type: 'relates',
        relatedIssueId: closed.identifier,
      }),
      404,
    );
    expectError(await api().as(f.member).patch(`${url}/${child.id}`, { parentId: closed.id }), 404);
  });

  it('assignees must be able to read the team', async () => {
    expectError(
      await api()
        .as(f.member)
        .post(url, { teamId: privateTeam.id, title: 'x', assigneeId: f.viewer.id }),
      400,
    );
    const ok = await api()
      .as(f.member)
      .post(url, { teamId: privateTeam.id, title: 'x', assigneeId: f.admin.id });
    expect(ok.statusCode).toBe(201);
  });
});

describe('tenant isolation', () => {
  it('ids from another organization are rejected as not found', async () => {
    const gTeam = await defaultTeam(t, g);
    const gIssue = await createIssue(t, g.orgId, g.owner, { teamId: gTeam.id, title: 'other org' });
    const gLabel = await createLabel(t, g.orgId);
    const gProject = await createProject(t, g.orgId);
    const base = { teamId: team.id, title: 'x' };
    const cases: Array<[string, Record<string, unknown>]> = [
      ['team', { ...base, teamId: gTeam.id }],
      ['assignee (outsider)', { ...base, assigneeId: f.outsider.id }],
      ['assignee (other org)', { ...base, assigneeId: g.owner.id }],
      ['label', { ...base, labelIds: [gLabel] }],
      ['project', { ...base, projectId: gProject.id }],
      ['parent', { ...base, parentId: gIssue.id }],
      ['state', { ...base, stateId: gTeam.states.todo }],
    ];
    for (const [name, body] of cases) {
      const res = await api().as(f.owner).post(url, body);
      expect(res.statusCode, name).toBe(404);
    }
    const mine = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'mine' });
    for (const patch of [
      { assigneeId: g.owner.id },
      { labelIds: [gLabel] },
      { projectId: gProject.id },
      { parentId: gIssue.id },
      { teamId: gTeam.id },
      { milestoneId: gProject.milestoneId },
    ]) {
      expect((await api().as(f.owner).patch(`${url}/${mine.id}`, patch)).statusCode).toBe(404);
    }
    // Another tenant's issue through this org's URL (by id and identifier).
    expectError(await api().as(f.owner).get(`${url}/${gIssue.id}`), 404);
    expectError(await api().as(f.owner).get(`${url}/${gIssue.identifier}`), 404);
    expectError(
      await api()
        .as(f.owner)
        .post(`${url}/${mine.id}/relations`, { type: 'relates', relatedIssueId: gIssue.id }),
      404,
    );
    expectError(
      await api().as(f.owner).post(`${url}/${mine.id}/move`, { stateId: gTeam.states.todo }),
      404,
    );
    const bulk = await api()
      .as(f.owner)
      .post(`${url}/bulk`, { issueIds: [gIssue.id, mine.id], patch: { priority: 2 } });
    expect(bulk.json()).toEqual({
      updated: [mine.id],
      failed: [{ id: gIssue.id, code: 'not_found' }],
    });
    expectError(
      await api()
        .as(f.owner)
        .post(`${url}/bulk`, { issueIds: [mine.id], patch: { assigneeId: g.owner.id } }),
      404,
    );
    // Outsiders get 404 for the whole org surface.
    for (const res of [
      await api().as(f.outsider).get(url),
      await api().as(f.outsider).get(`${url}/${mine.id}`),
      await api().as(f.outsider).post(url, base),
    ]) {
      expect(res.statusCode).toBe(404);
    }
  });
});
