import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { chatContract, dataOf, pageOf } from '@nexus/shared/contracts';
import { schema, uuidv7 } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { auditFor, chatApi, outboxEventsFor, type Channel } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let api: ReturnType<typeof chatApi>;
const realtime = new RecordingRealtimePublisher();

/** Public channel created by the member, joined by admin + viewer, plus a guest-only private one. */
let pub: Channel;

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([createOrgFixture(t, 'Msg A'), createOrgFixture(t, 'Msg B')]);
  api = chatApi(t, f);
  pub = await api.createChannel(f.member);
  await api.join(f.admin, pub.id);
  await api.join(f.viewer, pub.id);
});

const msgUrl = (channelId: string, messageId?: string) =>
  `${api.base}/${channelId}/messages${messageId ? `/${messageId}` : ''}`;

describe('posting', () => {
  it('posts a message, emits message.created and publishes to the channel room', async () => {
    const res = await api
      .as(f.member)
      .post(msgUrl(pub.id), { body: `Hello <@${f.admin.id}> and <@${f.guest.id}>` });
    expect(res.statusCode, res.body).toBe(201);
    const msg = dataOf(chatContract.messageSchema).parse(res.json()).data;
    expect(msg).toMatchObject({
      channelId: pub.id,
      authorId: f.member.id,
      author: { id: f.member.id, name: f.member.name },
      threadRootId: null,
      replyCount: 0,
      editedAt: null,
      deletedAt: null,
      reactions: [],
      attachments: [],
    });
    expect(msg.mentionedUserIds).toEqual([f.admin.id, f.guest.id]);
    expect(msg.seq).toBeGreaterThan(0);

    const [event] = await outboxEventsFor(t, msg.id);
    expect(event?.type).toBe('message.created');
    const payload = event!.payload as {
      message: { mentionedUserIds: string[]; excerpt: string; threadRootId: string | null };
      channel: { id: string; type: string; name: string | null };
    };
    // The guest cannot read this public channel, so they are not told about the mention.
    expect(payload.message.mentionedUserIds).toEqual([f.admin.id]);
    expect(payload.channel).toEqual({ id: pub.id, type: 'public', name: pub.name });
    expect(payload).not.toHaveProperty('threadParticipantIds');

    const published = realtime.published.find(
      (p) => p.event.type === 'message.created' && (p.event.data as { id: string }).id === msg.id,
    );
    expect(published?.rooms).toEqual([`channel:${pub.id}`]);
  });

  it('validates the body and mentions', async () => {
    for (const body of [
      { body: '' },
      { body: '   \n ' },
      { body: 'x'.repeat(8001) },
      { body: 'ok', extra: true },
      { body: 'ok', attachmentIds: ['nope'] },
      { body: 'bell \u0007' },
    ]) {
      const res = await api.as(f.member).post(msgUrl(pub.id), body);
      expect(res.statusCode, JSON.stringify(body).slice(0, 60)).toBe(400);
    }
    // Mentions must be members of this organization.
    for (const id of [f.outsider.id, g.member.id]) {
      const res = await api.as(f.member).post(msgUrl(pub.id), { body: `hey <@${id}>` });
      expect(res.statusCode).toBe(404);
    }
    const before = await api.channel(f.member, pub.id);
    await api.post(f.member, pub.id, 'x'.repeat(8000));
    // Failed posts never consumed a sequence number.
    expect((await api.channel(f.member, pub.id)).lastMessageSeq).toBe(before.lastMessageSeq + 1);
  });

  it('role boundaries: viewers read but never post; non-members cannot post', async () => {
    expect((await api.history(f.viewer, pub.id)).data.length).toBeGreaterThan(0);
    expect((await api.as(f.viewer).post(msgUrl(pub.id), { body: 'hi' })).statusCode).toBe(403);
    // Owner can read the public channel but must join to post.
    expect((await api.as(f.owner).post(msgUrl(pub.id), { body: 'hi' })).statusCode).toBe(403);
    expect((await api.as(f.guest).post(msgUrl(pub.id), { body: 'hi' })).statusCode).toBe(404);
    expect((await api.as(f.guest).get(msgUrl(pub.id))).statusCode).toBe(404);
    expect((await api.as(f.outsider).get(msgUrl(pub.id))).statusCode).toBe(404);
  });

  it('guests only see and post in channels they were added to', async () => {
    const ch = await api.createChannel(f.member, { type: 'private', memberIds: [f.guest.id] });
    await api.post(f.guest, ch.id, 'guest here');
    const mine = await api.myChannels(f.guest);
    expect(mine.map((c) => c.id)).toContain(ch.id);
    expect(mine.map((c) => c.id)).not.toContain(pub.id);
  });

  it('links pending attachments owned by the author', async () => {
    const mk = async (uploader: TestUser) => {
      const id = uuidv7();
      await t.ctx.db.insert(schema.attachments).values({
        id,
        organizationId: f.orgId,
        uploaderId: uploader.id,
        storageKey: `${f.orgId}/test/${id}`,
        filename: 'diagram.png',
        contentType: 'image/png',
        sizeBytes: 1234,
        sha256: 'a'.repeat(64),
      });
      return id;
    };
    const mine = await mk(f.member);
    const msg = await api.post(f.member, pub.id, 'see attached', { attachmentIds: [mine] });
    expect(msg.attachments).toEqual([
      { id: mine, filename: 'diagram.png', contentType: 'image/png', sizeBytes: 1234 },
    ]);
    // Reusing it, or someone else's upload, is rejected (and rolls the post back).
    const reuse = await api
      .as(f.member)
      .post(msgUrl(pub.id), { body: 'again', attachmentIds: [mine] });
    expect(reuse.statusCode).toBe(400);
    const theirs = await mk(f.admin);
    const steal = await api
      .as(f.member)
      .post(msgUrl(pub.id), { body: 'steal', attachmentIds: [theirs] });
    expect(steal.statusCode).toBe(400);
  });

  it('rate limits posting per user', async () => {
    const limited = await createTestApp({ rateLimit: true });
    const h = await createOrgFixture(limited, 'Rate');
    const lapi = chatApi(limited, h);
    const ch = await lapi.createChannel(h.member);
    const results: number[] = [];
    for (let i = 0; i < 121; i++) {
      results.push(
        (await lapi.as(h.member).post(`${lapi.base}/${ch.id}/messages`, { body: `m${i}` }))
          .statusCode,
      );
    }
    expect(results.filter((s) => s === 201)).toHaveLength(120);
    expect(results.at(-1)).toBe(429);
  });
});

describe('threads', () => {
  it('replies bump the root, stay out of the main history and notify participants', async () => {
    const ch = await api.createChannel(f.member);
    await api.join(f.admin, ch.id);
    await api.join(f.owner, ch.id);
    const root = await api.post(f.member, ch.id, 'root');
    await api.post(f.admin, ch.id, 'first reply', { threadRootId: root.id });
    const reply = await api.post(f.owner, ch.id, `second <@${f.member.id}>`, {
      threadRootId: root.id,
    });
    expect(reply.threadRootId).toBe(root.id);

    const after = await api.as(f.member).get(msgUrl(ch.id, root.id));
    expect(after.json().data).toMatchObject({ replyCount: 2 });
    expect(after.json().data.lastReplyAt).not.toBeNull();

    const main = await api.history(f.member, ch.id);
    expect(main.data.map((m) => m.id)).toEqual([root.id]);

    const replies = await api.as(f.viewer).get(`${msgUrl(ch.id, root.id)}/replies`);
    expect(replies.statusCode).toBe(200);
    const page = pageOf(chatContract.messageSchema).parse(replies.json());
    expect(page.data.map((m) => m.body)).toEqual(['first reply', `second <@${f.member.id}>`]);

    const [event] = await outboxEventsFor(t, reply.id);
    expect(event?.payload).toMatchObject({
      message: { threadRootId: root.id, mentionedUserIds: [f.member.id] },
      threadRootAuthorId: f.member.id,
      threadParticipantIds: [f.admin.id],
    });
  });

  it('thread roots must be root messages of the same channel', async () => {
    const ch = await api.createChannel(f.member);
    const other = await api.createChannel(f.member);
    const root = await api.post(f.member, ch.id, 'root');
    const reply = await api.post(f.member, ch.id, 'reply', { threadRootId: root.id });
    const foreignRoot = await api.post(f.member, other.id, 'elsewhere');
    expect(
      (await api.as(f.member).post(msgUrl(ch.id), { body: 'x', threadRootId: reply.id }))
        .statusCode,
    ).toBe(422);
    expect(
      (await api.as(f.member).post(msgUrl(ch.id), { body: 'x', threadRootId: foreignRoot.id }))
        .statusCode,
    ).toBe(404);
    const gch = await chatApi(t, g).createChannel(g.member);
    const gmsg = await chatApi(t, g).post(g.member, gch.id, 'other tenant');
    expect(
      (await api.as(f.member).post(msgUrl(ch.id), { body: 'x', threadRootId: gmsg.id })).statusCode,
    ).toBe(404);
    // Replies of a reply are not a thread.
    expect((await api.as(f.member).get(`${msgUrl(ch.id, reply.id)}/replies`)).statusCode).toBe(404);
    // Deleted roots accept no new replies.
    await api.as(f.member).delete(msgUrl(ch.id, root.id));
    expect(
      (await api.as(f.member).post(msgUrl(ch.id), { body: 'late', threadRootId: root.id }))
        .statusCode,
    ).toBe(422);
  });
});

describe('edit & delete', () => {
  it('only the author edits; edits record editedAt and newly mentioned users', async () => {
    const msg = await api.post(f.member, pub.id, `hi <@${f.admin.id}>`);
    for (const u of [f.admin, f.owner, f.viewer]) {
      expect((await api.as(u).patch(msgUrl(pub.id, msg.id), { body: 'hacked' })).statusCode).toBe(
        403,
      );
    }
    expect((await api.as(f.guest).patch(msgUrl(pub.id, msg.id), { body: 'x' })).statusCode).toBe(
      404,
    );
    const res = await api
      .as(f.member)
      .patch(msgUrl(pub.id, msg.id), { body: `hi <@${f.admin.id}> <@${f.owner.id}>` });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data.editedAt).not.toBeNull();
    expect(res.json().data.mentionedUserIds).toEqual([f.admin.id, f.owner.id]);
    const events = await outboxEventsFor(t, msg.id);
    const updated = events.find((e) => e.type === 'message.updated');
    expect(updated?.payload).toMatchObject({
      message: { mentionedUserIds: [f.admin.id, f.owner.id], newlyMentionedUserIds: [f.owner.id] },
    });
    expect((await api.as(f.member).patch(msgUrl(pub.id, msg.id), { body: '' })).statusCode).toBe(
      400,
    );
  });

  it('authors, channel admins and org admins delete; others cannot', async () => {
    const ch = await api.createChannel(f.member); // member is channel admin
    await api.join(f.admin, ch.id);
    await api.join(f.viewer, ch.id);
    await api.join(f.owner, ch.id);
    const byOwner = await api.post(f.owner, ch.id, 'owner says');
    const byAdmin = await api.post(f.admin, ch.id, 'admin says');
    const byMember = await api.post(f.member, ch.id, 'member says');

    // Viewer (not author, no rights) and a plain member author-mismatch are refused.
    expect((await api.as(f.viewer).delete(msgUrl(ch.id, byMember.id))).statusCode).toBe(403);
    const plain = await api.createChannel(f.admin);
    await api.join(f.member, plain.id);
    const adminMsg = await api.post(f.admin, plain.id, 'not yours');
    expect((await api.as(f.member).delete(msgUrl(plain.id, adminMsg.id))).statusCode).toBe(403);

    // Channel admin (member role) moderates; org admin moderates; author deletes own.
    expect((await api.as(f.member).delete(msgUrl(ch.id, byOwner.id))).statusCode).toBe(204);
    expect((await api.as(f.admin).delete(msgUrl(ch.id, byMember.id))).statusCode).toBe(204);
    expect((await api.as(f.admin).delete(msgUrl(ch.id, byAdmin.id))).statusCode).toBe(204);
    // Idempotent.
    expect((await api.as(f.admin).delete(msgUrl(ch.id, byAdmin.id))).statusCode).toBe(204);

    const moderated = await auditFor(t, f.orgId, 'message.moderated');
    expect(moderated.map((a) => a.targetId)).toEqual(
      expect.arrayContaining([byOwner.id, byMember.id]),
    );
    expect(moderated.map((a) => a.targetId)).not.toContain(byAdmin.id);
    expect((await outboxEventsFor(t, byOwner.id)).map((e) => e.type)).toContain('message.deleted');
  });

  it('deleted messages become tombstones in history; content, reactions and pins are gone', async () => {
    const ch = await api.createChannel(f.member);
    await api.join(f.admin, ch.id);
    const a = await api.post(f.member, ch.id, `secret <@${f.admin.id}>`);
    const b = await api.post(f.member, ch.id, 'keeps');
    await api.as(f.admin).post(`${msgUrl(ch.id, a.id)}/reactions`, { emoji: '👀' });
    await api.as(f.admin).post(`${msgUrl(ch.id, a.id)}/pin`);
    expect((await api.as(f.member).delete(msgUrl(ch.id, a.id))).statusCode).toBe(204);

    const history = await api.history(f.admin, ch.id);
    expect(history.data.map((m) => m.id)).toEqual([a.id, b.id]);
    expect(history.data[0]).toMatchObject({
      body: null,
      mentionedUserIds: [],
      reactions: [],
      pinnedAt: null,
    });
    expect(history.data[0]!.deletedAt).not.toBeNull();
    const [row] = await t.ctx.db
      .select({ body: schema.messages.body })
      .from(schema.messages)
      .where(eq(schema.messages.id, a.id));
    expect(row?.body).toBe('');
    expect((await api.as(f.member).get(`${api.base}/${ch.id}/pins`)).json().data).toEqual([]);
    // Edits, reactions and pins on a tombstone are rejected.
    expect(
      (await api.as(f.member).patch(msgUrl(ch.id, a.id), { body: 'resurrect' })).statusCode,
    ).toBe(422);
    expect(
      (await api.as(f.admin).post(`${msgUrl(ch.id, a.id)}/reactions`, { emoji: '👀' })).statusCode,
    ).toBe(422);
    expect((await api.as(f.admin).post(`${msgUrl(ch.id, a.id)}/pin`)).statusCode).toBe(422);
  });

  it('deleting a reply decrements the live reply count; the thread keeps a tombstone', async () => {
    const ch = await api.createChannel(f.member);
    const root = await api.post(f.member, ch.id, 'root');
    const r1 = await api.post(f.member, ch.id, 'r1', { threadRootId: root.id });
    await api.post(f.member, ch.id, 'r2', { threadRootId: root.id });
    await api.as(f.member).delete(msgUrl(ch.id, r1.id));
    expect((await api.as(f.member).get(msgUrl(ch.id, root.id))).json().data.replyCount).toBe(1);
    const replies = await api.as(f.member).get(`${msgUrl(ch.id, root.id)}/replies`);
    expect(replies.json().data.map((m: { body: string | null }) => m.body)).toEqual([null, 'r2']);
  });
});

describe('reactions & pins', () => {
  it('reactions are idempotent per user and emoji and aggregate per message', async () => {
    const msg = await api.post(f.member, pub.id, 'react to me');
    const url = `${msgUrl(pub.id, msg.id)}/reactions`;
    for (let i = 0; i < 2; i++) {
      const res = await api.as(f.admin).post(url, { emoji: '👍' });
      expect(res.statusCode).toBe(200);
    }
    const res = await api.as(f.member).post(url, { emoji: '👍' });
    await api.as(f.member).post(url, { emoji: 'tada' });
    expect(res.json().data).toEqual([
      { emoji: '👍', count: 2, userIds: [f.admin.id, f.member.id], reacted: true },
    ]);
    const view = await api.as(f.admin).get(msgUrl(pub.id, msg.id));
    expect(view.json().data.reactions).toEqual([
      { emoji: '👍', count: 2, userIds: [f.admin.id, f.member.id], reacted: true },
      { emoji: 'tada', count: 1, userIds: [f.member.id], reacted: false },
    ]);

    const removed = await api.as(f.admin).delete(`${url}/${encodeURIComponent('👍')}`);
    expect(removed.statusCode).toBe(200);
    expect(removed.json().data[0]).toMatchObject({ emoji: '👍', count: 1, reacted: false });
    const again = await api.as(f.admin).delete(`${url}/${encodeURIComponent('👍')}`);
    expect(again.statusCode).toBe(200);
    expect(
      realtime.published.filter(
        (p) =>
          p.event.type === 'message.reaction_removed' &&
          (p.event.data as { messageId: string }).messageId === msg.id,
      ),
    ).toHaveLength(1);
  });

  it('validates emoji and enforces who may react', async () => {
    const msg = await api.post(f.member, pub.id, 'emoji rules');
    const url = `${msgUrl(pub.id, msg.id)}/reactions`;
    expect((await api.as(f.member).post(url, { emoji: 'not an emoji' })).statusCode).toBe(400);
    expect((await api.as(f.member).post(url, { emoji: '<b>' })).statusCode).toBe(400);
    expect((await api.as(f.viewer).post(url, { emoji: '👍' })).statusCode).toBe(403);
    expect((await api.as(f.guest).post(url, { emoji: '👍' })).statusCode).toBe(404);
  });

  it('pins and unpins idempotently; viewers cannot pin; pins list newest first', async () => {
    const ch = await api.createChannel(f.member);
    await api.join(f.viewer, ch.id);
    const a = await api.post(f.member, ch.id, 'pin a');
    const b = await api.post(f.member, ch.id, 'pin b');
    expect((await api.as(f.viewer).post(`${msgUrl(ch.id, a.id)}/pin`)).statusCode).toBe(403);
    const pinned = await api.as(f.member).post(`${msgUrl(ch.id, a.id)}/pin`);
    expect(pinned.statusCode).toBe(200);
    expect(pinned.json().data).toMatchObject({ pinnedById: f.member.id });
    await api.as(f.member).post(`${msgUrl(ch.id, a.id)}/pin`);
    await api.as(f.member).post(`${msgUrl(ch.id, b.id)}/pin`);
    const pins = await api.as(f.viewer).get(`${api.base}/${ch.id}/pins`);
    expect(pins.json().data.map((m: { id: string }) => m.id)).toEqual([b.id, a.id]);
    const unpinned = await api.as(f.member).delete(`${msgUrl(ch.id, a.id)}/pin`);
    expect(unpinned.json().data.pinnedAt).toBeNull();
    expect((await api.as(f.member).delete(`${msgUrl(ch.id, a.id)}/pin`)).statusCode).toBe(200);
    const after = await api.as(f.viewer).get(`${api.base}/${ch.id}/pins`);
    expect(after.json().data.map((m: { id: string }) => m.id)).toEqual([b.id]);
  });
});

describe('history paging', () => {
  let ch: Channel;
  let seqs: number[];
  beforeAll(async () => {
    ch = await api.createChannel(f.member);
    seqs = [];
    for (let i = 1; i <= 7; i++) {
      const m = await api.post(f.member, ch.id, `m${i}`);
      seqs.push(m.seq);
      // A reply in between must not disturb root paging.
      if (i === 3) await api.post(f.member, ch.id, 'reply', { threadRootId: m.id });
    }
  });

  const bodies = (p: { data: { body: string | null }[] }) => p.data.map((m) => m.body);

  it('latest page, then older pages via before', async () => {
    const p1 = await api.history(f.member, ch.id, '?limit=3');
    expect(bodies(p1)).toEqual(['m5', 'm6', 'm7']);
    expect(p1.pageInfo).toMatchObject({ hasMore: true, hasOlder: true, hasNewer: false });
    const p2 = await api.history(f.member, ch.id, `?limit=3&before=${p1.pageInfo.nextCursor}`);
    expect(bodies(p2)).toEqual(['m2', 'm3', 'm4']);
    expect(p2.pageInfo).toMatchObject({ hasOlder: true, hasNewer: true });
    const p3 = await api.history(f.member, ch.id, `?limit=3&before=${p2.pageInfo.nextCursor}`);
    expect(bodies(p3)).toEqual(['m1']);
    expect(p3.pageInfo).toMatchObject({ hasMore: false, nextCursor: null, hasOlder: false });
  });

  it('after pages forward; around centres on a message', async () => {
    const fwd = await api.history(f.member, ch.id, `?limit=2&after=${seqs[1]}`);
    expect(bodies(fwd)).toEqual(['m3', 'm4']);
    expect(fwd.pageInfo).toMatchObject({ hasMore: true, hasOlder: true, hasNewer: true });
    expect(fwd.pageInfo.nextCursor).toBe(String(seqs[3]));
    const tail = await api.history(f.member, ch.id, `?limit=10&after=${seqs[5]}`);
    expect(bodies(tail)).toEqual(['m7']);
    expect(tail.pageInfo).toMatchObject({ hasMore: false, hasNewer: false });

    const around = await api.history(f.member, ch.id, `?limit=3&around=${seqs[3]}`);
    expect(bodies(around)).toEqual(['m3', 'm4', 'm5']);
    expect(around.pageInfo).toMatchObject({ hasOlder: true, hasNewer: true });
    const edge = await api.history(f.member, ch.id, `?limit=4&around=${seqs[0]}`);
    expect(bodies(edge)).toEqual(['m1', 'm2']);
    expect(edge.pageInfo.hasOlder).toBe(false);
  });

  it('rejects conflicting or invalid cursors', async () => {
    for (const qs of ['?before=1&after=2', '?limit=0', '?limit=101', '?before=-1', '?around=x']) {
      expect((await api.as(f.member).get(`${msgUrl(ch.id)}${qs}`)).statusCode, qs).toBe(400);
    }
  });
});

describe('search', () => {
  it('finds messages by word prefix within a readable channel, newest first', async () => {
    const ch = await api.createChannel(f.member);
    await api.post(f.member, ch.id, 'Deploying the release candidate');
    await api.post(f.member, ch.id, 'unrelated chatter');
    const hit = await api.post(f.member, ch.id, 'deploy finished');
    const gone = await api.post(f.member, ch.id, 'deploy secret');
    await api.as(f.member).delete(msgUrl(ch.id, gone.id));
    await api.join(f.viewer, ch.id);

    const res = await api.as(f.viewer).get(`${msgUrl(ch.id)}/search?q=depl`);
    expect(res.statusCode).toBe(200);
    const page = pageOf(chatContract.messageSchema).parse(res.json());
    expect(page.data.map((m) => m.body)).toEqual([
      'deploy finished',
      'Deploying the release candidate',
    ]);
    expect(page.data[0]!.id).toBe(hit.id);

    const paged = await api.as(f.viewer).get(`${msgUrl(ch.id)}/search?q=deploy&limit=1`);
    expect(paged.json().data.map((m: { id: string }) => m.id)).toEqual([hit.id]);
    const next = await api
      .as(f.viewer)
      .get(`${msgUrl(ch.id)}/search?q=deploy&limit=1&cursor=${paged.json().pageInfo.nextCursor}`);
    expect(next.json().data.map((m: { body: string }) => m.body)).toEqual([
      'Deploying the release candidate',
    ]);
    // Operators are not interpreted.
    expect(
      (await api.as(f.viewer).get(`${msgUrl(ch.id)}/search?q=${encodeURIComponent("de' & !(")}`))
        .statusCode,
    ).toBe(200);
    expect((await api.as(f.viewer).get(`${msgUrl(ch.id)}/search?q=`)).statusCode).toBe(400);
  });

  it('cannot search channels the caller cannot read', async () => {
    const priv = await api.createChannel(f.member, { type: 'private' });
    await api.post(f.member, priv.id, 'classified plans');
    for (const u of [f.admin, f.owner, f.guest]) {
      expect((await api.as(u).get(`${msgUrl(priv.id)}/search?q=classified`)).statusCode).toBe(404);
    }
  });
});

describe('cross-tenant and cross-channel message ids', () => {
  it('message ids must belong to the addressed channel in this organization', async () => {
    const other = await api.createChannel(f.member);
    const otherMsg = await api.post(f.member, other.id, 'other channel');
    const gapi = chatApi(t, g);
    const gch = await gapi.createChannel(g.member);
    const gmsg = await gapi.post(g.member, gch.id, 'other tenant');
    for (const id of [otherMsg.id, gmsg.id]) {
      for (const res of await Promise.all([
        api.as(f.member).get(msgUrl(pub.id, id)),
        api.as(f.member).patch(msgUrl(pub.id, id), { body: 'x' }),
        api.as(f.member).delete(msgUrl(pub.id, id)),
        api.as(f.member).post(`${msgUrl(pub.id, id)}/reactions`, { emoji: '👍' }),
        api.as(f.member).post(`${msgUrl(pub.id, id)}/pin`),
        api.as(f.member).get(`${msgUrl(pub.id, id)}/replies`),
      ])) {
        expect(res.statusCode).toBe(404);
      }
    }
    // The foreign message is untouched.
    const [row] = await t.ctx.db
      .select({ body: schema.messages.body, deletedAt: schema.messages.deletedAt })
      .from(schema.messages)
      .where(and(eq(schema.messages.id, gmsg.id)));
    expect(row).toEqual({ body: 'other tenant', deletedAt: null });
  });
});
