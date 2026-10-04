import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { samePresence, summarizePresence } from './presence';

const entry = fc.tuple(fc.constantFrom('u1', 'u2', 'u3', 'u4'), fc.constantFrom('c1', 'c2', 'c3'));

describe('summarizePresence', () => {
  it('a user is online if any connection is active, idle only if all are idle', () => {
    expect(summarizePresence(['u1:c1'], ['u1:c2', 'u2:c3', 'u2:c4'])).toEqual({
      online: ['u1'],
      idle: ['u2'],
    });
  });

  it('produces sorted, disjoint, duplicate-free lists covering every user (property)', () => {
    fc.assert(
      fc.property(fc.array(entry), fc.array(entry), (active, idle) => {
        const a = active.map(([u, c]) => `${u}:${c}`);
        const i = idle.map(([u, c]) => `${u}:${c}`);
        const out = summarizePresence(a, i);
        expect(out.online).toEqual([...new Set(active.map(([u]) => u))].sort());
        expect(out.online.filter((u) => out.idle.includes(u))).toEqual([]);
        expect(new Set([...out.online, ...out.idle])).toEqual(
          new Set([...active, ...idle].map(([u]) => u)),
        );
        expect([...out.idle].sort()).toEqual(out.idle);
        expect(new Set(out.idle).size).toBe(out.idle.length);
      }),
    );
  });

  it('is independent of entry order (property)', () => {
    fc.assert(
      fc.property(fc.array(entry), fc.array(entry), (active, idle) => {
        const a = active.map(([u, c]) => `${u}:${c}`);
        const i = idle.map(([u, c]) => `${u}:${c}`);
        expect(summarizePresence([...a].reverse(), [...i].reverse())).toEqual(
          summarizePresence(a, i),
        );
      }),
    );
  });
});

describe('samePresence', () => {
  const snap = { orgId: 'o', online: ['a'], idle: ['b'] };
  it('compares snapshots by content', () => {
    expect(samePresence(undefined, snap)).toBe(false);
    expect(samePresence({ ...snap }, snap)).toBe(true);
    expect(samePresence({ ...snap, idle: [] }, snap)).toBe(false);
    expect(samePresence({ ...snap, online: ['b'], idle: ['a'] }, snap)).toBe(false);
  });
});
