import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { NOTIFICATION_TYPES } from '@nexus/shared';
import { notificationsContract as C } from '@nexus/shared/contracts';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import {
  apiClient,
  createTestApp,
  registerUser,
  type TestApp,
  type TestUser,
} from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { insertNotification } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let realtime: RecordingRealtimePublisher;

beforeAll(async () => {
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([
    createOrgFixture(t, 'Inbox Org'),
    createOrgFixture(t, 'Inbox Other'),
  ]);
});

const api = () => apiClient(t.app);
const base = (orgId: string) => `/api/v1/orgs/${orgId}/notifications`;

/** A fresh member of org F with an empty inbox. */
async function freshMember(): Promise<TestUser> {
  const u = await registerUser(t.app, { name: 'Inbox Person' });
  await t.ctx.db
    .insert(schema.memberships)
    .values({ organizationId: f.orgId, userId: u.id, role: 'member' });
  return u;
}

describe('notifications inbox', () => {
  it('lists newest first with keyset pagination, filters and contract-valid items', async () => {
    const u = await freshMember();
    const rows = [];
    for (let i = 0; i < 5; i++)
      rows.push(
        await insertNotification(t.ctx, {
          orgId: f.orgId,
          userId: u.id,
          actorId: f.owner.id,
          type: i % 2 ? 'comment' : 'mention',
          title: `n${i}`,
          readAt: i === 0 ? new Date() : null,
        }),
      );
    await insertNotification(t.ctx, {
      orgId: f.orgId,
      userId: u.id,
      title: 'archived',
      archivedAt: new Date(),
      readAt: new Date(),
    });
    // Someone else's and another org's notifications never leak.
    await insertNotification(t.ctx, { orgId: f.orgId, userId: f.member.id, title: 'not mine' });

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await api()
        .as(u)
        .get(`${base(f.orgId)}?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
      expect(res.statusCode).toBe(200);
      const body = C.notificationPage.parse(res.json());
      seen.push(...body.data.map((d) => d.data.title));
      cursor = body.pageInfo.nextCursor;
      expect(body.pageInfo.hasMore).toBe(cursor !== null);
    } while (cursor);
    expect(seen).toEqual(['n4', 'n3', 'n2', 'n1', 'n0']);

    const first = (await api().as(u).get(base(f.orgId))).json().data[0];
    expect(first.actor).toEqual({ id: f.owner.id, name: 'Owner User', avatarUrl: null });

    const unread = await api()
      .as(u)
      .get(`${base(f.orgId)}?filter=unread`);
    expect(unread.json().data.map((d: { data: { title: string } }) => d.data.title)).toEqual([
      'n4',
      'n3',
      'n2',
      'n1',
    ]);
    const archived = await api()
      .as(u)
      .get(`${base(f.orgId)}?filter=archived`);
    expect(archived.json().data.map((d: { data: { title: string } }) => d.data.title)).toEqual([
      'archived',
    ]);
    const comments = await api()
      .as(u)
      .get(`${base(f.orgId)}?type=comment`);
    expect(comments.json().data.map((d: { data: { title: string } }) => d.data.title)).toEqual([
      'n3',
      'n1',
    ]);
    const count = await api()
      .as(u)
      .get(`${base(f.orgId)}/unread-count`);
    expect(C.unreadCountResponse.parse(count.json()).data.count).toBe(4);
  });

  it('grouped=true collapses by group key with counts and paginates over groups', async () => {
    const u = await freshMember();
    for (const [key, read] of [
      ['issue:a', true],
      ['issue:b', false],
      ['issue:a', false],
      ['issue:c', true],
      ['issue:a', false],
      ['issue:b', true],
    ] as const)
      await insertNotification(t.ctx, {
        orgId: f.orgId,
        userId: u.id,
        groupKey: key,
        title: key,
        readAt: read ? new Date() : null,
      });

    const page1 = C.notificationPage.parse(
      (
        await api()
          .as(u)
          .get(`${base(f.orgId)}?grouped=true&limit=2`)
      ).json(),
    );
    expect(page1.data.map((d) => [d.groupKey, d.group])).toEqual([
      ['issue:b', { count: 2, unreadCount: 1 }],
      ['issue:a', { count: 3, unreadCount: 2 }],
    ]);
    expect(page1.data[0]!.readAt).not.toBeNull(); // newest of group b is the read one
    const page2 = C.notificationPage.parse(
      (
        await api()
          .as(u)
          .get(`${base(f.orgId)}?grouped=true&limit=2&cursor=${page1.pageInfo.nextCursor}`)
      ).json(),
    );
    expect(page2.data.map((d) => [d.groupKey, d.group])).toEqual([
      ['issue:c', { count: 1, unreadCount: 0 }],
    ]);
    expect(page2.pageInfo).toEqual({ nextCursor: null, hasMore: false });

    const unreadGroups = (
      await api()
        .as(u)
        .get(`${base(f.orgId)}?grouped=true&filter=unread`)
    ).json();
    expect(
      unreadGroups.data.map((d: { groupKey: string; group: unknown }) => [d.groupKey, d.group]),
    ).toEqual([
      ['issue:a', { count: 2, unreadCount: 2 }],
      ['issue:b', { count: 1, unreadCount: 1 }],
    ]);
  });

  it('marks read/unread (single and bulk), mark-all-read, archive/unarchive', async () => {
    const u = await freshMember();
    const [a, b, c] = [
      await insertNotification(t.ctx, { orgId: f.orgId, userId: u.id, type: 'mention' }),
      await insertNotification(t.ctx, { orgId: f.orgId, userId: u.id, type: 'comment' }),
      await insertNotification(t.ctx, { orgId: f.orgId, userId: u.id, type: 'assignment' }),
    ];
    const before = realtime.published.length;
    let res = await api()
      .as(u)
      .post(`${base(f.orgId)}/${a.id}/read`);
    expect(res.statusCode).toBe(200);
    const readAt = C.notificationResponse.parse(res.json()).data.readAt;
    expect(readAt).not.toBeNull();
    // Idempotent: marking read again keeps the original timestamp.
    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/${a.id}/read`);
    expect(res.json().data.readAt).toBe(readAt);
    expect(realtime.published.slice(before)[0]).toMatchObject({
      rooms: [`user:${u.id}`],
      event: { type: 'notification.updated', data: { ids: [a.id], read: true } },
    });

    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/${a.id}/unread`);
    expect(res.json().data.readAt).toBeNull();

    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/read`, { ids: [a.id, b.id, crypto.randomUUID()] });
    expect(res.json()).toEqual({ data: { updated: 2 } });
    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/unread`, { ids: [a.id, b.id] });
    expect(res.json()).toEqual({ data: { updated: 2 } });

    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/read-all`, { types: ['comment'] });
    expect(res.json()).toEqual({ data: { updated: 1 } });
    expect(
      (
        await api()
          .as(u)
          .get(`${base(f.orgId)}/unread-count`)
      ).json().data.count,
    ).toBe(2);
    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/read-all`);
    expect(res.json()).toEqual({ data: { updated: 2 } });
    expect(
      (
        await api()
          .as(u)
          .get(`${base(f.orgId)}/unread-count`)
      ).json().data.count,
    ).toBe(0);

    await api()
      .as(u)
      .post(`${base(f.orgId)}/unread`, { ids: [c.id] });
    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/${c.id}/archive`);
    expect(res.statusCode).toBe(200);
    expect(res.json().data.archivedAt).not.toBeNull();
    expect(res.json().data.readAt).not.toBeNull(); // archiving marks read
    expect(
      (await api().as(u).get(base(f.orgId))).json().data.map((d: { id: string }) => d.id),
    ).not.toContain(c.id);
    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/${c.id}/unarchive`);
    expect(res.json().data.archivedAt).toBeNull();
    res = await api()
      .as(u)
      .post(`${base(f.orgId)}/archive`, { ids: [a.id, b.id, c.id] });
    expect(res.json()).toEqual({ data: { updated: 3 } });
    expect((await api().as(u).get(base(f.orgId))).json().data).toEqual([]);
  });

  it('a user can only touch their own notifications (other users and other orgs → 404 / ignored)', async () => {
    const mine = await insertNotification(t.ctx, { orgId: f.orgId, userId: f.member.id });
    const theirs = await insertNotification(t.ctx, { orgId: f.orgId, userId: f.admin.id });
    // Someone else's notification by id → 404 and untouched.
    expect(
      (
        await api()
          .as(f.member)
          .post(`${base(f.orgId)}/${theirs.id}/read`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.member)
          .post(`${base(f.orgId)}/read`, { ids: [theirs.id] })
      ).json(),
    ).toEqual({ data: { updated: 0 } });
    expect(
      (
        await api()
          .as(f.member)
          .post(`${base(f.orgId)}/archive`, { ids: [theirs.id] })
      ).json(),
    ).toEqual({ data: { updated: 0 } });
    const [row] = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.id, theirs.id));
    expect(row!.readAt).toBeNull();
    expect(row!.archivedAt).toBeNull();

    // Non-members of F (G's owner) get 404 for F's inbox and for F's notification ids.
    expect((await api().as(g.owner).get(base(f.orgId))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(g.owner)
          .post(`${base(f.orgId)}/${mine.id}/read`)
      ).statusCode,
    ).toBe(404);
    // Cross-tenant: my F notification addressed through org G's path → 404 (g.member is not me).
    const both = await registerUser(t.app);
    for (const orgId of [f.orgId, g.orgId])
      await t.ctx.db
        .insert(schema.memberships)
        .values({ organizationId: orgId, userId: both.id, role: 'member' });
    const inF = await insertNotification(t.ctx, { orgId: f.orgId, userId: both.id });
    expect(
      (
        await api()
          .as(both)
          .post(`${base(g.orgId)}/${inF.id}/read`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(both)
          .post(`${base(g.orgId)}/read`, { ids: [inF.id] })
      ).json(),
    ).toEqual({ data: { updated: 0 } });
    expect((await api().as(both).get(base(g.orgId))).json().data).toEqual([]);
    expect(
      (
        await api()
          .as(f.outsider)
          .get(`${base(f.orgId)}/unread-count`)
      ).statusCode,
    ).toBe(404);
    expect((await api().get(base(f.orgId))).statusCode).toBe(401);
  });

  it('every org role can use its own inbox and settings', async () => {
    for (const role of ['owner', 'admin', 'member', 'guest', 'viewer'] as const) {
      const user = f.byRole[role];
      const n = await insertNotification(t.ctx, { orgId: f.orgId, userId: user.id });
      expect((await api().as(user).get(base(f.orgId))).statusCode, role).toBe(200);
      expect(
        (
          await api()
            .as(user)
            .post(`${base(f.orgId)}/${n.id}/read`)
        ).statusCode,
        role,
      ).toBe(200);
      expect(
        (
          await api()
            .as(user)
            .get(`${base(f.orgId)}/settings`)
        ).statusCode,
        role,
      ).toBe(200);
      expect(
        (
          await api()
            .as(user)
            .put(`${base(f.orgId)}/settings`, { digestHour: 8 })
        ).statusCode,
        role,
      ).toBe(200);
    }
    expect(
      (
        await api()
          .as(f.outsider)
          .get(`${base(f.orgId)}/settings`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.outsider)
          .put(`${base(f.orgId)}/settings`, { digestHour: 8 })
      ).statusCode,
    ).toBe(404);
  });

  it('rejects invalid input', async () => {
    const u = f.member;
    for (const [method, url, body] of [
      ['get', `${base(f.orgId)}?filter=bogus`, undefined],
      ['get', `${base(f.orgId)}?type=nope`, undefined],
      ['get', `${base(f.orgId)}?limit=101`, undefined],
      ['post', `${base(f.orgId)}/read`, { ids: [] }],
      ['post', `${base(f.orgId)}/read`, { ids: ['not-a-uuid'] }],
      [
        'post',
        `${base(f.orgId)}/read`,
        { ids: Array.from({ length: 101 }, () => crypto.randomUUID()) },
      ],
      ['post', `${base(f.orgId)}/archive`, { ids: [crypto.randomUUID()], extra: true }],
      ['post', `${base(f.orgId)}/read-all`, { types: ['nope'] }],
      ['post', `${base(f.orgId)}/not-a-uuid/read`, undefined],
    ] as const) {
      const res = method === 'get' ? await api().as(u).get(url) : await api().as(u).post(url, body);
      expect(res.statusCode, url).toBe(400);
    }
    // A malformed cursor is ignored (first page), never an error.
    expect(
      (
        await api()
          .as(u)
          .get(`${base(f.orgId)}?cursor=%%%`)
      ).statusCode,
    ).toBe(200);
  });
});

describe('notification settings', () => {
  it('returns defaults, merges updates and validates', async () => {
    const u = await freshMember();
    const url = `${base(f.orgId)}/settings`;
    const defaults = C.notificationSettingsResponse.parse((await api().as(u).get(url)).json()).data;
    expect(defaults.emailMode).toBe('instant');
    expect(defaults.digestHour).toBe(9);
    expect(Object.keys(defaults.types).sort()).toEqual([...NOTIFICATION_TYPES].sort());

    let res = await api()
      .as(u)
      .put(url, { emailMode: 'daily', digestHour: 7, types: { comment: { email: false } } });
    expect(res.statusCode).toBe(200);
    res = await api()
      .as(u)
      .put(url, { types: { comment: { inApp: false }, mention: { email: false } } });
    const s = C.notificationSettingsResponse.parse(res.json()).data;
    expect(s).toMatchObject({ emailMode: 'daily', digestHour: 7 });
    expect(s.types.comment).toEqual({ inApp: false, email: false });
    expect(s.types.mention).toEqual({ inApp: true, email: false });
    expect((await api().as(u).get(url)).json().data).toEqual(s);
    // Settings are per organization.
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: g.orgId, userId: u.id, role: 'viewer' });
    expect(
      (
        await api()
          .as(u)
          .get(`${base(g.orgId)}/settings`)
      ).json().data.emailMode,
    ).toBe('instant');

    for (const body of [
      { digestHour: 24 },
      { digestHour: 1.5 },
      { emailMode: 'weekly' },
      { types: { nope: { email: true } } },
      { types: { mention: { email: 'yes' } } },
      { types: { mention: { push: true } } },
      { unknown: 1 },
    ]) {
      expect((await api().as(u).put(url, body)).statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it('concurrent updates of different types are both kept (row lock serializes merges)', async () => {
    const u = await freshMember();
    const url = `${base(f.orgId)}/settings`;
    const updates = NOTIFICATION_TYPES.map((type) =>
      api()
        .as(u)
        .put(url, { types: { [type]: { email: false } } }),
    );
    const results = await Promise.all(updates);
    expect(results.every((r) => r.statusCode === 200)).toBe(true);
    const final = (await api().as(u).get(url)).json().data;
    for (const type of NOTIFICATION_TYPES) expect(final.types[type].email, type).toBe(false);
  });
});
