import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createTeamAs } from './helpers';

let t: TestApp;
let f: OrgFixture;
let rt: RecordingRealtimePublisher;
beforeAll(async () => {
  rt = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime: rt } });
  f = await createOrgFixture(t, 'Membership');
});

const api = () => apiClient(t.app);
const teamUrl = (teamId: string, org: OrgFixture = f) =>
  `/api/v1/orgs/${org.orgId}/teams/${teamId}`;

const revalidated = (userId: string, orgId = f.orgId) =>
  rt.controls.some((c) => c.type === 'revalidate' && c.userId === userId && c.orgId === orgId);

describe('join and leave', () => {
  it('members and viewers can join public teams; guests cannot see them', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    rt.controls.length = 0;
    const joined = await api()
      .as(f.member)
      .post(`${teamUrl(team.id)}/join`);
    expect(joined.statusCode).toBe(201);
    expect(joined.json().data).toMatchObject({
      userId: f.member.id,
      role: 'member',
      orgRole: 'member',
    });
    expect(revalidated(f.member.id)).toBe(true);
    // Already a member → the action does not apply.
    expect(
      (
        await api()
          .as(f.member)
          .post(`${teamUrl(team.id)}/join`)
      ).statusCode,
    ).toBe(422);

    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${teamUrl(team.id)}/join`)
      ).statusCode,
    ).toBe(201);
    // Joining does not make a viewer a contributor.
    expect(
      (await api().as(f.viewer).patch(teamUrl(team.id), { description: 'x' })).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(f.guest)
          .post(`${teamUrl(team.id)}/join`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.outsider)
          .post(`${teamUrl(team.id)}/join`)
      ).statusCode,
    ).toBe(404);
  });

  it('private teams can only be joined by org admins', async () => {
    const team = await createTeamAs(t, f.orgId, f.member, { visibility: 'private' });
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${teamUrl(team.id)}/join`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.admin)
          .post(`${teamUrl(team.id)}/join`)
      ).statusCode,
    ).toBe(201);
    const team2 = await createTeamAs(t, f.orgId, f.admin, { visibility: 'private' });
    const other = await createOrgFixture(t, 'JoinPrivate2');
    const t2 = await createTeamAs(t, other.orgId, other.owner, { visibility: 'private' });
    expect(
      (
        await api()
          .as(other.member)
          .post(`${teamUrl(t2.id, other)}/join`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .post(`${teamUrl(team2.id)}/join`)
      ).statusCode,
    ).toBe(201);
  });

  it('leaving removes access to a private team and revalidates subscriptions', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin, { visibility: 'private' });
    await addTeamMember(t, f.orgId, team.id, f.member.id);
    expect((await api().as(f.member).get(teamUrl(team.id))).statusCode).toBe(200);
    rt.controls.length = 0;
    expect(
      (
        await api()
          .as(f.member)
          .post(`${teamUrl(team.id)}/leave`)
      ).statusCode,
    ).toBe(204);
    expect(revalidated(f.member.id)).toBe(true);
    expect((await api().as(f.member).get(teamUrl(team.id))).statusCode).toBe(404);
    // Not a member any more: leaving again is a 404 (team invisible) for a plain member…
    expect(
      (
        await api()
          .as(f.member)
          .post(`${teamUrl(team.id)}/leave`)
      ).statusCode,
    ).toBe(404);
    // …and a 422 for someone who can still see the team.
    const pub = await createTeamAs(t, f.orgId, f.admin);
    expect(
      (
        await api()
          .as(f.member)
          .post(`${teamUrl(pub.id)}/leave`)
      ).statusCode,
    ).toBe(422);
    const audit = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, team.id),
          eq(schema.auditLogs.action, 'team.member_removed'),
        ),
      );
    expect(audit[0]?.metadata).toMatchObject({ userId: f.member.id, self: true });
  });

  it('members may leave an archived team', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    await addTeamMember(t, f.orgId, team.id, f.viewer.id);
    expect(
      (
        await api()
          .as(f.admin)
          .post(`${teamUrl(team.id)}/archive`)
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${teamUrl(team.id)}/leave`)
      ).statusCode,
    ).toBe(204);
  });
});

describe('adding and removing members', () => {
  it('team managers add org members; guests and viewers only as plain members', async () => {
    const team = await createTeamAs(t, f.orgId, f.member); // f.member leads it
    const url = `${teamUrl(team.id)}/members`;
    rt.controls.length = 0;
    const guest = await api().as(f.member).post(url, { userId: f.guest.id });
    expect(guest.statusCode).toBe(201);
    expect(guest.json().data).toMatchObject({ role: 'member', orgRole: 'guest' });
    expect(revalidated(f.guest.id)).toBe(true);
    expect(
      rt.published.some(
        (p) =>
          p.event.type === 'team.member_added' &&
          p.rooms.includes(`team:${team.id}`) &&
          p.rooms.includes(`user:${f.guest.id}`),
      ),
    ).toBe(true);
    // The guest now sees exactly this team.
    const guestTeams = await api().as(f.guest).get(`/api/v1/orgs/${f.orgId}/teams`);
    expect(guestTeams.json().data.map((x: { id: string }) => x.id)).toEqual([team.id]);

    expect((await api().as(f.member).post(url, { userId: f.guest.id })).statusCode).toBe(409);
    expect(
      (await api().as(f.member).post(url, { userId: f.viewer.id, role: 'lead' })).statusCode,
    ).toBe(422);
    expect((await api().as(f.member).post(url, { userId: f.viewer.id })).statusCode).toBe(201);
    expect((await api().as(f.member).post(url, { userId: f.outsider.id })).statusCode).toBe(404);
    expect((await api().as(f.member).post(url, { userId: 'nope' })).statusCode).toBe(400);
    expect(
      (await api().as(f.member).post(url, { userId: f.admin.id, role: 'boss' })).statusCode,
    ).toBe(400);

    // Plain team members (even owners'-level viewers) cannot manage membership.
    expect((await api().as(f.viewer).post(url, { userId: f.admin.id })).statusCode).toBe(403);
    expect((await api().as(f.guest).post(url, { userId: f.admin.id })).statusCode).toBe(403);

    const list = await api().as(f.guest).get(url);
    expect(list.statusCode).toBe(200);
    expect(
      list
        .json()
        .data.map((m: { userId: string }) => m.userId)
        .sort(),
    ).toEqual([f.member.id, f.guest.id, f.viewer.id].sort());
  });

  it('lists members with keyset pagination', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    for (const u of [f.member, f.guest, f.viewer, f.owner])
      await addTeamMember(t, f.orgId, team.id, u.id);
    const p1 = await api()
      .as(f.member)
      .get(`${teamUrl(team.id)}/members?limit=2`);
    expect(p1.json().pageInfo.hasMore).toBe(true);
    const p2 = await api()
      .as(f.member)
      .get(
        `${teamUrl(team.id)}/members?limit=2&cursor=${encodeURIComponent(p1.json().pageInfo.nextCursor)}`,
      );
    const p3 = await api()
      .as(f.member)
      .get(
        `${teamUrl(team.id)}/members?limit=2&cursor=${encodeURIComponent(p2.json().pageInfo.nextCursor)}`,
      );
    expect(p3.json().pageInfo.hasMore).toBe(false);
    const ids = [...p1.json().data, ...p2.json().data, ...p3.json().data].map(
      (m: { userId: string }) => m.userId,
    );
    expect(new Set(ids).size).toBe(5);
  });

  it('removing a member from a private team revokes their access', async () => {
    const team = await createTeamAs(t, f.orgId, f.member, { visibility: 'private' });
    await addTeamMember(t, f.orgId, team.id, f.viewer.id);
    expect((await api().as(f.viewer).get(teamUrl(team.id))).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(f.viewer)
          .delete(`${teamUrl(team.id)}/members/${f.member.id}`)
      ).statusCode,
    ).toBe(403);
    rt.controls.length = 0;
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${teamUrl(team.id)}/members/${f.viewer.id}`)
      ).statusCode,
    ).toBe(204);
    expect(revalidated(f.viewer.id)).toBe(true);
    expect((await api().as(f.viewer).get(teamUrl(team.id))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${teamUrl(team.id)}/members/${f.viewer.id}`)
      ).statusCode,
    ).toBe(404);
  });

  it('users of another organization cannot be added', async () => {
    const g = await createOrgFixture(t, 'ForeignUser');
    const team = await createTeamAs(t, f.orgId, f.admin);
    const res = await api()
      .as(f.admin)
      .post(`${teamUrl(team.id)}/members`, { userId: g.member.id });
    expect(res.statusCode).toBe(404);
  });
});

describe('leads', () => {
  it('promoting and demoting leads changes who may manage the team', async () => {
    const g = await createOrgFixture(t, 'Leads');
    const team = await createTeamAs(t, g.orgId, g.admin);
    const url = teamUrl(team.id, g);
    await addTeamMember(t, g.orgId, team.id, g.member.id);
    await addTeamMember(t, g.orgId, team.id, g.guest.id);
    expect((await api().as(g.member).patch(url, { description: 'try' })).statusCode).toBe(403);

    // Plain members cannot promote themselves.
    expect(
      (await api().as(g.member).patch(`${url}/members/${g.member.id}`, { role: 'lead' }))
        .statusCode,
    ).toBe(403);
    const promoted = await api()
      .as(g.admin)
      .patch(`${url}/members/${g.member.id}`, { role: 'lead' });
    expect(promoted.statusCode).toBe(200);
    expect(promoted.json().data.role).toBe('lead');
    expect((await api().as(g.member).patch(url, { description: 'lead now' })).statusCode).toBe(200);
    // A lead can manage members, but guests can never lead.
    expect(
      (await api().as(g.member).patch(`${url}/members/${g.guest.id}`, { role: 'lead' })).statusCode,
    ).toBe(422);
    expect(
      (await api().as(g.member).patch(`${url}/members/${g.viewer.id}`, { role: 'lead' }))
        .statusCode,
    ).toBe(404);

    const demoted = await api()
      .as(g.admin)
      .patch(`${url}/members/${g.member.id}`, { role: 'member' });
    expect(demoted.json().data.role).toBe('member');
    expect((await api().as(g.member).patch(url, { description: 'nope' })).statusCode).toBe(403);

    const audits = await t.ctx.db
      .select({ metadata: schema.auditLogs.metadata })
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, team.id),
          eq(schema.auditLogs.action, 'team.lead_changed'),
        ),
      );
    expect(audits.map((a) => a.metadata)).toEqual(
      expect.arrayContaining([
        { userId: g.member.id, from: 'member', to: 'lead' },
        { userId: g.member.id, from: 'lead', to: 'member' },
      ]),
    );
  });

  it('a lead demoted to guest in the org loses team management immediately', async () => {
    const g = await createOrgFixture(t, 'LeadDemotion');
    const team = await createTeamAs(t, g.orgId, g.member);
    expect(
      (
        await api()
          .as(g.admin)
          .patch(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`, { role: 'guest' })
      ).statusCode,
    ).toBe(200);
    const res = await api().as(g.member).patch(teamUrl(team.id, g), { description: 'still?' });
    expect(res.statusCode).toBe(403);
  });
});
