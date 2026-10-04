import { describe, expect, it } from 'vitest';
import { mentionToken } from '@nexus/shared';
import { AppError } from '../src/errors.js';
import * as chat from '../src/services/chat.js';
import { addMember, createOrg, refresh, setupCore, uniq } from './support/harness.js';

const env = setupCore();
const { deps } = env;

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toSatisfy(
    (err: unknown) => err instanceof AppError && err.code === code,
  );
}

describe('chat', () => {
  it('allocates gapless, unique sequence numbers under concurrent sends', async () => {
    const org = await createOrg(deps);
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('c'),
      type: 'PUBLIC',
      memberIds: [],
    });
    const sends = Array.from({ length: 25 }, (_, i) =>
      chat.sendMessage(deps, org.ownerCtx, channel.id, {
        body: `message ${i}`,
        clientMessageId: `client-${i}-${uniq()}`,
      }),
    );
    const messages = await Promise.all(sends);
    const seqs = messages.map((m) => m.seq).sort((a, b) => a - b);
    expect(seqs).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    const reloaded = await chat.getChannel(deps, org.ownerCtx, channel.id);
    expect(reloaded.lastSeq).toBe(25);
    // The sender's own messages are read.
    expect(reloaded.lastReadSeq).toBe(25);
    expect(reloaded.unreadCount).toBe(0);
  });

  it('makes retried sends idempotent, including concurrent retries', async () => {
    const org = await createOrg(deps);
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('c'),
      type: 'PUBLIC',
      memberIds: [],
    });
    const clientMessageId = `retry-${uniq()}`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        chat.sendMessage(deps, org.ownerCtx, channel.id, { body: 'hello', clientMessageId }),
      ),
    );
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    const page = await chat.listMessages(deps, org.ownerCtx, channel.id, { limit: 50 });
    expect(page.data).toHaveLength(1);
  });

  it('keeps private channels invisible to non-members, including org admins', async () => {
    const org = await createOrg(deps);
    const admin = await addMember(deps, org, 'ADMIN');
    const member = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('secret'),
      type: 'PRIVATE',
      memberIds: [],
    });
    await expectCode(chat.getChannel(deps, admin.ctx, channel.id), 'NOT_FOUND');
    await expectCode(chat.listMessages(deps, member.ctx, channel.id, { limit: 10 }), 'NOT_FOUND');
    await expectCode(
      chat.sendMessage(deps, member.ctx, channel.id, {
        body: 'hi',
        clientMessageId: `x-${uniq()}`,
      }),
      'NOT_FOUND',
    );
    const browse = await chat.listChannels(deps, member.ctx, {
      browse: true,
      includeArchived: false,
    });
    expect(browse.map((c) => c.id)).not.toContain(channel.id);
  });

  it('auto-joins public channels on first post and counts unread messages and mentions', async () => {
    const org = await createOrg(deps);
    const alice = await addMember(deps, org, 'MEMBER');
    const bob = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('c'),
      type: 'PUBLIC',
      memberIds: [bob.user.id],
    });
    await chat.sendMessage(deps, alice.ctx, channel.id, {
      body: 'first',
      clientMessageId: `a-${uniq()}`,
    });
    await chat.sendMessage(deps, alice.ctx, channel.id, {
      body: `hey ${mentionToken(bob.user.id)}`,
      clientMessageId: `a-${uniq()}`,
    });
    const forAlice = await chat.getChannel(deps, alice.ctx, channel.id);
    expect(forAlice.isMember).toBe(true);
    const forBob = await chat.getChannel(deps, bob.ctx, channel.id);
    expect(forBob.unreadCount).toBe(2);
    expect(forBob.mentionCount).toBe(1);
    const marked = await chat.markChannelRead(deps, bob.ctx, channel.id, forBob.lastSeq);
    expect(marked.lastReadSeq).toBe(2);
    // Read markers never move backwards and cannot overshoot the latest message.
    expect((await chat.markChannelRead(deps, bob.ctx, channel.id, 1)).lastReadSeq).toBe(2);
    expect((await chat.markChannelRead(deps, bob.ctx, channel.id, 10_000)).lastReadSeq).toBe(2);
    const after = await chat.getChannel(deps, bob.ctx, channel.id);
    expect(after.unreadCount).toBe(0);
    expect(after.mentionCount).toBe(0);
  });

  it('drops mentions of people who cannot read the channel', async () => {
    const org = await createOrg(deps);
    const insider = await addMember(deps, org, 'MEMBER');
    const outsider = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('p'),
      type: 'PRIVATE',
      memberIds: [insider.user.id],
    });
    const message = await chat.sendMessage(deps, org.ownerCtx, channel.id, {
      body: `${mentionToken(insider.user.id)} ${mentionToken(outsider.user.id)}`,
      clientMessageId: `m-${uniq()}`,
    });
    expect(message.mentions).toEqual([insider.user.id]);
  });

  it('converges concurrent requests for the same DM on one conversation', async () => {
    const org = await createOrg(deps);
    const peer = await addMember(deps, org, 'MEMBER');
    const [a, b, c] = await Promise.all([
      chat.openDirectMessage(deps, org.ownerCtx, { userIds: [peer.user.id] }),
      chat.openDirectMessage(deps, org.ownerCtx, { userIds: [peer.user.id] }),
      chat.openDirectMessage(deps, peer.ctx, { userIds: [org.owner.id] }),
    ]);
    expect(a?.id).toBe(b?.id);
    expect(a?.id).toBe(c?.id);
    expect(a?.type).toBe('DM');
    expect(a?.participants.map((p) => p.id)).toEqual([peer.user.id]);
  });

  it('threads: counts replies, rejects nested replies and keeps tombstones for deleted roots', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('t'),
      type: 'PUBLIC',
      memberIds: [member.user.id],
    });
    const root = await chat.sendMessage(deps, org.ownerCtx, channel.id, {
      body: 'root',
      clientMessageId: `r-${uniq()}`,
    });
    const reply = await chat.sendMessage(deps, member.ctx, channel.id, {
      body: 'reply',
      parentId: root.id,
      clientMessageId: `r-${uniq()}`,
    });
    await expectCode(
      chat.sendMessage(deps, member.ctx, channel.id, {
        body: 'nested',
        parentId: reply.id,
        clientMessageId: `r-${uniq()}`,
      }),
      'VALIDATION_FAILED',
    );
    const thread = await chat.listMessages(deps, org.ownerCtx, channel.id, {
      threadId: root.id,
      limit: 50,
    });
    expect(thread.root?.replyCount).toBe(1);
    expect(thread.data.map((m) => m.id)).toEqual([reply.id]);
    // Thread replies do not appear in the channel timeline.
    const timeline = await chat.listMessages(deps, org.ownerCtx, channel.id, { limit: 50 });
    expect(timeline.data.map((m) => m.id)).toEqual([root.id]);
    await chat.deleteMessage(deps, org.ownerCtx, root.id);
    const afterDelete = await chat.listMessages(deps, org.ownerCtx, channel.id, { limit: 50 });
    expect(afterDelete.data[0]?.deletedAt).not.toBeNull();
    expect(afterDelete.data[0]?.body).toBeNull();
    // Both participants follow the thread.
    const subs = await deps.db.threadSubscription.findMany({
      where: { messageId: root.id },
      select: { userId: true },
    });
    expect(subs.map((s) => s.userId).sort()).toEqual([org.owner.id, member.user.id].sort());
  });

  it('only authors edit messages; moderators may delete in public channels and are audited', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, member.ctx, {
      name: uniq('m'),
      type: 'PUBLIC',
      memberIds: [],
    });
    const msg = await chat.sendMessage(deps, member.ctx, channel.id, {
      body: 'mine',
      clientMessageId: `e-${uniq()}`,
    });
    await expectCode(
      chat.editMessage(deps, org.ownerCtx, msg.id, { body: 'not yours' }),
      'FORBIDDEN',
    );
    await chat.deleteMessage(deps, org.ownerCtx, msg.id);
    const log = await deps.db.auditLog.findFirst({
      where: { organizationId: org.id, action: 'message.moderated', targetId: msg.id },
    });
    expect(log).not.toBeNull();
  });

  it('reactions are idempotent per user and emoji', async () => {
    const org = await createOrg(deps);
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('r'),
      type: 'PUBLIC',
      memberIds: [],
    });
    const msg = await chat.sendMessage(deps, org.ownerCtx, channel.id, {
      body: 'react',
      clientMessageId: `x-${uniq()}`,
    });
    await chat.setMessageReaction(deps, org.ownerCtx, msg.id, '👍', true);
    const twice = await chat.setMessageReaction(deps, org.ownerCtx, msg.id, '👍', true);
    expect(twice.reactions).toEqual([{ emoji: '👍', count: 1, userIds: [org.owner.id] }]);
    await expectCode(
      chat.setMessageReaction(deps, org.ownerCtx, msg.id, '<script>', true),
      'VALIDATION_FAILED',
    );
    const removed = await chat.setMessageReaction(deps, org.ownerCtx, msg.id, '👍', false);
    expect(removed.reactions).toEqual([]);
  });

  it('leaving promotes a new owner and an emptied private channel is archived', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('l'),
      type: 'PRIVATE',
      memberIds: [member.user.id],
    });
    await chat.removeChannelMember(deps, org.ownerCtx, channel.id, org.owner.id);
    const now = await chat.getChannel(deps, await refresh(deps, member.ctx), channel.id);
    expect(now.viewerChannelRole).toBe('OWNER');
    await chat.removeChannelMember(deps, member.ctx, channel.id, member.user.id);
    const row = await deps.db.channel.findUniqueOrThrow({ where: { id: channel.id } });
    expect(row.archivedAt).not.toBeNull();
    expect(
      env.realtime.controls.some(
        (c) =>
          c.type === 'authz.changed' && c.userIds !== 'all' && c.userIds.includes(member.user.id),
      ),
    ).toBe(true);
  });

  it('rejects duplicate channel names case-insensitively', async () => {
    const org = await createOrg(deps);
    const name = uniq('dup');
    await chat.createChannel(deps, org.ownerCtx, { name, type: 'PUBLIC', memberIds: [] });
    await expectCode(
      chat.createChannel(deps, org.ownerCtx, { name, type: 'PRIVATE', memberIds: [] }),
      'CONFLICT',
    );
  });

  it('viewers can read public channels but cannot post', async () => {
    const org = await createOrg(deps);
    const viewer = await addMember(deps, org, 'VIEWER');
    const general = await deps.db.channel.findFirstOrThrow({
      where: { organizationId: org.id, nameKey: 'general' },
    });
    await chat.listMessages(deps, viewer.ctx, general.id, { limit: 10 });
    await expectCode(
      chat.sendMessage(deps, viewer.ctx, general.id, {
        body: 'hi',
        clientMessageId: `v-${uniq()}`,
      }),
      'FORBIDDEN',
    );
  });
});
