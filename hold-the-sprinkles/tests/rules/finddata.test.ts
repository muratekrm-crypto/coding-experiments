// What the interface says about finds (src/ui/finddata.ts) and what the fork's
// gauge and ticks make of what the rules work out (src/ui/forkdata.ts,
// src/app/forkticks.ts): the card's text and its bonus to the nearest tenth of
// a percent, the Lost & Found screen zone by zone with the Hair apart, the
// bonuses in effect, and the fork's words, bar, needle, distance and ticks.

import { afterEach, describe, expect, it } from 'vitest';
import { FORK_TICK_FAST, FORK_TICK_SLOW, ForkTicks, forkTickRate } from '../../src/app/forkticks.ts';
import { FINDS, HAIR_INDEX } from '../../src/content/finds.ts';
import { ZONES } from '../../src/content/zones.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { wrapTau } from '../../src/sim/dmath.ts';
import { GU_MASK, GU_SHIFT, ringAt } from '../../src/sim/geom.ts';
import {
  BTN_FORK,
  FIND_OUT,
  FIND_TAKEN,
  MARK_PINNED,
  MARK_SEEN,
  applyCommand,
  findU,
  findV,
  removeBits,
  SRC_ANTS,
  type ForkSignal,
  type Sim,
} from '../../src/sim/index.ts';
import { findBonusText, findCardText, findsTaken, shelfBonuses, shelfKeyOf, shelfView } from '../../src/ui/finddata.ts';
import { FORK_BAR, forkReading, forkWord } from '../../src/ui/forkdata.ts';
import { newSim, own, run } from './helpers.ts';

afterEach(() => setLocale('en'));

const F = (id: string): number => {
  const k = FINDS.findIndex((f) => f.id === id);
  if (k < 0) throw new Error('no find ' + id);
  return k;
};

/** Mark find `k` picked up, as the rules leave it (the bonus is read from the table, not the state). */
function taken(sim: Sim, ...ks: number[]): void {
  for (const k of ks) sim.s.finds[k] = FIND_TAKEN;
}

/** Uncover find `k` (its 3 x 3 cover) and stand on it, so it can be picked up. */
function uncoverAndStand(sim: Sim, k: number): void {
  const cell = sim.world.finds[k].cell;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) removeBits(sim, (((cell >>> GU_SHIFT) + dj) << GU_SHIFT) | (((cell & GU_MASK) + di) & GU_MASK), 0xffff, SRC_ANTS);
  }
  sim.s.p.u = wrapTau(findU(sim, k) + 0.5 / ringAt(findV(sim, k)));
  sim.s.p.v = findV(sim, k);
}

describe('the find card', () => {
  it('names the find, its line and its bonus in both languages, every placeholder filled', () => {
    for (const loc of ['en', 'tr'] as const) {
      setLocale(loc);
      for (let k = 0; k < FINDS.length; k++) {
        const c = findCardText(k, FINDS[k].stars, 0);
        for (const text of [c.head, c.title, c.line, c.bonus]) {
          expect(text.length, `${loc} ${FINDS[k].id}`).toBeGreaterThan(2);
          expect(text, `${loc} ${FINDS[k].id}`).not.toMatch(/[{}]/);
        }
        expect(c.cash).toBe(null);
      }
    }
  });

  it('gives the bonus as the stat and its rise, to the nearest tenth of a percent', () => {
    setLocale('en');
    expect(findBonusText(F('birthdayCandle'))).toBe('Pluck rate +3%');
    expect(findBonusText(F('fortuneSlip'))).toBe('Order tips +5%');
    expect(findBonusText(F('oldCoin'))).toBe('Pay per sprinkle +1%');
    setLocale('tr');
    expect(findBonusText(F('birthdayCandle'))).toBe('Toplama hızı +%3');
  });

  it('shows dollars from a cent up, and nothing for less', () => {
    setLocale('en');
    const k = F('scratchCard');
    expect(findCardText(k, 2, 999).cash).toBe(null);
    expect(findCardText(k, 2, 1000).cash).toBe('+$0.01');
    expect(findCardText(k, 2, 120_000_000).cash).toBe('+$1,200.00');
  });
});

describe('the Lost & Found screen', () => {
  it('lists every find but the Hair once, under its zone, zones in order, the Hair apart and not counted', () => {
    const sim = newSim();
    const v = shelfView(sim);
    const listed = v.zones.flatMap((z) => z.entries.map((e) => e.find));
    expect(listed.length).toBe(FINDS.length - 1);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed).not.toContain(HAIR_INDEX);
    expect(v.hair.find).toBe(HAIR_INDEX);
    const order = v.zones.map((z) => z.zone);
    expect(order.every((z, i) => i === 0 || order[i - 1] < z)).toBe(true);
    expect(v.zones.length).toBe(ZONES.length);
    for (const z of v.zones) {
      expect(z.name.length).toBeGreaterThan(2);
      expect(z.name).not.toMatch(/[{}]/);
      for (const e of z.entries) expect(sim.world.finds[e.find].zone).toBe(z.zone);
    }
    expect(v.count).toBe(`0 of ${FINDS.length - 1} found`);
    expect(v.bonuses).toEqual([]);
  });

  it('tells where each one stands: picked up, marked on the map, somewhere in a certified zone, or not certified yet', () => {
    setLocale('en');
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    const certified = (k: number): boolean => sim.s.zoneCert[sim.world.finds[k].zone] === 1;
    const inCert = [...FINDS.keys()].filter((k) => k !== HAIR_INDEX && certified(k));
    const outCert = [...FINDS.keys()].filter((k) => k !== HAIR_INDEX && !certified(k));
    expect(inCert.length).toBeGreaterThan(2);
    expect(outCert.length).toBeGreaterThan(0);
    const [a, b] = inCert;
    taken(sim, a);
    sim.s.findMark[b] = MARK_SEEN;
    const v = shelfView(sim);
    const entry = (k: number) => v.zones.flatMap((z) => z.entries).find((e) => e.find === k)!;
    expect(entry(a)).toMatchObject({ state: 'taken', where: null, stars: FINDS[a].stars });
    expect(entry(a).name).toBe(findCardText(a, 0, 0).title);
    expect(entry(a).line).toBe(findCardText(a, 0, 0).line);
    expect(entry(a).bonus).toBe(findBonusText(a));
    expect(entry(b)).toMatchObject({ state: 'marked', name: null, line: null, bonus: null, where: 'Marked on the map.' });
    for (const k of inCert.slice(2)) expect(entry(k)).toMatchObject({ state: 'out', name: null, where: 'Somewhere in here.' });
    for (const k of outCert) expect(entry(k)).toMatchObject({ state: 'locked', name: null, where: 'Not certified yet.' });
    // a pin or a crew report marks it the same way; picked up beats marked
    sim.s.findMark[b] = MARK_PINNED;
    expect(entry(b).state).toBe('marked');
    sim.s.findMark[a] = MARK_SEEN;
    const v2 = shelfView(sim);
    expect(v2.zones.flatMap((z) => z.entries).find((e) => e.find === a)!.state).toBe('taken');
    expect(v2.count).toBe(`1 of ${FINDS.length - 1} found`);
    const za = v2.zones.find((z) => z.zone === sim.world.finds[a].zone)!;
    expect(za.taken).toBe(1);
    // each zone's heading counts through the strings table: picked up of listed
    expect(za.count).toBe(`1 / ${za.entries.length}`);
    for (const z of v2.zones) if (z !== za) expect(z.count).toBe(`0 / ${z.entries.length}`);
    setLocale('tr');
    expect(shelfView(sim).count).toBe(`${FINDS.length - 1} eşyadan 1 tanesi bulundu`);
  });

  it('says of the Hair only whether the fork can feel it, never where it is, until it is picked up', () => {
    setLocale('en');
    const sim = newSim();
    own(sim, { 'paper.cert': 4 });
    expect(shelfView(sim).hair).toMatchObject({ name: null, line: null, bonus: null, where: 'There is one more. Only a fully upgraded fork would feel it.' });
    expect(shelfView(sim).hair.state).not.toBe('taken');
    own(sim, { 'fork.unlock': 1, 'fork.range': 3, 'fork.needle': 1 });
    expect(shelfView(sim).hair.where).toBe('There is one more. Only a fully upgraded fork would feel it.');
    const before = shelfKeyOf(sim);
    own(sim, { 'fork.readout': 1 });
    expect(shelfView(sim).hair.where).toBe('There is one more. The fork can feel it now.');
    expect(shelfKeyOf(sim)).not.toBe(before);
    taken(sim, HAIR_INDEX);
    const h = shelfView(sim).hair;
    expect(h).toMatchObject({ state: 'taken', where: null, bonus: findBonusText(HAIR_INDEX) });
    // not on the list, so not counted
    expect(shelfView(sim).count).toBe(`0 of ${FINDS.length - 1} found`);
    expect(findsTaken(sim)).toBe(1);
  });

  it('sums the bonuses in effect per stat, multiplied, each to the nearest tenth of a percent', () => {
    setLocale('en');
    const sim = newSim();
    expect(shelfBonuses(sim)).toEqual([]);
    // two Pouch size finds of 3%: 1.03 x 1.03 = 1.0609, so +6.1% (not +6.0% or +6%)
    taken(sim, F('button'), F('paperclip'));
    expect(shelfBonuses(sim)).toEqual(['Pouch size +6.1%']);
    // three on order tips (5%, 3%, 3%): 1.113945, +11.4%; the stats in the order the table first names them
    taken(sim, F('fortuneSlip'), F('scratchCard'), F('stamp'), F('birthdayCandle'));
    expect(shelfBonuses(sim)).toEqual(['Pluck rate +3%', 'Pouch size +6.1%', 'Order tips +11.4%']);
    setLocale('tr');
    expect(shelfBonuses(sim)).toEqual(['Toplama hızı +%3', 'Kese boyu +%6,1', 'Sipariş bahşişleri +%11,4']);
  });

  it('is redrawn when a find is picked up, marked or certified, and only then', () => {
    const sim = newSim();
    const k0 = shelfKeyOf(sim);
    run(sim, 30);
    expect(shelfKeyOf(sim)).toBe(k0);
    own(sim, { 'paper.cert': 1 });
    const k1 = shelfKeyOf(sim);
    expect(k1).not.toBe(k0);
    sim.s.findMark[F('raisin')] = MARK_SEEN;
    const k2 = shelfKeyOf(sim);
    expect(k2).not.toBe(k1);
    taken(sim, F('raisin'));
    expect(shelfKeyOf(sim)).not.toBe(k2);
  });

  it('counts a find the rules let the player pick up', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 4 });
    const k = F('fortuneSlip');
    uncoverAndStand(sim, k);
    expect(sim.s.finds[k]).toBe(FIND_OUT);
    expect(applyCommand(sim, { t: 'takeFind', find: k })).toBe(true);
    expect(findsTaken(sim)).toBe(1);
    expect(shelfView(sim).zones.flatMap((z) => z.entries).find((e) => e.find === k)!.state).toBe('taken');
  });
});

/** A fork signal as the rules leave it. */
function signal(o: Partial<ForkSignal>): ForkSignal {
  return { out: true, target: 3, candy: -1, dist: 10, heat: 0.5, bearing: 0, u: 0, v: 0, range: 25, ...o };
}

describe('the fork gauge', () => {
  it('names the warmth in four steps', () => {
    expect([0, 0.29, 0.3, 0.59, 0.6, 0.84, 0.85, 1].map(forkWord)).toEqual(['faint', 'faint', 'warm', 'warm', 'warmer', 'warmer', 'hot', 'hot']);
  });

  it('says nothing nearby with the fork away or nothing felt, and lights the bar by warmth, at least one segment for anything felt', () => {
    setLocale('en');
    const sim = newSim();
    Object.assign(sim.fork, signal({ out: false }));
    expect(forkReading(sim)).toEqual({ word: 'none', text: 'Nothing nearby', level: 0, bearing: null, dist: null });
    Object.assign(sim.fork, signal({ target: -1 }));
    expect(forkReading(sim).word).toBe('none');
    for (const [heat, level] of [[0.01, 1], [0.2, 1], [0.21, 2], [0.5, 3], [0.8, 4], [0.81, 5], [1, 5], [1.3, 5]] as const) {
      Object.assign(sim.fork, signal({ heat }));
      expect(forkReading(sim).level, `heat ${heat}`).toBe(level);
    }
    expect(FORK_BAR).toBe(5);
    Object.assign(sim.fork, signal({ heat: 0.9 }));
    expect(forkReading(sim).text).toBe('Hot');
    Object.assign(sim.fork, signal({ heat: 0.9, candy: 2 }));
    expect(forkReading(sim)).toMatchObject({ word: 'candy', text: 'Popping candy' });
    setLocale('tr');
    Object.assign(sim.fork, signal({ heat: 0.9 }));
    expect(forkReading(sim).text).toBe('Yandın');
  });

  it('points only with the needle and measures only with the readout: whole metres, tenths within ten', () => {
    setLocale('en');
    const sim = newSim();
    Object.assign(sim.fork, signal({ bearing: 0.8, dist: 14.3 }));
    expect(forkReading(sim)).toMatchObject({ bearing: null, dist: null });
    own(sim, { 'fork.unlock': 1, 'fork.needle': 1 });
    expect(forkReading(sim)).toMatchObject({ bearing: 0.8, dist: null });
    own(sim, { 'fork.readout': 1 });
    expect(forkReading(sim).dist).toBe('14 m');
    Object.assign(sim.fork, signal({ dist: 9.46 }));
    expect(forkReading(sim).dist).toBe('9.5 m');
    Object.assign(sim.fork, signal({ dist: 9.96 }));
    expect(forkReading(sim).dist).toBe('10 m');
    Object.assign(sim.fork, signal({ dist: 3 }));
    expect(forkReading(sim).dist).toBe('3 m');
    setLocale('tr');
    Object.assign(sim.fork, signal({ dist: 9.46 }));
    expect(forkReading(sim).dist).toBe('9,5 m');
  });

  it('reads what the rules worked out with the fork held near a find', () => {
    setLocale('en');
    const sim = newSim();
    own(sim, { 'paper.cert': 4, 'fork.unlock': 1, 'fork.range': 3, 'fork.needle': 1, 'fork.readout': 1 });
    // fourteen metres from a find in a certified zone
    const k = F('fortuneSlip');
    sim.s.p.u = wrapTau(findU(sim, k) + 14 / ringAt(findV(sim, k)));
    sim.s.p.v = findV(sim, k);
    run(sim, 2, { buttons: BTN_FORK });
    expect(sim.fork.out).toBe(true);
    expect(sim.fork.target).toBeGreaterThanOrEqual(0);
    const r = forkReading(sim);
    expect(r.word).toBe(forkWord(sim.fork.heat));
    expect(r.bearing).toBe(sim.fork.bearing);
    expect(r.dist).toBe(`${sim.fork.dist < 10 ? (Math.round(sim.fork.dist * 10) / 10).toString() : Math.round(sim.fork.dist)} m`);
  });
});

describe('the fork ticks', () => {
  it('tick from slow at the edge of the range to fast on top of a find, and not at all with nothing felt', () => {
    expect(forkTickRate(signal({ out: false }))).toBe(0);
    expect(forkTickRate(signal({ target: -1 }))).toBe(0);
    expect(forkTickRate(signal({ target: -1, candy: 1, heat: 0.5 }))).toBeGreaterThan(0);
    expect(forkTickRate(signal({ heat: 0 }))).toBe(FORK_TICK_SLOW);
    expect(forkTickRate(signal({ heat: 1 }))).toBe(FORK_TICK_FAST);
    expect(forkTickRate(signal({ heat: 2 }))).toBe(FORK_TICK_FAST);
    let last = 0;
    for (let h = 0; h <= 1; h += 0.05) {
      const r = forkTickRate(signal({ heat: h }));
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });

  it('keep to the rate over time, put the first tick close when the fork comes out, and play one tick for a slow frame', () => {
    const ticks = new ForkTicks();
    const sig = signal({ heat: 0.5 });
    const rate = forkTickRate(sig);
    // the first tick within a quarter of an interval of taking it out
    let t = 0;
    while (!ticks.update(1 / 60, sig)) t += 1 / 60;
    expect(t).toBeLessThanOrEqual(0.25 / rate + 1 / 60);
    // ten seconds at 60 frames a second: the rate, give or take one
    const n0 = ticks.count;
    for (let i = 0; i < 600; i++) ticks.update(1 / 60, sig);
    expect(Math.abs(ticks.count - n0 - rate * 10)).toBeLessThanOrEqual(1);
    // a one-second frame on top of a find: one tick, not twelve
    const hot = signal({ heat: 1 });
    const c = ticks.count;
    ticks.update(1, hot);
    expect(ticks.count - c).toBe(1);
    // put away: silent; taken out again: the first tick close again
    expect(ticks.update(1, signal({ out: false }))).toBe(false);
    let u = 0;
    while (!ticks.update(1 / 60, sig)) u += 1 / 60;
    expect(u).toBeLessThanOrEqual(0.25 / rate + 1 / 60);
  });
});
