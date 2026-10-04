import { describe, expect, it } from 'vitest';
import {
  appendPending,
  applyCreated,
  applyReactionDelta,
  confirmSent,
  createPendingMessage,
  EMPTY_WINDOW,
  isOptimistic,
  lastConfirmedSeq,
  mergeMessages,
  mergeOlder,
  messageKey,
  removeOptimistic,
  setStatus,
  tombstone,
  toggleMyReaction,
  windowApplyCreated,
  type ChatMessage,
  type ReactionSummary,
} from '../logic/messages';
import { ADA, BO, CHANNEL, ME, msg, rng, shuffle } from './fixtures';

const me = { id: ME, name: 'Me', avatarUrl: null };
let order = 0;
const pending = (clientId: string, body: string, threadRootId: string | null = null) =>
  createPendingMessage({
    clientId,
    channelId: CHANNEL,
    author: me,
    body,
    threadRootId,
    now: new Date('2026-10-04T12:00:00Z'),
    localOrder: ++order,
  });

const seqs = (items: readonly ChatMessage[]) =>
  items.map((m) => (isOptimistic(m) ? `p:${m.clientId}` : m.seq));

describe('mergeMessages', () => {
  it('deduplicates by id, keeps ascending seq order and puts optimistic messages last', () => {
    const base = appendPending(mergeMessages([], [msg(3), msg(1)]), pending('c1', 'hi'));
    const merged = mergeMessages(base, [msg(2), msg(3, { body: 'edited' }), msg(5)]);
    expect(seqs(merged)).toEqual([1, 2, 3, 5, 'p:c1']);
    expect(merged.find((m) => m.seq === 3)?.body).toBe('edited');
  });

  it('keeps the clientId of a confirmed optimistic message when the server copy is merged again', () => {
    const confirmed = confirmSent(
      [pending('c1', 'hello')],
      'c1',
      msg(7, { authorId: ME, body: 'hello' }),
    );
    const again = mergeMessages(confirmed, [
      msg(7, { authorId: ME, body: 'hello', editedAt: 'x' }),
    ]);
    expect(again[0]!.clientId).toBe('c1');
    expect(again[0]!.editedAt).toBe('x');
    expect(messageKey(again[0]!)).toBe('c1');
  });

  it('is order independent and idempotent (property, 200 random runs)', () => {
    const random = rng(42);
    for (let run = 0; run < 200; run++) {
      const all = Array.from({ length: 1 + Math.floor(random() * 30) }, (_, i) => msg(i + 1));
      const pages: (typeof all)[] = [];
      let rest = shuffle(all, random);
      while (rest.length) {
        const size = 1 + Math.floor(random() * 5);
        pages.push(rest.slice(0, size));
        rest = rest.slice(size);
      }
      // Overlapping re-deliveries (catch-up + realtime) must not create duplicates.
      const deliveries = shuffle([...pages, ...pages.slice(0, 2)], random);
      const result = deliveries.reduce<ChatMessage[]>((acc, page) => mergeMessages(acc, page), []);
      expect(result.map((m) => m.seq)).toEqual(all.map((m) => m.seq));
      expect(mergeMessages(result, all)).toEqual(result);
    }
  });
});

describe('optimistic send reconciliation', () => {
  it('POST response confirms the pending message in place', () => {
    const items = appendPending(mergeMessages([], [msg(1)]), pending('c1', 'hello'));
    const out = confirmSent(items, 'c1', msg(2, { authorId: ME, body: 'hello' }));
    expect(seqs(out)).toEqual([1, 2]);
    expect(out[1]!.clientId).toBe('c1');
    expect(out[1]!.status).toBeUndefined();
  });

  it('realtime echo arriving before the POST response replaces the pending copy; the response is then a no-op', () => {
    let items = appendPending(mergeMessages([], [msg(1)]), pending('c1', 'hello'));
    const server = msg(2, { authorId: ME, body: 'hello' });
    items = applyCreated(items, server, ME);
    expect(seqs(items)).toEqual([1, 2]);
    expect(items[1]!.clientId).toBe('c1');
    items = confirmSent(items, 'c1', server);
    expect(seqs(items)).toEqual([1, 2]);
    expect(items.filter((m) => m.id === server.id)).toHaveLength(1);
  });

  it('out-of-order confirmations of identical bodies converge to exactly the server messages', () => {
    let items = [pending('c1', 'ok'), pending('c2', 'ok')].reduce<ChatMessage[]>(
      (acc, p) => appendPending(acc, p),
      [],
    );
    const s1 = msg(10, { authorId: ME, body: 'ok' });
    const s2 = msg(11, { authorId: ME, body: 'ok' });
    items = applyCreated(items, s2, ME); // echo of the 2nd send first
    items = confirmSent(items, 'c1', s1); // POST of the 1st send
    items = applyCreated(items, s1, ME); // echo of the 1st (duplicate)
    items = confirmSent(items, 'c2', s2); // POST of the 2nd
    expect(seqs(items)).toEqual([10, 11]);
    expect(items.every((m) => !isOptimistic(m))).toBe(true);
  });

  it('every interleaving of echoes and responses for N sends yields the server list (property)', () => {
    const random = rng(7);
    for (let run = 0; run < 150; run++) {
      const n = 1 + Math.floor(random() * 4);
      const bodies = Array.from({ length: n }, () =>
        random() < 0.5 ? 'same' : `b${Math.floor(random() * 3)}`,
      );
      const servers = bodies.map((body, i) => msg(100 + i, { authorId: ME, body }));
      let items: ChatMessage[] = mergeMessages([], [msg(1)]);
      bodies.forEach((body, i) => {
        items = appendPending(items, pending(`r${run}-${i}`, body));
      });
      const events = shuffle(
        servers.flatMap((s, i) => [
          { kind: 'echo' as const, s, i },
          { kind: 'post' as const, s, i },
        ]),
        random,
      );
      for (const e of events) {
        items =
          e.kind === 'echo'
            ? applyCreated(items, e.s, ME)
            : confirmSent(items, `r${run}-${e.i}`, e.s);
      }
      expect(seqs(items)).toEqual([1, ...servers.map((s) => s.seq)]);
    }
  });

  it('others’ messages with the same body never consume my pending message', () => {
    const items = applyCreated([pending('c1', 'hi')], msg(5, { authorId: ADA, body: 'hi' }), ME);
    expect(seqs(items)).toEqual([5, 'p:c1']);
  });

  it('a thread echo only matches a pending reply of the same thread', () => {
    const items = applyCreated(
      [pending('c1', 'hi', null)],
      msg(5, { authorId: ME, body: 'hi', threadRootId: BO }),
      ME,
    );
    expect(seqs(items)).toEqual([5, 'p:c1']);
  });

  it('failed sends can be retried or discarded', () => {
    let items = [pending('c1', 'x')];
    items = setStatus(items, 'c1', 'failed');
    expect(items[0]!.status).toBe('failed');
    // A failed message is not matched by an unrelated echo.
    expect(seqs(applyCreated(items, msg(3, { authorId: ME, body: 'x' }), ME))).toEqual([3, 'p:c1']);
    items = setStatus(items, 'c1', 'pending');
    expect(items[0]!.status).toBe('pending');
    expect(removeOptimistic(items, 'c1')).toEqual([]);
  });
});

describe('reactions', () => {
  it('optimistic toggle then my echo does not double count', () => {
    const optimistic = toggleMyReaction([], '👍', ME, true);
    expect(optimistic).toEqual([r('👍', 1, [ME], true)]);
    expect(applyReactionDelta(optimistic, '👍', ME, true, ME)).toEqual(optimistic);
    const off = toggleMyReaction(optimistic, '👍', ME, false);
    expect(off).toEqual([]);
    expect(applyReactionDelta(off, '👍', ME, false, ME)).toEqual([]);
  });

  it('applies other people’s reactions idempotently', () => {
    const once = applyReactionDelta([r('🎉', 1, [ADA])], '🎉', BO, true, ME);
    expect(once).toEqual([r('🎉', 2, [ADA, BO])]);
    expect(applyReactionDelta(once, '🎉', BO, true, ME)).toEqual(once);
    expect(applyReactionDelta(once, '🎉', ADA, false, ME)).toEqual([r('🎉', 1, [BO])]);
    expect(applyReactionDelta([r('🎉', 1, [BO])], '🎉', ADA, false, ME)).toEqual([
      r('🎉', 1, [BO]),
    ]);
  });

  it('decrements reactors beyond the listed first 20', () => {
    const listed = Array.from({ length: 20 }, (_, i) => `u${i}`);
    const out = applyReactionDelta([r('👀', 25, listed)], '👀', 'unlisted', false, ME);
    expect(out[0]!.count).toBe(24);
  });
});

describe('windows', () => {
  it('prepends older pages without duplicates', () => {
    const win = { items: mergeMessages([], [msg(5), msg(6)]), hasOlder: true, hasNewer: false };
    const out = mergeOlder(win, { data: [msg(3), msg(4), msg(5)], hasOlder: false });
    expect(seqs(out.items)).toEqual([3, 4, 5, 6]);
    expect(out.hasOlder).toBe(false);
  });

  it('appends realtime messages only when the window reaches the present', () => {
    const live = { ...EMPTY_WINDOW, items: mergeMessages([], [msg(1)]) };
    expect(seqs(windowApplyCreated(live, msg(2), ME).items)).toEqual([1, 2]);
    const past = { ...live, hasNewer: true };
    expect(windowApplyCreated(past, msg(2), ME)).toBe(past);
    // Thread replies never enter the channel history.
    expect(windowApplyCreated(live, msg(3, { threadRootId: msg(1).id }), ME)).toBe(live);
  });

  it('lastConfirmedSeq ignores optimistic messages', () => {
    expect(lastConfirmedSeq(appendPending(mergeMessages([], [msg(4)]), pending('c9', 'x')))).toBe(
      4,
    );
  });

  it('tombstones drop content but keep position', () => {
    const t = tombstone(
      msg(2, { reactions: [r('👍', 1, [ADA])], pinnedAt: 'x' }),
      '2026-10-04T00:00:00Z',
    );
    expect(t).toMatchObject({
      seq: 2,
      body: null,
      reactions: [],
      pinnedAt: null,
      deletedAt: '2026-10-04T00:00:00Z',
    });
  });
});

function r(emoji: string, count: number, userIds: string[], reacted = false): ReactionSummary {
  return { emoji, count, userIds, reacted };
}
