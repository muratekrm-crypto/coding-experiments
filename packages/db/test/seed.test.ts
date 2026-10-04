import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { distribute, generateDataset } from '../src/seed/generate.js';
import { SEED_SIZES } from '../src/seed/sizes.js';

const anchor = new Date('2026-10-01T00:00:00Z');
const gen = (seed = 'test') =>
  generateDataset(SEED_SIZES.small, { seed, anchor, passwordHash: 'hash' });

describe('seed generator', () => {
  it('is deterministic for a given seed', () => {
    expect(gen('alpha')).toEqual(gen('alpha'));
  });

  it('differs across seeds', () => {
    expect(gen('alpha').issues[0]?.id).not.toBe(gen('beta').issues[0]?.id);
  });

  it('hits the configured volumes', () => {
    const ds = gen();
    const s = SEED_SIZES.small;
    expect(ds.organizations).toHaveLength(s.orgs);
    expect(ds.users).toHaveLength(s.users);
    expect(ds.teams).toHaveLength(s.teams);
    expect(ds.projects).toHaveLength(s.projects);
    expect(ds.issues).toHaveLength(s.issues);
    expect(ds.comments).toHaveLength(s.comments);
    expect(ds.messages).toHaveLength(s.messages);
    expect(ds.notifications.length).toBeLessThanOrEqual(s.notifications);
  });

  it('produces internally consistent references', () => {
    const ds = gen();
    const memberKey = new Set(ds.memberships.map((m) => `${m.organizationId}:${m.userId}`));
    const teams = new Map(ds.teams.map((t) => [t.id, t]));
    // Exactly one owner per org.
    for (const org of ds.organizations) {
      expect(
        ds.memberships.filter((m) => m.organizationId === org.id && m.role === 'OWNER'),
      ).toHaveLength(1);
    }
    // Issues: same-org team, member assignees, contiguous per-team numbers, counters.
    const numbers = new Map<string, number[]>();
    const seenIssues = new Set<string>();
    for (const i of ds.issues) {
      const team = teams.get(i.teamId);
      expect(team?.organizationId).toBe(i.organizationId);
      if (i.assigneeId) expect(memberKey.has(`${i.organizationId}:${i.assigneeId}`)).toBe(true);
      if (i.parentId) expect(seenIssues.has(i.parentId)).toBe(true); // parents inserted first
      seenIssues.add(i.id as string);
      numbers.set(i.teamId, [...(numbers.get(i.teamId) ?? []), i.number]);
    }
    for (const [teamId, nums] of numbers) {
      expect(nums).toEqual(Array.from({ length: nums.length }, (_, k) => k + 1));
      expect(teams.get(teamId)?.issueCounter).toBe(nums.length);
    }
    // Comment replies follow their parents.
    const seenComments = new Set<string>();
    for (const c of ds.comments) {
      if (c.parentId) expect(seenComments.has(c.parentId)).toBe(true);
      seenComments.add(c.id as string);
    }
    // Chat sequences are unique per channel and match the channel counter.
    const seqs = new Map<string, number[]>();
    for (const m of ds.messages) seqs.set(m.channelId, [...(seqs.get(m.channelId) ?? []), m.seq]);
    for (const ch of ds.channels) {
      const s = seqs.get(ch.id as string) ?? [];
      expect(new Set(s).size).toBe(s.length);
      expect(ch.messageSeq ?? 0).toBe(s.length ? Math.max(...s) : 0);
    }
    for (const cm of ds.channelMembers) {
      const ch = ds.channels.find((c) => c.id === cm.channelId);
      expect(cm.lastReadSeq ?? 0).toBeLessThanOrEqual(ch?.messageSeq ?? 0);
      expect(memberKey.has(`${cm.organizationId}:${cm.userId}`)).toBe(true);
    }
  });

  it('property: distribute sums to the total and respects minimums when feasible', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000 }),
        fc.array(fc.double({ min: 0.1, max: 10, noNaN: true }), { minLength: 1, maxLength: 30 }),
        fc.integer({ min: 0, max: 5 }),
        (total, weights, min) => {
          const counts = distribute(total, weights, min);
          expect(counts.reduce((a, b) => a + b, 0)).toBe(total);
          if (total >= min * weights.length)
            for (const c of counts) expect(c).toBeGreaterThanOrEqual(min);
        },
      ),
    );
  });
});
