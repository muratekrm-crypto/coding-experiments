import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { labelsContract } from '@nexus/shared/contracts';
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
  f = await createOrgFixture(t, 'Labels');
});

const api = () => apiClient(t.app);
const labelsUrl = (org: OrgFixture = f) => `/api/v1/orgs/${org.orgId}/labels`;
let seq = 0;
const uniqueName = (prefix = 'Label') => `${prefix} ${++seq}`;

async function createLabel(
  user: { accessToken: string },
  body: Record<string, unknown> = {},
  org: OrgFixture = f,
): Promise<labelsContract.Label> {
  const res = await api()
    .as(user)
    .post(labelsUrl(org), { name: uniqueName(), color: '#336699', ...body });
  expect(res.statusCode, res.body).toBe(201);
  return labelsContract.labelSchema.parse(res.json().data);
}

const ids = (body: { data: Array<{ id: string }> }) => body.data.map((l) => l.id);

describe('create labels', () => {
  it('owners, admins and members create org-wide labels; guests and viewers cannot', async () => {
    rt.published.length = 0;
    const label = await createLabel(f.member, { name: '  Bug  ', color: '#FF0000' });
    expect(label).toMatchObject({ name: 'Bug', color: '#ff0000', teamId: null, archivedAt: null });
    expect(rt.published.find((p) => p.event.type === 'label.created')?.rooms).toEqual([
      `org:${f.orgId}`,
    ]);
    for (const user of [f.guest, f.viewer]) {
      const res = await api().as(user).post(labelsUrl(), { name: uniqueName(), color: '#000000' });
      expect(res.statusCode).toBe(403);
    }
    const res = await api()
      .as(f.outsider)
      .post(labelsUrl(), { name: uniqueName(), color: '#000000' });
    expect(res.statusCode).toBe(404);
  });

  it('validates name, color and unknown fields', async () => {
    for (const body of [
      { name: '', color: '#000000' },
      { name: 'x'.repeat(61), color: '#000000' },
      { name: 'Bad color', color: 'red' },
      { name: 'Bad color', color: '#12345' },
      { name: 'Mass assign', color: '#000000', organizationId: f.orgId },
      { name: 'Bad team', color: '#000000', teamId: 'not-a-uuid' },
    ]) {
      const res = await api().as(f.admin).post(labelsUrl(), body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it('names are unique per scope (case-insensitive); team labels may not shadow org labels', async () => {
    const teamA = await createTeamAs(t, f.orgId, f.admin);
    const teamB = await createTeamAs(t, f.orgId, f.admin);
    const org = await createLabel(f.admin, { name: 'Frontend' });
    expect(
      (await api().as(f.admin).post(labelsUrl(), { name: 'FRONTEND', color: '#000000' }))
        .statusCode,
    ).toBe(409);
    expect(
      (
        await api()
          .as(f.admin)
          .post(labelsUrl(), { name: 'frontend', color: '#000000', teamId: teamA.id })
      ).statusCode,
    ).toBe(409);

    const a = await createLabel(f.admin, { name: 'Backend', teamId: teamA.id });
    const b = await createLabel(f.admin, { name: 'backend', teamId: teamB.id });
    expect(a.teamId).toBe(teamA.id);
    expect(b.teamId).toBe(teamB.id);
    expect(
      (
        await api()
          .as(f.admin)
          .post(labelsUrl(), { name: 'BACKEND', color: '#000000', teamId: teamA.id })
      ).statusCode,
    ).toBe(409);
    // Renames are checked the same way.
    expect(
      (await api().as(f.admin).patch(`${labelsUrl()}/${a.id}`, { name: 'frontend' })).statusCode,
    ).toBe(409);
    expect(
      (await api().as(f.admin).patch(`${labelsUrl()}/${org.id}`, { name: 'Frontend' })).statusCode,
    ).toBe(200);
  });

  it('concurrent creation of the same name: exactly one succeeds', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const name = uniqueName('Race');
    const results = await Promise.all([
      api().as(f.admin).post(labelsUrl(), { name, color: '#000000' }),
      api().as(f.member).post(labelsUrl(), { name: name.toUpperCase(), color: '#000000' }),
      api().as(f.admin).post(labelsUrl(), { name, color: '#000000', teamId: team.id }),
      api().as(f.owner).post(labelsUrl(), { name, color: '#000000', teamId: team.id }),
    ]);
    const statuses = results.map((r) => r.statusCode);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(3);
  });
});

describe('team labels and visibility', () => {
  it('labels of private teams are only visible to people who can read the team', async () => {
    const g = await createOrgFixture(t, 'LabelVisibility');
    const priv = await createTeamAs(t, g.orgId, g.admin, { visibility: 'private' });
    await addTeamMember(t, g.orgId, priv.id, g.guest.id);
    const orgLabel = await createLabel(g.admin, {}, g);
    const secret = await createLabel(g.admin, { teamId: priv.id }, g);
    const pub = await createLabel(g.member, { teamId: g.teamId }, g);

    const memberList = await api().as(g.member).get(labelsUrl(g));
    expect(ids(memberList.json())).toEqual(expect.arrayContaining([orgLabel.id, pub.id]));
    expect(ids(memberList.json())).not.toContain(secret.id);
    expect(
      (
        await api()
          .as(g.member)
          .get(`${labelsUrl(g)}/${secret.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(g.member)
          .get(`${labelsUrl(g)}?teamId=${priv.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(g.member)
          .post(labelsUrl(g), { name: 'x', color: '#000000', teamId: priv.id })
      ).statusCode,
    ).toBe(404);

    // The guest belongs to the private team only: org-wide labels plus that team's.
    const guestList = await api().as(g.guest).get(labelsUrl(g));
    expect(ids(guestList.json()).sort()).toEqual([orgLabel.id, secret.id].sort());
    const filtered = await api()
      .as(g.admin)
      .get(`${labelsUrl(g)}?teamId=${priv.id}`);
    expect(ids(filtered.json()).sort()).toEqual([orgLabel.id, secret.id].sort());
    // Guests read team labels but do not create them.
    expect(
      (await api().as(g.guest).post(labelsUrl(g), { name: 'g', color: '#000000', teamId: priv.id }))
        .statusCode,
    ).toBe(403);
  });

  it('team labels are managed by team managers; org-wide labels by owners and admins', async () => {
    const team = await createTeamAs(t, f.orgId, f.member); // f.member leads it
    const other = await createTeamAs(t, f.orgId, f.admin);
    await addTeamMember(t, f.orgId, other.id, f.member.id); // plain member there
    const leadLabel = await createLabel(f.admin, { teamId: team.id });
    const otherLabel = await createLabel(f.member, { teamId: other.id });
    const orgLabel = await createLabel(f.member);

    expect(
      (
        await api().as(f.member).patch(`${labelsUrl()}/${leadLabel.id}`, { color: '#00FF00' })
      ).json().data.color,
    ).toBe('#00ff00');
    expect(
      (await api().as(f.member).patch(`${labelsUrl()}/${otherLabel.id}`, { color: '#00ff00' }))
        .statusCode,
    ).toBe(403);
    expect((await api().as(f.member).delete(`${labelsUrl()}/${otherLabel.id}`)).statusCode).toBe(
      403,
    );
    // Creating an org-wide label does not make a member its manager.
    expect(
      (await api().as(f.member).patch(`${labelsUrl()}/${orgLabel.id}`, { name: 'Mine' }))
        .statusCode,
    ).toBe(403);
    expect(
      (await api().as(f.viewer).post(`${labelsUrl()}/${orgLabel.id}/archive`)).statusCode,
    ).toBe(403);
    expect(
      (
        await api().as(f.admin).patch(`${labelsUrl()}/${orgLabel.id}`, { description: 'Org label' })
      ).json().data.description,
    ).toBe('Org label');
    expect((await api().as(f.owner).delete(`${labelsUrl()}/${otherLabel.id}`)).statusCode).toBe(
      204,
    );
    expect((await api().as(f.member).delete(`${labelsUrl()}/${leadLabel.id}`)).statusCode).toBe(
      204,
    );
  });

  it('labels of archived teams are read-only', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const label = await createLabel(f.admin, { teamId: team.id });
    expect(
      (await api().as(f.admin).post(`/api/v1/orgs/${f.orgId}/teams/${team.id}/archive`)).statusCode,
    ).toBe(200);
    expect((await api().as(f.admin).get(`${labelsUrl()}/${label.id}`)).statusCode).toBe(200);
    expect(
      (await api().as(f.admin).patch(`${labelsUrl()}/${label.id}`, { name: 'Renamed' })).statusCode,
    ).toBe(422);
    expect((await api().as(f.admin).delete(`${labelsUrl()}/${label.id}`)).statusCode).toBe(422);
    expect(
      (
        await api()
          .as(f.admin)
          .post(labelsUrl(), { name: uniqueName(), color: '#000000', teamId: team.id })
      ).statusCode,
    ).toBe(422);
  });
});

describe('archive and delete', () => {
  it('archived labels are hidden by default and can be restored', async () => {
    const label = await createLabel(f.admin);
    const archived = await api().as(f.admin).post(`${labelsUrl()}/${label.id}/archive`);
    expect(archived.statusCode).toBe(200);
    expect(archived.json().data.archivedAt).not.toBeNull();
    expect(ids((await api().as(f.member).get(labelsUrl())).json())).not.toContain(label.id);
    expect(
      ids((await api().as(f.member).get(`${labelsUrl()}?includeArchived=true`)).json()),
    ).toContain(label.id);
    // An archived label still reserves its name.
    expect(
      (await api().as(f.admin).post(labelsUrl(), { name: label.name, color: '#000000' }))
        .statusCode,
    ).toBe(409);
    const restored = await api().as(f.admin).post(`${labelsUrl()}/${label.id}/unarchive`);
    expect(restored.json().data.archivedAt).toBeNull();
  });

  it('deleting a label removes it from issues and templates', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const keep = await createLabel(f.admin, { teamId: team.id });
    const drop = await createLabel(f.admin);
    const todo = await stateIdByName(t, team.id, 'Todo');
    const issue = await insertIssue(t, {
      orgId: f.orgId,
      teamId: team.id,
      stateId: todo,
      labelIds: [keep.id, drop.id],
    });
    const tpl = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/teams/${team.id}/templates`, {
        name: 'With labels',
        defaults: { labelIds: [drop.id, keep.id] },
      });
    expect(tpl.statusCode, tpl.body).toBe(201);
    rt.published.length = 0;
    expect((await api().as(f.admin).delete(`${labelsUrl()}/${drop.id}`)).statusCode).toBe(204);
    expect((await api().as(f.admin).get(`${labelsUrl()}/${drop.id}`)).statusCode).toBe(404);
    const links = await t.ctx.db
      .select({ labelId: schema.issueLabels.labelId })
      .from(schema.issueLabels)
      .where(eq(schema.issueLabels.issueId, issue.id));
    expect(links.map((l) => l.labelId)).toEqual([keep.id]);
    const after = await api()
      .as(f.admin)
      .get(`/api/v1/orgs/${f.orgId}/teams/${team.id}/templates/${tpl.json().data.id}`);
    expect(after.json().data.defaults.labelIds).toEqual([keep.id]);
    expect(rt.published.find((p) => p.event.type === 'label.deleted')?.event.data).toEqual({
      labelId: drop.id,
      teamId: null,
    });
  });

  it('label ids of another organization are 404', async () => {
    const g = await createOrgFixture(t, 'LabelTenant');
    const foreign = await createLabel(g.admin, {}, g);
    const foreignTeam = await createTeamAs(t, g.orgId, g.admin);
    for (const res of [
      await api().as(f.owner).get(`${labelsUrl()}/${foreign.id}`),
      await api().as(f.owner).patch(`${labelsUrl()}/${foreign.id}`, { name: 'pwned' }),
      await api().as(f.owner).post(`${labelsUrl()}/${foreign.id}/archive`),
      await api().as(f.owner).delete(`${labelsUrl()}/${foreign.id}`),
      await api().as(f.owner).get(`${labelsUrl()}?teamId=${foreignTeam.id}`),
      await api()
        .as(f.owner)
        .post(labelsUrl(), { name: uniqueName(), color: '#000000', teamId: foreignTeam.id }),
    ]) {
      expect(res.statusCode).toBe(404);
    }
    expect(ids((await api().as(f.owner).get(labelsUrl())).json())).not.toContain(foreign.id);
  });
});
