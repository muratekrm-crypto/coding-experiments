import { eq, inArray } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { teamsContract } from '@nexus/shared/contracts';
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
  f = await createOrgFixture(t, 'CustomFields');
});

const api = () => apiClient(t.app);
const fieldsUrl = (org: OrgFixture = f) => `/api/v1/orgs/${org.orgId}/custom-fields`;
let seq = 0;
const uniqueName = (prefix = 'Field') => `${prefix} ${++seq}`;

async function createField(
  user: { accessToken: string },
  body: Record<string, unknown> = {},
  org: OrgFixture = f,
): Promise<teamsContract.CustomField> {
  const res = await api()
    .as(user)
    .post(fieldsUrl(org), { name: uniqueName(), type: 'text', ...body });
  expect(res.statusCode, res.body).toBe(201);
  return teamsContract.customFieldSchema.parse(res.json().data);
}

const ids = (body: { data: Array<{ id: string }> }) => body.data.map((x) => x.id);

describe('custom field definitions', () => {
  it('owners and admins define org-wide fields; other roles cannot', async () => {
    const field = await createField(f.admin, { name: 'Customer', type: 'text' });
    expect(field).toMatchObject({ name: 'Customer', type: 'text', teamId: null, options: [] });
    const next = await createField(f.owner, { type: 'number' });
    expect(next.position).toBe(field.position + 1);
    for (const user of [f.member, f.guest, f.viewer]) {
      const res = await api().as(user).post(fieldsUrl(), { name: uniqueName(), type: 'date' });
      expect(res.statusCode).toBe(403);
    }
    const res = await api().as(f.outsider).post(fieldsUrl(), { name: uniqueName(), type: 'date' });
    expect(res.statusCode).toBe(404);
    for (const user of [f.member, f.guest, f.viewer]) {
      const got = await api().as(user).get(`${fieldsUrl()}/${field.id}`);
      expect(got.statusCode).toBe(200);
    }
  });

  it('validates types and select options', async () => {
    for (const body of [
      { name: 'x', type: 'formula' },
      { name: 'x', type: 'select' },
      { name: 'x', type: 'select', options: [] },
      { name: 'x', type: 'text', options: [{ name: 'a' }] },
      { name: 'x', type: 'select', options: [{ name: 'A' }, { name: 'a' }] },
      { name: 'x', type: 'select', options: [{ name: 'A', color: 'red' }] },
      { name: '', type: 'text' },
      { name: 'x', type: 'text', organizationId: f.orgId },
    ]) {
      const res = await api().as(f.admin).post(fieldsUrl(), body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
    const withIds = await api()
      .as(f.admin)
      .post(fieldsUrl(), {
        name: 'x',
        type: 'select',
        options: [{ id: '0190a8b4-0000-7000-8000-000000000000', name: 'A' }],
      });
    expect(withIds.statusCode).toBe(422);
    // The type is immutable.
    const field = await createField(f.admin);
    expect(
      (await api().as(f.admin).patch(`${fieldsUrl()}/${field.id}`, { type: 'number' })).statusCode,
    ).toBe(400);
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${fieldsUrl()}/${field.id}`, { options: [{ name: 'a' }] })
      ).statusCode,
    ).toBe(422);
  });

  it('names are unique per scope; team fields may not shadow org-wide fields', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const other = await createTeamAs(t, f.orgId, f.admin);
    await createField(f.admin, { name: 'Severity' });
    expect(
      (await api().as(f.admin).post(fieldsUrl(), { name: 'severity', type: 'text' })).statusCode,
    ).toBe(409);
    expect(
      (
        await api()
          .as(f.admin)
          .post(fieldsUrl(), { name: 'SEVERITY', type: 'text', teamId: team.id })
      ).statusCode,
    ).toBe(409);
    await createField(f.admin, { name: 'Sprint goal', teamId: team.id });
    await createField(f.admin, { name: 'Sprint goal', teamId: other.id });
  });

  it('team managers define team fields; visibility follows the team', async () => {
    const g = await createOrgFixture(t, 'FieldVisibility');
    const team = await createTeamAs(t, g.orgId, g.member, { visibility: 'private' }); // member leads
    await addTeamMember(t, g.orgId, team.id, g.viewer.id);
    const field = await createField(g.member, { teamId: team.id, type: 'checkbox' }, g);
    const orgField = await createField(g.admin, {}, g);
    expect(
      (await api().as(g.viewer).post(fieldsUrl(g), { name: 'v', type: 'text', teamId: team.id }))
        .statusCode,
    ).toBe(403);
    expect(
      (await api().as(g.guest).post(fieldsUrl(g), { name: 'v', type: 'text', teamId: team.id }))
        .statusCode,
    ).toBe(404);

    const viewerList = await api().as(g.viewer).get(fieldsUrl(g));
    expect(ids(viewerList.json()).sort()).toEqual([field.id, orgField.id].sort());
    const guestList = await api().as(g.guest).get(fieldsUrl(g));
    expect(ids(guestList.json())).toEqual([orgField.id]);
    expect(
      (
        await api()
          .as(g.guest)
          .get(`${fieldsUrl(g)}/${field.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(g.guest)
          .get(`${fieldsUrl(g)}?teamId=${team.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(g.admin)
          .get(`${fieldsUrl(g)}?teamId=${team.id}`)
      ).statusCode,
    ).toBe(200);

    // Plain team members and other teams' leads cannot edit it; the lead can.
    expect(
      (
        await api()
          .as(g.viewer)
          .patch(`${fieldsUrl(g)}/${field.id}`, { name: 'x' })
      ).statusCode,
    ).toBe(403);
    const renamed = await api()
      .as(g.member)
      .patch(`${fieldsUrl(g)}/${field.id}`, { name: 'Done?' });
    expect(renamed.json().data.name).toBe('Done?');
    expect(
      rt.published.some(
        (p) => p.event.type === 'custom_field.updated' && p.rooms.includes(`team:${team.id}`),
      ),
    ).toBe(true);
  });

  it('editing select options keeps ids and clears values of removed options', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const field = await createField(f.admin, {
      type: 'select',
      options: [{ name: 'Low' }, { name: 'High', color: '#FF0000' }],
    });
    const [low, high] = field.options;
    expect(high!.color).toBe('#ff0000');
    const todo = await stateIdByName(t, team.id, 'Todo');
    const lowIssue = await insertIssue(t, {
      orgId: f.orgId,
      teamId: team.id,
      stateId: todo,
      customFields: { [field.id]: low!.id, other: 'kept' },
    });
    const highIssue = await insertIssue(t, {
      orgId: f.orgId,
      teamId: team.id,
      stateId: todo,
      customFields: { [field.id]: high!.id },
    });

    const res = await api()
      .as(f.admin)
      .patch(`${fieldsUrl()}/${field.id}`, {
        options: [{ id: low!.id, name: 'Minor' }, { name: 'Critical' }],
      });
    expect(res.statusCode, res.body).toBe(200);
    const updated = teamsContract.customFieldSchema.parse(res.json().data);
    expect(updated.options.map((o) => o.name)).toEqual(['Minor', 'Critical']);
    expect(updated.options[0]!.id).toBe(low!.id);
    expect(updated.options[1]!.id).not.toBe(high!.id);

    const rows = await t.ctx.db
      .select({ id: schema.issues.id, customFields: schema.issues.customFields })
      .from(schema.issues)
      .where(inArray(schema.issues.id, [lowIssue.id, highIssue.id]));
    const byId = new Map(rows.map((r) => [r.id, r.customFields]));
    expect(byId.get(lowIssue.id)).toEqual({ [field.id]: low!.id, other: 'kept' });
    expect(byId.get(highIssue.id)).toEqual({});

    const unknown = await api()
      .as(f.admin)
      .patch(`${fieldsUrl()}/${field.id}`, { options: [{ id: high!.id, name: 'Back' }] });
    expect(unknown.statusCode).toBe(422);
    const empty = await api().as(f.admin).patch(`${fieldsUrl()}/${field.id}`, { options: [] });
    expect(empty.statusCode).toBe(422);
  });

  it('deleting a field removes it and every stored value', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    const field = await createField(f.admin, { teamId: team.id });
    const todo = await stateIdByName(t, team.id, 'Todo');
    const issue = await insertIssue(t, {
      orgId: f.orgId,
      teamId: team.id,
      stateId: todo,
      customFields: { [field.id]: 'ACME', keep: 1 },
    });
    expect((await api().as(f.member).delete(`${fieldsUrl()}/${field.id}`)).statusCode).toBe(403);
    expect((await api().as(f.admin).delete(`${fieldsUrl()}/${field.id}`)).statusCode).toBe(204);
    expect((await api().as(f.admin).get(`${fieldsUrl()}/${field.id}`)).statusCode).toBe(404);
    const [row] = await t.ctx.db
      .select({ customFields: schema.issues.customFields })
      .from(schema.issues)
      .where(eq(schema.issues.id, issue.id));
    expect(row!.customFields).toEqual({ keep: 1 });
  });

  it('field and team ids of another organization are 404', async () => {
    const g = await createOrgFixture(t, 'FieldTenant');
    const foreign = await createField(g.admin, {}, g);
    for (const res of [
      await api().as(f.owner).get(`${fieldsUrl()}/${foreign.id}`),
      await api().as(f.owner).patch(`${fieldsUrl()}/${foreign.id}`, { name: 'pwned' }),
      await api().as(f.owner).delete(`${fieldsUrl()}/${foreign.id}`),
      await api().as(f.owner).get(`${fieldsUrl()}?teamId=${g.teamId}`),
      await api().as(f.owner).post(fieldsUrl(), { name: 'x', type: 'text', teamId: g.teamId }),
    ]) {
      expect(res.statusCode).toBe(404);
    }
    expect(ids((await api().as(f.owner).get(fieldsUrl())).json())).not.toContain(foreign.id);
  });
});
