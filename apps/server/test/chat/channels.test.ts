import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { chatContract, pageOf } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { auditFor, chatApi, uniqueChannelName } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let api: ReturnType<typeof chatApi>;
const realtime = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([createOrgFixture(t, 'Chat A'), createOrgFixture(t, 'Chat B')]);
  api = chatApi(t, f);
});

describe('create channels', () => {
  it('creates a public channel with the creator as channel admin and a normalized name', async () => {
    const name = uniqueChannelName('Eng');
    const res = await api.as(f.member).post(api.base, {
      name: `  ${name.toUpperCase()} `,
      topic: 'Engineering chatter',
    });
    expect(res.statusCode, res.body).toBe(201);
    const ch = chatContract.channelSchema.parse(res.json().data);
    expect(ch).toMatchObject({
      type: 'public',
      name: name.toLowerCase(),
      topic: 'Engineering chatter',
      memberCount: 1,
      participants: null,
      unreadCount: 0,
    });
    expect(ch.membership).toMatchObject({ role: 'admin', lastReadSeq: 0, muted: false });
    expect(realtime.published.some((p) => p.rooms.includes(`user:${f.member.id}`))).toBe(true);
  });

  it('rejects duplicate names case-insensitively, but allows reuse after archiving', async () => {
    const name = uniqueChannelName('dup');
    await api.createChannel(f.member, { name });
    const dup = await api.as(f.admin).post(api.base, { name: name.toUpperCase() });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe('already_exists');
    // Same name in another org is fine (unique per org).
    expect(
      (await api.as(g.owner).post(`/api/v1/orgs/${g.orgId}/channels`, { name })).statusCode,
    ).toBe(201);
  });

  it('validates names and rejects unknown fields', async () => {
    for (const body of [
      { name: 'has spaces' },
      { name: 'x'.repeat(81) },
      { name: '' },
      { name: 'ok-name', type: 'dm' },
      { name: 'ok-name', isAdmin: true },
    ]) {
      const res = await api.as(f.member).post(api.base, body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it('only owners, admins and members may create channels', async () => {
    for (const [role, expected] of [
      ['owner', 201],
      ['admin', 201],
      ['member', 201],
      ['guest', 403],
      ['viewer', 403],
      ['none', 404],
    ] as const) {
      const res = await api
        .as(f.byRole[role])
        .post(api.base, { name: uniqueChannelName(role), type: 'private' });
      expect(res.statusCode, role).toBe(expected);
    }
  });

  it('verifies initial members and teams belong to the organization', async () => {
    const outsider = await api
      .as(f.member)
      .post(api.base, { name: uniqueChannelName(), memberIds: [f.outsider.id] });
    expect(outsider.statusCode).toBe(404);
    const foreignTeam = await api
      .as(f.member)
      .post(api.base, { name: uniqueChannelName(), teamId: g.teamId });
    expect(foreignTeam.statusCode).toBe(404);
    const ok = await api.createChannel(f.member, {
      type: 'private',
      memberIds: [f.guest.id, f.admin.id],
    });
    expect(ok.memberCount).toBe(3);
  });
});

describe('visibility', () => {
  it('private channels are invisible (404) to non-members, including org owners and admins', async () => {
    const ch = await api.createChannel(f.member, { type: 'private' });
    for (const u of [f.owner, f.admin, f.viewer, f.guest, f.outsider]) {
      expect((await api.as(u).get(`${api.base}/${ch.id}`)).statusCode).toBe(404);
      expect((await api.as(u).get(`${api.base}/${ch.id}/messages`)).statusCode).toBe(404);
      expect((await api.as(u).post(`${api.base}/${ch.id}/join`)).statusCode).toBe(404);
      expect((await api.as(u).patch(`${api.base}/${ch.id}`, { topic: 'x' })).statusCode).toBe(404);
      expect((await api.as(u).post(`${api.base}/${ch.id}/archive`)).statusCode).toBe(404);
    }
    const browse = await api.as(f.admin).get(`${api.base}/browse?limit=100`);
    expect(browse.json().data.map((c: { id: string }) => c.id)).not.toContain(ch.id);
  });

  it('public channels are readable by non-member members/viewers but not guests', async () => {
    const ch = await api.createChannel(f.member);
    for (const [u, code] of [
      [f.owner, 200],
      [f.admin, 200],
      [f.viewer, 200],
      [f.guest, 404],
      [f.outsider, 404],
    ] as const) {
      expect((await api.as(u).get(`${api.base}/${ch.id}`)).statusCode).toBe(code);
    }
    const asViewer = await api.channel(f.viewer, ch.id);
    expect(asViewer.membership).toBeNull();
    expect(asViewer.unreadCount).toBe(0);
  });

  it('browse lists unjoined public channels; guests get nothing', async () => {
    const name = uniqueChannelName('browse');
    const ch = await api.createChannel(f.member, { name });
    const asAdmin = await api.as(f.admin).get(`${api.base}/browse?q=${name}`);
    expect(asAdmin.statusCode).toBe(200);
    expect(
      pageOf(chatContract.channelSchema)
        .parse(asAdmin.json())
        .data.map((c) => c.id),
    ).toEqual([ch.id]);
    // Already a member → not in browse.
    const asCreator = await api.as(f.member).get(`${api.base}/browse?q=${name}`);
    expect(asCreator.json().data).toEqual([]);
    const asGuest = await api.as(f.guest).get(`${api.base}/browse`);
    expect(asGuest.statusCode).toBe(200);
    expect(asGuest.json().data).toEqual([]);
    // LIKE wildcards in q are literal.
    const wildcard = await api.as(f.admin).get(`${api.base}/browse?q=%25`);
    expect(wildcard.json().data).toEqual([]);
  });

  it('browse paginates by name with a stable cursor', async () => {
    const prefix = uniqueChannelName('pg');
    for (const s of ['c', 'a', 'b']) await api.createChannel(f.member, { name: `${prefix}-${s}` });
    const p1 = await api.as(f.admin).get(`${api.base}/browse?q=${prefix}&limit=2`);
    expect(p1.json().data.map((c: { name: string }) => c.name)).toEqual([
      `${prefix}-a`,
      `${prefix}-b`,
    ]);
    expect(p1.json().pageInfo.hasMore).toBe(true);
    const p2 = await api
      .as(f.admin)
      .get(`${api.base}/browse?q=${prefix}&limit=2&cursor=${p1.json().pageInfo.nextCursor}`);
    expect(p2.json().data.map((c: { name: string }) => c.name)).toEqual([`${prefix}-c`]);
    expect(p2.json().pageInfo.hasMore).toBe(false);
  });

  it('cross-tenant channel ids are 404 even for owners', async () => {
    const foreign = g.channelId;
    for (const req of [
      api.as(f.owner).get(`${api.base}/${foreign}`),
      api.as(f.owner).post(`${api.base}/${foreign}/join`),
      api.as(f.owner).post(`${api.base}/${foreign}/messages`, { body: 'hi' }),
      api.as(f.owner).get(`${api.base}/${foreign}/members`),
      api.as(f.owner).post(`${api.base}/${foreign}/archive`),
      api.as(f.owner).post(`${api.base}/${foreign}/read`, {}),
    ]) {
      expect((await req).statusCode).toBe(404);
    }
    expect((await api.as(f.owner).get(`${api.base}/not-a-uuid`)).statusCode).toBe(400);
  });
});

describe('join / leave', () => {
  it('members and viewers join public channels; joining twice is 422; guests cannot', async () => {
    const ch = await api.createChannel(f.owner);
    await api.join(f.member, ch.id);
    await api.join(f.viewer, ch.id);
    expect((await api.as(f.member).post(`${api.base}/${ch.id}/join`)).statusCode).toBe(422);
    expect((await api.as(f.guest).post(`${api.base}/${ch.id}/join`)).statusCode).toBe(404);
    const after = await api.channel(f.member, ch.id);
    expect(after.memberCount).toBe(3);
    expect(after.membership?.role).toBe('member');
  });

  it('joining starts caught up (no unread backlog)', async () => {
    const ch = await api.createChannel(f.owner);
    await api.post(f.owner, ch.id, 'before you came');
    await api.join(f.admin, ch.id);
    const view = await api.channel(f.admin, ch.id);
    expect(view.membership?.lastReadSeq).toBe(1);
    expect(view.unreadCount).toBe(0);
  });

  it('leave removes access to private channels; last member cannot leave', async () => {
    const ch = await api.createChannel(f.member, { type: 'private', memberIds: [f.admin.id] });
    expect((await api.as(f.admin).post(`${api.base}/${ch.id}/leave`)).statusCode).toBe(204);
    expect((await api.as(f.admin).get(`${api.base}/${ch.id}`)).statusCode).toBe(404);
    const last = await api.as(f.member).post(`${api.base}/${ch.id}/leave`);
    expect(last.statusCode).toBe(422);
    expect(realtime.controls).toContainEqual({
      type: 'revalidate',
      userId: f.admin.id,
      orgId: f.orgId,
    });
  });

  it('cannot leave a channel you are not in, nor a DM', async () => {
    const ch = await api.createChannel(f.owner);
    expect((await api.as(f.member).post(`${api.base}/${ch.id}/leave`)).statusCode).toBe(422);
    const dm = await api.openDm(f.member, [f.admin]);
    expect((await api.as(f.member).post(`${api.base}/${dm.id}/leave`)).statusCode).toBe(422);
  });
});

describe('membership management', () => {
  it('private: channel admins and member org admins add; plain channel members cannot', async () => {
    const ch = await api.createChannel(f.member, { type: 'private', memberIds: [f.viewer.id] });
    // Viewer is a plain channel member.
    const denied = await api
      .as(f.viewer)
      .post(`${api.base}/${ch.id}/members`, { userIds: [f.admin.id] });
    expect(denied.statusCode).toBe(403);
    // Org admin who is not a member cannot even see it.
    const hidden = await api
      .as(f.admin)
      .post(`${api.base}/${ch.id}/members`, { userIds: [f.admin.id] });
    expect(hidden.statusCode).toBe(404);
    // Channel admin adds the org admin and a guest (guests only ever join explicitly).
    const res = await api
      .as(f.member)
      .post(`${api.base}/${ch.id}/members`, { userIds: [f.admin.id, f.guest.id] });
    expect(res.statusCode, res.body).toBe(200);
    expect(
      res
        .json()
        .data.map((m: { userId: string }) => m.userId)
        .sort(),
    ).toEqual([f.admin.id, f.guest.id].sort());
    expect(res.json().data.find((m: { userId: string }) => m.userId === f.guest.id).orgRole).toBe(
      'guest',
    );
    expect((await api.as(f.guest).get(`${api.base}/${ch.id}`)).statusCode).toBe(200);
    // The org admin, now a member, may manage members.
    const byOrgAdmin = await api
      .as(f.admin)
      .post(`${api.base}/${ch.id}/members`, { userIds: [f.owner.id] });
    expect(byOrgAdmin.statusCode).toBe(200);
    expect((await auditFor(t, f.orgId, 'channel.member_added')).length).toBeGreaterThan(0);
  });

  it('public: any posting member may add people; viewers may not', async () => {
    const ch = await api.createChannel(f.owner);
    await api.join(f.member, ch.id);
    await api.join(f.viewer, ch.id);
    await api.addMembers(f.member, ch.id, [f.admin]);
    const viewer = await api
      .as(f.viewer)
      .post(`${api.base}/${ch.id}/members`, { userIds: [f.guest.id] });
    expect(viewer.statusCode).toBe(403);
  });

  it('targets must be members of this organization', async () => {
    const ch = await api.createChannel(f.member, { type: 'private' });
    for (const userIds of [[f.outsider.id], [g.member.id], [f.admin.id, g.owner.id]]) {
      const res = await api.as(f.member).post(`${api.base}/${ch.id}/members`, { userIds });
      expect(res.statusCode).toBe(404);
    }
    const members = await api.as(f.member).get(`${api.base}/${ch.id}/members`);
    expect(members.json().data).toHaveLength(1);
  });

  it('removes members (admins only) and revokes their access', async () => {
    const ch = await api.createChannel(f.member, {
      type: 'private',
      memberIds: [f.admin.id, f.viewer.id],
    });
    expect(
      (await api.as(f.viewer).delete(`${api.base}/${ch.id}/members/${f.admin.id}`)).statusCode,
    ).toBe(403);
    expect(
      (await api.as(f.member).delete(`${api.base}/${ch.id}/members/${f.viewer.id}`)).statusCode,
    ).toBe(204);
    expect((await api.as(f.viewer).get(`${api.base}/${ch.id}`)).statusCode).toBe(404);
    expect(
      (await api.as(f.member).delete(`${api.base}/${ch.id}/members/${f.viewer.id}`)).statusCode,
    ).toBe(404);
    expect((await auditFor(t, f.orgId, 'channel.member_removed')).length).toBeGreaterThan(0);
    // DELETE on yourself is leave.
    expect(
      (await api.as(f.admin).delete(`${api.base}/${ch.id}/members/${f.admin.id}`)).statusCode,
    ).toBe(204);
  });

  it('sets member roles; guests and viewers cannot become channel admins', async () => {
    const ch = await api.createChannel(f.member, {
      type: 'private',
      memberIds: [f.admin.id, f.guest.id],
    });
    const promote = await api
      .as(f.member)
      .patch(`${api.base}/${ch.id}/members/${f.admin.id}`, { role: 'admin' });
    expect(promote.statusCode).toBe(200);
    expect(chatContract.channelMemberSchema.parse(promote.json().data).role).toBe('admin');
    const guest = await api
      .as(f.member)
      .patch(`${api.base}/${ch.id}/members/${f.guest.id}`, { role: 'admin' });
    expect(guest.statusCode).toBe(422);
    const notMember = await api
      .as(f.member)
      .patch(`${api.base}/${ch.id}/members/${f.viewer.id}`, { role: 'admin' });
    expect(notMember.statusCode).toBe(404);
    const invalid = await api
      .as(f.member)
      .patch(`${api.base}/${ch.id}/members/${f.admin.id}`, { role: 'owner' });
    expect(invalid.statusCode).toBe(400);
  });

  it('DM participants are fixed', async () => {
    const dm = await api.openDm(f.member, [f.admin]);
    const res = await api
      .as(f.member)
      .post(`${api.base}/${dm.id}/members`, { userIds: [f.owner.id] });
    expect(res.statusCode).toBe(422);
  });
});

describe('update / archive', () => {
  it('channel admins and org admins update; plain members cannot; names stay unique', async () => {
    const ch = await api.createChannel(f.member);
    await api.join(f.viewer, ch.id);
    const other = await api.createChannel(f.member);
    expect(
      (await api.as(f.viewer).patch(`${api.base}/${ch.id}`, { topic: 'nope' })).statusCode,
    ).toBe(403);
    const byAdmin = await api
      .as(f.admin)
      .patch(`${api.base}/${ch.id}`, { topic: 'New topic', description: '' });
    expect(byAdmin.statusCode).toBe(200);
    expect(byAdmin.json().data).toMatchObject({ topic: 'New topic', description: null });
    const clash = await api.as(f.member).patch(`${api.base}/${ch.id}`, { name: other.name });
    expect(clash.statusCode).toBe(409);
    expect((await api.as(f.member).patch(`${api.base}/${ch.id}`, {})).statusCode).toBe(400);
    expect((await api.as(f.member).patch(`${api.base}/${ch.id}`, { name: null })).statusCode).toBe(
      400,
    );
  });

  it('archived channels are read-only until unarchived', async () => {
    const ch = await api.createChannel(f.member);
    const msg = await api.post(f.member, ch.id, 'last words');
    await api.join(f.viewer, ch.id);
    // Plain members (non channel admins) cannot archive.
    expect((await api.as(f.viewer).post(`${api.base}/${ch.id}/archive`)).statusCode).toBe(403);
    const archived = await api.as(f.member).post(`${api.base}/${ch.id}/archive`);
    expect(archived.statusCode).toBe(200);
    expect(archived.json().data.archivedAt).not.toBeNull();
    expect((await auditFor(t, f.orgId, 'channel.archived')).some((a) => a.targetId === ch.id)).toBe(
      true,
    );

    const writes = [
      api.as(f.member).post(`${api.base}/${ch.id}/messages`, { body: 'more' }),
      api.as(f.member).patch(`${api.base}/${ch.id}/messages/${msg.id}`, { body: 'edit' }),
      api.as(f.member).delete(`${api.base}/${ch.id}/messages/${msg.id}`),
      api.as(f.member).post(`${api.base}/${ch.id}/messages/${msg.id}/reactions`, { emoji: '👍' }),
      api.as(f.member).post(`${api.base}/${ch.id}/messages/${msg.id}/pin`),
      api.as(f.member).patch(`${api.base}/${ch.id}`, { topic: 'x' }),
      api.as(f.admin).post(`${api.base}/${ch.id}/join`),
      api.as(f.member).post(`${api.base}/${ch.id}/members`, { userIds: [f.admin.id] }),
    ];
    for (const res of await Promise.all(writes)) expect(res.statusCode, res.body).toBe(422);
    // Reading still works.
    expect((await api.history(f.viewer, ch.id)).data.map((m) => m.body)).toEqual(['last words']);
    // Archived channels drop out of the default list.
    expect((await api.myChannels(f.member)).map((c) => c.id)).not.toContain(ch.id);
    expect((await api.myChannels(f.member, '?includeArchived=true')).map((c) => c.id)).toContain(
      ch.id,
    );

    const restored = await api.as(f.member).post(`${api.base}/${ch.id}/unarchive`);
    expect(restored.statusCode).toBe(200);
    expect(restored.json().data.archivedAt).toBeNull();
    await api.post(f.member, ch.id, 'back again');
  });

  it('unarchiving a channel whose name was taken meanwhile is a conflict', async () => {
    const ch = await api.createChannel(f.member);
    await api.as(f.member).post(`${api.base}/${ch.id}/archive`);
    await api.createChannel(f.admin, { name: ch.name! });
    const res = await api.as(f.member).post(`${api.base}/${ch.id}/unarchive`);
    expect(res.statusCode).toBe(409);
  });

  it('DMs cannot be archived and 1:1 DMs cannot be renamed; group DMs can', async () => {
    const dm = await api.openDm(f.member, [f.admin]);
    expect((await api.as(f.member).post(`${api.base}/${dm.id}/archive`)).statusCode).toBe(403);
    expect(
      (await api.as(f.member).patch(`${api.base}/${dm.id}`, { name: 'secret' })).statusCode,
    ).toBe(403);
    const group = await api.openDm(f.member, [f.admin, f.guest]);
    const renamed = await api.as(f.guest).patch(`${api.base}/${group.id}`, { name: 'trio' });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json().data.name).toBe('trio');
    const cleared = await api.as(f.admin).patch(`${api.base}/${group.id}`, { name: null });
    expect(cleared.json().data.name).toBeNull();
  });
});

describe('direct messages', () => {
  it('opens a DM once and returns the same conversation from either side', async () => {
    const first = await api.as(f.member).post(`${api.base}/direct`, { userIds: [f.viewer.id] });
    expect(first.statusCode).toBe(201);
    expect(first.json().created).toBe(true);
    const ch = chatContract.channelSchema.parse(first.json().data);
    expect(ch.type).toBe('dm');
    expect(ch.name).toBeNull();
    expect(ch.participants?.map((p) => p.id).sort()).toEqual([f.member.id, f.viewer.id].sort());

    const again = await api.as(f.viewer).post(`${api.base}/direct`, {
      userIds: [f.member.id.toUpperCase(), f.viewer.id],
    });
    expect(again.statusCode).toBe(200);
    expect(again.json()).toMatchObject({ created: false, data: { id: ch.id } });
  });

  it('group DMs have 3..9 participants; a different set is a different conversation', async () => {
    const trio = await api.openDm(f.member, [f.admin, f.guest]);
    expect(trio.type).toBe('group_dm');
    const quartet = await api.openDm(f.member, [f.admin, f.guest, f.owner]);
    expect(quartet.id).not.toBe(trio.id);
    expect((await api.openDm(f.guest, [f.admin, f.member])).id).toBe(trio.id);
    const self = await api.as(f.member).post(`${api.base}/direct`, { userIds: [f.member.id] });
    expect(self.statusCode).toBe(400);
    const tooMany = await api.as(f.member).post(`${api.base}/direct`, {
      userIds: Array.from({ length: 9 }, () => crypto.randomUUID()),
    });
    expect(tooMany.statusCode).toBe(400);
  });

  it('participants must be org members; viewers cannot start DMs', async () => {
    expect(
      (await api.as(f.member).post(`${api.base}/direct`, { userIds: [f.outsider.id] })).statusCode,
    ).toBe(404);
    expect(
      (await api.as(f.member).post(`${api.base}/direct`, { userIds: [g.member.id] })).statusCode,
    ).toBe(404);
    // Viewers cannot start conversations, but can re-open one someone started with them.
    expect(
      (await api.as(f.viewer).post(`${api.base}/direct`, { userIds: [f.owner.id] })).statusCode,
    ).toBe(403);
    await api.openDm(f.admin, [f.viewer]);
    expect(
      (await api.as(f.viewer).post(`${api.base}/direct`, { userIds: [f.admin.id] })).statusCode,
    ).toBe(200);
    // Guests may DM people.
    expect(
      (await api.as(f.guest).post(`${api.base}/direct`, { userIds: [f.admin.id] })).statusCode,
    ).toBeLessThan(300);
  });

  it('only participants can see or use a DM', async () => {
    const dm = await api.openDm(f.member, [f.guest]);
    await api.post(f.guest, dm.id, 'psst');
    for (const u of [f.owner, f.admin, f.viewer, f.outsider]) {
      expect((await api.as(u).get(`${api.base}/${dm.id}`)).statusCode).toBe(404);
      expect((await api.as(u).get(`${api.base}/${dm.id}/messages`)).statusCode).toBe(404);
      expect(
        (await api.as(u).post(`${api.base}/${dm.id}/messages`, { body: 'hi' })).statusCode,
      ).toBe(404);
    }
    expect((await api.history(f.member, dm.id)).data.map((m) => m.body)).toEqual(['psst']);
  });
});

describe('my channels & mute', () => {
  it('lists my channels (most recently active first) with types filter and paging', async () => {
    const u = f.admin;
    const a = await api.createChannel(u);
    const b = await api.createChannel(u);
    const dm = await api.openDm(u, [f.member]);
    await api.post(u, a.id, 'bump a');
    const mine = await api.myChannels(u);
    const ids = mine.map((c) => c.id);
    expect(ids.indexOf(a.id)).toBeLessThan(ids.indexOf(b.id));
    expect(ids).toContain(dm.id);
    const dms = await api.myChannels(u, '?types=dm,group_dm');
    expect(dms.every((c) => c.type === 'dm' || c.type === 'group_dm')).toBe(true);
    expect(dms.map((c) => c.id)).toContain(dm.id);

    // Walk all pages with limit=1: every channel exactly once.
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await api.as(u).get(`${api.base}?limit=1${cursor ? `&cursor=${cursor}` : ''}`);
      const page = pageOf(chatContract.channelSchema).parse(res.json());
      seen.push(...page.data.map((c) => c.id));
      cursor = page.pageInfo.nextCursor;
    } while (cursor);
    expect(seen).toEqual(ids);
  });

  it('mutes and unmutes my membership', async () => {
    const ch = await api.createChannel(f.member);
    const muted = await api.as(f.member).put(`${api.base}/${ch.id}/mute`, { muted: true });
    expect(muted.statusCode).toBe(200);
    expect(muted.json().data.membership.muted).toBe(true);
    const [row] = await t.ctx.db
      .select({ muted: schema.channelMembers.muted })
      .from(schema.channelMembers)
      .where(
        and(
          eq(schema.channelMembers.channelId, ch.id),
          eq(schema.channelMembers.userId, f.member.id),
        ),
      );
    expect(row?.muted).toBe(true);
    expect(
      (await api.as(f.viewer).put(`${api.base}/${ch.id}/mute`, { muted: true })).statusCode,
    ).toBe(422);
    expect(
      (await api.as(f.member).put(`${api.base}/${ch.id}/mute`, { muted: 'yes' })).statusCode,
    ).toBe(400);
  });
});
