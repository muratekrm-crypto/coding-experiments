import { describe, expect, it } from 'vitest';
import {
  activeTypers,
  createThrottle,
  nextExpiry,
  pruneTyping,
  typingLabel,
  typingStarted,
  typingStopped,
  type TypingState,
} from '../logic/typing';
import {
  applyIncomingMessage,
  applyReadState,
  channelCtx,
  channelDisplayName,
  formatCount,
  markChannelRead,
  partitionChannels,
  pickLandingChannel,
} from '../logic/channels';
import { parseSnippet } from '../snippet';
import { normalizeChannelName } from '../channel-dialogs';
import { ADA, BO, CHANNEL, ME, channel, msg } from './fixtures';

describe('typing throttle', () => {
  it('lets one signal through per interval and can be reset', () => {
    let now = 0;
    const th = createThrottle(3000, () => now);
    expect(th.take()).toBe(true);
    now = 1000;
    expect(th.take()).toBe(false);
    now = 2999;
    expect(th.take()).toBe(false);
    now = 3000;
    expect(th.take()).toBe(true);
    th.reset();
    expect(th.take()).toBe(true);
  });

  it('sends at most ceil(duration / interval) signals for continuous typing (property)', () => {
    for (const interval of [500, 1000, 3000]) {
      let now = 0;
      const th = createThrottle(interval, () => now);
      const sent: number[] = [];
      for (now = 0; now < 20_000; now += 37) if (th.take()) sent.push(now);
      expect(sent.length).toBeLessThanOrEqual(Math.ceil(20_000 / interval));
      expect(sent.length).toBeGreaterThanOrEqual(Math.floor(20_000 / (interval + 37)));
      // Never two signals closer than the interval; never a silent gap longer than interval + tick.
      sent.slice(1).forEach((t, i) => {
        expect(t - sent[i]!).toBeGreaterThanOrEqual(interval);
        expect(t - sent[i]!).toBeLessThan(interval + 37);
      });
    }
  });
});

describe('typing state', () => {
  it('tracks typers with local expiry, refreshes, stops on message and prunes', () => {
    let s: TypingState = new Map();
    s = typingStarted(s, ADA, 1000, 5000);
    s = typingStarted(s, BO, 2000, 5000);
    expect(activeTypers(s, 2500)).toEqual([ADA, BO]);
    expect(activeTypers(s, 2500, ADA)).toEqual([BO]);
    expect(nextExpiry(s)).toBe(6000);
    s = typingStarted(s, ADA, 4000, 5000); // refresh keeps order, extends expiry
    expect(activeTypers(s, 6500)).toEqual([ADA, BO]);
    expect(activeTypers(s, 7500)).toEqual([ADA]);
    expect(activeTypers(s, 9000)).toEqual([]);
    const pruned = pruneTyping(s, 7500);
    expect([...pruned.keys()]).toEqual([ADA]);
    expect(pruneTyping(pruned, 7500)).toBe(pruned); // unchanged → same reference
    expect(typingStopped(pruned, ADA).size).toBe(0);
    expect(typingStopped(pruned, BO)).toBe(pruned);
  });

  it('labels one, two or several typers', () => {
    expect(typingLabel([])).toEqual({ kind: 'none' });
    expect(typingLabel(['Ada'])).toEqual({ kind: 'one', a: 'Ada' });
    expect(typingLabel(['Ada', 'Bo'])).toEqual({ kind: 'two', a: 'Ada', b: 'Bo' });
    expect(typingLabel(['Ada', 'Bo', 'Cy'])).toEqual({ kind: 'many', count: 3 });
  });
});

describe('channels', () => {
  const dm = channel({
    id: 'dm',
    type: 'dm',
    name: null,
    participants: [
      { id: ME, name: 'Me', avatarUrl: null },
      { id: ADA, name: 'Ada', avatarUrl: null },
    ],
  });

  it('names channels, DMs and group DMs', () => {
    expect(channelDisplayName(channel(), ME)).toBe('general');
    expect(channelDisplayName(dm, ME)).toBe('Ada');
    const group = channel({
      type: 'group_dm',
      name: null,
      participants: [
        { id: ME, name: 'Me', avatarUrl: null },
        { id: ADA, name: 'Ada', avatarUrl: null },
        { id: BO, name: 'Bo', avatarUrl: null },
      ],
    });
    expect(channelDisplayName(group, ME)).toBe('Ada, Bo');
    expect(channelDisplayName({ ...group, name: 'launch' }, ME)).toBe('launch');
    expect(
      channelDisplayName(
        { ...dm, participants: [{ id: ME, name: 'Me', avatarUrl: null }] },
        ME,
        'you',
      ),
    ).toBe('you');
  });

  it('orders channels alphabetically and conversations by recent activity', () => {
    const a = channel({ id: 'a', name: 'zeta' });
    const b = channel({ id: 'b', name: 'alpha' });
    const d1 = { ...dm, id: 'd1', lastMessageAt: '2026-10-01T00:00:00Z' };
    const d2 = { ...dm, id: 'd2', lastMessageAt: '2026-10-03T00:00:00Z' };
    const { channels, directs } = partitionChannels([a, d1, b, d2], ME);
    expect(channels.map((c) => c.id)).toEqual(['b', 'a']);
    expect(directs.map((c) => c.id)).toEqual(['d2', 'd1']);
  });

  it('counts incoming root messages by others as unread, mentions separately, capped at 100', () => {
    const base = channel({ unreadCount: 0, mentionCount: 0 });
    const one = applyIncomingMessage(base, msg(11), ME, false);
    expect([one.unreadCount, one.mentionCount, one.lastMessageSeq]).toEqual([1, 0, 11]);
    const two = applyIncomingMessage(one, msg(12, { mentionedUserIds: [ME] }), ME, false);
    expect([two.unreadCount, two.mentionCount]).toEqual([2, 1]);
    // Being on screen, a thread reply, or an already-read seq do not count.
    expect(applyIncomingMessage(base, msg(11), ME, true).unreadCount).toBe(0);
    expect(
      applyIncomingMessage(base, msg(11, { threadRootId: 'root' }), ME, false).unreadCount,
    ).toBe(0);
    expect(applyIncomingMessage(base, msg(9), ME, false).unreadCount).toBe(0);
    // My own message marks the channel read.
    const mine = applyIncomingMessage(two, msg(13, { authorId: ME }), ME, false);
    expect([mine.unreadCount, mine.mentionCount, mine.membership!.lastReadSeq]).toEqual([0, 0, 13]);
    // Cap.
    const capped = applyIncomingMessage(channel({ unreadCount: 100 }), msg(20), ME, false);
    expect(capped.unreadCount).toBe(100);
    expect(formatCount(100)).toBe('99+');
    expect(formatCount(7)).toBe('7');
    // Non-members never get counters.
    expect(
      applyIncomingMessage(channel({ membership: null }), msg(20), ME, false).unreadCount,
    ).toBe(0);
  });

  it('applies read states monotonically', () => {
    const c = channel({ unreadCount: 3, mentionCount: 1 });
    const read = applyReadState(c, {
      channelId: CHANNEL,
      lastReadSeq: 12,
      lastReadAt: null,
      unreadCount: 0,
      mentionCount: 0,
    });
    expect([read.unreadCount, read.membership!.lastReadSeq]).toEqual([0, 12]);
    const stale = applyReadState(read, {
      channelId: CHANNEL,
      lastReadSeq: 5,
      lastReadAt: null,
      unreadCount: 4,
      mentionCount: 0,
    });
    expect(stale).toBe(read);
    expect(
      markChannelRead(channel({ unreadCount: 2, lastMessageSeq: 30 })).membership!.lastReadSeq,
    ).toBe(30);
  });

  it('picks the landing channel: last visited, else #general, else first channel', () => {
    const general = channel({ id: 'g', name: 'general' });
    const other = channel({ id: 'o', name: 'other' });
    const archived = channel({ id: 'x', name: 'old', archivedAt: '2026-01-01T00:00:00Z' });
    expect(pickLandingChannel([other, general], 'o')?.id).toBe('o');
    expect(pickLandingChannel([other, general], 'missing')?.id).toBe('g');
    expect(pickLandingChannel([archived, other], 'x')?.id).toBe('o');
    expect(pickLandingChannel([dm], null)?.id).toBe('dm');
    expect(pickLandingChannel([], null)).toBeNull();
  });

  it('derives the policy context from the channel', () => {
    expect(channelCtx(channel({ createdById: ME }), ME)).toEqual({
      channelType: 'public',
      isChannelMember: true,
      channelRole: 'member',
      isCreator: true,
      archived: false,
    });
  });

  it('normalizes typed channel names', () => {
    expect(normalizeChannelName('Plan Budget 2026!')).toBe('plan-budget-2026');
    expect(normalizeChannelName('ÇAY_saati')).toBe('ay_saati');
  });
});

describe('search snippets', () => {
  it('accepts only balanced <mark> markup and unescapes entities', () => {
    expect(parseSnippet('a <mark>b&amp;c</mark> &lt;d&gt;')).toEqual([
      { text: 'a ', mark: false },
      { text: 'b&c', mark: true },
      { text: ' <d>', mark: false },
    ]);
    expect(parseSnippet('<mark>x')).toBeNull();
    expect(parseSnippet('</mark>')).toBeNull();
    expect(parseSnippet('<b>x</b>')).toBeNull();
    expect(parseSnippet('<mark><mark>x</mark></mark>')).toBeNull();
    expect(parseSnippet('<img src=x onerror=alert(1)>')).toBeNull();
  });
});
