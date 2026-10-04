import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, diffInDays, formatDateOnly, ORG_ROLES, weekdayOf } from '@nexus/shared';
import { countsByKey, emptyCounts, toProgress } from './progress';
import {
  affectsNonTeamMembers,
  canRead,
  readersWithChangedAccess,
  type LinkedTeam,
  type Reader,
} from './reach';
import { weekSeries, weekStartOf } from './weeks';

const dateArb = fc
  .record({
    y: fc.integer({ min: 1990, max: 2100 }),
    m: fc.integer({ min: 1, max: 12 }),
    d: fc.integer({ min: 1, max: 28 }),
  })
  .map(({ y, m, d }) => formatDateOnly(y, m, d));

describe('weeks', () => {
  it('maps every day of a week to its Monday', () => {
    // 2026-09-28 is a Monday; 2026-10-04 is the following Sunday.
    for (let i = 0; i < 7; i++) expect(weekStartOf(addDays('2026-09-28', i))).toBe('2026-09-28');
    expect(weekStartOf('2026-10-05')).toBe('2026-10-05');
    // Year boundary and leap day.
    expect(weekStartOf('2025-01-01')).toBe('2024-12-30');
    expect(weekStartOf('2024-03-01')).toBe('2024-02-26');
  });

  it('builds consecutive Monday series ending with the current week (property)', () => {
    fc.assert(
      fc.property(dateArb, fc.integer({ min: 1, max: 26 }), (today, n) => {
        const series = weekSeries(today, n);
        expect(series).toHaveLength(n);
        for (const w of series) expect(weekdayOf(w)).toBe(1);
        for (let i = 1; i < n; i++) expect(diffInDays(series[i]!, series[i - 1]!)).toBe(7);
        const last = series.at(-1)!;
        expect(diffInDays(today, last)).toBeGreaterThanOrEqual(0);
        expect(diffInDays(today, last)).toBeLessThan(7);
      }),
    );
  });
});

describe('progress', () => {
  it('excludes canceled issues from the scope', () => {
    const p = toProgress({ backlog: 1, unstarted: 1, started: 1, completed: 1, canceled: 6 });
    expect(p).toMatchObject({ total: 4, completed: 1, started: 1, canceled: 6, percent: 25 });
    expect(toProgress(emptyCounts()).percent).toBe(0);
    expect(toProgress({ ...emptyCounts(), canceled: 3 }).percent).toBe(0);
  });

  it('keeps percent within bounds and consistent with counts (property)', () => {
    const n = fc.integer({ min: 0, max: 10_000 });
    fc.assert(
      fc.property(n, n, n, n, n, (backlog, unstarted, started, completed, canceled) => {
        const p = toProgress({ backlog, unstarted, started, completed, canceled });
        expect(p.total).toBe(backlog + unstarted + started + completed);
        expect(p.percent).toBeGreaterThanOrEqual(0);
        expect(p.percent).toBeLessThanOrEqual(100);
        if (p.total > 0 && completed === p.total) expect(p.percent).toBe(100);
        if (completed === 0) expect(p.percent).toBe(0);
      }),
    );
  });

  it('folds grouped rows per key', () => {
    const m = countsByKey([
      { key: 'a', type: 'started', n: 2 },
      { key: 'a', type: 'completed', n: 3 },
      { key: null, type: 'backlog', n: 1 },
    ]);
    expect(m.get('a')).toEqual({ ...emptyCounts(), started: 2, completed: 3 });
    expect(m.get(null)).toEqual({ ...emptyCounts(), backlog: 1 });
  });
});

describe('reach (who is affected by team link changes)', () => {
  const pub: LinkedTeam = { id: 't-pub', visibility: 'public', archived: false };
  const priv: LinkedTeam = { id: 't-priv', visibility: 'private', archived: false };
  const reader = (
    userId: string,
    role: Reader['role'],
    teams: Record<string, 'lead' | 'member'> = {},
    isProjectMember = false,
  ): Reader => ({ userId, role, isProjectMember, teamRoles: new Map(Object.entries(teams)) });

  it('unlinking a private team revokes its members unless they are explicit project members', () => {
    const readers = [
      reader('in-team', 'member', { 't-priv': 'member' }),
      reader('guest-in-team', 'guest', { 't-priv': 'member' }),
      reader('explicit', 'member', { 't-priv': 'member' }, true),
      reader('admin', 'admin'),
    ];
    // priv + pub → pub: team members can still read through the public team, except the guest.
    expect(readersWithChangedAccess(readers, [priv, pub], [pub])).toEqual(['guest-in-team']);
    // priv → (none): the project becomes team-less, readable by members but not guests.
    expect(readersWithChangedAccess(readers, [priv], [])).toEqual(['guest-in-team']);
  });

  it('linking a private team to a team-less project hides it from non-members of the team', () => {
    const readers = [
      reader('member-out', 'member'),
      reader('viewer-out', 'viewer'),
      reader('member-in', 'member', { 't-priv': 'member' }),
      reader('owner', 'owner'),
    ];
    expect(readersWithChangedAccess(readers, [], [priv])).toEqual(['member-out', 'viewer-out']);
  });

  it('flags when users outside the changed team may be affected', () => {
    expect(affectsNonTeamMembers(pub, [pub], [])).toBe(true);
    expect(affectsNonTeamMembers(priv, [priv, pub], [pub])).toBe(false);
    expect(affectsNonTeamMembers(priv, [priv], [])).toBe(true);
    expect(affectsNonTeamMembers(priv, [], [priv])).toBe(true);
  });

  it('never reports owners/admins or explicit members, and is symmetric (property)', () => {
    const teamArb = fc.record({
      id: fc.constantFrom('a', 'b', 'c'),
      visibility: fc.constantFrom('public' as const, 'private' as const),
      archived: fc.boolean(),
    });
    const readerArb = fc.record({
      role: fc.constantFrom(...ORG_ROLES),
      isProjectMember: fc.boolean(),
      teamRoles: fc
        .dictionary(
          fc.constantFrom('a', 'b', 'c'),
          fc.constantFrom('lead' as const, 'member' as const),
        )
        .map((d) => new Map(Object.entries(d))),
    });
    const readersArb = fc
      .array(readerArb, { maxLength: 8 })
      .map((rs) => rs.map((r, i): Reader => ({ ...r, userId: `u${i}` })));
    const teamsArb = fc.uniqueArray(teamArb, { selector: (t) => t.id, maxLength: 3 });
    fc.assert(
      fc.property(readersArb, teamsArb, teamsArb, (rs, before, after) => {
        const changed = new Set(readersWithChangedAccess(rs, before, after));
        expect(new Set(readersWithChangedAccess(rs, after, before))).toEqual(changed);
        for (const r of rs) {
          const expected = canRead(r, before) !== canRead(r, after);
          expect(changed.has(r.userId)).toBe(expected);
          if (r.role === 'owner' || r.role === 'admin' || r.isProjectMember)
            expect(changed.has(r.userId)).toBe(false);
        }
      }),
    );
  });
});
