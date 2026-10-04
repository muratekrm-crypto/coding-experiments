import { describe, expect, it } from 'vitest';
import { threadApplyEvent, windowApplyEvent, type ThreadData } from '../logic/events';
import { mergeMessages, type MessageWindow } from '../logic/messages';
import { ADA, BO, CHANNEL, ME, msg } from './fixtures';

const win = (): MessageWindow => ({
  items: mergeMessages([], [msg(1), msg(2, { replyCount: 1 }), msg(3)]),
  hasOlder: false,
  hasNewer: false,
});
const AT = '2026-10-04T12:00:00.000Z';

describe('windowApplyEvent', () => {
  it('appends message.created and ignores duplicates', () => {
    const once = windowApplyEvent(win(), { type: 'message.created', data: msg(4) }, ME);
    const twice = windowApplyEvent(once, { type: 'message.created', data: msg(4) }, ME);
    expect(twice.items.map((m) => m.seq)).toEqual([1, 2, 3, 4]);
  });

  it('applies edits, deletions, reactions, pins and reply counts in place', () => {
    const id = msg(2).id;
    let w = windowApplyEvent(
      win(),
      {
        type: 'message.updated',
        data: {
          id,
          channelId: CHANNEL,
          threadRootId: null,
          body: 'new',
          mentionedUserIds: [ME],
          editedAt: AT,
        },
      },
      ME,
    );
    expect(w.items[1]).toMatchObject({ body: 'new', editedAt: AT, mentionedUserIds: [ME] });
    w = windowApplyEvent(
      w,
      {
        type: 'message.reaction_added',
        data: { channelId: CHANNEL, messageId: id, emoji: '👍', userId: ADA },
      },
      ME,
    );
    w = windowApplyEvent(
      w,
      {
        type: 'message.reaction_added',
        data: { channelId: CHANNEL, messageId: id, emoji: '👍', userId: BO },
      },
      ME,
    );
    expect(w.items[1]!.reactions).toEqual([
      { emoji: '👍', count: 2, userIds: [ADA, BO], reacted: false },
    ]);
    w = windowApplyEvent(
      w,
      {
        type: 'message.pinned',
        data: { channelId: CHANNEL, messageId: id, pinnedById: ADA },
        at: AT,
      },
      ME,
    );
    expect(w.items[1]).toMatchObject({ pinnedAt: AT, pinnedById: ADA });
    w = windowApplyEvent(w, { type: 'reply.counted', rootId: id, delta: 1, at: AT }, ME);
    expect(w.items[1]).toMatchObject({ replyCount: 2, lastReplyAt: AT });
    w = windowApplyEvent(
      w,
      {
        type: 'message.deleted',
        data: { id, channelId: CHANNEL, seq: 2, threadRootId: null },
        at: AT,
      },
      ME,
    );
    expect(w.items[1]).toMatchObject({ body: null, deletedAt: AT, reactions: [], pinnedAt: null });
    // Edits and reactions on a tombstone are ignored.
    const after = windowApplyEvent(
      w,
      {
        type: 'message.reaction_added',
        data: { channelId: CHANNEL, messageId: id, emoji: '🎉', userId: ADA },
      },
      ME,
    );
    expect(after.items[1]!.reactions).toEqual([]);
  });

  it('returns the same window for events about unknown messages', () => {
    const w = win();
    expect(
      windowApplyEvent(
        w,
        {
          type: 'message.unpinned',
          data: { channelId: CHANNEL, messageId: 'nope', pinnedById: null },
          at: AT,
        },
        ME,
      ),
    ).toBe(w);
  });
});

describe('threadApplyEvent', () => {
  const root = msg(2);
  const thread = (): ThreadData => ({ root, replies: [], hasMore: false, nextCursor: null });

  it('adds replies of this thread only and updates the root', () => {
    const reply = msg(5, { threadRootId: root.id });
    const other = msg(6, { threadRootId: msg(1).id });
    let t = threadApplyEvent(thread(), { type: 'message.created', data: reply }, ME);
    t = threadApplyEvent(t, { type: 'message.created', data: other }, ME);
    expect(t.replies.map((m) => m.seq)).toEqual([5]);
    t = threadApplyEvent(t, { type: 'reply.counted', rootId: root.id, delta: 1, at: AT }, ME);
    expect(t.root!.replyCount).toBe(1);
    t = threadApplyEvent(
      t,
      {
        type: 'message.deleted',
        data: { id: reply.id, channelId: CHANNEL, seq: 5, threadRootId: root.id },
        at: AT,
      },
      ME,
    );
    expect(t.replies[0]!.deletedAt).toBe(AT);
  });
});
