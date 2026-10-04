import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue } from '../issues/helpers';

/**
 * Bug hunt round 5 (destructive actions) regressions:
 *  - archived teams and spaces are read-only, and that includes permanent deletion of their
 *    issues and pages by contributors (administrators keep it, for moderation);
 *  - unlinking a project's only team, when that team is private, would make the project visible
 *    to the whole workspace (a project without teams is workspace-wide), so it is refused.
 */
let t: TestApp;
let f: OrgFixture;
const api = () => apiClient(t.app);
const O = () => `/api/v1/orgs/${f.orgId}`;
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Round 5');
});

async function createTeam(name: string, key: string, visibility: 'public' | 'private' = 'public') {
  const res = await api().as(f.admin).post(`${O()}/teams`, { name, key, visibility });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data.id as string;
}

describe('deleting content of an archived container', () => {
  it('an archived team keeps its issues: the creator and the team lead get 422, an admin may delete', async () => {
    const teamId = await createTeam('Frozen team', 'FRZ');
    await addTeamMember(t, f.orgId, teamId, f.member.id, 'lead');
    const mine = await createIssue(t, f.orgId, f.member, { teamId, title: 'Created by the lead' });
    const other = await createIssue(t, f.orgId, f.member, { teamId, title: 'Another one' });
    expect((await api().as(f.admin).post(`${O()}/teams/${teamId}/archive`)).statusCode).toBe(200);

    const denied = await api().as(f.member).delete(`${O()}/issues/${mine.id}`);
    expect(denied.statusCode, denied.body).toBe(422);
    expect(denied.json().error).toMatchObject({
      message: 'Team is archived',
      details: { reason: 'archived' },
    });
    // Other writes name the archived container too (previously "Issue is archived").
    const archive = await api().as(f.admin).post(`${O()}/issues/${other.id}/archive`);
    expect(archive.statusCode).toBe(422);
    expect(archive.json().error.message).toBe('Team is archived');
    expect((await api().as(f.admin).get(`${O()}/issues/${mine.id}`)).statusCode).toBe(200);

    expect((await api().as(f.admin).delete(`${O()}/issues/${other.id}`)).statusCode).toBe(204);
    // Unarchiving restores the contributors' rights.
    expect((await api().as(f.admin).post(`${O()}/teams/${teamId}/unarchive`)).statusCode).toBe(200);
    expect((await api().as(f.member).delete(`${O()}/issues/${mine.id}`)).statusCode).toBe(204);
  });

  it('an archived space keeps its pages: the creator gets 422, an admin may delete', async () => {
    const space = await api().as(f.member).post(`${O()}/spaces`, { name: 'Frozen space' });
    expect(space.statusCode, space.body).toBe(201);
    const spaceId = space.json().data.id as string;
    const create = async (title: string) => {
      const res = await api()
        .as(f.member)
        .post(`${O()}/spaces/${spaceId}/documents`, { title, content: doc(title) });
      expect(res.statusCode, res.body).toBe(201);
      return res.json().data.id as string;
    };
    const mine = await create('Kept');
    const other = await create('Moderated');
    expect((await api().as(f.admin).post(`${O()}/spaces/${spaceId}/archive`)).statusCode).toBe(200);

    const denied = await api().as(f.member).delete(`${O()}/documents/${mine}`);
    expect(denied.statusCode, denied.body).toBe(422);
    expect(denied.json().error).toMatchObject({
      message: 'Space is archived',
      details: { reason: 'archived' },
    });
    expect((await api().as(f.admin).delete(`${O()}/documents/${other}`)).statusCode).toBe(204);
    expect((await api().as(f.admin).get(`${O()}/documents/${mine}`)).statusCode).toBe(200);
  });
});

describe('unlinking teams from a project', () => {
  async function project(teamIds: string[]) {
    const res = await api()
      .as(f.admin)
      .post(`${O()}/projects`, { name: `P ${Math.random().toString(36).slice(2, 8)}`, teamIds });
    expect(res.statusCode, res.body).toBe(201);
    return res.json().data.id as string;
  }
  const unlink = (projectId: string, teamId: string) =>
    api().as(f.admin).delete(`${O()}/projects/${projectId}/teams/${teamId}`);

  it("refuses to remove a private project's only team (it would become workspace-wide)", async () => {
    const secret = await createTeam('Secret team', 'SEC', 'private');
    const projectId = await project([secret]);
    // A plain member cannot see the project now…
    expect((await api().as(f.member).get(`${O()}/projects/${projectId}`)).statusCode).toBe(404);

    const res = await unlink(projectId, secret);
    expect(res.statusCode, res.body).toBe(422);
    expect(res.json().error.details).toMatchObject({ reason: 'visibility_widening' });
    // …and still cannot afterwards.
    expect((await api().as(f.member).get(`${O()}/projects/${projectId}`)).statusCode).toBe(404);
  });

  it('allows it once another team is linked, and for a public only team', async () => {
    const secret = await createTeam('Secret two', 'SEC2', 'private');
    const other = await createTeam('Other private', 'OTP', 'private');
    const projectId = await project([secret, other]);
    expect((await unlink(projectId, secret)).statusCode).toBe(204);
    expect((await api().as(f.member).get(`${O()}/projects/${projectId}`)).statusCode).toBe(404);

    const publicOnly = await project([f.teamId]);
    expect((await unlink(publicOnly, f.teamId)).statusCode).toBe(204);
  });
});
