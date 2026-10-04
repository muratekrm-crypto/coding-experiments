import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createProject, createTeam, eventsFor, projectUrl } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
const rt = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime: rt } });
  [f, other] = await Promise.all([
    createOrgFixture(t, 'Membership'),
    createOrgFixture(t, 'Membership Other'),
  ]);
});

const api = () => apiClient(t.app);

/** Users that received a `revalidate` control while `fn` ran. */
async function revalidatedDuring(fn: () => Promise<unknown>): Promise<string[]> {
  const start = rt.controls.length;
  await fn();
  return rt.controls
    .slice(start)
    .flatMap((c) => (c.type === 'revalidate' && c.orgId === f.orgId ? [c.userId] : []))
    .sort();
}

describe('project teams', () => {
  it('links and unlinks teams idempotently, with activity, events and realtime', async () => {
    const id = await createProject(t, f.orgId, f.member);
    const url = projectUrl(f.orgId, id);
    const teamB = await createTeam(t, f.orgId);

    const add = await api().as(f.member).post(`${url}/teams`, { teamId: teamB });
    expect(add.statusCode).toBe(200);
    const teams = projectsContract.teamRefSchema.array().parse(add.json().data);
    expect(teams.map((x) => x.id)).toEqual([teamB]);
    const again = await api().as(f.member).post(`${url}/teams`, { teamId: teamB });
    expect(again.json().data).toHaveLength(1);
    expect((await api().as(f.member).get(`${url}/teams`)).json().data).toHaveLength(1);

    const events = await eventsFor(t, 'project.updated', id);
    expect(events).toHaveLength(1); // the idempotent repeat changed nothing
    expect(events[0]!.payload).toMatchObject({
      project: { teamIds: [teamB] },
      changedFields: ['teamIds'],
    });
    expect(
      rt.published.some(
        (e) => e.event.type === 'project.teams_changed' && e.rooms.includes(`project:${id}`),
      ),
    ).toBe(true);

    expect((await api().as(f.member).delete(`${url}/teams/${teamB}`)).statusCode).toBe(204);
    expect((await api().as(f.member).delete(`${url}/teams/${teamB}`)).statusCode).toBe(404);
    const actions = (
      await t.ctx.db
        .select({ action: schema.activities.action })
        .from(schema.activities)
        .where(eq(schema.activities.entityId, id))
    ).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['team_added', 'team_removed']));
  });

  it('rejects foreign, unreadable and archived teams; enforces roles', async () => {
    const id = await createProject(t, f.orgId, f.member, { teamIds: [f.teamId] });
    const url = `${projectUrl(f.orgId, id)}/teams`;
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const archived = await createTeam(t, f.orgId, { archived: true });
    expect((await api().as(f.member).post(url, { teamId: other.teamId })).statusCode).toBe(404);
    expect((await api().as(f.member).post(url, { teamId: privateTeam })).statusCode).toBe(404);
    expect((await api().as(f.member).post(url, { teamId: archived })).statusCode).toBe(422);
    expect((await api().as(f.member).post(url, { teamId: 'x' })).statusCode).toBe(400);
    expect((await api().as(f.viewer).post(url, { teamId: f.teamId })).statusCode).toBe(403);
    expect((await api().as(f.guest).post(url, { teamId: f.teamId })).statusCode).toBe(404);
    expect((await api().as(f.outsider).post(url, { teamId: f.teamId })).statusCode).toBe(404);
    expect((await api().as(f.viewer).delete(`${url}/${f.teamId}`)).statusCode).toBe(403);
    // The foreign team is not linked, and is not even visible: 404.
    expect((await api().as(f.member).delete(`${url}/${other.teamId}`)).statusCode).toBe(404);
  });

  it(`caps the number of linked teams at ${projectsContract.PROJECT_TEAMS_MAX}`, async () => {
    const g = await createOrgFixture(t, 'Team cap');
    const teams = await Promise.all(
      Array.from({ length: projectsContract.PROJECT_TEAMS_MAX + 1 }, () => createTeam(t, g.orgId)),
    );
    const id = await createProject(t, g.orgId, g.admin, {
      teamIds: teams.slice(0, projectsContract.PROJECT_TEAMS_MAX),
    });
    const res = await api()
      .as(g.admin)
      .post(`${projectUrl(g.orgId, id)}/teams`, { teamId: teams.at(-1) });
    expect(res.statusCode).toBe(422);
  });

  it('sends revalidate controls only to users whose access changed', async () => {
    const g = f;
    const priv = await createTeam(t, g.orgId, {
      visibility: 'private',
      members: [{ userId: g.guest.id }],
    });
    // A team-less project is readable by every member and viewer, but not by guests.
    const id = await createProject(t, g.orgId, g.admin);
    const url = projectUrl(g.orgId, id);

    // Linking a private team: members/viewers lose access, the guest in the team gains it.
    // Owner/admin (always) and the explicit member (the admin creator) are unaffected.
    const linked = await revalidatedDuring(() =>
      api().as(g.admin).post(`${url}/teams`, { teamId: priv }),
    );
    expect(linked).toEqual([g.member.id, g.viewer.id, g.guest.id].sort());
    expect((await api().as(g.member).get(url)).statusCode).toBe(404);
    expect((await api().as(g.guest).get(url)).statusCode).toBe(200);

    // Linking a public team on top: members/viewers regain access; nobody else changes.
    const pub = await createTeam(t, g.orgId);
    const linkedPublic = await revalidatedDuring(() =>
      api().as(g.admin).post(`${url}/teams`, { teamId: pub }),
    );
    expect(linkedPublic).toEqual([g.member.id, g.viewer.id].sort());

    // Unlinking the private team: only the guest (who read it through that team) loses access.
    const unlinked = await revalidatedDuring(() =>
      api().as(g.admin).delete(`${url}/teams/${priv}`),
    );
    expect(unlinked).toEqual([g.guest.id]);
    expect((await api().as(g.guest).get(url)).statusCode).toBe(404);
  });
});

describe('project members', () => {
  it('adds and removes members idempotently and revalidates the affected user', async () => {
    const id = await createProject(t, f.orgId, f.member, { teamIds: [f.teamId] });
    const url = projectUrl(f.orgId, id);

    const added = await revalidatedDuring(async () => {
      const res = await api().as(f.member).post(`${url}/members`, { userId: f.guest.id });
      expect(res.statusCode).toBe(200);
      expect(res.json().data.map((u: { id: string }) => u.id)).toContain(f.guest.id);
    });
    expect(added).toEqual([f.guest.id]);
    const repeat = await revalidatedDuring(() =>
      api().as(f.member).post(`${url}/members`, { userId: f.guest.id }),
    );
    expect(repeat).toEqual([]);

    const list = await api().as(f.guest).get(`${url}/members`);
    expect(list.statusCode).toBe(200);
    expect(projectsContract.projectDetailSchema.shape.members.parse(list.json().data)).toHaveLength(
      2,
    );

    const removed = await revalidatedDuring(() =>
      api().as(f.member).delete(`${url}/members/${f.guest.id}`),
    );
    expect(removed).toEqual([f.guest.id]);
    expect((await api().as(f.member).delete(`${url}/members/${f.guest.id}`)).statusCode).toBe(404);
    const [ev] = await eventsFor(t, 'project.updated', id);
    expect(ev!.payload).toMatchObject({ changedFields: ['memberIds'] });
  });

  it('rejects users outside the organization and enforces roles', async () => {
    const id = await createProject(t, f.orgId, f.admin, { teamIds: [f.teamId] });
    const url = `${projectUrl(f.orgId, id)}/members`;
    expect((await api().as(f.member).post(url, { userId: f.outsider.id })).statusCode).toBe(404);
    expect((await api().as(f.member).post(url, { userId: other.owner.id })).statusCode).toBe(404);
    expect((await api().as(f.viewer).post(url, { userId: f.member.id })).statusCode).toBe(403);
    expect((await api().as(f.guest).post(url, { userId: f.guest.id })).statusCode).toBe(404);
    expect((await api().as(f.member).post(url, { userId: f.member.id, x: 1 })).statusCode).toBe(
      400,
    );
    expect((await api().as(f.viewer).delete(`${url}/${f.admin.id}`)).statusCode).toBe(403);
  });

  it('lets any reader leave, but never removes the lead', async () => {
    const id = await createProject(t, f.orgId, f.admin, {
      teamIds: [f.teamId],
      leadId: f.member.id,
      memberIds: [f.viewer.id],
    });
    const url = `${projectUrl(f.orgId, id)}/members`;
    // A viewer cannot manage members, but may leave.
    expect((await api().as(f.viewer).delete(`${url}/${f.viewer.id}`)).statusCode).toBe(204);
    const lead = await api().as(f.admin).delete(`${url}/${f.member.id}`);
    expect(lead.statusCode).toBe(422);
    expect(lead.json().error.details.reason).toBe('is_lead');
    expect((await api().as(f.member).delete(`${url}/${f.member.id}`)).statusCode).toBe(422);
    // After a lead change the former lead can be removed.
    await api().as(f.admin).patch(projectUrl(f.orgId, id), { leadId: f.admin.id });
    expect((await api().as(f.admin).delete(`${url}/${f.member.id}`)).statusCode).toBe(204);
    const activity = await t.ctx.db
      .select({ action: schema.activities.action })
      .from(schema.activities)
      .where(eq(schema.activities.entityId, id));
    expect(activity.map((a) => a.action)).toEqual(
      expect.arrayContaining(['member_left', 'member_removed']),
    );
  });
});
