import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { ThreadView } from '@/components/comments/model';
import { comment, pending } from '@/components/comments/__tests__/fixtures';
import type { Activity } from '../format';
import { dayOf, groupByDay, mergeTimeline, type TimelineItem } from '../timeline-model';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString();

const act = (n: number, sec: number, action = 'updated'): Activity => ({
  id: uuid(1000 + n),
  entityType: 'issue',
  entityId: uuid(1),
  entity: null,
  action,
  changes: {},
  actorType: 'user',
  actor: null,
  projectId: null,
  teamId: null,
  createdAt: at(sec),
});
const th = (n: number, sec: number): ThreadView => ({
  ...comment(n, { createdAt: at(sec) }),
  replies: [],
});

const keys = (items: TimelineItem[]) => items.map((i) => i.key);

describe('mergeTimeline', () => {
  const activities = [act(3, 30), act(2, 20, 'commented'), act(1, 10, 'created')];
  const threads = [th(1, 20), th(2, 25)];

  it('interleaves history and comments oldest first, hiding "commented" entries', () => {
    const items = mergeTimeline({ activities, threads, filter: 'all', activityComplete: true });
    expect(keys(items)).toEqual([
      `a:${uuid(1001)}`,
      `c:${uuid(1)}`,
      `c:${uuid(2)}`,
      `a:${uuid(1003)}`,
    ]);
  });

  it('filters comments or history', () => {
    expect(
      keys(mergeTimeline({ activities, threads, filter: 'comments', activityComplete: false })),
    ).toEqual([`c:${uuid(1)}`, `c:${uuid(2)}`]);
    expect(
      keys(mergeTimeline({ activities, threads, filter: 'history', activityComplete: true })),
    ).toEqual([`a:${uuid(1001)}`, `a:${uuid(1003)}`]);
  });

  it('holds back items older than the loaded history until it is complete', () => {
    const partial = [act(3, 30), act(2, 20, 'commented')];
    const old = th(9, 5);
    const items = mergeTimeline({
      activities: partial,
      threads: [old, ...threads],
      filter: 'all',
      activityComplete: false,
    });
    expect(keys(items)).toEqual([`c:${uuid(1)}`, `c:${uuid(2)}`, `a:${uuid(1003)}`]);
    // A deep-linked thread is shown regardless.
    expect(
      keys(
        mergeTimeline({
          activities: partial,
          threads: [old, ...threads],
          filter: 'all',
          activityComplete: false,
          include: uuid(9),
        }),
      )[0],
    ).toBe(`c:${uuid(9)}`);
  });

  it('keeps unsent comments last and puts history first on equal times', () => {
    const items = mergeTimeline({
      activities: [act(5, 40)],
      threads: [
        { ...pending('x', 1), sendStatus: 'pending', createdAt: at(0), replies: [] },
        th(4, 40),
      ],
      filter: 'all',
      activityComplete: true,
    });
    expect(keys(items)).toEqual([`a:${uuid(1005)}`, `c:${uuid(4)}`, 'c:local-x']);
  });

  it('property: sorted by time, independent of input order, no duplicates', () => {
    const arbActs = fc.uniqueArray(fc.record({ n: fc.nat(500), sec: fc.nat(100) }), {
      selector: (x) => x.n,
      maxLength: 25,
    });
    const arbThreads = fc.uniqueArray(fc.record({ n: fc.nat(500), sec: fc.nat(100) }), {
      selector: (x) => x.n,
      maxLength: 25,
    });
    fc.assert(
      fc.property(
        arbActs,
        arbThreads,
        fc.constantFrom('all', 'comments', 'history' as const),
        fc.boolean(),
        fc.integer(),
        (as, ts, filter, complete, seed) => {
          const activities = as.map((x) => act(x.n, x.sec));
          const threads = ts.map((x) => th(x.n, x.sec));
          const input = { activities, threads, filter, activityComplete: complete } as const;
          const out = mergeTimeline(input);
          for (let i = 1; i < out.length; i++)
            expect(out[i]!.at).toBeGreaterThanOrEqual(out[i - 1]!.at);
          expect(new Set(keys(out)).size).toBe(out.length);
          const shuffle = <T>(xs: T[]) =>
            xs
              .map((x, i) => ({ x, k: Math.sin(seed + i) }))
              .sort((p, q) => p.k - q.k)
              .map((p) => p.x);
          const again = mergeTimeline({
            ...input,
            activities: shuffle(activities),
            threads: shuffle(threads),
          });
          expect(keys(again)).toEqual(keys(out));
          // Duplicated inputs (refetch overlap) do not duplicate items.
          const doubled = mergeTimeline({
            ...input,
            activities: [...activities, ...activities],
            threads: [...threads, ...threads],
          });
          expect(keys(doubled)).toEqual(keys(out));
        },
      ),
    );
  });
});

describe('groupByDay', () => {
  const item = (createdAt: string, id = createdAt) => ({ id, createdAt });

  it('buckets instants by the local day of the time zone', () => {
    expect(dayOf('2026-10-04T23:30:00.000Z', 'UTC')).toBe('2026-10-04');
    expect(dayOf('2026-10-04T23:30:00.000Z', 'Europe/Istanbul')).toBe('2026-10-05');
    expect(dayOf('2026-10-04T02:00:00.000Z', 'America/Los_Angeles')).toBe('2026-10-03');
    expect(dayOf('not a date', 'UTC')).toBe('');
  });

  it('groups consecutive entries of a day, newest first as given', () => {
    const items = [
      item('2026-10-05T09:00:00.000Z'),
      item('2026-10-05T01:00:00.000Z'),
      item('2026-10-04T22:00:00.000Z'),
      item('2026-10-03T08:00:00.000Z'),
    ];
    expect(groupByDay(items, 'UTC').map(([d, l]) => [d, l.length])).toEqual([
      ['2026-10-05', 2],
      ['2026-10-04', 1],
      ['2026-10-03', 1],
    ]);
    // 22:00 UTC on the 4th is already the 5th in Istanbul (UTC+3).
    expect(groupByDay(items, 'Europe/Istanbul').map(([d, l]) => [d, l.length])).toEqual([
      ['2026-10-05', 3],
      ['2026-10-03', 1],
    ]);
    expect(groupByDay([], 'UTC')).toEqual([]);
  });

  it('keeps every entry once, in order, with one day per group (property)', () => {
    const zone = fc.constantFrom('UTC', 'Europe/Istanbul', 'America/Los_Angeles', 'Asia/Tokyo');
    const instant = fc
      .integer({ min: Date.UTC(2025, 0, 1), max: Date.UTC(2027, 0, 1) })
      .map((ms) => new Date(ms).toISOString());
    fc.assert(
      fc.property(fc.array(instant, { maxLength: 40 }), zone, (instants, tz) => {
        const items = [...instants]
          .sort()
          .reverse()
          .map((at, i) => item(at, `e${i}`));
        const groups = groupByDay(items, tz);
        expect(groups.flatMap(([, l]) => l)).toEqual(items);
        for (const [day, list] of groups)
          for (const x of list) expect(dayOf(x.createdAt, tz)).toBe(day);
        for (let i = 1; i < groups.length; i++) expect(groups[i]![0]).not.toBe(groups[i - 1]![0]);
      }),
    );
  });
});
