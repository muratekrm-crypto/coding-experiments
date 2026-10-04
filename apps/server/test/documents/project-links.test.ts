import { beforeAll, describe, expect, it } from 'vitest';
import { documentsContract } from '@nexus/shared/contracts';
import { pageOf } from '@nexus/shared/contracts';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createProject, createTeam } from '../projects/helpers';
import { createPage, createSpace, orgPath } from './helpers';

/** Pages linked to projects: create/update with projectId and the project's document list. */

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
let projectId: string;
const owner = () => apiClient(t.app).as(f.owner);
const listUrl = (id: string, qs = '') => `${orgPath(f)}/projects/${id}/documents${qs}`;
const listSchema = pageOf(documentsContract.documentSummarySchema);

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Project Docs Org');
  other = await createOrgFixture(t, 'Other Project Docs Org');
  projectId = await createProject(t, f.orgId, f.owner, { teamIds: [f.teamId] });
}, 60_000);

describe('project documents', () => {
  it('links pages on create and update, lists them newest first, and unlinks with null', async () => {
    const a = await createPage(owner(), f, f.spaceId, { title: 'Spec', projectId });
    const b = await createPage(owner(), f, f.spaceId, { title: 'Notes' });
    const linked = await owner().patch(`${orgPath(f)}/documents/${b.id}`, { projectId });
    expect(linked.statusCode).toBe(200);
    expect(linked.json().data.projectId).toBe(projectId);

    const res = await owner().get(listUrl(projectId));
    expect(res.statusCode).toBe(200);
    const page = listSchema.parse(res.json());
    expect(page.data.map((d) => d.id)).toEqual([b.id, a.id]); // b was updated last

    // Keyset pagination is stable.
    const first = listSchema.parse((await owner().get(listUrl(projectId, '?limit=1'))).json());
    expect(first.data.map((d) => d.id)).toEqual([b.id]);
    expect(first.pageInfo.hasMore).toBe(true);
    const second = listSchema.parse(
      (
        await owner().get(
          listUrl(projectId, `?limit=1&cursor=${encodeURIComponent(first.pageInfo.nextCursor!)}`),
        )
      ).json(),
    );
    expect(second.data.map((d) => d.id)).toEqual([a.id]);
    expect(second.pageInfo.hasMore).toBe(false);

    expect(
      (await owner().patch(`${orgPath(f)}/documents/${a.id}`, { projectId: null })).json().data
        .projectId,
    ).toBeNull();
    expect(
      listSchema.parse((await owner().get(listUrl(projectId))).json()).data.map((d) => d.id),
    ).toEqual([b.id]);

    // The project's activity feed shows the link.
    const feed = await owner().get(
      `${orgPath(f)}/activity?entityType=project&entityId=${projectId}&limit=50`,
    );
    expect(feed.statusCode).toBe(200);
    expect(
      (feed.json().data as Array<{ entityId: string; changes: Record<string, unknown> }>).some(
        (e) => e.entityId === b.id && 'projectId' in e.changes,
      ),
    ).toBe(true);
  });

  it('hides archived pages and pages in spaces the caller cannot read', async () => {
    const privateSpace = await createSpace(owner(), f, {
      name: 'Leadership',
      visibility: 'private',
    });
    const secret = await createPage(owner(), f, privateSpace.id, { title: 'Secret', projectId });
    const archived = await createPage(owner(), f, f.spaceId, { title: 'Old', projectId });
    expect(
      (await owner().post(`${orgPath(f)}/documents/${archived.id}/archive`, {})).statusCode,
    ).toBeLessThan(300);

    const asOwner = listSchema.parse((await owner().get(listUrl(projectId))).json());
    expect(asOwner.data.map((d) => d.id)).toContain(secret.id);
    expect(asOwner.data.map((d) => d.id)).not.toContain(archived.id);

    const asMember = await apiClient(t.app).as(f.member).get(listUrl(projectId));
    expect(asMember.statusCode).toBe(200);
    expect(listSchema.parse(asMember.json()).data.map((d) => d.id)).not.toContain(secret.id);
  });

  it('refuses projects the caller cannot see, from another organization, and invalid ids', async () => {
    const hiddenTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const hiddenProject = await createProject(t, f.orgId, f.owner, { teamIds: [hiddenTeam] });
    const page = await createPage(apiClient(t.app).as(f.member), f, f.spaceId, { title: 'Mine' });
    const member = apiClient(t.app).as(f.member);

    // Concealed: a private team's project does not exist for a non-member.
    expect((await member.get(listUrl(hiddenProject))).statusCode).toBe(404);
    expect(
      (await member.patch(`${orgPath(f)}/documents/${page.id}`, { projectId: hiddenProject }))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await member.post(`${orgPath(f)}/spaces/${f.spaceId}/documents`, {
          projectId: hiddenProject,
        })
      ).statusCode,
    ).toBe(404);

    // Another tenant's project id.
    const foreign = await createProject(t, other.orgId, other.owner, { teamIds: [other.teamId] });
    expect(
      (await owner().patch(`${orgPath(f)}/documents/${page.id}`, { projectId: foreign }))
        .statusCode,
    ).toBe(404);
    expect((await owner().get(listUrl(foreign))).statusCode).toBe(404);

    // Validation.
    expect(
      (await owner().patch(`${orgPath(f)}/documents/${page.id}`, { projectId: 'nope' })).statusCode,
    ).toBe(400);
    expect((await owner().get(listUrl(projectId, '?limit=500'))).statusCode).toBe(400);
  });

  it('a viewer can list but not link', async () => {
    const page = await createPage(owner(), f, f.spaceId, { title: 'Viewer target' });
    const viewer = apiClient(t.app).as(f.viewer);
    expect((await viewer.get(listUrl(projectId))).statusCode).toBe(200);
    expect(
      (await viewer.patch(`${orgPath(f)}/documents/${page.id}`, { projectId })).statusCode,
    ).toBe(403);
  });
});
