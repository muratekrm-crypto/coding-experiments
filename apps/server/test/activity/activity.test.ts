import { beforeAll, describe, expect, it } from 'vitest';
import { schema, uuidv7 } from '@nexus/db';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createDocument,
  createIssue,
  createProject,
  createSpace,
  createTeam,
  doc,
} from '../comments/support';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  [f, other] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Other Org')]);
});

const api = () => apiClient(t.app);

interface ActivityRow {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actor: { id: string; name: string } | null;
  actorType: string;
  entity: { title: string; identifier: string | null; path: string | null } | null;
}

async function act(input: {
  orgId: string;
  entityType: string;
  entityId: string;
  action?: string;
  teamId?: string | null;
  projectId?: string | null;
  actorId?: string | null;
  createdAt?: Date;
}): Promise<string> {
  const [row] = await t.ctx.db
    .insert(schema.activities)
    .values({
      organizationId: input.orgId,
      actorType: input.actorId === null ? 'system' : 'user',
      actorId: input.actorId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action ?? 'updated',
      teamId: input.teamId ?? null,
      projectId: input.projectId ?? null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    })
    .returning({ id: schema.activities.id });
  return row!.id;
}

async function feed(user: TestUser, query: string, org = f): Promise<ActivityRow[]> {
  const res = await api().as(user).get(`/api/v1/orgs/${org.orgId}/activity${query}`);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().data;
}

async function allPages(user: TestUser, base: string, limit: number): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  for (let pages = 0; pages < 50; pages++) {
    const sep = base.includes('?') ? '&' : '?';
    const url: string = `/api/v1/orgs/${f.orgId}/activity${base}${sep}limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
    const res = await api().as(user).get(url);
    expect(res.statusCode).toBe(200);
    ids.push(...res.json().data.map((a: ActivityRow) => a.id));
    cursor = res.json().pageInfo.nextCursor;
    if (!cursor) break;
  }
  return ids;
}

describe('entity feed', () => {
  it('issue history includes comments with actor summaries, newest first', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    await act({
      orgId: f.orgId,
      entityType: 'issue',
      entityId: issue.id,
      action: 'created',
      teamId: f.teamId,
      actorId: f.owner.id,
      createdAt: new Date(Date.now() - 60_000),
    });
    const res = await api()
      .as(f.member)
      .post(`/api/v1/orgs/${f.orgId}/issues/${issue.id}/comments`, { body: doc('hi') });
    expect(res.statusCode).toBe(201);

    const rows = await feed(f.viewer, `?entityType=issue&entityId=${issue.id}`);
    expect(rows.map((r) => r.action)).toEqual(['commented', 'created']);
    expect(rows[0]).toMatchObject({
      entityType: 'issue',
      entityId: issue.id,
      actorType: 'user',
      actor: { id: f.member.id, name: f.member.name },
      changes: { comment: { from: null, to: res.json().data.id } },
    });
    expect(rows[1]!.actor).toMatchObject({ id: f.owner.id });
    // Display data for linking the entry (batched, org-scoped).
    for (const row of rows)
      expect(row.entity).toEqual({
        title: `Issue ${issue.identifier.split('-')[1]}`,
        identifier: issue.identifier,
        path: `/issue/${issue.identifier}`,
      });
  });

  it('authorizes through the entity loaders (404 when not visible)', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const q = `?entityType=issue&entityId=${issue.id}`;
    expect((await api().as(f.guest).get(`/api/v1/orgs/${f.orgId}/activity${q}`)).statusCode).toBe(
      404,
    );
    expect(
      (await api().as(f.outsider).get(`/api/v1/orgs/${f.orgId}/activity${q}`)).statusCode,
    ).toBe(404);
    // Another org's issue through my org, and my issue through theirs.
    const foreign = await createIssue(t, other.orgId, other.teamId);
    expect(
      (
        await api()
          .as(f.owner)
          .get(`/api/v1/orgs/${f.orgId}/activity?entityType=issue&entityId=${foreign.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (await api().as(other.owner).get(`/api/v1/orgs/${other.orgId}/activity${q}`)).statusCode,
    ).toBe(404);
    // An issue id passed as a document id.
    expect(
      (
        await api()
          .as(f.owner)
          .get(`/api/v1/orgs/${f.orgId}/activity?entityType=document&entityId=${issue.id}`)
      ).statusCode,
    ).toBe(404);

    const space = await createSpace(t, f.orgId, { visibility: 'private' });
    const secret = await createDocument(t, f.orgId, space.id);
    const dq = `?entityType=document&entityId=${secret.id}`;
    expect((await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/activity${dq}`)).statusCode).toBe(
      404,
    );
    expect((await api().as(f.admin).get(`/api/v1/orgs/${f.orgId}/activity${dq}`)).statusCode).toBe(
      200,
    );
  });

  it('validates the query', async () => {
    for (const q of [
      '',
      '?entityType=issue',
      '?entityType=team&entityId=' + f.teamId,
      '?entityType=issue&entityId=ENG-1',
      `?entityType=issue&entityId=${f.teamId}&limit=0`,
    ])
      expect(
        (await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/activity${q}`)).statusCode,
        q,
      ).toBe(400);
  });

  it('paginates without gaps or duplicates even for identical timestamps', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const at = new Date();
    const inserted: string[] = [];
    for (let n = 0; n < 7; n++)
      inserted.push(
        await act({
          orgId: f.orgId,
          entityType: 'issue',
          entityId: issue.id,
          teamId: f.teamId,
          createdAt: at,
          actorId: f.owner.id,
        }),
      );
    const ids = await allPages(f.member, `?entityType=issue&entityId=${issue.id}`, 3);
    expect(ids).toEqual([...inserted].sort().reverse());
  });

  it('project feed aggregates only what the caller can read', async () => {
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const privateSpace = await createSpace(t, f.orgId, { visibility: 'private' });
    const project = await createProject(t, f.orgId, { teamIds: [f.teamId, privateTeam.id] });
    const publicIssue = await createIssue(t, f.orgId, f.teamId, { projectId: project.id });
    const privateIssue = await createIssue(t, f.orgId, privateTeam.id, { projectId: project.id });
    const publicDoc = await createDocument(t, f.orgId, f.spaceId, { projectId: project.id });
    const privateDoc = await createDocument(t, f.orgId, privateSpace.id, { projectId: project.id });
    const ids = {
      own: await act({
        orgId: f.orgId,
        entityType: 'project',
        entityId: project.id,
        action: 'created',
      }),
      milestone: await act({
        orgId: f.orgId,
        entityType: 'milestone',
        entityId: uuidv7(),
        projectId: project.id,
      }),
      publicIssue: await act({
        orgId: f.orgId,
        entityType: 'issue',
        entityId: publicIssue.id,
        teamId: f.teamId,
        projectId: project.id,
      }),
      privateIssue: await act({
        orgId: f.orgId,
        entityType: 'issue',
        entityId: privateIssue.id,
        teamId: privateTeam.id,
        projectId: project.id,
      }),
      publicDoc: await act({
        orgId: f.orgId,
        entityType: 'document',
        entityId: publicDoc.id,
        projectId: project.id,
      }),
      privateDoc: await act({
        orgId: f.orgId,
        entityType: 'document',
        entityId: privateDoc.id,
        projectId: project.id,
      }),
      unknown: await act({
        orgId: f.orgId,
        entityType: 'comment',
        entityId: uuidv7(),
        projectId: project.id,
      }),
    };
    const q = `?entityType=project&entityId=${project.id}&limit=100`;
    const asMember = new Set((await feed(f.member, q)).map((r) => r.id));
    expect(asMember).toEqual(new Set([ids.own, ids.milestone, ids.publicIssue, ids.publicDoc]));
    const asAdmin = new Set((await feed(f.admin, q)).map((r) => r.id));
    expect(asAdmin).toEqual(
      new Set([
        ids.own,
        ids.milestone,
        ids.publicIssue,
        ids.privateIssue,
        ids.publicDoc,
        ids.privateDoc,
      ]),
    );
    const hidden = await createProject(t, f.orgId, { teamIds: [privateTeam.id] });
    expect(
      (
        await api()
          .as(f.member)
          .get(`/api/v1/orgs/${f.orgId}/activity?entityType=project&entityId=${hidden.id}`)
      ).statusCode,
    ).toBe(404);
  });
});

describe('recent feed', () => {
  it('is restricted to readable teams, projects and spaces per role', async () => {
    const g = await createOrgFixture(t, 'Feed Org');
    const guestTeam = await createTeam(t, g.orgId, {
      visibility: 'private',
      members: [{ userId: g.guest.id }],
    });
    const privateSpace = await createSpace(t, g.orgId, { visibility: 'private' });
    const teamless = await createProject(t, g.orgId);
    const guestProject = await createProject(t, g.orgId, { teamIds: [guestTeam.id] });
    const publicIssue = await createIssue(t, g.orgId, g.teamId);
    const guestIssue = await createIssue(t, g.orgId, guestTeam.id);
    const publicDoc = await createDocument(t, g.orgId, g.spaceId);
    const privateDoc = await createDocument(t, g.orgId, privateSpace.id);
    const a = {
      publicIssue: await act({
        orgId: g.orgId,
        entityType: 'issue',
        entityId: publicIssue.id,
        teamId: g.teamId,
        actorId: g.member.id,
      }),
      guestIssue: await act({
        orgId: g.orgId,
        entityType: 'issue',
        entityId: guestIssue.id,
        teamId: guestTeam.id,
      }),
      guestTeam: await act({
        orgId: g.orgId,
        entityType: 'team',
        entityId: guestTeam.id,
        teamId: guestTeam.id,
      }),
      teamless: await act({
        orgId: g.orgId,
        entityType: 'project',
        entityId: teamless.id,
        projectId: teamless.id,
      }),
      guestProject: await act({ orgId: g.orgId, entityType: 'project', entityId: guestProject.id }),
      publicDoc: await act({
        orgId: g.orgId,
        entityType: 'document',
        entityId: publicDoc.id,
        actorId: null,
      }),
      privateDoc: await act({ orgId: g.orgId, entityType: 'document', entityId: privateDoc.id }),
      unknown: await act({ orgId: g.orgId, entityType: 'comment', entityId: uuidv7() }),
    };
    // Activity of another tenant never shows up.
    await act({
      orgId: other.orgId,
      entityType: 'issue',
      entityId: uuidv7(),
      teamId: other.teamId,
    });

    const visible = async (user: TestUser) =>
      new Set((await feed(user, '/recent?limit=100', g)).map((r) => r.id));
    expect(await visible(g.member)).toEqual(new Set([a.publicIssue, a.teamless, a.publicDoc]));
    expect(await visible(g.viewer)).toEqual(new Set([a.publicIssue, a.teamless, a.publicDoc]));
    expect(await visible(g.guest)).toEqual(new Set([a.guestIssue, a.guestTeam, a.guestProject]));
    const all = new Set(Object.values(a).filter((id) => id !== a.unknown));
    expect(await visible(g.admin)).toEqual(all);
    expect(await visible(g.owner)).toEqual(all);
    expect(
      (await api().as(g.outsider).get(`/api/v1/orgs/${g.orgId}/activity/recent`)).statusCode,
    ).toBe(404);

    const rows = await feed(g.member, '/recent?limit=100', g);
    expect(rows.find((r) => r.id === a.publicDoc)).toMatchObject({
      actorType: 'system',
      actor: null,
    });
    expect(rows.find((r) => r.id === a.publicIssue)?.actor).toMatchObject({ id: g.member.id });
  });

  it('paginates newest first with stable cursors', async () => {
    const g = await createOrgFixture(t, 'Paging Org');
    const issue = await createIssue(t, g.orgId, g.teamId);
    const base = Date.now() - 10_000;
    const ids: string[] = [];
    for (let n = 0; n < 5; n++)
      ids.push(
        await act({
          orgId: g.orgId,
          entityType: 'issue',
          entityId: issue.id,
          teamId: g.teamId,
          createdAt: new Date(base + n * 1000),
        }),
      );
    const seen: string[] = [];
    let cursor: string | null = null;
    for (let pages = 0; pages < 10; pages++) {
      const res = await api()
        .as(g.member)
        .get(
          `/api/v1/orgs/${g.orgId}/activity/recent?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
        );
      seen.push(...res.json().data.map((r: ActivityRow) => r.id));
      cursor = res.json().pageInfo.nextCursor;
      if (!cursor) break;
    }
    expect(seen).toEqual([...ids].reverse());
    expect(
      (await api().as(g.member).get(`/api/v1/orgs/${g.orgId}/activity/recent?cursor=garbage`))
        .statusCode,
    ).toBe(200);
  });
});
