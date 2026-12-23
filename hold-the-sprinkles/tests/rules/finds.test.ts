// Finds and the dowsing fork (M4): a find is uncovered when the last sprinkle
// over it goes, whoever takes it; seen (and marked on the map) from a few
// metres; picked up within reach for its stars, a small permanent bonus and,
// for a few, dollars. The fork feels the nearest find not picked up or marked,
// in a certified zone, ticks faster nearer, points and measures with its
// upgrades, pins finds within six metres, quietly widens when it finds nothing,
// and feels the Hair only when fully upgraded. While it is held the hand tools
// are put away.

import { describe, expect, it } from 'vitest';
import { FINDS, FIND_TUNING, HAIR_INDEX } from '../../src/content/finds.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { FORK_TUNING, TOOL_RIDE } from '../../src/content/tools.ts';
import { wrapPi, wrapTau } from '../../src/sim/dmath.ts';
import { GU_MASK, GU_SHIFT, R_TUBE, ringAt, tileOfCell } from '../../src/sim/geom.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import {
  BTN_FORK,
  BTN_USE,
  FIND_BURIED,
  FIND_OUT,
  FIND_TAKEN,
  MARK_NONE,
  MARK_PINNED,
  MARK_REPORTED,
  MARK_SEEN,
  REGIONS,
  SRC_ANTS,
  SRC_BRUSH,
  SRC_RIDE,
  SRC_TWEEZERS,
  applyCommand,
  attachSim,
  encodeRegion,
  findInReach,
  findU,
  findV,
  forkRange,
  hashState,
  makeHeader,
  recentIncome,
  refreshDerived,
  removeBits,
  restoreState,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { aimAtNearest, assertHealthy, eventsOf, newSim, own, perkPrice, run, worldFor } from './helpers.ts';

const FULL_FORK = { 'fork.unlock': 1, 'fork.range': 3, 'fork.needle': 1, 'fork.readout': 1 };
/** Two finds of zone 3, well away from the Pass (FINDS order). */
const A = 4;
const B = 5;

/** The cells over find `k` (its 3 x 3 cover). */
function coverCells(sim: Sim, k: number): number[] {
  const cell = sim.world.finds[k].cell;
  const out: number[] = [];
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) out.push((((cell >>> GU_SHIFT) + dj) << GU_SHIFT) | (((cell & GU_MASK) + di) & GU_MASK));
  }
  return out;
}

function uncover(sim: Sim, k: number, src: number): void {
  for (const c of coverCells(sim, k)) removeBits(sim, c, 0xffff, src);
}

/** A cell with sprinkles in the tile of find `k`, outside the cells over it. */
function tileCellOutside(sim: Sim, k: number): number {
  const cover = coverCells(sim, k);
  const c0 = tileOriginCell(tileOfCell(sim.world.finds[k].cell));
  for (let q = 0; q < 64; q++) {
    const c = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
    if (!cover.includes(c) && c !== sim.world.lastCell && sim.s.rem[c] !== 0) return c;
  }
  throw new Error(`no cell left beside find ${k}`);
}

/** Put the player `d` metres from find `k` along +u, at rest. */
function stand(sim: Sim, k: number, d: number): void {
  const p = sim.s.p;
  p.u = wrapTau(findU(sim, k) + d / ringAt(findV(sim, k)));
  p.v = findV(sim, k);
  p.ve = 0;
  p.vs = 0;
}

/** Only find `keep` can be felt: every other one is marked as pinned. */
function only(sim: Sim, ...keep: number[]): void {
  for (let k = 0; k < FINDS.length; k++) if (!keep.includes(k) && k !== HAIR_INDEX) sim.s.findMark[k] = MARK_PINNED;
}

/** One tick with the fork held (and the given yaw). */
function dowse(sim: Sim, ticks = 1, yaw = sim.s.p.yaw): void {
  run(sim, ticks, { yaw, buttons: BTN_FORK });
}

describe('finds', () => {
  it('are uncovered when the last sprinkle over them goes, by anyone; the crew do not report them; the player sees them from a few metres', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    expect(sim.world.finds[A].zone).toBe(3);
    stand(sim, A, 8);
    const cells = coverCells(sim, A).filter((c) => sim.s.rem[c] !== 0);
    const last = cells[cells.length - 1];
    sim.ev.length = 0;
    for (const c of coverCells(sim, A)) if (c !== last) removeBits(sim, c, 0xffff, SRC_ANTS);
    expect(sim.s.finds[A]).toBe(FIND_BURIED);
    expect(eventsOf(sim, 'findUncovered')).toEqual([]);
    removeBits(sim, last, 0xffff, SRC_ANTS);
    expect(sim.s.finds[A]).toBe(FIND_OUT);
    expect(eventsOf(sim, 'findUncovered')).toEqual([{ t: 'findUncovered', find: A, src: SRC_ANTS }]);
    removeBits(sim, tileCellOutside(sim, A), 0xffff, SRC_ANTS);
    expect(eventsOf(sim, 'findUncovered')).toHaveLength(1); // once only
    run(sim, 3);
    expect(sim.s.findMark[A]).toBe(MARK_NONE);
    // walking up to it: just outside the glint, nothing; just inside, a marker
    stand(sim, A, STAT_DEFAULTS.glintRange + 0.2);
    run(sim, 2);
    expect(sim.s.findMark[A]).toBe(MARK_NONE);
    stand(sim, A, STAT_DEFAULTS.glintRange - 0.2);
    sim.ev.length = 0;
    run(sim, 1);
    expect(sim.s.findMark[A]).toBe(MARK_SEEN);
    expect(eventsOf(sim, 'findMarked')).toEqual([{ t: 'findMarked', find: A, why: 'seen' }]);
    // the player's own tools uncover too, and mark nothing from afar
    stand(sim, B, 9);
    uncover(sim, B, SRC_BRUSH);
    run(sim, 2);
    expect(sim.s.finds[B]).toBe(FIND_OUT);
    expect(sim.s.findMark[B]).toBe(MARK_NONE);
    assertHealthy(sim);
  });

  it('a Clean Sweep that takes the last sprinkles over a find uncovers it', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    // a zone-3 find whose cover lies inside one tile
    const k = [A, B, 6, 7].find((j) => {
      const c = sim.world.finds[j].cell;
      const col = (c & GU_MASK) % 8;
      const row = (c >>> GU_SHIFT) % 8;
      return col >= 1 && col <= 6 && row >= 1 && row <= 6 && sim.world.finds[j].zone <= 3;
    })!;
    expect(k).toBeDefined();
    const tile = tileOfCell(sim.world.finds[k].cell);
    const cover = new Set(coverCells(sim, k));
    stand(sim, k, 20);
    const c0 = tileOriginCell(tile);
    // the rest of the tile goes quietly; the cover is thinned to one over the sweep line
    for (let q = 0; q < 64; q++) {
      const c = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
      if (!cover.has(c) && c !== sim.world.lastCell) removeBits(sim, c, 0xffff, SRC_ANTS);
    }
    for (const c of cover) {
      for (let b = 0; b < 16 && sim.s.tileRem[tile] > sim.sweepAt[tile] + 1; b++) if ((sim.s.rem[c] >> b) & 1) removeBits(sim, c, 1 << b, SRC_ANTS);
    }
    expect(sim.s.tileRem[tile]).toBe(sim.sweepAt[tile] + 1);
    expect(sim.s.finds[k]).toBe(FIND_BURIED);
    const one = [...cover].find((c) => sim.s.rem[c] !== 0)!;
    sim.ev.length = 0;
    expect(removeBits(sim, one, sim.s.rem[one] & -sim.s.rem[one], SRC_BRUSH)).toBe(1);
    expect(sim.s.tileDone[tile]).toBe(1);
    expect(sim.s.finds[k]).toBe(FIND_OUT);
    expect(eventsOf(sim, 'findUncovered')).toEqual([{ t: 'findUncovered', find: k, src: SRC_BRUSH }]);
  });

  it('crewReports: a find the crew uncover is marked at once; one the player uncovers is not', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'crew.ants': 1 });
    sim.s.starsBy[2] += perkPrice('crewReports'); // a test shortcut for stars
    expect(applyCommand(sim, { t: 'perk', id: 'crewReports', on: true })).toBe(true);
    stand(sim, A, 20);
    sim.ev.length = 0;
    uncover(sim, A, SRC_ANTS);
    expect(sim.s.findMark[A]).toBe(MARK_REPORTED);
    expect(eventsOf(sim, 'findMarked')).toEqual([{ t: 'findMarked', find: A, why: 'reported' }]);
    uncover(sim, B, SRC_BRUSH);
    expect(sim.s.findMark[B]).toBe(MARK_NONE);
    // nor is the Hair, whoever uncovers it
    own(sim, { 'paper.cert': 9 });
    sim.ev.length = 0;
    uncover(sim, HAIR_INDEX, SRC_ANTS);
    expect(sim.s.finds[HAIR_INDEX]).toBe(FIND_OUT);
    expect(sim.s.findMark[HAIR_INDEX]).toBe(MARK_NONE);
    expect(eventsOf(sim, 'findMarked')).toEqual([]);
  });

  it('glintRange: uncovered finds are seen from 30 m', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    uncover(sim, A, SRC_ANTS);
    stand(sim, A, 29);
    run(sim, 1);
    expect(sim.s.findMark[A]).toBe(MARK_NONE);
    const back = sim.s.p.u;
    const sp = newSim().s.p; // the Pass, where perks are taken
    sim.s.p.u = sp.u;
    sim.s.p.v = sp.v;
    sim.s.starsBy[2] += perkPrice('glintRange');
    expect(applyCommand(sim, { t: 'perk', id: 'glintRange', on: true })).toBe(true);
    sim.s.p.u = back;
    sim.s.p.v = findV(sim, A);
    run(sim, 1);
    expect(sim.s.findMark[A]).toBe(MARK_SEEN);
  });

  it('are picked up within reach, uncovered, once: stars, a permanent bonus, and for a few some dollars', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 4 });
    const take = (k: number): unknown => {
      sim.ev.length = 0;
      const ok = applyCommand(sim, { t: 'takeFind', find: k });
      return ok ? 'ok' : (eventsOf(sim, 'refused')[0]?.why ?? 'silent');
    };
    expect(take(-1)).toBe('unknown');
    expect(take(FINDS.length)).toBe('unknown');
    expect(take(0.5)).toBe('unknown');
    stand(sim, A, 1);
    expect(findInReach(sim)).toBe(-1);
    expect(take(A)).toBe('buried');
    uncover(sim, A, SRC_ANTS);
    expect(findInReach(sim)).toBe(A);
    stand(sim, A, FIND_TUNING.reach + 0.3);
    expect(findInReach(sim)).toBe(-1);
    expect(take(A)).toBe('tooFar');
    stand(sim, A, FIND_TUNING.reach - 0.3);
    expect(findInReach(sim)).toBe(A);
    sim.s.p.travelT = 1; // riding a tube past it
    expect(take(A)).toBe('travelling');
    sim.s.p.travelT = 0;
    sim.s.forkDry = 500;
    const tip0 = sim.d.tipMult;
    const stars0 = sim.s.starsBy[3];
    expect(take(A)).toBe('ok');
    expect(eventsOf(sim, 'find')).toEqual([{ t: 'find', find: A, stars: FINDS[A].stars, mc: 0 }]);
    expect(eventsOf(sim, 'stars')).toEqual([{ t: 'stars', from: 3, n: FINDS[A].stars }]);
    expect(sim.s.starsBy[3] - stars0).toBe(FINDS[A].stars);
    expect(sim.s.finds[A]).toBe(FIND_TAKEN);
    expect(sim.s.findAt[A]).toBe(sim.s.tick);
    expect(sim.s.forkDry).toBe(0);
    expect(FINDS[A].bonus.stat).toBe('tipMult');
    expect(sim.d.tipMult).toBeCloseTo(tip0 * FINDS[A].bonus.mult, 12);
    expect(take(A)).toBe('taken');
    removeBits(sim, tileCellOutside(sim, A), 0xffff, SRC_ANTS); // more work beside it
    expect(sim.s.finds[A]).toBe(FIND_TAKEN);
    // a find that pays dollars: its seconds of the last ten minutes' income
    const k = FINDS.findIndex((f) => f.cashSecs !== undefined && f.zone <= 5);
    expect(k).toBeGreaterThan(0);
    sim.s.valueBy[SRC_ANTS] += 60_000_000; // $600 of crew work, two minutes before the pick-up
    run(sim, 7200);
    uncover(sim, k, SRC_ANTS);
    stand(sim, k, 1);
    const want = Math.floor(FINDS[k].cashSecs! * recentIncome(sim, 600));
    expect(want).toBeGreaterThan(0);
    // all of it, over ten minutes: a shift younger than that counts the time before it began as earning nothing
    expect(sim.s.tick).toBeLessThan(600 * 60);
    expect(want / FINDS[k].cashSecs!).toBeGreaterThan((60_000_000 / 600) * 0.99);
    expect(want / FINDS[k].cashSecs!).toBeLessThan((60_000_000 / 600) * 1.05);
    const money0 = sim.s.money;
    const earned0 = sim.s.earned;
    expect(take(k)).toBe('ok');
    expect(eventsOf(sim, 'find')[0].mc).toBe(want);
    expect(sim.s.money - money0).toBe(want);
    expect(sim.s.earned - earned0).toBe(want);
    expect(sim.s.tipsMc).toBe(want);
    assertHealthy(sim);
  });

  it('bonuses stay for the shift, on top of the catalog and the perks; counts of sprinkles stay whole', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'carry.apron': 2 });
    const button = FINDS.findIndex((f) => f.bonus.stat === 'pouchCap');
    const cap0 = sim.d.pouchCap;
    uncover(sim, button, SRC_ANTS);
    refreshDerived(sim);
    expect(sim.d.pouchCap).toBe(cap0); // lying there, it does nothing yet
    stand(sim, button, 1);
    expect(applyCommand(sim, { t: 'takeFind', find: button })).toBe(true);
    expect(sim.d.pouchCap).toBe(Math.floor(cap0 * FINDS[button].bonus.mult));
    expect(Number.isInteger(sim.d.pouchCap)).toBe(true);
    // a purchase afterwards keeps the bonus
    own(sim, { 'carry.apron': 3 });
    const fresh = newSim();
    own(fresh, { 'paper.cert': 2, 'carry.apron': 3 });
    expect(sim.d.pouchCap).toBe(Math.floor(fresh.d.pouchCap * FINDS[button].bonus.mult));
  });
});

describe('the dowsing fork', () => {
  it('feels the nearest find not picked up or marked, in a certified zone, and is warmer nearer', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    only(sim, A);
    stand(sim, A, 10);
    dowse(sim);
    expect(sim.fork.out).toBe(false); // not owned yet
    own(sim, { 'fork.unlock': 1 });
    run(sim, 1);
    expect(sim.fork.out).toBe(false); // not held
    const range = sim.d.forkRange;
    for (const d of [20, 10, 3]) {
      stand(sim, A, d);
      dowse(sim);
      expect(sim.fork.out).toBe(true);
      expect(sim.fork.target).toBe(A);
      expect(sim.fork.dist).toBeCloseTo(d, 6);
      expect(sim.fork.heat).toBeCloseTo(1 - d / range, 6);
      sim.s.findMark[A] = MARK_NONE; // (3 m pins it; feel it again)
    }
    stand(sim, A, range + 1);
    dowse(sim);
    expect(sim.fork.target).not.toBe(A);
    // of two, the nearer; a marked one is not felt
    sim.s.findMark[B] = MARK_NONE;
    const gap = Math.hypot(ringAt(findV(sim, A)) * wrapPi(findU(sim, B) - findU(sim, A)), 57 * (findV(sim, B) - findV(sim, A)));
    expect(gap).toBeGreaterThan(8);
    stand(sim, A, 2);
    sim.s.findMark[A] = MARK_NONE;
    dowse(sim);
    expect(sim.fork.target).toBe(A);
    stand(sim, B, 3);
    sim.s.findMark[B] = MARK_NONE;
    dowse(sim);
    expect(sim.fork.target).toBe(B);
    sim.s.findMark[B] = MARK_SEEN;
    sim.s.findMark[A] = MARK_SEEN;
    dowse(sim);
    expect(sim.fork.target).toBe(-1);
    // a find beyond a certificate is not felt
    const plain = newSim();
    own(plain, { 'paper.cert': 1, 'fork.unlock': 1 });
    only(plain, A);
    stand(plain, A, 10);
    dowse(plain);
    expect(plain.fork.out).toBe(true);
    expect(plain.fork.target).toBe(-1);
  });

  it('pins a find within six metres (a map marker) and then feels for the next', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'fork.unlock': 1 });
    only(sim, A);
    stand(sim, A, FORK_TUNING.pinRange + 1);
    dowse(sim);
    expect(sim.s.findMark[A]).toBe(MARK_NONE);
    sim.s.forkDry = 900;
    stand(sim, A, FORK_TUNING.pinRange - 0.1);
    sim.ev.length = 0;
    dowse(sim);
    expect(sim.s.findMark[A]).toBe(MARK_PINNED);
    expect(eventsOf(sim, 'findMarked')).toEqual([{ t: 'findMarked', find: A, why: 'pinned' }]);
    expect(sim.s.forkDry).toBe(0);
    expect(sim.s.finds[A]).toBe(FIND_BURIED); // still under the sprinkles: the marker says where to dig
    dowse(sim);
    expect(sim.fork.target).toBe(-1);
  });

  it('the needle: the bearing to the find, positive to the right', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, ...FULL_FORK });
    only(sim, A);
    // 15 m south of it (+v), on the same circle round the tube: the straight line to it lies in that
    // circle's plane, so on the ground it points due north. (From 15 m east, round the ring, it would lie
    // 2.7 degrees off due west toward the hole, as the ring curves away from that line: forkneedle.test.ts.)
    const p = sim.s.p;
    p.u = findU(sim, A);
    p.v = findV(sim, A) + 15 / R_TUBE;
    p.ve = 0;
    p.vs = 0;
    dowse(sim, 1, -Math.PI / 2); // facing -v ("north"): straight at it
    expect(Math.abs(wrapPi(sim.fork.bearing))).toBeLessThan(0.01);
    dowse(sim, 1, 0); // facing +u, whose right is -v: the find is to the right
    expect(sim.fork.bearing).toBeCloseTo(Math.PI / 2, 2);
    dowse(sim, 1, Math.PI);
    expect(sim.fork.bearing).toBeCloseTo(-Math.PI / 2, 2);
  });

  it('quietly widens its range while it finds nothing: a quarter more every 30 s, up to three times; a pin or a pick-up resets it', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'fork.unlock': 1 });
    only(sim, A);
    const r0 = sim.d.forkRange;
    stand(sim, A, r0 * 1.12);
    const every = FORK_TUNING.widenEvery * 60;
    dowse(sim, every);
    expect(sim.fork.target).toBe(-1);
    expect(sim.fork.range).toBe(r0);
    expect(sim.s.forkDry).toBe(every);
    dowse(sim); // after thirty seconds of nothing it feels a quarter further
    expect(sim.fork.range).toBeCloseTo(r0 * (1 + FORK_TUNING.widenStep), 9);
    expect(sim.fork.target).toBe(A);
    // with something in range it stops growing, and keeps what it had
    const dry = sim.s.forkDry;
    dowse(sim, 120);
    expect(sim.s.forkDry).toBe(dry);
    expect(sim.fork.target).toBe(A);
    // not held: nothing changes
    run(sim, 120);
    expect(sim.s.forkDry).toBe(dry);
    sim.s.forkDry = 1e7;
    expect(forkRange(sim)).toBeCloseTo(r0 * FORK_TUNING.widenMax, 9);
    stand(sim, A, 2);
    dowse(sim);
    expect(sim.s.findMark[A]).toBe(MARK_PINNED);
    expect(forkRange(sim)).toBe(r0);
  });

  it('feels the Hair only when fully upgraded, never pins or marks it, and only then can it be picked up', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 9, 'fork.unlock': 1, 'fork.range': 3, 'fork.needle': 1 });
    only(sim);
    const H = HAIR_INDEX;
    stand(sim, H, 20);
    dowse(sim);
    expect(sim.fork.target).toBe(-1); // no readout yet
    // the needle, the readout and the top range: each one is needed
    const feels = (levels: Record<string, number>): boolean => {
      const t = newSim();
      own(t, { 'paper.cert': 9, 'fork.unlock': 1, ...levels });
      only(t);
      stand(t, H, 20);
      dowse(t);
      return t.fork.target === H;
    };
    expect(feels({ 'fork.range': 3, 'fork.readout': 1 })).toBe(false);
    expect(feels({ 'fork.range': 2, 'fork.needle': 1, 'fork.readout': 1 })).toBe(false);
    expect(feels({ 'fork.range': 3, 'fork.needle': 1, 'fork.readout': 1 })).toBe(true);
    // uncovered and stood on, it is not seen, not offered and not picked up
    uncover(sim, H, SRC_ANTS);
    stand(sim, H, 1);
    run(sim, 5);
    expect(sim.s.finds[H]).toBe(FIND_OUT);
    expect(sim.s.findMark[H]).toBe(MARK_NONE); // nearly invisible: no glint marker either
    expect(findInReach(sim)).toBe(-1);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'takeFind', find: H })).toBe(false);
    expect(eventsOf(sim, 'refused')).toEqual([{ t: 'refused', why: 'locked' }]);
    // the full fork feels it from afar, never pins it, and lets it be picked up
    own(sim, FULL_FORK);
    stand(sim, H, 20);
    dowse(sim);
    expect(sim.fork.target).toBe(H);
    stand(sim, H, 3);
    dowse(sim, 5);
    expect(sim.fork.target).toBe(H);
    expect(sim.s.findMark[H]).toBe(MARK_NONE);
    stand(sim, H, 1);
    expect(findInReach(sim)).toBe(H);
    expect(applyCommand(sim, { t: 'takeFind', find: H })).toBe(true);
    expect(sim.s.starsBy[3]).toBe(FINDS[H].stars);
  });

  it('while it is held the hand tools are put away; the Glazier drives on, and the fork works from its seat', () => {
    const pluck = (fork: boolean): number => {
      const sim = newSim();
      own(sim, { 'fork.unlock': 1 });
      const inp = aimAtNearest(sim)!;
      expect(inp).not.toBeNull();
      for (let i = 0; i < 60; i++) step1(sim, { ...inp, buttons: inp.buttons | (fork ? BTN_FORK : 0) });
      return sim.s.removedBy[SRC_TWEEZERS];
    };
    expect(pluck(false)).toBeGreaterThan(0);
    expect(pluck(true)).toBe(0);
    const drive = (fork: boolean): number => {
      const sim = newSim();
      own(sim, { 'paper.cert': 2, 'fork.unlock': 1, 'ride.unlock': 1 });
      stand(sim, A, 12);
      expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
      run(sim, 120, { mf: 1, yaw: sim.s.p.yaw, buttons: BTN_USE | (fork ? BTN_FORK : 0) });
      return sim.s.removedBy[SRC_RIDE];
    };
    const withFork = drive(true);
    expect(withFork).toBeGreaterThan(0);
    expect(withFork).toBe(drive(false));
    // and from the seat the fork feels for finds as it does on foot
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'fork.unlock': 1, 'ride.unlock': 1 });
    only(sim, A);
    stand(sim, A, 12);
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    dowse(sim, 2);
    expect(sim.s.p.tool).toBe(TOOL_RIDE);
    expect(sim.fork.out).toBe(true);
    expect(sim.fork.target).toBe(A);
    expect(sim.fork.dist).toBeCloseTo(12, 0);
  });
});

function step1(sim: Sim, inp: Parameters<typeof run>[2]): void {
  run(sim, 1, inp);
}

describe('saves with finds', () => {
  const w = worldFor();
  const snap = (sim: Sim): { header: SaveHeader; regions: Uint8Array[]; tileDone: Uint8Array } => {
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(w, sim.s, r));
    return { header: JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader, regions, tileDone: sim.s.tileDone.slice() };
  };

  it('keep what was uncovered, marked and picked up, and refuse what cannot be', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 4, 'fork.unlock': 1 });
    uncover(sim, A, SRC_ANTS);
    stand(sim, A, 1);
    run(sim, 1); // seen
    uncover(sim, B, SRC_ANTS);
    stand(sim, B, 1);
    expect(applyCommand(sim, { t: 'takeFind', find: B })).toBe(true);
    only(sim, 6);
    sim.s.findMark[6] = MARK_NONE;
    stand(sim, 6, 4);
    dowse(sim); // pinned while buried
    expect(sim.s.findMark[6]).toBe(MARK_PINNED);
    sim.s.forkDry = 77;
    sim.s.earned += 90_000; // tips paid so far (a test shortcut)
    sim.s.money += 90_000;
    sim.s.tipsMc = 90_000;
    const { header, regions, tileDone } = snap(sim);
    const back = attachSim(w, restoreState(w, header, regions, tileDone.slice()));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(back.d[FINDS[B].bonus.stat]).toBe(sim.d[FINDS[B].bonus.stat]); // the bonus of the find picked up
    const bad = (patch: Partial<SaveHeader>): unknown => {
      try {
        restoreState(w, { ...header, ...patch }, regions, tileDone.slice());
        return 'loaded';
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    const at = (arr: number[], k: number, v: number): number[] => arr.map((x, i) => (i === k ? v : x));
    expect(bad({})).toBe('loaded');
    expect(bad({ finds: at(header.finds, A, FIND_BURIED) })).toBe('finds'); // its cover is clear
    expect(bad({ finds: at(header.finds, 6, FIND_OUT) })).toBe('finds'); // its cover is not
    expect(bad({ findMark: at(header.findMark, 7, MARK_SEEN) })).toBe('finds'); // seen under the sprinkles
    expect(bad({ findMark: at(header.findMark, HAIR_INDEX, MARK_PINNED) })).toBe('finds');
    expect(bad({ findAt: at(header.findAt, B, 0) })).toBe('finds');
    expect(bad({ findAt: at(header.findAt, A, 5) })).toBe('finds');
    expect(bad({ findAt: at(header.findAt, B, header.tick + 1) })).toBe('finds');
    expect(bad({ finds: at(header.finds, A, 3) })).toBe('finds');
    expect(bad({ starsBy: at(header.starsBy, 3, 0) })).toBe('stars');
    expect(bad({ tipsMc: header.earned + 1 })).toBe('field');
  });

  it('a schema 3 save loads with the finds already uncovered lying where they were, unmarked', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    uncover(sim, A, SRC_ANTS);
    const { header, regions, tileDone } = snap(sim);
    const old = { ...header, schema: 3 } as Record<string, unknown>;
    for (const k of ['starsBy', 'milestone', 'perks', 'chains', 'pops', 'chainSeq', 'finds', 'findMark', 'findAt', 'forkDry', 'tipsMc', 'rail', 'deck', 'ticketState', 'swapAt', 'plucked', 'poured', 'bought', 'tilesMine', 'momentLeft', 'momentN', 'fly', 'flyU', 'flyV', 'flyMc', 'rush']) delete old[k];
    const s = restoreState(w, old as unknown as SaveHeader, regions, tileDone.slice());
    expect(s.finds[A]).toBe(FIND_OUT);
    expect(s.finds[B]).toBe(FIND_BURIED);
    expect(Array.from(s.findMark).every((m) => m === MARK_NONE)).toBe(true);
    expect(s.tipsMc).toBe(0);
  });
});
