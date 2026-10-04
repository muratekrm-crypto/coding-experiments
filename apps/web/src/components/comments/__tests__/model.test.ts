import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  applyOthers,
  commentIdFromHash,
  countComments,
  EMPTY_COMMENTS,
  findComment,
  reduceComments,
  toggleMine,
  visibleReplies,
  type CommentsAction,
  type CommentsState,
} from '../model';
import { ADA, comment, doc, ME, pending, thread, uuid } from './fixtures';

const run = (actions: CommentsAction[], start: CommentsState = EMPTY_COMMENTS) =>
  actions.reduce(reduceComments, start);

const loaded = (...threads: ReturnType<typeof thread>[]) =>
  run([{ type: 'pageLoaded', threads, nextCursor: null, mode: 'replace' }]);

const ids = (s: CommentsState) => s.threads.map((t) => t.id);

describe('page loads', () => {
  it('orders threads by creation time and keeps replies', () => {
    const s = loaded(thread(3), thread(1, [comment(2, { parentId: uuid(1) })]));
    expect(ids(s)).toEqual([uuid(1), uuid(3)]);
    expect(s.threads[0]!.replies.map((r) => r.id)).toEqual([uuid(2)]);
    expect(countComments(s)).toBe(3);
  });

  it('appends later pages without duplicating threads', () => {
    const first = run([
      { type: 'pageLoaded', threads: [thread(1), thread(2)], nextCursor: 'c1', mode: 'replace' },
    ]);
    const s = reduceComments(first, {
      type: 'pageLoaded',
      threads: [thread(2), thread(3)],
      nextCursor: null,
      mode: 'append',
    });
    expect(ids(s)).toEqual([uuid(1), uuid(2), uuid(3)]);
    expect(s.nextCursor).toBeNull();
  });

  it('a refetch keeps unsent comments, edits in flight and newer realtime arrivals', () => {
    let s = loaded(thread(1), thread(2));
    s = run(
      [
        { type: 'createStarted', comment: pending('a', 10) },
        { type: 'createStarted', comment: pending('b', 11, uuid(1)) },
        { type: 'createFailed', clientId: 'a', error: 'offline' },
        {
          type: 'editStarted',
          id: uuid(2),
          clientId: 'e1',
          body: doc('edited'),
          bodyText: 'edited',
          at: '2026-01-02T00:00:00.000Z',
        },
        { type: 'remoteCreated', comment: comment(30) },
      ],
      s,
    );
    // The fresh snapshot was taken before comment 30 existed; comment 1's thread was deleted.
    const after = reduceComments(s, {
      type: 'pageLoaded',
      threads: [thread(2)],
      nextCursor: null,
      mode: 'replace',
    });
    expect(after.threads.map((t) => t.id)).toEqual([uuid(2), uuid(30), 'local-a']);
    expect(after.threads[0]!.bodyText).toBe('edited');
    expect(after.threads[0]!.pendingEdit).toBeDefined();
    expect(after.threads[2]!.sendStatus).toBe('failed');
  });
});

describe('optimistic create (clientId reconciliation)', () => {
  const confirmed = comment(5, { author: ME, clientId: 'x' });

  it('shows a pending comment, then the server answer replaces it', () => {
    let s = run([{ type: 'createStarted', comment: pending('x', 99) }], loaded(thread(1)));
    expect(s.threads.at(-1)).toMatchObject({ id: 'local-x', sendStatus: 'pending' });
    s = reduceComments(s, { type: 'createSucceeded', clientId: 'x', comment: confirmed });
    expect(ids(s)).toEqual([uuid(1), uuid(5)]);
    expect(s.threads[1]!.sendStatus).toBeUndefined();
    expect(s.threads[1]!.draft).toBeUndefined();
  });

  it('realtime echo BEFORE the POST response: one comment, confirmed once', () => {
    const s = run(
      [
        { type: 'createStarted', comment: pending('x', 99) },
        { type: 'remoteCreated', comment: confirmed },
        { type: 'createSucceeded', clientId: 'x', comment: confirmed },
      ],
      loaded(thread(1)),
    );
    expect(ids(s)).toEqual([uuid(1), uuid(5)]);
    expect(s.threads.filter((t) => t.sendStatus)).toEqual([]);
  });

  it('realtime echo AFTER the POST response is idempotent', () => {
    const s = run(
      [
        { type: 'createStarted', comment: pending('x', 99) },
        { type: 'createSucceeded', clientId: 'x', comment: confirmed },
        { type: 'remoteCreated', comment: confirmed },
        { type: 'remoteCreated', comment: confirmed },
      ],
      loaded(thread(1)),
    );
    expect(ids(s)).toEqual([uuid(1), uuid(5)]);
  });

  it("someone else's comment with the same clientId is not mistaken for mine", () => {
    const s = run(
      [
        { type: 'createStarted', comment: pending('x', 99) },
        { type: 'remoteCreated', comment: comment(6, { author: ADA, clientId: 'x' }) },
      ],
      loaded(),
    );
    expect(ids(s)).toEqual([uuid(6), 'local-x']);
  });

  it('failed sends stay with their error; retry and discard', () => {
    let s = run(
      [
        { type: 'createStarted', comment: pending('x', 99) },
        { type: 'createFailed', clientId: 'x', error: 'Network error' },
      ],
      loaded(),
    );
    expect(s.threads[0]).toMatchObject({ sendStatus: 'failed', error: 'Network error' });
    s = reduceComments(s, { type: 'createRetried', clientId: 'x' });
    expect(s.threads[0]).toMatchObject({ sendStatus: 'pending' });
    expect(s.threads[0]!.error).toBeUndefined();
    s = reduceComments(s, { type: 'createFailed', clientId: 'x', error: 'again' });
    s = reduceComments(s, { type: 'createDiscarded', clientId: 'x' });
    expect(s.threads).toEqual([]);
  });

  it('replies go under their thread; replies to unloaded threads wait for that page', () => {
    let s = run(
      [
        { type: 'createStarted', comment: pending('r', 50, uuid(1)) },
        { type: 'remoteCreated', comment: comment(7, { parentId: uuid(1) }) },
        { type: 'remoteCreated', comment: comment(8, { parentId: uuid(404) }) },
      ],
      loaded(thread(1)),
    );
    expect(s.threads[0]!.replies.map((r) => r.id)).toEqual([uuid(7), 'local-r']);
    expect(findComment(s, uuid(8))).toBeUndefined();
    s = reduceComments(s, {
      type: 'createSucceeded',
      clientId: 'r',
      comment: comment(9, { parentId: uuid(1), author: ME }),
    });
    expect(s.threads[0]!.replies.map((r) => r.id)).toEqual([uuid(7), uuid(9)]);
  });

  it('property: any interleaving of echo / answer / duplicates yields each comment once', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.boolean(), fc.boolean(), fc.boolean()), {
          minLength: 1,
          maxLength: 6,
        }),
        fc.integer({ min: 0, max: 1000 }),
        (specs, seed) => {
          const actions: CommentsAction[] = [];
          const tails: CommentsAction[][] = [];
          specs.forEach(([echoFirst, duplicateEcho, reply], i) => {
            const clientId = `c${i}`;
            const parentId = reply && i > 0 ? uuid(100) : null;
            const server = comment(200 + i, { author: ME, clientId, parentId });
            actions.push({ type: 'createStarted', comment: pending(clientId, 900 + i, parentId) });
            const echo: CommentsAction = { type: 'remoteCreated', comment: server };
            const answer: CommentsAction = { type: 'createSucceeded', clientId, comment: server };
            const tail = echoFirst ? [echo, answer] : [answer, echo];
            if (duplicateEcho) tail.push(echo);
            tails.push(tail);
          });
          // Interleave the tails deterministically from the seed (each tail keeps its order).
          let k = seed;
          while (tails.some((tl) => tl.length)) {
            const open = tails.filter((tl) => tl.length);
            k = (k * 1103515245 + 12345) % 2147483648;
            actions.push(open[k % open.length]!.shift()!);
          }
          const s = run(actions, loaded(thread(100)));
          const all = s.threads.flatMap((t) => [t, ...t.replies]);
          expect(all.filter((c) => c.sendStatus)).toEqual([]);
          const created = all.filter((c) => c.id !== uuid(100)).map((c) => c.id);
          expect(new Set(created).size).toBe(created.length);
          expect(created.sort()).toEqual(specs.map((_, i) => uuid(200 + i)).sort());
        },
      ),
    );
  });
});

describe('edit', () => {
  const editing: CommentsAction = {
    type: 'editStarted',
    id: uuid(1),
    clientId: 'e1',
    body: doc('new text'),
    bodyText: 'new text',
    at: '2026-03-01T00:00:00.000Z',
  };

  it('shows the edit at once; the answer confirms it with the server time', () => {
    let s = run([editing], loaded(thread(1)));
    expect(s.threads[0]).toMatchObject({ bodyText: 'new text', pendingEdit: { clientId: 'e1' } });
    s = reduceComments(s, {
      type: 'editSucceeded',
      comment: comment(1, {
        body: doc('new text') as never,
        bodyText: 'new text',
        editedAt: '2026-03-01T00:00:05.000Z',
        updatedAt: '2026-03-01T00:00:05.000Z',
      }),
    });
    expect(s.threads[0]!.pendingEdit).toBeUndefined();
    expect(s.threads[0]!.editedAt).toBe('2026-03-01T00:00:05.000Z');
  });

  it('a failed edit restores the previous text and reports the error', () => {
    const s = run([editing, { type: 'editFailed', id: uuid(1), error: 'nope' }], loaded(thread(1)));
    expect(s.threads[0]).toMatchObject({ bodyText: 'comment 1', editedAt: null, error: 'nope' });
    expect(s.threads[0]!.pendingEdit).toBeUndefined();
  });

  it('realtime updates: my echo confirms, others wait for the answer, stale ones are ignored', () => {
    const reacted = loaded(
      thread(1, [], { reactions: [{ emoji: '👍', count: 2, reactedByMe: true }] }),
    );
    const update = (clientId: string | undefined, text: string, time: string) =>
      ({
        type: 'remoteUpdated',
        comment: comment(1, {
          bodyText: text,
          updatedAt: time,
          editedAt: time,
          // Realtime payloads carry reactedByMe=false for everyone.
          reactions: [{ emoji: '👍', count: 2, reactedByMe: false }],
          ...(clientId ? { clientId } : {}),
        }),
      }) as CommentsAction;
    let s = run(
      [editing, update('other', 'from another tab', '2026-03-01T00:00:01.000Z')],
      reacted,
    );
    expect(s.threads[0]!.bodyText).toBe('new text');
    s = reduceComments(s, update('e1', 'new text', '2026-03-01T00:00:02.000Z'));
    expect(s.threads[0]!.pendingEdit).toBeUndefined();
    expect(s.threads[0]!.reactions[0]!.reactedByMe).toBe(true);
    s = reduceComments(s, update(undefined, 'older', '2026-02-01T00:00:00.000Z'));
    expect(s.threads[0]!.bodyText).toBe('new text');
    s = reduceComments(s, update(undefined, 'newest', '2026-04-01T00:00:00.000Z'));
    expect(s.threads[0]!.bodyText).toBe('newest');
  });
});

describe('delete', () => {
  const base = () =>
    loaded(
      thread(1, [comment(2, { parentId: uuid(1) }), comment(3, { parentId: uuid(1) })]),
      thread(4),
    );

  it('a reply disappears; a root without replies disappears', () => {
    let s = reduceComments(base(), { type: 'deleted', id: uuid(2), at: 'now' });
    expect(s.threads[0]!.replies.map((r) => r.id)).toEqual([uuid(3)]);
    s = reduceComments(s, { type: 'deleted', id: uuid(4), at: 'now' });
    expect(ids(s)).toEqual([uuid(1)]);
  });

  it('a root with replies becomes a tombstone that keeps its thread', () => {
    const s = reduceComments(base(), {
      type: 'deleted',
      id: uuid(1),
      at: '2026-05-01T00:00:00.000Z',
    });
    expect(s.threads[0]).toMatchObject({
      id: uuid(1),
      body: null,
      bodyText: '',
      author: null,
      deletedAt: '2026-05-01T00:00:00.000Z',
      reactions: [],
      attachments: [],
    });
    expect(s.threads[0]!.replies).toHaveLength(2);
    expect(countComments(s)).toBe(3);
  });

  it('a tombstone goes away with its last reply; deletes are idempotent', () => {
    const actions: CommentsAction[] = [
      { type: 'deleted', id: uuid(1), at: 'now' },
      { type: 'deleted', id: uuid(1), at: 'now' },
      { type: 'deleted', id: uuid(2), at: 'now' },
      { type: 'deleted', id: uuid(3), at: 'now' },
      { type: 'deleted', id: uuid(3), at: 'now' },
    ];
    expect(ids(run(actions, base()))).toEqual([uuid(4)]);
  });

  it('a tombstone ignores reactions, edits and updates', () => {
    const s = run(
      [
        { type: 'deleted', id: uuid(1), at: 'now' },
        { type: 'reactionToggled', id: uuid(1), emoji: '👍', on: true },
        {
          type: 'editStarted',
          id: uuid(1),
          clientId: 'e',
          body: doc('x'),
          bodyText: 'x',
          at: 'now',
        },
        { type: 'remoteUpdated', comment: comment(1, { updatedAt: '2030-01-01T00:00:00.000Z' }) },
      ],
      base(),
    );
    expect(s.threads[0]).toMatchObject({ body: null, reactions: [] });
  });
});

describe('reactions', () => {
  const withReaction = () =>
    loaded(thread(1, [], { reactions: [{ emoji: '👍', count: 1, reactedByMe: false }] }));
  const r = (s: CommentsState) => s.threads[0]!.reactions;

  it('toggling mine is idempotent', () => {
    const on: CommentsAction = { type: 'reactionToggled', id: uuid(1), emoji: '👍', on: true };
    const s = run([on, on], withReaction());
    expect(r(s)).toEqual([{ emoji: '👍', count: 2, reactedByMe: true }]);
    const off: CommentsAction = { type: 'reactionToggled', id: uuid(1), emoji: '👍', on: false };
    expect(r(run([off, off], s))).toEqual([{ emoji: '👍', count: 1, reactedByMe: false }]);
  });

  it('my realtime echo after the optimistic toggle does not double count', () => {
    const s = run(
      [
        { type: 'reactionToggled', id: uuid(1), emoji: '🎉', on: true },
        { type: 'remoteReaction', id: uuid(1), emoji: '🎉', added: true, mine: true },
        {
          type: 'reactionsReplaced',
          id: uuid(1),
          reactions: [
            { emoji: '👍', count: 1, reactedByMe: false },
            { emoji: '🎉', count: 1, reactedByMe: true },
          ],
        },
        { type: 'remoteReaction', id: uuid(1), emoji: '🎉', added: true, mine: true },
      ],
      withReaction(),
    );
    expect(r(s)).toEqual([
      { emoji: '👍', count: 1, reactedByMe: false },
      { emoji: '🎉', count: 1, reactedByMe: true },
    ]);
  });

  it("others' reactions change counts but never my flag", () => {
    let s = run(
      [
        { type: 'reactionToggled', id: uuid(1), emoji: '👍', on: true },
        { type: 'remoteReaction', id: uuid(1), emoji: '👍', added: true, mine: false },
        { type: 'remoteReaction', id: uuid(1), emoji: '👀', added: true, mine: false },
      ],
      withReaction(),
    );
    expect(r(s)).toEqual([
      { emoji: '👍', count: 3, reactedByMe: true },
      { emoji: '👀', count: 1, reactedByMe: false },
    ]);
    s = run(
      [
        { type: 'remoteReaction', id: uuid(1), emoji: '👀', added: false, mine: false },
        { type: 'remoteReaction', id: uuid(1), emoji: '👍', added: false, mine: false },
        { type: 'remoteReaction', id: uuid(1), emoji: '👍', added: false, mine: false },
        { type: 'remoteReaction', id: uuid(1), emoji: '👍', added: false, mine: false },
      ],
      s,
    );
    // My reaction keeps the group alive.
    expect(r(s)).toEqual([{ emoji: '👍', count: 1, reactedByMe: true }]);
  });

  it('property: my state after any toggle sequence equals the last toggle', () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: 1, maxLength: 20 }),
        fc.nat(5),
        (seq, others) => {
          let start: ReturnType<typeof applyOthers> = [];
          for (let i = 0; i < others; i++) start = applyOthers(start, 'x', true);
          const end = seq.reduce((acc, on) => toggleMine(acc, 'x', on), start);
          const last = seq.at(-1)!;
          const group = end.find((g) => g.emoji === 'x');
          expect(group?.count ?? 0).toBe(others + (last ? 1 : 0));
          expect(group?.reactedByMe ?? false).toBe(last);
        },
      ),
    );
  });
});

describe('helpers', () => {
  it('collapses long threads to the latest replies', () => {
    const replies = [1, 2, 3, 4, 5, 6];
    expect(visibleReplies(replies, false)).toEqual({ shown: [4, 5, 6], hidden: 3 });
    expect(visibleReplies(replies, true)).toEqual({ shown: replies, hidden: 0 });
    expect(visibleReplies([1, 2, 3, 4], false)).toEqual({ shown: [1, 2, 3, 4], hidden: 0 });
  });

  it('parses #comment-<uuid> deep links only', () => {
    expect(commentIdFromHash(`#comment-${uuid(7).toUpperCase()}`)).toBe(uuid(7));
    expect(commentIdFromHash('#comment-123')).toBeNull();
    expect(commentIdFromHash(`#c-${uuid(7)}`)).toBeNull();
    expect(commentIdFromHash('')).toBeNull();
  });
});
