import { describe, expect, it } from 'vitest';
import { appendPending, createPendingMessage, mergeMessages } from '../logic/messages';
import { buildRows, countUnread, dayKeyIn, unreadMarkerSeq } from '../logic/rows';
import { ADA, BO, CHANNEL, ME, msg } from './fixtures';

const dayKey = dayKeyIn('UTC');
const opts = { dayKey, unreadAfterSeq: null, myUserId: ME };

describe('dayKeyIn', () => {
  it('formats the local calendar day of an instant in a time zone', () => {
    expect(dayKeyIn('UTC')('2026-10-04T23:30:00Z')).toBe('2026-10-04');
    expect(dayKeyIn('Europe/Istanbul')('2026-10-04T23:30:00Z')).toBe('2026-10-05');
    expect(dayKeyIn('America/Los_Angeles')('2026-10-04T03:00:00Z')).toBe('2026-10-03');
  });
});

describe('buildRows: grouping', () => {
  it('groups consecutive messages by the same author within 5 minutes', () => {
    const items = mergeMessages(
      [],
      [msg(1), msg(2), msg(3, { authorId: BO }), msg(4, { authorId: BO })],
    );
    expect(buildRows(items, opts).map((r) => r.showHeader)).toEqual([true, false, true, false]);
  });

  it('starts a new group after the time window or a deleted message', () => {
    const items = mergeMessages(
      [],
      [
        msg(1),
        msg(2, { createdAt: '2026-10-04T10:30:00.000Z' }),
        msg(3, {
          createdAt: '2026-10-04T10:31:00.000Z',
          deletedAt: '2026-10-04T10:40:00.000Z',
          body: null,
        }),
        msg(4, { createdAt: '2026-10-04T10:32:00.000Z' }),
      ],
    );
    expect(buildRows(items, opts).map((r) => r.showHeader)).toEqual([true, true, true, true]);
  });

  it('never groups messages without an author (deleted accounts)', () => {
    const items = mergeMessages([], [msg(1, { authorId: null }), msg(2, { authorId: null })]);
    expect(buildRows(items, opts).map((r) => r.showHeader)).toEqual([true, true]);
  });

  it('keeps a pending message of mine grouped with my previous message', () => {
    const items = appendPending(
      mergeMessages(
        [],
        [msg(1, { authorId: ME, createdAt: new Date(Date.now() - 60_000).toISOString() })],
      ),
      createPendingMessage({
        clientId: 'c',
        channelId: CHANNEL,
        author: { id: ME, name: 'Me', avatarUrl: null },
        body: 'x',
        now: new Date(),
        localOrder: 1,
      }),
    );
    expect(buildRows(items, opts).map((r) => [r.key, r.showHeader])).toEqual([
      [items[0]!.id, true],
      ['c', false],
    ]);
  });
});

describe('buildRows: date separators', () => {
  it('adds a day break on the first message of each calendar day in the viewer time zone', () => {
    const items = mergeMessages(
      [],
      [
        msg(1, { createdAt: '2026-10-03T23:58:00.000Z' }),
        msg(2, { createdAt: '2026-10-03T23:59:00.000Z' }),
        msg(3, { createdAt: '2026-10-04T00:01:00.000Z' }),
      ],
    );
    const utc = buildRows(items, opts);
    expect(utc.map((r) => r.dayBreak)).toEqual(['2026-10-03', null, '2026-10-04']);
    // Same messages are on one day in Istanbul (UTC+3): a single separator.
    const ist = buildRows(items, { ...opts, dayKey: dayKeyIn('Europe/Istanbul') });
    expect(ist.map((r) => r.dayBreak)).toEqual(['2026-10-04', null, null]);
    // A day break also breaks grouping.
    expect(utc.map((r) => r.showHeader)).toEqual([true, false, true]);
  });
});

describe('unread marker', () => {
  const items = mergeMessages(
    [],
    [msg(1), msg(2, { authorId: ME }), msg(3, { authorId: ME }), msg(4), msg(5, { authorId: BO })],
  );

  it('is drawn above the first message by someone else after the read marker', () => {
    expect(unreadMarkerSeq(items, 1, ME)).toBe(1);
    const rows = buildRows(items, { ...opts, unreadAfterSeq: 1 });
    expect(rows.findIndex((r) => r.unreadBreak)).toBe(3); // seq 4 (my own 2 and 3 are not unread)
    expect(rows.filter((r) => r.unreadBreak)).toHaveLength(1);
    expect(rows[3]!.showHeader).toBe(true);
  });

  it('is absent when everything is read, only my own messages follow, or there is no membership', () => {
    expect(unreadMarkerSeq(items, 5, ME)).toBeNull();
    expect(
      unreadMarkerSeq(mergeMessages([], [msg(1), msg(2, { authorId: ME })]), 1, ME),
    ).toBeNull();
    expect(unreadMarkerSeq(items, null, ME)).toBeNull();
    expect(buildRows(items, opts).some((r) => r.unreadBreak)).toBe(false);
  });

  it('counts unread messages by others after a seq', () => {
    expect(countUnread(items, 1, ME)).toBe(2);
    expect(countUnread(items, 4, ME)).toBe(1);
    expect(countUnread(items, null, ME)).toBe(0);
    expect(countUnread(items, 0, ADA)).toBe(3);
  });
});
