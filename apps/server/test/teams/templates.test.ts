import { beforeAll, describe, expect, it } from 'vitest';
import { teamsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createTeamAs, stateIdByName } from './helpers';

let t: TestApp;
let f: OrgFixture;
let rt: RecordingRealtimePublisher;
beforeAll(async () => {
  rt = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime: rt } });
  f = await createOrgFixture(t, 'Templates');
});

const api = () => apiClient(t.app);
const templatesUrl = (teamId: string, org: OrgFixture = f) =>
  `/api/v1/orgs/${org.orgId}/teams/${teamId}/templates`;

const description = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Steps to reproduce' }] }],
};

async function createTemplate(
  user: { accessToken: string },
  teamId: string,
  body: Record<string, unknown> = {},
): Promise<teamsContract.IssueTemplate> {
  const res = await api()
    .as(user)
    .post(templatesUrl(teamId), { name: 'Bug report', ...body });
  expect(res.statusCode, res.body).toBe(201);
  return teamsContract.issueTemplateSchema.parse(res.json().data);
}

async function insertProject(orgId: string, name: string): Promise<string> {
  const [p] = await t.ctx.db
    .insert(schema.projects)
    .values({ organizationId: orgId, name })
    .returning({ id: schema.projects.id });
  return p!.id;
}

describe('issue templates', () => {
  it('creates a template with validated defaults and publishes to the team room', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    await addTeamMember(t, f.orgId, team.id, f.member.id);
    const todo = await stateIdByName(t, team.id, 'Todo');
    const label = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/labels`, {
        name: `tpl-${team.key}`,
        color: '#00aa00',
        teamId: team.id,
      });
    const labelId = label.json().data.id as string;
    const projectId = await insertProject(f.orgId, `Project ${team.key}`);
    rt.published.length = 0;
    const tpl = await createTemplate(f.member, team.id, {
      title: '[Bug] ',
      description,
      defaults: {
        priority: 2,
        stateId: todo,
        labelIds: [labelId, labelId],
        assigneeId: f.guest.id,
        projectId,
        estimate: 3,
      },
    });
    expect(tpl).toMatchObject({
      teamId: team.id,
      name: 'Bug report',
      title: '[Bug]',
      description,
      createdById: f.member.id,
      defaults: { priority: 2, stateId: todo, labelIds: [labelId], assigneeId: f.guest.id },
    });
    expect(rt.published.find((p) => p.event.type === 'template.created')?.rooms).toEqual([
      `team:${team.id}`,
    ]);
    const list = await api().as(f.member).get(templatesUrl(team.id));
    expect(list.json().data.map((x: { id: string }) => x.id)).toEqual([tpl.id]);
    expect(
      (
        await api()
          .as(f.member)
          .get(`${templatesUrl(team.id)}/${tpl.id}`)
      ).statusCode,
    ).toBe(200);
  });

  it('validates the body', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    for (const body of [
      { name: '' },
      { name: 'x', defaults: { priority: 7 } },
      { name: 'x', defaults: { unknown: true } },
      { name: 'x', defaults: { labelIds: ['nope'] } },
      { name: 'x', description: '<b>html</b>' },
      { name: 'x', teamId: f.teamId },
    ]) {
      const res = await api().as(f.admin).post(templatesUrl(team.id), body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it('rejects default ids from other teams, private teams or other organizations', async () => {
    const team = await createTeamAs(t, f.orgId, f.member);
    const g = await createOrgFixture(t, 'TemplateTenant');
    const otherState = await stateIdByName(t, f.teamId, 'Todo');
    const priv = await createTeamAs(t, f.orgId, f.admin, { visibility: 'private' });
    const privLabel = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/labels`, {
        name: `priv-${priv.key}`,
        color: '#000000',
        teamId: priv.id,
      });
    const foreignLabel = await api()
      .as(g.admin)
      .post(`/api/v1/orgs/${g.orgId}/labels`, { name: 'foreign', color: '#000000' });
    const foreignProject = await insertProject(g.orgId, 'Foreign');
    for (const defaults of [
      { stateId: otherState },
      { labelIds: [privLabel.json().data.id] },
      { labelIds: [foreignLabel.json().data.id] },
      { assigneeId: g.member.id },
      { assigneeId: f.outsider.id },
      { projectId: foreignProject },
    ]) {
      const res = await api().as(f.member).post(templatesUrl(team.id), { name: 'Bad', defaults });
      expect(res.statusCode, JSON.stringify(defaults)).toBe(404);
    }
  });

  it('creators and team managers edit templates; viewers and guests only read them', async () => {
    const team = await createTeamAs(t, f.orgId, f.admin);
    await addTeamMember(t, f.orgId, team.id, f.member.id);
    await addTeamMember(t, f.orgId, team.id, f.guest.id);
    await addTeamMember(t, f.orgId, team.id, f.viewer.id);
    const own = await createTemplate(f.member, team.id, { name: 'Mine' });
    const lead = await createTemplate(f.admin, team.id, { name: 'Lead' });

    for (const user of [f.guest, f.viewer]) {
      expect((await api().as(user).get(templatesUrl(team.id))).statusCode).toBe(200);
      expect((await api().as(user).post(templatesUrl(team.id), { name: 'No' })).statusCode).toBe(
        403,
      );
      expect(
        (
          await api()
            .as(user)
            .patch(`${templatesUrl(team.id)}/${own.id}`, { name: 'No' })
        ).statusCode,
      ).toBe(403);
    }
    const renamed = await api()
      .as(f.member)
      .patch(`${templatesUrl(team.id)}/${own.id}`, { name: 'Renamed', description: null });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json().data).toMatchObject({ name: 'Renamed', description: null });
    expect(
      (
        await api()
          .as(f.member)
          .patch(`${templatesUrl(team.id)}/${lead.id}`, { name: 'x' })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(f.member)
          .delete(`${templatesUrl(team.id)}/${lead.id}`)
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(f.admin)
          .delete(`${templatesUrl(team.id)}/${own.id}`)
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await api()
          .as(f.member)
          .get(`${templatesUrl(team.id)}/${own.id}`)
      ).statusCode,
    ).toBe(404);
  });

  it('templates of private teams are concealed; archived teams are read-only', async () => {
    const priv = await createTeamAs(t, f.orgId, f.admin, { visibility: 'private' });
    const tpl = await createTemplate(f.admin, priv.id);
    for (const res of [
      await api().as(f.member).get(templatesUrl(priv.id)),
      await api()
        .as(f.member)
        .get(`${templatesUrl(priv.id)}/${tpl.id}`),
      await api().as(f.member).post(templatesUrl(priv.id), { name: 'x' }),
      await api()
        .as(f.member)
        .delete(`${templatesUrl(priv.id)}/${tpl.id}`),
    ]) {
      expect(res.statusCode).toBe(404);
    }
    expect(
      (await api().as(f.admin).post(`/api/v1/orgs/${f.orgId}/teams/${priv.id}/archive`)).statusCode,
    ).toBe(200);
    expect(
      (
        await api()
          .as(f.admin)
          .get(`${templatesUrl(priv.id)}/${tpl.id}`)
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${templatesUrl(priv.id)}/${tpl.id}`, { name: 'x' })
      ).statusCode,
    ).toBe(422);
    expect((await api().as(f.admin).post(templatesUrl(priv.id), { name: 'x' })).statusCode).toBe(
      422,
    );
  });

  it('a template is only reachable through its own team and organization', async () => {
    const a = await createTeamAs(t, f.orgId, f.admin);
    const b = await createTeamAs(t, f.orgId, f.admin);
    const tpl = await createTemplate(f.admin, a.id);
    expect(
      (
        await api()
          .as(f.admin)
          .get(`${templatesUrl(b.id)}/${tpl.id}`)
      ).statusCode,
    ).toBe(404);
    const g = await createOrgFixture(t, 'TemplateTenant2');
    expect(
      (
        await api()
          .as(g.owner)
          .get(`${templatesUrl(g.teamId, g)}/${tpl.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .patch(`${templatesUrl(g.teamId)}/${tpl.id}`, { name: 'x' })
      ).statusCode,
    ).toBe(404);
  });
});
