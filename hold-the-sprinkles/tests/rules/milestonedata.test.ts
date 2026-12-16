// What the interface says at a milestone (ui/milestonedata.ts) and how big a
// ceremony each one gets: the whole one, or "a flourish on the counter when
// two land within a minute of each other" (docs/SPEC.md, "Milestones").

import { afterEach, describe, expect, it } from 'vitest';
import { MILESTONES } from '../../src/content/milestones.ts';
import { milestoneLineKey, setLocale, tIn } from '../../src/i18n/index.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { step, neutralInput } from '../../src/sim/index.ts';
import { Ceremonies, FLOURISH_TICKS, milestoneText } from '../../src/ui/milestonedata.ts';
import { eventsOf, newSim } from './helpers.ts';

afterEach(() => setLocale('en'));

const M = (kind: string, n: number): number => {
  const i = MILESTONES.findIndex((m) => m.kind === kind && m.n === n);
  if (i < 0) throw new Error(`no milestone ${kind} ${n}`);
  return i;
};

describe('milestone text', () => {
  it('titles every milestone in both languages, with its own flavour line and the stars from the table', () => {
    const keys = new Set<string>();
    for (let i = 0; i < MILESTONES.length; i++) {
      keys.add(milestoneLineKey(i));
      setLocale('en');
      const en = milestoneText(i);
      setLocale('tr');
      const tr = milestoneText(i);
      for (const tx of [en, tr]) {
        expect(tx.stars).toBe(MILESTONES[i].stars);
        for (const s of [tx.head, tx.title, tx.line]) {
          expect(s.length).toBeGreaterThan(2);
          expect(s).not.toMatch(/[{}]/);
        }
      }
      expect(tr.line).not.toBe(en.line);
    }
    // no two milestones share a line
    expect(keys.size).toBe(MILESTONES.length);
  });

  it('says how many are removed, what share of the donut, or how many are left', () => {
    setLocale('en');
    expect(milestoneText(M('ladder', 1000)).title).toBe('1,000 removed');
    expect(milestoneText(M('ladder', 1_000_000)).line).toBe('Management has noticed. Management has no further comment.');
    expect(milestoneText(M('share', 0.125)).title).toBe('12.5% of the donut');
    expect(milestoneText(M('share', 0.5)).title).toBe('50% of the donut');
    // the two D199 chose from the measured curve
    expect(milestoneText(M('ladder', 1_250_000)).title).toBe('1,250,000 removed');
    expect(milestoneText(M('share', 0.45)).title).toBe('45% of the donut');
    expect(milestoneText(M('countdown', 10)).title).toBe('10 to go');
    setLocale('tr');
    expect(milestoneText(M('ladder', 1000)).title).toBe('1.000 şeker gitti');
    expect(milestoneText(M('share', 0.125)).title).toBe('Donutun %12,5 kadarı temiz');
    expect(milestoneText(M('countdown', 100_000)).title).toBe('100.000 şeker kaldı');
    expect(milestoneText(M('ladder', 1_250_000)).title).toBe('1.250.000 şeker gitti');
    expect(milestoneText(M('share', 0.45)).title).toBe('Donutun %45 kadarı temiz');
    expect(tIn('tr', 'milestone.head')).toBe('Kilometre taşı');
  });
});

describe('ceremonies', () => {
  it('gives the whole ceremony, and only a flourish to one less than a minute after the last', () => {
    const c = new Ceremonies();
    expect(c.next(1000)).toBe('full');
    expect(c.next(1000 + FLOURISH_TICKS - 1)).toBe('flourish');
    // measured from the last milestone, whichever ceremony it had: a steady run of them stays small
    expect(c.next(1000 + 2 * FLOURISH_TICKS - 2)).toBe('flourish');
    expect(c.next(1000 + 3 * FLOURISH_TICKS - 2)).toBe('full');
    expect(c.next(1000 + 3 * FLOURISH_TICKS - 2)).toBe('flourish');
    c.reset();
    expect(c.next(5)).toBe('full');
    expect(FLOURISH_TICKS).toBe(60 * 60);
  });

  it('gives two milestones passed in one tick one ceremony and one flourish', () => {
    const sim = newSim();
    // 1,000 and 2,000 removed pass together (a chain, a long absence)
    sim.s.remaining = TOTAL_SPRINKLES - 2000;
    step(sim, neutralInput(sim.s.p.yaw));
    const ms = eventsOf(sim, 'milestone');
    expect(ms.map((m) => MILESTONES[m.index].n)).toEqual([1000, 2000]);
    const c = new Ceremonies();
    expect(ms.map(() => c.next(sim.s.tick))).toEqual(['full', 'flourish']);
  });
});
