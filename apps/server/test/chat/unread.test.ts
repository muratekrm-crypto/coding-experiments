import { beforeAll, describe, expect, it } from 'vitest';
import { chatContract, dataOf } from '@nexus/shared/contracts';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { chatApi, type Channel, type Message } from './helpers';

let t: TestApp;
let f: OrgFixture;
let api: ReturnType<typeof chatApi>;
const realtime = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  f = await createOrgFixture(t, 'Unread');
  api = chatApi(t, f);
});

async function counters(u: TestUser, channelId: string) {
  const ch = await api.channel(u, channelId);
  return { unread: ch.unreadCount, mentions: ch.mentionCount, marker: ch.membership?.lastReadSeq };
}

async function markRead(u: TestUser, channelId: string, seq?: number) {
  const res = await api
    .as(u)
    .post(`${api.base}/${channelId}/read`, seq === undefined ? {} : { seq });
  expect(res.statusCode, res.body).toBe(200);
  return dataOf(chatContract.readStateSchema).parse(res.json()).data;
}

describe('unread and mention counts', () => {
  let ch: Channel;
  beforeAll(async () => {
    ch = await api.createChannel(f.member, { memberIds: [f.admin.id, f.owner.id] });
  });

  it('count root messages by others after the marker; own messages and replies excluded', async () => {
    const root = await api.post(f.member, ch.id, `hey <@${f.admin.id}>`);
    await api.post(f.member, ch.id, 'second');
    await api.post(f.owner, ch.id, `third for <@${f.admin.id}> and <@${f.member.id}>`);
    // Thread replies — even mentioning the admin — do not count in channel badges.
    await api.post(f.owner, ch.id, `reply <@${f.admin.id}>`, { threadRootId: root.id });
    await api.post(f.member, ch.id, 'reply 2', { threadRootId: root.id });
    // The admin's own message does not count for the admin.
    await api.post(f.admin, ch.id, 'my own');

    // The admin posted at the bottom, which marks everything before as read.
    expect(await counters(f.admin, ch.id)).toMatchObject({ unread: 0, mentions: 0 });
    // The member authored two roots; the owner's root is unread and mentions them.
    expect(await counters(f.member, ch.id)).toMatchObject({ unread: 2, mentions: 1 });
    // The owner posted the third root (marker advanced to it); only "my own" is unread.
    expect(await counters(f.owner, ch.id)).toMatchObject({ unread: 1, mentions: 0 });
  });

  it('read markers are monotonic, clamp to the head and update counters', async () => {
    const c2 = await api.createChannel(f.owner, { memberIds: [f.viewer.id] });
    const msgs: Message[] = [];
    for (let i = 0; i < 4; i++) msgs.push(await api.post(f.owner, c2.id, `<@${f.viewer.id}> ${i}`));
    expect(await counters(f.viewer, c2.id)).toEqual({ unread: 4, mentions: 4, marker: 0 });

    const s1 = await markRead(f.viewer, c2.id, msgs[1]!.seq);
    expect(s1).toMatchObject({ lastReadSeq: msgs[1]!.seq, unreadCount: 2, mentionCount: 2 });
    // A stale tab cannot move the marker backwards.
    const stale = await markRead(f.viewer, c2.id, msgs[0]!.seq);
    expect(stale.lastReadSeq).toBe(msgs[1]!.seq);
    // Beyond the head clamps to the head.
    const far = await markRead(f.viewer, c2.id, 10_000);
    expect(far).toMatchObject({ lastReadSeq: msgs[3]!.seq, unreadCount: 0, mentionCount: 0 });

    const pushed = realtime.published.filter(
      (p) => p.event.type === 'channel.read' && p.rooms.includes(`user:${f.viewer.id}`),
    );
    expect(pushed.length).toBeGreaterThanOrEqual(3);
    expect(pushed.every((p) => p.rooms.length === 1)).toBe(true);
    expect(pushed.at(-1)?.event.data).toMatchObject({ channelId: c2.id, unreadCount: 0 });
  });

  it('deleted messages stop counting; omitted seq marks everything read', async () => {
    const c3 = await api.createChannel(f.owner, { memberIds: [f.member.id] });
    const a = await api.post(f.owner, c3.id, `<@${f.member.id}> one`);
    await api.post(f.owner, c3.id, 'two');
    expect(await counters(f.member, c3.id)).toMatchObject({ unread: 2, mentions: 1 });
    await api.as(f.owner).delete(`${api.base}/${c3.id}/messages/${a.id}`);
    expect(await counters(f.member, c3.id)).toMatchObject({ unread: 1, mentions: 0 });
    const all = await markRead(f.member, c3.id);
    expect(all).toMatchObject({ unreadCount: 0, lastReadSeq: 2 });
  });

  it('counters are capped at 100', async () => {
    const big = await api.createChannel(f.owner, { memberIds: [f.member.id] });
    // Batches of 15 concurrent posts: this test is about the cap, not burst handling (gapless
    // sequencing under concurrency is covered in concurrency.test.ts). An unbounded burst of 105
    // serialized writes can exceed the pool's 5 s acquire timeout on a CPU-starved CI runner.
    for (let start = 0; start < 105; start += 15) {
      await Promise.all(
        Array.from({ length: Math.min(15, 105 - start) }, (_, j) =>
          api.post(f.owner, big.id, `bulk <@${f.member.id}> ${start + j}`),
        ),
      );
    }
    expect(await counters(f.member, big.id)).toMatchObject({ unread: 100, mentions: 100 });
    const listed = (await api.myChannels(f.member)).find((c) => c.id === big.id);
    expect(listed).toMatchObject({ unreadCount: 100, mentionCount: 100, lastMessageSeq: 105 });
  });

  it('mark-all-read clears every channel and notifies my other sessions', async () => {
    const u = f.guest;
    const x = await api.createChannel(f.owner, { type: 'private', memberIds: [u.id] });
    const dm = await api.openDm(f.owner, [u]);
    await api.post(f.owner, x.id, 'x1');
    await api.post(f.owner, dm.id, 'dm1');
    const before = await api.myChannels(u);
    expect(
      before
        .filter((c) => c.unreadCount > 0)
        .map((c) => c.id)
        .sort(),
    ).toEqual([x.id, dm.id].sort());
    const res = await api.as(u).post(`${api.base}/read-all`);
    expect(res.statusCode).toBe(200);
    expect(chatContract.markAllReadResponse.parse(res.json()).data.channelIds.sort()).toEqual(
      [x.id, dm.id].sort(),
    );
    expect((await api.myChannels(u)).every((c) => c.unreadCount === 0)).toBe(true);
    const evt = realtime.published.find(
      (p) => p.event.type === 'channel.read' && p.rooms[0] === `user:${u.id}`,
    );
    expect(evt?.event.data).toMatchObject({ all: true });
    // Nothing left: a second call is a no-op.
    const again = await api.as(u).post(`${api.base}/read-all`);
    expect(again.json().data.channelIds).toEqual([]);
  });

  it('read markers require membership and a readable channel', async () => {
    const pub = await api.createChannel(f.owner);
    expect((await api.as(f.viewer).post(`${api.base}/${pub.id}/read`, {})).statusCode).toBe(422);
    const priv = await api.createChannel(f.owner, { type: 'private' });
    expect((await api.as(f.admin).post(`${api.base}/${priv.id}/read`, {})).statusCode).toBe(404);
    expect((await api.as(f.owner).post(`${api.base}/${pub.id}/read`, { seq: -1 })).statusCode).toBe(
      400,
    );
    expect(
      (await api.as(f.owner).post(`${api.base}/${pub.id}/read`, { seq: '3' })).statusCode,
    ).toBe(400);
  });
});
