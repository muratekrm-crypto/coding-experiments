import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { chatApi, type Message } from './helpers';

let t: TestApp;
let f: OrgFixture;
let api: ReturnType<typeof chatApi>;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Race');
  api = chatApi(t, f);
});

describe('concurrency', () => {
  it('concurrent posts (roots and replies) get unique, gapless sequence numbers', async () => {
    const ch = await api.createChannel(f.member, { memberIds: [f.admin.id, f.owner.id] });
    const root = await api.post(f.member, ch.id, 'root');
    const authors = [f.member, f.admin, f.owner];
    const results = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        api.as(authors[i % 3]!).post(`${api.base}/${ch.id}/messages`, {
          body: `msg ${i}`,
          ...(i % 4 === 0 ? { threadRootId: root.id } : {}),
        }),
      ),
    );
    expect(results.map((r) => r.statusCode)).toEqual(Array(30).fill(201));
    const seqs = results.map((r) => r.json().data.seq as number).sort((a, b) => a - b);
    expect(seqs).toEqual(Array.from({ length: 30 }, (_, i) => i + 2));

    const [channel] = await t.ctx.db
      .select({ last: schema.channels.lastMessageSeq })
      .from(schema.channels)
      .where(eq(schema.channels.id, ch.id));
    expect(channel?.last).toBe(31);
    const rootRow = await api.as(f.member).get(`${api.base}/${ch.id}/messages/${root.id}`);
    expect(rootRow.json().data.replyCount).toBe(8); // i = 0, 4, …, 28
  });

  it('concurrent DM opens from both sides converge on one conversation', async () => {
    const opens = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        i % 2 === 0
          ? api.as(f.member).post(`${api.base}/direct`, { userIds: [f.guest.id] })
          : api.as(f.guest).post(`${api.base}/direct`, { userIds: [f.member.id] }),
      ),
    );
    expect(opens.every((r) => r.statusCode === 200 || r.statusCode === 201)).toBe(true);
    const ids = new Set(opens.map((r) => r.json().data.id as string));
    expect(ids.size).toBe(1);
    expect(opens.filter((r) => r.json().created === true)).toHaveLength(1);
    const rows = await t.ctx.db
      .select({ id: schema.channels.id })
      .from(schema.channels)
      .where(and(eq(schema.channels.organizationId, f.orgId), eq(schema.channels.type, 'dm')));
    expect(rows.filter((r) => ids.has(r.id))).toHaveLength(1);
    const members = await t.ctx.db
      .select()
      .from(schema.channelMembers)
      .where(eq(schema.channelMembers.channelId, [...ids][0]!));
    expect(members.map((m) => m.userId).sort()).toEqual([f.member.id, f.guest.id].sort());
  });

  it('concurrent group DM opens with the same participant set create one group DM', async () => {
    const people = [f.member, f.admin, f.owner];
    const opens = await Promise.all(
      Array.from({ length: 9 }, (_, i) => {
        const me = people[i % 3]!;
        return api.as(me).post(`${api.base}/direct`, {
          userIds: people.filter((p) => p !== me).map((p) => p.id),
        });
      }),
    );
    expect(new Set(opens.map((r) => r.json().data.id)).size).toBe(1);
  });

  it('concurrent identical reactions and read markers stay consistent', async () => {
    const ch = await api.createChannel(f.member, { memberIds: [f.admin.id] });
    const msgs: Message[] = [];
    for (let i = 0; i < 5; i++) msgs.push(await api.post(f.member, ch.id, `m${i}`));
    const url = `${api.base}/${ch.id}/messages/${msgs[0]!.id}/reactions`;
    const reacts = await Promise.all(
      Array.from({ length: 8 }, () => api.as(f.admin).post(url, { emoji: '🔥' })),
    );
    expect(reacts.every((r) => r.statusCode === 200)).toBe(true);
    const rows = await t.ctx.db
      .select()
      .from(schema.messageReactions)
      .where(eq(schema.messageReactions.messageId, msgs[0]!.id));
    expect(rows).toHaveLength(1);

    // Markers sent out of order by several tabs end at the maximum.
    const marks = await Promise.all(
      [3, 1, 5, 2, 4].map((i) =>
        api.as(f.admin).post(`${api.base}/${ch.id}/read`, { seq: msgs[i - 1]!.seq }),
      ),
    );
    expect(marks.every((r) => r.statusCode === 200)).toBe(true);
    const view = await api.channel(f.admin, ch.id);
    expect(view.membership?.lastReadSeq).toBe(msgs[4]!.seq);
    expect(view.unreadCount).toBe(0);
  });

  it('two last members leaving a private channel concurrently cannot orphan it', async () => {
    const ch = await api.createChannel(f.member, { type: 'private', memberIds: [f.admin.id] });
    const res = await Promise.all([
      api.as(f.member).post(`${api.base}/${ch.id}/leave`),
      api.as(f.admin).post(`${api.base}/${ch.id}/leave`),
    ]);
    expect(res.map((r) => r.statusCode).sort()).toEqual([204, 422]);
    const left = await t.ctx.db
      .select()
      .from(schema.channelMembers)
      .where(eq(schema.channelMembers.channelId, ch.id));
    expect(left).toHaveLength(1);
  });
});
