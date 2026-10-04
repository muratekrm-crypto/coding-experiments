import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createProject, doc, eventsFor, projectUrl } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
const rt = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime: rt } });
  [f, other] = await Promise.all([
    createOrgFixture(t, 'Updates'),
    createOrgFixture(t, 'Updates Other'),
  ]);
});

const api = () => apiClient(t.app);
type ProjectUpdate = projectsContract.ProjectUpdate;

async function newProject(body: Record<string, unknown> = {}) {
  const id = await createProject(t, f.orgId, f.admin, {
    teamIds: [f.teamId],
    leadId: f.member.id,
    memberIds: [f.viewer.id],
    ...body,
  });
  return { id, url: `${projectUrl(f.orgId, id)}/updates` };
}

const healthOf = async (id: string) =>
  (await api().as(f.admin).get(projectUrl(f.orgId, id))).json().data.health as string | null;

describe('project updates', () => {
  it('posting sets the project health and emits project.update_posted with lead and members', async () => {
    const { id, url } = await newProject();
    const res = await api()
      .as(f.member)
      .post(url, { health: 'at_risk', body: doc('Blocked on review') });
    expect(res.statusCode).toBe(201);
    const update = projectsContract.projectUpdateSchema.parse(res.json().data);
    expect(update).toMatchObject({
      projectId: id,
      health: 'at_risk',
      author: { id: f.member.id },
      edited: false,
    });
    expect(update.body).toEqual(doc('Blocked on review'));
    expect(await healthOf(id)).toBe('at_risk');

    const [ev] = await eventsFor(t, 'project.update_posted', id);
    const payload = ev!.payload as {
      project: { leadId: string; memberIds: string[] };
      update: { id: string; health: string; excerpt: string; authorId: string };
    };
    expect(payload.project.leadId).toBe(f.member.id);
    expect(payload.project.memberIds.sort()).toEqual([f.admin.id, f.member.id, f.viewer.id].sort());
    expect(payload.update).toEqual({
      id: update.id,
      health: 'at_risk',
      excerpt: 'Blocked on review',
      authorId: f.member.id,
    });
    const [changed] = await eventsFor(t, 'project.updated', id);
    expect(changed!.payload).toMatchObject({ changedFields: ['health'] });
    const activity = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(eq(schema.activities.entityId, id));
    expect(activity.find((a) => a.action === 'update_posted')!.changes).toEqual({
      health: { from: null, to: 'at_risk' },
    });
    expect(
      rt.published.some(
        (e) => e.event.type === 'project_update.created' && e.rooms.includes(`project:${id}`),
      ),
    ).toBe(true);
  });

  it('lists newest first with keyset pagination, hiding deleted updates', async () => {
    const { url } = await newProject();
    const posted: string[] = [];
    for (const [i, health] of (
      ['on_track', 'at_risk', 'off_track', 'on_track'] as const
    ).entries()) {
      const res = await api()
        .as(f.member)
        .post(url, { health, body: doc(`Update ${i}`) });
      posted.push(res.json().data.id);
    }
    await api().as(f.member).delete(`${url}/${posted[1]}`);
    const p1 = await api().as(f.viewer).get(`${url}?limit=2`);
    expect(p1.statusCode).toBe(200);
    expect(p1.json().pageInfo.hasMore).toBe(true);
    const p2 = await api()
      .as(f.viewer)
      .get(`${url}?limit=2&cursor=${encodeURIComponent(p1.json().pageInfo.nextCursor)}`);
    expect(p2.json().pageInfo).toEqual({ hasMore: false, nextCursor: null });
    const ids = [...p1.json().data, ...p2.json().data].map((u: ProjectUpdate) => u.id);
    expect(ids).toEqual([posted[3], posted[2], posted[0]]);
  });

  it('only the author edits; health follows the newest live update', async () => {
    const { id, url } = await newProject();
    const first = (
      await api()
        .as(f.member)
        .post(url, { health: 'on_track', body: doc('One') })
    ).json().data as ProjectUpdate;
    const second = (
      await api()
        .as(f.admin)
        .post(url, { health: 'off_track', body: doc('Two') })
    ).json().data as ProjectUpdate;
    expect(await healthOf(id)).toBe('off_track');

    // Editing an older update does not change the health derived from the newest one.
    const e1 = await api().as(f.member).patch(`${url}/${first.id}`, { health: 'at_risk' });
    expect(e1.statusCode).toBe(200);
    expect(e1.json().data).toMatchObject({ health: 'at_risk', edited: true });
    expect(await healthOf(id)).toBe('off_track');
    // Editing the newest one does.
    expect(
      (
        await api()
          .as(f.admin)
          .patch(`${url}/${second.id}`, { body: doc('Two, revised') })
      ).json().data.body,
    ).toEqual(doc('Two, revised'));
    expect(
      (await api().as(f.admin).patch(`${url}/${second.id}`, { health: 'on_track' })).statusCode,
    ).toBe(200);
    expect(await healthOf(id)).toBe('on_track');

    // Not the author: 403, even for the org owner.
    const notMine = await api().as(f.owner).patch(`${url}/${first.id}`, { health: 'on_track' });
    expect(notMine.statusCode).toBe(403);
    // Deleting the newest update falls back to the previous one; deleting all clears health.
    expect((await api().as(f.admin).delete(`${url}/${second.id}`)).statusCode).toBe(204);
    expect(await healthOf(id)).toBe('at_risk');
    expect((await api().as(f.member).delete(`${url}/${first.id}`)).statusCode).toBe(204);
    expect(await healthOf(id)).toBeNull();
    // Soft delete: the row remains with deleted_at, but the API treats it as gone.
    const [row] = await t.ctx.db
      .select({ deletedAt: schema.projectUpdates.deletedAt })
      .from(schema.projectUpdates)
      .where(eq(schema.projectUpdates.id, first.id));
    expect(row!.deletedAt).not.toBeNull();
    expect(
      (await api().as(f.member).patch(`${url}/${first.id}`, { health: 'on_track' })).statusCode,
    ).toBe(404);
    expect((await api().as(f.member).delete(`${url}/${first.id}`)).statusCode).toBe(404);
  });

  it("members cannot delete others' updates; project administrators can", async () => {
    const { url } = await newProject({ leadId: f.admin.id });
    const mine = (
      await api()
        .as(f.owner)
        .post(url, { health: 'on_track', body: doc('Owner') })
    ).json().data as ProjectUpdate;
    const theirs = (
      await api()
        .as(f.member)
        .post(url, { health: 'on_track', body: doc('Member') })
    ).json().data as ProjectUpdate;
    // The member is neither lead nor creator of this project.
    expect((await api().as(f.member).delete(`${url}/${mine.id}`)).statusCode).toBe(403);
    expect((await api().as(f.viewer).delete(`${url}/${theirs.id}`)).statusCode).toBe(403);
    expect((await api().as(f.admin).delete(`${url}/${theirs.id}`)).statusCode).toBe(204);
    expect((await api().as(f.member).delete(`${url}/${mine.id}`)).statusCode).toBe(403);
    expect((await api().as(f.owner).delete(`${url}/${mine.id}`)).statusCode).toBe(204);
  });

  it('validates bodies and enforces roles', async () => {
    const { id, url } = await newProject();
    const bad = [
      {},
      { health: 'fine', body: doc('x') },
      { health: 'on_track' },
      { health: 'on_track', body: { type: 'doc', content: [] } },
      { health: 'on_track', body: doc('   ') },
      { health: 'on_track', body: '<p>html</p>' },
      { health: 'on_track', body: doc('x'), authorId: f.owner.id },
    ];
    for (const body of bad)
      expect((await api().as(f.member).post(url, body)).statusCode, JSON.stringify(body)).toBe(400);
    const ok = (
      await api()
        .as(f.member)
        .post(url, { health: 'on_track', body: doc('ok') })
    ).json().data as ProjectUpdate;
    expect((await api().as(f.member).patch(`${url}/${ok.id}`, {})).statusCode).toBe(400);

    expect(
      (
        await api()
          .as(f.viewer)
          .post(url, { health: 'on_track', body: doc('v') })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await api()
          .as(f.guest)
          .post(url, { health: 'on_track', body: doc('g') })
      ).statusCode,
    ).toBe(404);
    expect((await api().as(f.guest).get(url)).statusCode).toBe(404);
    expect((await api().as(f.outsider).get(url)).statusCode).toBe(404);
    // A guest who is an explicit member can read updates but not post them.
    await api()
      .as(f.admin)
      .post(`${projectUrl(f.orgId, id)}/members`, { userId: f.guest.id });
    expect((await api().as(f.guest).get(url)).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(f.guest)
          .post(url, { health: 'on_track', body: doc('g') })
      ).statusCode,
    ).toBe(403);

    // An update id from another project is not found here.
    const elsewhere = await newProject();
    const foreign = (
      await api()
        .as(f.member)
        .post(elsewhere.url, { health: 'on_track', body: doc('f') })
    ).json().data as ProjectUpdate;
    expect(
      (await api().as(f.member).patch(`${url}/${foreign.id}`, { health: 'at_risk' })).statusCode,
    ).toBe(404);
    const otherOrg = await createProject(t, other.orgId, other.owner);
    expect(
      (
        await api()
          .as(f.owner)
          .get(`${projectUrl(f.orgId, otherOrg)}/updates`)
      ).statusCode,
    ).toBe(404);
  });

  it('serializes concurrent posts so the health matches the newest update', async () => {
    const { id, url } = await newProject();
    const healths = [
      'on_track',
      'at_risk',
      'off_track',
      'on_track',
      'at_risk',
      'off_track',
    ] as const;
    const results = await Promise.all(
      healths.map((health, i) =>
        api()
          .as(f.member)
          .post(url, { health, body: doc(`c${i}`) }),
      ),
    );
    for (const r of results) expect(r.statusCode).toBe(201);
    const newest = (await api().as(f.member).get(`${url}?limit=1`)).json().data[0] as ProjectUpdate;
    expect(await healthOf(id)).toBe(newest.health);
  });
});
