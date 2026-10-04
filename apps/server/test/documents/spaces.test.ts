import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createPage, createSpace, orgPath } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
const realtime = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, other] = await Promise.all([createOrgFixture(t, 'Spaces'), createOrgFixture(t, 'Other')]);
});

const api = () => apiClient(t.app);
let nameSeq = 0;
const uniqueName = (prefix: string) => `${prefix} ${++nameSeq}`;

async function spaceIds(user: OrgFixture['member']): Promise<string[]> {
  const res = await api()
    .as(user)
    .get(`${orgPath(f)}/spaces`);
  expect(res.statusCode).toBe(200);
  return res.json().data.map((s: { id: string }) => s.id);
}

describe('space visibility', () => {
  it('public spaces are listed for full members but not for guests or outsiders', async () => {
    for (const role of ['owner', 'admin', 'member', 'viewer'] as const) {
      expect(await spaceIds(f.byRole[role]), role).toContain(f.spaceId);
    }
    expect(await spaceIds(f.guest)).not.toContain(f.spaceId);
    expect(
      (
        await api()
          .as(f.guest)
          .get(`${orgPath(f)}/spaces/${f.spaceId}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.outsider)
          .get(`${orgPath(f)}/spaces`)
      ).statusCode,
    ).toBe(404);
  });

  it('private spaces are hidden from non-members (404) but visible to org admins', async () => {
    const space = await createSpace(api().as(f.member), f, {
      name: uniqueName('Secret'),
      visibility: 'private',
    });
    expect(await spaceIds(f.member)).toContain(space.id);
    expect(await spaceIds(f.viewer)).not.toContain(space.id);
    expect(
      (
        await api()
          .as(f.viewer)
          .get(`${orgPath(f)}/spaces/${space.id}`)
      ).statusCode,
    ).toBe(404);
    expect(await spaceIds(f.admin)).toContain(space.id);
    const asOwner = await api()
      .as(f.owner)
      .get(`${orgPath(f)}/spaces/${space.id}`);
    expect(asOwner.statusCode).toBe(200);
    expect(asOwner.json().data).toMatchObject({
      visibility: 'private',
      myRole: null,
      memberCount: 1,
    });
  });

  it('guests read and contribute only after being added', async () => {
    const space = await createSpace(api().as(f.member), f, { name: uniqueName('Guests') });
    expect(
      (
        await api()
          .as(f.guest)
          .get(`${orgPath(f)}/spaces/${space.id}/documents`)
      ).statusCode,
    ).toBe(404);
    const add = await api()
      .as(f.member)
      .post(`${orgPath(f)}/spaces/${space.id}/members`, { userId: f.guest.id });
    expect(add.statusCode).toBe(201);
    expect(add.json().data).toMatchObject({ userId: f.guest.id, role: 'member', orgRole: 'guest' });
    expect(await spaceIds(f.guest)).toContain(space.id);
    const page = await createPage(api().as(f.guest), f, space.id, { title: 'Guest page' });
    expect(page.title).toBe('Guest page');
  });

  it('cross-tenant space ids are not found', async () => {
    expect(
      (
        await api()
          .as(f.owner)
          .get(`${orgPath(f)}/spaces/${other.spaceId}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .get(`${orgPath(f)}/spaces/not-a-uuid`)
      ).statusCode,
    ).toBe(400);
  });
});

describe('space lifecycle', () => {
  it('members create spaces (creator becomes admin); viewers and guests cannot', async () => {
    const res = await api()
      .as(f.member)
      .post(`${orgPath(f)}/spaces`, { name: uniqueName('Eng'), icon: '🛠', description: 'Docs' });
    expect(res.statusCode).toBe(201);
    expect(res.json().data).toMatchObject({
      myRole: 'admin',
      memberCount: 1,
      visibility: 'public',
      permissions: { canAdminister: true, canCreateDocuments: true, canJoin: false },
    });
    expect(realtime.published.some((p) => p.rooms.includes(`user:${f.member.id}`))).toBe(true);
    for (const user of [f.viewer, f.guest]) {
      expect(
        (
          await api()
            .as(user)
            .post(`${orgPath(f)}/spaces`, { name: uniqueName('Nope') })
        ).statusCode,
      ).toBe(403);
    }
  });

  it('validates input strictly and rejects duplicate names (case-insensitive)', async () => {
    const base = api().as(f.member);
    expect((await base.post(`${orgPath(f)}/spaces`, { name: '' })).statusCode).toBe(400);
    expect(
      (await base.post(`${orgPath(f)}/spaces`, { name: 'X', organizationId: other.orgId }))
        .statusCode,
    ).toBe(400);
    expect(
      (await base.post(`${orgPath(f)}/spaces`, { name: 'X', visibility: 'secret' })).statusCode,
    ).toBe(400);
    const name = uniqueName('Dup');
    await createSpace(base, f, { name });
    const dup = await base.post(`${orgPath(f)}/spaces`, { name: name.toUpperCase() });
    expect(dup.statusCode).toBe(409);
  });

  it('only accepts teams of the same organization', async () => {
    const res = await api()
      .as(f.member)
      .post(`${orgPath(f)}/spaces`, { name: uniqueName('T'), teamId: other.teamId });
    expect(res.statusCode).toBe(404);
    const ok = await api()
      .as(f.owner)
      .post(`${orgPath(f)}/spaces`, { name: uniqueName('T'), teamId: f.teamId });
    expect(ok.json().data.teamId).toBe(f.teamId);
  });

  it('space admins and org admins update; other members cannot', async () => {
    const space = await createSpace(api().as(f.member), f, { name: uniqueName('Upd') });
    const url = `${orgPath(f)}/spaces/${space.id}`;
    expect((await api().as(f.viewer).patch(url, { name: 'Viewer' })).statusCode).toBe(403);
    const otherMember = await api().as(f.admin).patch(url, { description: 'by org admin' });
    expect(otherMember.statusCode).toBe(200);
    const res = await api()
      .as(f.member)
      .patch(url, { name: uniqueName('Renamed'), icon: null });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.icon).toBeNull();
    expect((await api().as(f.member).patch(url, {})).statusCode).toBe(400);
  });

  it('making a space private revalidates members who lose access', async () => {
    const space = await createSpace(api().as(f.member), f, { name: uniqueName('Close') });
    realtime.controls.length = 0;
    const res = await api()
      .as(f.member)
      .patch(`${orgPath(f)}/spaces/${space.id}`, { visibility: 'private' });
    expect(res.statusCode).toBe(200);
    const revalidated = realtime.controls
      .filter((c) => c.type === 'revalidate')
      .map((c) => (c.type === 'revalidate' ? c.userId : ''));
    expect(revalidated).toContain(f.viewer.id);
    expect(revalidated).not.toContain(f.member.id);
    expect(revalidated).not.toContain(f.owner.id);
    const audit = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, space.id),
          eq(schema.auditLogs.action, 'space.visibility_changed'),
        ),
      );
    expect(audit).toHaveLength(1);
  });

  it('archived spaces are read-only and can be unarchived by admins', async () => {
    const space = await createSpace(api().as(f.member), f, { name: uniqueName('Arch') });
    const page = await createPage(api().as(f.member), f, space.id, { title: 'Before' });
    const url = `${orgPath(f)}/spaces/${space.id}`;
    expect((await api().as(f.viewer).post(`${url}/archive`)).statusCode).toBe(403);
    const archived = await api().as(f.member).post(`${url}/archive`);
    expect(archived.statusCode).toBe(200);
    expect(archived.json().data.archivedAt).not.toBeNull();
    expect((await api().as(f.member).post(`${url}/archive`)).statusCode).toBe(422);
    expect(await spaceIds(f.member)).not.toContain(space.id);
    const listed = await api()
      .as(f.member)
      .get(`${orgPath(f)}/spaces?includeArchived=true`);
    expect(listed.json().data.map((s: { id: string }) => s.id)).toContain(space.id);
    expect((await api().as(f.member).post(`${url}/documents`, { title: 'After' })).statusCode).toBe(
      422,
    );
    expect(
      (
        await api()
          .as(f.member)
          .patch(`${orgPath(f)}/documents/${page.id}`, { title: 'Edit' })
      ).statusCode,
    ).toBe(422);
    expect((await api().as(f.member).patch(url, { name: 'x' })).statusCode).toBe(422);
    expect((await api().as(f.member).post(`${url}/unarchive`)).statusCode).toBe(200);
    expect((await api().as(f.member).post(`${url}/documents`, { title: 'After' })).statusCode).toBe(
      201,
    );
  });
});

describe('space membership', () => {
  it('admins add, change and remove members; members cannot', async () => {
    const space = await createSpace(api().as(f.member), f, {
      name: uniqueName('Team'),
      visibility: 'private',
    });
    const url = `${orgPath(f)}/spaces/${space.id}/members`;
    expect((await api().as(f.viewer).post(url, { userId: f.viewer.id })).statusCode).toBe(404); // private + not a member: concealed
    realtime.controls.length = 0;
    const added = await api().as(f.member).post(url, { userId: f.viewer.id });
    expect(added.statusCode).toBe(201);
    expect(realtime.controls).toContainEqual({
      type: 'revalidate',
      userId: f.viewer.id,
      orgId: f.orgId,
    });
    expect(
      realtime.published.some(
        (p) => p.rooms.includes(`space:${space.id}`) && p.event.type === 'space.members_changed',
      ),
    ).toBe(true);
    expect((await api().as(f.member).post(url, { userId: f.viewer.id })).statusCode).toBe(409);
    expect((await api().as(f.viewer).post(url, { userId: f.admin.id })).statusCode).toBe(403);
    expect(
      (await api().as(f.member).post(url, { userId: f.guest.id, role: 'admin' })).statusCode,
    ).toBe(422);
    expect((await api().as(f.member).post(url, { userId: f.outsider.id })).statusCode).toBe(404);
    expect((await api().as(f.member).post(url, { userId: other.member.id })).statusCode).toBe(404);

    const list = await api().as(f.viewer).get(url);
    expect(list.statusCode).toBe(200);
    expect(
      list
        .json()
        .data.map((m: { userId: string }) => m.userId)
        .sort(),
    ).toEqual([f.member.id, f.viewer.id].sort());

    expect(
      (await api().as(f.member).patch(`${url}/${f.viewer.id}`, { role: 'admin' })).statusCode,
    ).toBe(422);
    expect((await api().as(f.member).delete(`${url}/${f.viewer.id}`)).statusCode).toBe(204);
    expect(
      (
        await api()
          .as(f.viewer)
          .get(`${orgPath(f)}/spaces/${space.id}`)
      ).statusCode,
    ).toBe(404);
    expect((await api().as(f.member).delete(`${url}/${f.viewer.id}`)).statusCode).toBe(404);
  });

  it('lists members by name with keyset pagination', async () => {
    const space = await createSpace(api().as(f.admin), f, { name: uniqueName('Paged') });
    const url = `${orgPath(f)}/spaces/${space.id}/members`;
    for (const u of [f.member, f.guest, f.viewer, f.owner])
      expect((await api().as(f.admin).post(url, { userId: u.id })).statusCode).toBe(201);
    const all = await api().as(f.member).get(`${url}?limit=100`);
    expect(all.statusCode).toBe(200);
    expect(all.json().pageInfo).toEqual({ nextCursor: null, hasMore: false });
    const expected = all.json().data as Array<{ userId: string; name: string; joinedAt: string }>;
    expect(expected).toHaveLength(5);
    expect(Number.isNaN(Date.parse(expected[0]!.joinedAt))).toBe(false);

    const paged: typeof expected = [];
    let cursor: string | null = null;
    for (let i = 0; i < 3; i++) {
      const res = await api()
        .as(f.member)
        .get(`${url}?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      expect(res.statusCode).toBe(200);
      paged.push(...res.json().data);
      cursor = res.json().pageInfo.nextCursor;
      expect(res.json().pageInfo.hasMore).toBe(i < 2);
    }
    expect(cursor).toBeNull();
    expect(paged.map((m) => m.userId)).toEqual(expected.map((m) => m.userId));
    // A malformed cursor starts over rather than failing.
    const garbage = await api().as(f.member).get(`${url}?limit=2&cursor=not-a-cursor`);
    expect(garbage.statusCode).toBe(200);
    expect(garbage.json().data.map((m: { userId: string }) => m.userId)).toEqual(
      expected.slice(0, 2).map((m) => m.userId),
    );
  });

  it('the last admin cannot step down while other members remain', async () => {
    const space = await createSpace(api().as(f.member), f, { name: uniqueName('Admins') });
    const url = `${orgPath(f)}/spaces/${space.id}/members`;
    await api().as(f.member).post(url, { userId: f.admin.id });
    expect(
      (
        await api()
          .as(f.member)
          .post(`${orgPath(f)}/spaces/${space.id}/leave`)
      ).statusCode,
    ).toBe(422);
    expect(
      (await api().as(f.member).patch(`${url}/${f.member.id}`, { role: 'member' })).statusCode,
    ).toBe(422);
    expect(
      (await api().as(f.member).patch(`${url}/${f.admin.id}`, { role: 'admin' })).statusCode,
    ).toBe(200);
    expect(
      (
        await api()
          .as(f.member)
          .post(`${orgPath(f)}/spaces/${space.id}/leave`)
      ).statusCode,
    ).toBe(204);
  });

  it('concurrent demotions of the two last admins leave one admin', async () => {
    const space = await createSpace(api().as(f.member), f, { name: uniqueName('Race') });
    const url = `${orgPath(f)}/spaces/${space.id}/members`;
    await api().as(f.member).post(url, { userId: f.admin.id, role: 'admin' });
    await api().as(f.member).post(url, { userId: f.viewer.id });
    const results = await Promise.all([
      api().as(f.owner).patch(`${url}/${f.member.id}`, { role: 'member' }),
      api().as(f.owner).patch(`${url}/${f.admin.id}`, { role: 'member' }),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 422]);
    const admins = await t.ctx.db
      .select()
      .from(schema.spaceMembers)
      .where(and(eq(schema.spaceMembers.spaceId, space.id), eq(schema.spaceMembers.role, 'admin')));
    expect(admins).toHaveLength(1);
  });

  it('join works for public spaces only; leave removes membership', async () => {
    const pub = await createSpace(api().as(f.member), f, { name: uniqueName('Pub') });
    const priv = await createSpace(api().as(f.member), f, {
      name: uniqueName('Priv'),
      visibility: 'private',
    });
    const joined = await api()
      .as(f.viewer)
      .post(`${orgPath(f)}/spaces/${pub.id}/join`);
    expect(joined.statusCode).toBe(200);
    expect(joined.json().data.myRole).toBe('member');
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/spaces/${pub.id}/join`)
      ).statusCode,
    ).toBe(422);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/spaces/${priv.id}/join`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.guest)
          .post(`${orgPath(f)}/spaces/${pub.id}/join`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/spaces/${pub.id}/leave`)
      ).statusCode,
    ).toBe(204);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/spaces/${pub.id}/leave`)
      ).statusCode,
    ).toBe(422);
  });
});
