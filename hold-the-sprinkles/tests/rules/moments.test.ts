// Small moments (docs/SPEC.md, "Small moments"; D134): the mug drip, the
// housefly and the lunch rush. Each comes due a spacing of minutes of play
// after the last, drawn from the run's seed, once the counter has passed its
// threshold; time away does not count. They only give: tiles dissolved and
// paid for, a tip, a doubled tip. Nothing waits on them, nothing is lost when
// they are ignored, and none of them counts down.

import { describe, expect, it } from 'vitest';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { MOMENTS } from '../../src/content/moments.ts';
import { PASS_PROPS, PLAYER_RADIUS, SPAWN } from '../../src/content/pass.ts';
import { perkIndex } from '../../src/content/perks.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { ZONES } from '../../src/content/zones.ts';
import { tilesInRange } from '../../src/sim/crew.ts';
import { TAU, dcos, dsin, wrapPi, wrapTau } from '../../src/sim/dmath.ts';
import {
  GU_SHIFT,
  R_MAJOR,
  R_TUBE,
  TILES,
  TOTAL_SPRINKLES,
  V_MAX,
  ringAt,
  surfDist,
  tileAt,
  tileCenterU,
  tileCenterV,
  tileOfCell,
} from '../../src/sim/geom.ts';
import { sweepTile, tileOriginCell } from '../../src/sim/removal.ts';
import {
  DRIP_FALL_TICKS,
  MOMENT_FLY,
  MOMENT_MUG,
  FIND_OUT,
  G_OTHER,
  MARK_NONE,
  MARK_REPORTED,
  MOMENT_RUSH,
  REGIONS,
  SRC_ANTS,
  SRC_COUNT,
  SRC_MOMENT,
  TICKET_DONE,
  applyCommand,
  attachSim,
  candySlot,
  deckDone,
  encodeRegion,
  groupOf,
  hashState,
  isCandyCell,
  isCrewSource,
  isPlayerSource,
  makeHeader,
  momentLeftMax,
  pieceInPlace,
  propAt,
  recentIncome,
  refreshDerived,
  removeBits,
  restoreState,
  ticketProgress,
  ticketToCome,
  travelling,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own, run, worldFor } from './helpers.ts';

/** Ticks in a minute. */
const MIN = 3600;
const [MUG, FLY, RUSH] = MOMENTS;
const removed = (sim: Sim): number => TOTAL_SPRINKLES - sim.s.remaining;
const certifiedAt = (sim: Sim, u: number, v: number): boolean => sim.s.zoneCert[sim.world.tileZone[tileAt(u, v)]] === 1;
const fromPlayer = (sim: Sim, u: number, v: number): number => surfDist(sim.s.p.u, sim.s.p.v, u, v);

/** A clock just drawn: between the moment's two spacings. */
function expectSpacing(left: number, k: number): void {
  expect(left).toBeGreaterThanOrEqual(Math.round(MOMENTS[k].every[0] * MIN));
  expect(left).toBeLessThanOrEqual(Math.round(MOMENTS[k].every[1] * MIN));
}

/** Finish zone 1's tiles, farthest from the Pass first, as a crew's Clean Sweeps would (paid at once), until `n` sprinkles have gone. */
function sweepUntil(sim: Sim, n: number): void {
  const w = sim.world;
  for (let k = w.zoneTileCount[1] - 1; k >= 0 && removed(sim) < n; k--) sweepTile(sim, w.tilesByZone[w.zoneTileOffset[1] + k], SRC_ANTS);
  expect(removed(sim)).toBeGreaterThanOrEqual(n);
}

/** Take single sprinkles from zone 1's far tiles (as the ants would), never setting off a Clean Sweep, until exactly `n` have gone. */
function takeExactly(sim: Sim, n: number): void {
  const s = sim.s;
  const w = sim.world;
  for (let k = w.zoneTileCount[1] - 1; k >= 0 && removed(sim) < n; k--) {
    const t = w.tilesByZone[w.zoneTileOffset[1] + k];
    const c0 = tileOriginCell(t);
    for (let q = 0; q < 64 && removed(sim) < n; q++) {
      const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
      if (cell === w.lastCell) continue;
      while (removed(sim) < n && s.rem[cell] !== 0 && s.tileRem[t] - 1 > sim.sweepAt[t]) removeBits(sim, cell, s.rem[cell] & -s.rem[cell], SRC_ANTS);
    }
  }
  expect(removed(sim)).toBe(n);
}

/** Past every moment's threshold, ten seconds on: the clocks running, some income in the last ten minutes, the player at the Pass. */
function readyGame(): Sim {
  const sim = newSim();
  sweepUntil(sim, RUSH.from);
  run(sim, 600);
  sim.ev.length = 0;
  return sim;
}

/** Bring moment k due on the next tick. */
function due(sim: Sim, k: number): void {
  sim.s.momentLeft[k] = 1;
  sim.ev.length = 0;
}

/** Lift the mug (it comes due on the next tick), and return where its drip will land. */
function lift(sim: Sim): Extract<Sim['ev'][number], { t: 'mugLifted' }> {
  due(sim, MOMENT_MUG);
  run(sim, 1);
  const lifted = eventsOf(sim, 'mugLifted');
  expect(lifted).toHaveLength(1);
  return lifted[0];
}

/** Lift the mug and let its drip land: the 'drip' event. */
function drip(sim: Sim): Extract<Sim['ev'][number], { t: 'drip' }> {
  lift(sim);
  run(sim, DRIP_FALL_TICKS);
  const drips = eventsOf(sim, 'drip');
  expect(drips).toHaveLength(1);
  return drips[0];
}

/** Land a fly near the player (at the Pass) and return the tip it carries. */
function landFly(sim: Sim): number {
  const want = Math.floor(FLY.params.tipSecs * recentIncome(sim, 600) * sim.d.tipMult);
  expect(want).toBeGreaterThan(0);
  due(sim, MOMENT_FLY);
  run(sim, 1);
  expect(sim.s.fly).toBe(1);
  return want;
}

/** As if the tutorial had been done: its tickets spiked (their stars paid), the rail empty. */
function pastTutorial(sim: Sim): void {
  const s = sim.s;
  for (let k = 0; k < TICKETS.length; k++) {
    if (!TICKETS[k].tutorial) continue;
    s.ticketState[k] = TICKET_DONE;
    s.ticketPaid[k] = TICKETS[k].stars;
    s.starsBy[2] += TICKETS[k].stars;
  }
  s.deck = s.deck.filter((k) => !TICKETS[k].tutorial);
  s.rail = [];
  sim.watchStale = true;
}

describe('small moments: when', () => {
  it('come due a spacing of minutes of play after the counter passes each one’s threshold, drawn from the run’s seed', () => {
    const sim = newSim();
    run(sim, 1);
    expect(Array.from(sim.s.momentLeft)).toEqual([-1, -1, -1]);
    const steps: [number, number][] = [
      [FLY.from, MOMENT_FLY],
      [MUG.from, MOMENT_MUG],
      [RUSH.from, MOMENT_RUSH],
    ];
    const started: number[] = [];
    for (const [from, k] of steps) {
      sweepUntil(sim, from);
      run(sim, 1);
      expectSpacing(sim.s.momentLeft[k], k);
      started.push(k);
      for (let j = 0; j < MOMENTS.length; j++) if (!started.includes(j)) expect(sim.s.momentLeft[j], MOMENTS[j].id).toBe(-1);
    }
    // the same seed and the same play draw the same spacings
    const again = newSim();
    run(again, 1);
    for (const [from] of steps) {
      sweepUntil(again, from);
      run(again, 1);
    }
    expect(Array.from(again.s.momentLeft)).toEqual(Array.from(sim.s.momentLeft));
    expect(hashState(again.s)).toBe(hashState(sim.s));
    // other seeds draw other spacings
    const firsts = new Set<number>();
    for (const seed of [11, 12, 13]) {
      const g = newSim(seed);
      sweepUntil(g, FLY.from);
      run(g, 1);
      expectSpacing(g.s.momentLeft[MOMENT_FLY], MOMENT_FLY);
      firsts.add(g.s.momentLeft[MOMENT_FLY]);
    }
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('start on the tick the counter reaches the threshold, not a sprinkle sooner', () => {
    for (const k of [MOMENT_FLY, MOMENT_MUG]) {
      const sim = newSim();
      takeExactly(sim, MOMENTS[k].from - 1);
      run(sim, 1);
      expect(sim.s.momentLeft[k], MOMENTS[k].id).toBe(-1);
      takeExactly(sim, MOMENTS[k].from);
      run(sim, 1);
      expectSpacing(sim.s.momentLeft[k], k);
    }
  });

  it('count minutes of play only: the clocks stand still while the page is away, and the Lucky Mug runs the mug’s twice as fast', () => {
    const sim = readyGame();
    own(sim, { 'crew.ants': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
    const before = Array.from(sim.s.momentLeft);
    const tick = sim.s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: 10 * MIN })).toBe(true);
    expect(sim.s.tick - tick).toBeGreaterThan(MIN); // the ants worked on
    expect(Array.from(sim.s.momentLeft)).toEqual(before);
    run(sim, 600);
    expect(Array.from(sim.s.momentLeft)).toEqual(before.map((x) => x - 600));
    sim.s.perks[perkIndex('luckyMug')] = 1;
    refreshDerived(sim);
    expect(sim.d.dripRate).toBe(2);
    run(sim, 600);
    expect(sim.s.momentLeft[MOMENT_MUG]).toBe(before[MOMENT_MUG] - 600 - 1200);
    expect(sim.s.momentLeft[MOMENT_FLY]).toBe(before[MOMENT_FLY] - 1200);
    expect(sim.s.momentLeft[MOMENT_RUSH]).toBe(before[MOMENT_RUSH] - 1200);
  });
});

describe('small moments: the mug drip', () => {
  it('dissolves a cluster of open tiles near the player, paid at their zone’s rate and counted for nobody', () => {
    const sim = readyGame();
    const s = sim.s;
    const doneBefore = s.tileDone.slice();
    const remBefore = s.tileRem.slice();
    const removedBy = Array.from(s.removedBy);
    const valueBy = Array.from(s.valueBy);
    const [money, earned, tilesDone, tilesMine, plucked] = [s.money, s.earned, s.tilesDone, s.tilesMine, s.plucked];
    const progress = s.rail.map((t) => ticketProgress(sim, t));
    expect(s.debt).toBe(0);
    // the mug is lifted: the drip falls, and nothing goes until it lands
    const lifted = lift(sim);
    expect(DRIP_FALL_TICKS).toBe(Math.round(MUG.params.landSecs * 60));
    expect(lifted.ticks).toBe(DRIP_FALL_TICKS);
    expect([lifted.u, lifted.v]).toEqual([tileCenterU(lifted.tiles[0]), tileCenterV(lifted.tiles[0])]);
    expect(s.dripTiles).toEqual(lifted.tiles);
    const spaced = s.momentLeft[MOMENT_MUG];
    expectSpacing(spaced, MOMENT_MUG);
    run(sim, DRIP_FALL_TICKS - 1);
    expect(eventsOf(sim, 'drip')).toHaveLength(0);
    expect([s.remaining, s.money, s.dripLeft]).toEqual([TOTAL_SPRINKLES - removed(sim), money, 1]);
    expect(s.tileRem).toEqual(remBefore);
    // and the mug's clock stands still while it falls
    expect(s.momentLeft[MOMENT_MUG]).toBe(spaced);
    run(sim, 1);
    const drips = eventsOf(sim, 'drip');
    expect(drips).toHaveLength(1);
    const { tiles, n, mc } = drips[0];
    expect(tiles).toEqual(lifted.tiles);
    expect([s.dripTiles, s.dripLeft]).toEqual([[], 0]);
    expect(tiles).toHaveLength(MUG.params.tiles);
    expect(new Set(tiles).size).toBe(tiles.length);
    // each was open, with something on it, in a certified zone, and is finished now
    for (const t of tiles) {
      expect(doneBefore[t]).toBe(0);
      expect(remBefore[t]).toBeGreaterThan(0);
      expect(s.zoneCert[sim.world.tileZone[t]]).toBe(1);
      expect(s.tileDone[t]).toBe(1);
    }
    // the first lies within reach of the player; the rest are the open tiles nearest it
    const [first] = tiles;
    const fu = tileCenterU(first);
    const fv = tileCenterV(first);
    expect(fromPlayer(sim, fu, fv)).toBeLessThanOrEqual(MUG.params.nearMetres);
    const far = Math.max(...tiles.map((t) => surfDist(fu, fv, tileCenterU(t), tileCenterV(t))));
    expect(far).toBeLessThanOrEqual(MUG.params.clusterMetres);
    for (const t of tilesInRange(fu, fv, MUG.params.clusterMetres)) {
      if (tiles.includes(t) || doneBefore[t] !== 0 || remBefore[t] === 0 || s.zoneCert[sim.world.tileZone[t]] !== 1) continue;
      expect(surfDist(fu, fv, tileCenterU(t), tileCenterV(t))).toBeGreaterThanOrEqual(far);
    }
    // what was on them, paid as Clean Sweeps at their zone's rate (with the tile bonus), to nobody's account
    expect(n).toBe(tiles.reduce((a, t) => a + remBefore[t], 0));
    const swept = eventsOf(sim, 'tileDone');
    expect(swept.map((e) => e.tile).sort()).toEqual([...tiles].sort());
    expect(mc).toBe(swept.reduce((a, e) => a + sim.valTool[sim.world.tileZone[e.tile]] * e.n + e.bonus, 0));
    expect(mc).toBeGreaterThan(0);
    for (let src = 0; src < SRC_COUNT; src++) {
      expect(s.removedBy[src]).toBe(removedBy[src] + (src === SRC_MOMENT ? n : 0));
      expect(s.valueBy[src]).toBe(valueBy[src] + (src === SRC_MOMENT ? mc : 0));
    }
    expect(s.money).toBe(money + mc);
    expect(s.earned).toBe(earned + mc);
    expect(s.tilesDone).toBe(tilesDone + tiles.length);
    expect([s.tilesMine, s.plucked]).toEqual([tilesMine, plucked]);
    expect(s.rail.map((t) => ticketProgress(sim, t))).toEqual(progress);
    expect(s.momentN[MOMENT_MUG]).toBe(1);
    // its clock runs again from the tick it lands
    expect(s.momentLeft[MOMENT_MUG]).toBe(spaced - 1);
    run(sim, 1);
    expect(s.momentLeft[MOMENT_MUG]).toBe(spaced - 2);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('takes only what is still open when it lands, and lands even on nothing', () => {
    const sim = readyGame();
    const s = sim.s;
    // the player finishes one of its tiles while it falls: the drip takes the others
    const lifted = lift(sim);
    const [gone, ...rest] = lifted.tiles;
    const remBefore = s.tileRem.slice();
    sweepTile(sim, gone, SRC_ANTS);
    const v0 = s.valueBy[SRC_MOMENT];
    run(sim, DRIP_FALL_TICKS);
    const [d] = eventsOf(sim, 'drip');
    expect(d.tiles).toEqual(rest);
    expect(d.n).toBe(rest.reduce((a, t) => a + remBefore[t], 0));
    expect(d.mc).toBe(s.valueBy[SRC_MOMENT] - v0);
    expect(s.momentN[MOMENT_MUG]).toBe(1);
    // all of them finished meanwhile: it lands on nothing, takes nothing and pays nothing, and has still fallen
    const again = lift(sim);
    for (const t of again.tiles) sweepTile(sim, t, SRC_ANTS);
    const [r, m] = [s.remaining, s.money];
    run(sim, DRIP_FALL_TICKS);
    expect(eventsOf(sim, 'drip')).toEqual([{ t: 'drip', tiles: [], n: 0, mc: 0 }]);
    expect([s.remaining, s.money, s.momentN[MOMENT_MUG]]).toEqual([r, m, 2]);
    assertConservation(sim);
  });

  it('lands within reach of the player, whatever else is open farther off', () => {
    const sim = readyGame();
    const s = sim.s;
    own(sim, { [CERT_ITEM]: 4 });
    const far = Array.from(tilesInRange(s.p.u, s.p.v, 4 * MUG.params.nearMetres)).filter(
      (t) => s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1 && fromPlayer(sim, tileCenterU(t), tileCenterV(t)) > MUG.params.nearMetres,
    );
    expect(far.length).toBeGreaterThan(100);
    for (let i = 0; i < 12; i++) {
      const d = lift(sim);
      expect(fromPlayer(sim, d.u, d.v)).toBeLessThanOrEqual(MUG.params.nearMetres);
      run(sim, DRIP_FALL_TICKS);
      expect(eventsOf(sim, 'drip')[0].tiles[0]).toBe(d.tiles[0]);
    }
  });

  it('stays in certified zones, and with no open tile near it looks again a minute later', () => {
    const sim = readyGame();
    const s = sim.s;
    const zoneRem = Array.from(s.zoneRem);
    // the drip's reach from the Pass covers uncertified ground too
    expect(Array.from(tilesInRange(s.p.u, s.p.v, MUG.params.nearMetres)).some((t) => s.zoneCert[sim.world.tileZone[t]] !== 1)).toBe(true);
    let drips = 0;
    let nearestFirst = 0;
    for (;;) {
      const open = (t: number): boolean => s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1;
      const nearest = Array.from(tilesInRange(s.p.u, s.p.v, MUG.params.nearMetres)).find(open);
      due(sim, MOMENT_MUG);
      run(sim, 1);
      if (eventsOf(sim, 'mugLifted').length === 0) break;
      run(sim, DRIP_FALL_TICKS);
      const d = eventsOf(sim, 'drip');
      drips++;
      const [first] = d[0].tiles;
      if (first === nearest) nearestFirst++;
      for (const t of d[0].tiles) {
        expect(s.zoneCert[sim.world.tileZone[t]]).toBe(1);
        expect(surfDist(tileCenterU(first), tileCenterV(first), tileCenterU(t), tileCenterV(t))).toBeLessThanOrEqual(MUG.params.clusterMetres);
      }
      expect(drips).toBeLessThan(40);
    }
    // where it lands is drawn among the open tiles within reach, not always the nearest
    expect(nearestFirst).toBeLessThan(drips);
    // zone 1 is used up within reach; nothing beyond its line was touched
    expect(drips).toBeGreaterThan(2);
    expect(s.zoneRem[1]).toBeLessThan(zoneRem[1]);
    for (let z = 2; z < zoneRem.length; z++) expect(s.zoneRem[z]).toBe(zoneRem[z]);
    expect(s.momentN[MOMENT_MUG]).toBe(drips);
    expect(s.momentLeft[MOMENT_MUG]).toBe(MIN);
    run(sim, MIN);
    expect(eventsOf(sim, 'drip')).toHaveLength(0);
    expect(s.momentLeft[MOMENT_MUG]).toBe(MIN);
  });
});

describe('small moments: the housefly', () => {
  it('lands a few steps off on certified ground with a tip fixed as it lands, waits as long as it takes, and tips when walked up to', () => {
    const sim = readyGame();
    const s = sim.s;
    sim.d.tipMult = 1.5; // the tip counts the tip multiplier, as a ticket's does
    run(sim, 2 * MIN); // two quiet minutes: the last minute's income is not the last ten minutes'
    expect(Math.floor(FLY.params.tipSecs * recentIncome(sim, 60) * 1.5)).not.toBe(Math.floor(FLY.params.tipSecs * recentIncome(sim, 600) * 1.5));
    const want = landFly(sim);
    const [landed] = eventsOf(sim, 'flyLanded');
    expect(landed).toEqual({ t: 'flyLanded', u: s.flyU, v: s.flyV, mc: want });
    expect(s.flyMc).toBe(want);
    const d = fromPlayer(sim, s.flyU, s.flyV);
    expect(d).toBeGreaterThanOrEqual(FLY.params.landMin * 0.99);
    expect(d).toBeLessThanOrEqual(FLY.params.landMetres * 1.01);
    expect(certifiedAt(sim, s.flyU, s.flyV)).toBe(true);
    // the next fly's clock is drawn, and stands still while this one waits: half an hour of nothing
    const left = s.momentLeft[MOMENT_FLY];
    expectSpacing(left, MOMENT_FLY);
    const at = [s.flyU, s.flyV];
    s.momentLeft[MOMENT_MUG] = 60 * MIN; // no drip meanwhile: nothing is earned
    run(sim, 30 * MIN);
    expect([s.fly, s.flyU, s.flyV, s.flyMc]).toEqual([1, ...at, want]);
    expect(s.momentLeft[MOMENT_FLY]).toBe(left);
    expect(recentIncome(sim, 600)).toBe(0); // nothing earned lately: the tip stays what it was
    // walking up to it shoos it, and it leaves its tip: a step and a half off is close enough, a little more is not
    const [money, tips] = [s.money, s.tipsMc];
    const towardPlayer = (m: number): void => {
      const d0 = fromPlayer(sim, s.flyU, s.flyV);
      const f = m / d0;
      s.p.u = wrapTau(s.flyU + f * (((s.p.u - s.flyU + 3 * Math.PI) % TAU) - Math.PI));
      s.p.v = s.flyV + f * (s.p.v - s.flyV);
      expect(Math.abs(fromPlayer(sim, s.flyU, s.flyV) - m)).toBeLessThan(0.02);
    };
    towardPlayer(FLY.params.shooMetres + 0.1);
    sim.ev.length = 0;
    run(sim, 1);
    expect(s.fly).toBe(1);
    towardPlayer(FLY.params.shooMetres - 0.1);
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'flyShooed')).toEqual([{ t: 'flyShooed', mc: want }]);
    expect(s.money).toBe(money + want);
    expect(s.tipsMc).toBe(tips + want);
    expect([s.fly, s.flyU, s.flyV, s.flyMc]).toEqual([0, 0, 0, 0]);
    expect(s.momentN[MOMENT_FLY]).toBe(1);
    // and the clock runs on toward the next
    run(sim, 60);
    expect(s.momentLeft[MOMENT_FLY]).toBe(left - 60);
  });

  it('follows a player who walks off, lands near them again with the same tip, and not beyond the certified line', () => {
    const sim = readyGame();
    const s = sim.s;
    own(sim, { [CERT_ITEM]: 4 });
    expect(CATALOG[catalogIndex(CERT_ITEM)].zones!.slice(0, 4)).toEqual([2, 3, 4, 5]);
    const want = landFly(sim);
    const old = [s.flyU, s.flyV];
    // a player who steps a little further off is not followed
    s.p.v = s.flyV + (s.flyV < 0 ? 1 : -1) * (FLY.params.followMetres - 2) / R_TUBE;
    s.p.u = s.flyU;
    expect(fromPlayer(sim, s.flyU, s.flyV)).toBeGreaterThan(FLY.params.landMetres);
    expect(certifiedAt(sim, s.p.u, s.p.v)).toBe(true);
    sim.ev.length = 0;
    run(sim, 60);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(0);
    expect([s.flyU, s.flyV]).toEqual(old);
    // a spot well past following range, with certified ground all round it
    const w = sim.world;
    let spot = -1;
    for (let z = 2; z <= 5 && spot < 0; z++) {
      for (let k = 0; k < w.zoneTileCount[z] && spot < 0; k++) {
        const t = w.tilesByZone[w.zoneTileOffset[z] + k];
        const [u, v] = [tileCenterU(t), tileCenterV(t)];
        if (surfDist(u, v, s.flyU, s.flyV) < FLY.params.followMetres + FLY.params.landMetres + 2) continue;
        if (Array.from(tilesInRange(u, v, FLY.params.landMetres + 1)).every((x) => s.zoneCert[w.tileZone[x]] === 1)) spot = t;
      }
    }
    expect(spot).toBeGreaterThanOrEqual(0);
    s.p.u = tileCenterU(spot);
    s.p.v = tileCenterV(spot);
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(1);
    expect([s.fly, s.flyMc]).toEqual([1, want]);
    expect([s.flyU, s.flyV]).not.toEqual(old);
    const d = fromPlayer(sim, s.flyU, s.flyV);
    expect(d).toBeGreaterThanOrEqual(FLY.params.landMin * 0.99);
    expect(d).toBeLessThanOrEqual(FLY.params.landMetres * 1.01);
    expect(certifiedAt(sim, s.flyU, s.flyV)).toBe(true);
    expect(s.momentN[MOMENT_FLY]).toBe(0);
    // across the donut, on uncertified ground: it stays where it is, and waits
    const here = [s.flyU, s.flyV];
    s.p.u = wrapTau(s.p.u + Math.PI);
    s.p.v = 0;
    expect(certifiedAt(sim, s.p.u, s.p.v)).toBe(false);
    sim.ev.length = 0;
    run(sim, 10 * MIN);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(0);
    expect([s.fly, s.flyU, s.flyV, s.flyMc]).toEqual([1, ...here, want]);
    // just beyond the line, with certified ground a step away: still it waits, until the player steps back over
    let out = -1;
    let back = -1;
    for (let z = 2; z <= 5 && out < 0; z++) {
      for (let k = w.zoneTileCount[z] - 1; k >= 0 && out < 0; k--) {
        const t = w.tilesByZone[w.zoneTileOffset[z] + k];
        for (const x of tilesInRange(tileCenterU(t), tileCenterV(t), 3)) {
          if (s.zoneCert[w.tileZone[x]] === 1) continue;
          if (surfDist(tileCenterU(x), tileCenterV(x), s.flyU, s.flyV) < FLY.params.followMetres + 4) continue;
          out = x;
          back = t;
          break;
        }
      }
    }
    expect(out).toBeGreaterThanOrEqual(0);
    s.p.u = tileCenterU(out);
    s.p.v = tileCenterV(out);
    expect(certifiedAt(sim, s.p.u, s.p.v)).toBe(false);
    sim.ev.length = 0;
    run(sim, 600);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(0);
    expect([s.flyU, s.flyV]).toEqual(here);
    s.p.u = tileCenterU(back);
    s.p.v = tileCenterV(back);
    expect(certifiedAt(sim, s.p.u, s.p.v)).toBe(true);
    run(sim, 1);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(1);
    expect(certifiedAt(sim, s.flyU, s.flyV)).toBe(true);
  });

  it('never lands beyond the certified line, nor nearer or farther than a few steps', () => {
    const sim = readyGame();
    const s = sim.s;
    // stand at the edge of zone 1, where a few steps off is uncertified ground
    const w = sim.world;
    let edge = -1;
    for (let k = 0; k < w.zoneTileCount[1] && edge < 0; k++) {
      const t = w.tilesByZone[w.zoneTileOffset[1] + k];
      const ring = Array.from(tilesInRange(tileCenterU(t), tileCenterV(t), FLY.params.landMetres));
      if (ring.filter((x) => s.zoneCert[w.tileZone[x]] !== 1).length * 3 >= ring.length) edge = t;
    }
    expect(edge).toBeGreaterThanOrEqual(0);
    const [eu, ev] = [tileCenterU(edge), tileCenterV(edge)];
    let landed = 0;
    for (let i = 0; i < 24; i++) {
      s.p.u = eu;
      s.p.v = ev;
      due(sim, MOMENT_FLY);
      run(sim, 1);
      if (s.fly === 0) continue;
      landed++;
      expect(certifiedAt(sim, s.flyU, s.flyV)).toBe(true);
      const d = fromPlayer(sim, s.flyU, s.flyV);
      expect(d).toBeGreaterThanOrEqual(FLY.params.landMin * 0.99);
      expect(d).toBeLessThanOrEqual(FLY.params.landMetres * 1.01);
      // shoo it, to make way for the next
      s.p.u = s.flyU;
      s.p.v = s.flyV;
      run(sim, 1);
      expect(s.fly).toBe(0);
    }
    expect(landed).toBeGreaterThan(12);
    // deep in uncertified ground there is nowhere to land: no fly, no tip held, a look again a minute later
    s.p.u = wrapTau(eu + Math.PI);
    s.p.v = 0;
    expect(certifiedAt(sim, s.p.u, s.p.v)).toBe(false);
    due(sim, MOMENT_FLY);
    run(sim, 1);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(0);
    expect([s.fly, s.flyMc, s.momentLeft[MOMENT_FLY]]).toEqual([0, 0, MIN]);
  });

  it('never lands off the frosting', () => {
    const sim = readyGame();
    const s = sim.s;
    own(sim, { [CERT_ITEM]: 9 });
    expect(Array.from(s.zoneCert.slice(1)).every((x) => x === 1)).toBe(true);
    // a metre from the frosting's edge, on either side of the tube
    const lim = V_MAX - 1 / R_TUBE;
    let landed = 0;
    for (let i = 0; i < 24; i++) {
      s.p.u = 1;
      s.p.v = (i % 2 === 0 ? 1 : -1) * lim;
      due(sim, MOMENT_FLY);
      run(sim, 1);
      if (s.fly === 0) continue;
      landed++;
      expect(Math.abs(s.flyV)).toBeLessThanOrEqual(V_MAX);
      const d = fromPlayer(sim, s.flyU, s.flyV);
      expect(d).toBeGreaterThanOrEqual(FLY.params.landMin * 0.99);
      expect(d).toBeLessThanOrEqual(FLY.params.landMetres * 1.01);
      s.p.u = s.flyU;
      s.p.v = s.flyV;
      run(sim, 1);
      expect(s.fly).toBe(0);
    }
    expect(landed).toBeGreaterThan(8);
  });

  it('never lands among the furniture of the Pass, inside a prop where it could be neither seen nor walked up to', () => {
    const sim = readyGame();
    const s = sim.s;
    // at the spawn, a few steps off is all around the U of the Pass
    let byTheProps = 0;
    for (let i = 0; i < 80; i++) {
      s.p.u = wrapTau(SPAWN.x / R_MAJOR);
      s.p.v = SPAWN.y / R_TUBE;
      due(sim, MOMENT_FLY);
      run(sim, 1);
      expect(s.fly).toBe(1);
      expect(propAt(s.flyU, s.flyV)).toBe(false);
      // somewhere a player can stand: clear of every prop's footprint by the player's own radius
      const x = wrapPi(s.flyU) * R_MAJOR;
      const y = s.flyV * R_TUBE;
      const clear = PASS_PROPS.map((pr) => {
        const [ax, ay] = [-dsin(pr.facing), dcos(pr.facing)];
        const k = Math.max(-pr.half, Math.min(pr.half, (x - pr.x) * ax + (y - pr.y) * ay));
        return Math.hypot(x - (pr.x + ax * k), y - (pr.y + ay * k)) - pr.radius - PLAYER_RADIUS;
      });
      expect(Math.min(...clear), `a fly at (${x.toFixed(2)}, ${y.toFixed(2)}) m from the Pass`).toBeGreaterThanOrEqual(0);
      // many of them close by the furniture, where spots among it were there to be drawn
      if (Math.min(...clear) < 1) byTheProps++;
      s.p.u = s.flyU;
      s.p.v = s.flyV;
      run(sim, 1);
      expect(s.fly).toBe(0);
    }
    expect(byTheProps).toBeGreaterThan(10);
  });

  it('lands only when there is a tip to leave, and not while the player rides a tube; nor does the mug drip then', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 3, 'legs.tubePass': 1 });
    sweepUntil(sim, FLY.from);
    expect(removed(sim)).toBeLessThan(MUG.from);
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', ...goodSpot(sim, 'inlet', 25) })).toBe(true);
    // nothing earned in the last ten minutes: no fly yet, it looks again a minute later
    run(sim, 1);
    sim.s.momentLeft[MOMENT_FLY] = 20 * MIN;
    run(sim, 11 * MIN);
    expect(recentIncome(sim, 600)).toBe(0);
    due(sim, MOMENT_FLY);
    run(sim, 1);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(0);
    expect([sim.s.fly, sim.s.momentLeft[MOMENT_FLY]]).toEqual([0, MIN]);
    // some income, then a tube ride: neither the fly nor the drip comes while the player is in the tube
    sweepUntil(sim, MUG.from + 2000);
    run(sim, 600);
    const inl = sim.s.inlets[0];
    sim.s.p.u = inl.u + 1 / ringAt(inl.v);
    sim.s.p.v = inl.v;
    expect(applyCommand(sim, { t: 'tube', to: 1 })).toBe(true);
    expect(travelling(sim)).toBe(true);
    due(sim, MOMENT_FLY);
    sim.s.momentLeft[MOMENT_MUG] = 1;
    run(sim, 1);
    expect(eventsOf(sim, 'flyLanded')).toHaveLength(0);
    expect(eventsOf(sim, 'drip')).toHaveLength(0);
    expect([sim.s.fly, sim.s.momentLeft[MOMENT_FLY], sim.s.momentLeft[MOMENT_MUG]]).toEqual([0, MIN, MIN]);
    run(sim, TRAVEL.tubeTicks);
    expect(travelling(sim)).toBe(false);
  });
});

describe('small moments: the lunch rush', () => {
  /** Step up to the tick of the next once-a-second ticket check. */
  const toCheck = (sim: Sim): void => run(sim, (60 - (sim.s.tick % 60)) % 60);

  it('doubles the tip of the next ticket to print, once; another coming due while it waits adds nothing', () => {
    const sim = readyGame();
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(1);
    expect(sim.s.rush).toBe(1);
    expectSpacing(sim.s.momentLeft[MOMENT_RUSH], MOMENT_RUSH);
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(0);
    expect([sim.s.rush, sim.s.momentN[MOMENT_RUSH]]).toEqual([1, 0]);
    expectSpacing(sim.s.momentLeft[MOMENT_RUSH], MOMENT_RUSH);
    // the next ticket to print pays double
    pastTutorial(sim);
    toCheck(sim);
    const inc = recentIncome(sim, 600) * sim.d.tipMult;
    sim.ev.length = 0;
    run(sim, 1);
    const [first] = eventsOf(sim, 'ticketPrinted');
    expect(first.tip).toBe(Math.floor(TICKETS[first.ticket].tipSecs * inc * 2));
    expect(first.tip).toBeGreaterThan(0);
    expect(eventsOf(sim, 'rushServed')).toEqual([{ t: 'rushServed', ticket: first.ticket, slot: first.slot }]);
    expect([sim.s.rush, sim.s.momentN[MOMENT_RUSH]]).toEqual([0, 1]);
    // and the one after it as usual
    const inc2 = recentIncome(sim, 600) * sim.d.tipMult;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'swapTicket', slot: first.slot })).toBe(true);
    const [second] = eventsOf(sim, 'ticketPrinted');
    expect(second.ticket).not.toBe(first.ticket);
    expect(second.tip).toBe(Math.floor(TICKETS[second.ticket].tipSecs * inc2));
    expect(eventsOf(sim, 'rushServed')).toHaveLength(0);
  });

  it('waits as long as it takes: a ticket printed without a tip leaves it waiting', () => {
    const sim = readyGame();
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    expect(sim.s.rush).toBe(1);
    // nothing earned for over ten minutes (no drip meanwhile): the ticket that prints has no tip to double
    sim.s.momentLeft[MOMENT_MUG] = 60 * MIN;
    run(sim, 11 * MIN);
    expect(recentIncome(sim, 600)).toBe(0);
    pastTutorial(sim);
    toCheck(sim);
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'ticketPrinted').map((e) => e.tip)).toEqual([0]);
    expect(eventsOf(sim, 'rushServed')).toHaveLength(0);
    expect(sim.s.rush).toBe(1);
  });

  const T = (id: string): number => {
    const k = TICKETS.findIndex((t) => t.id === id);
    expect(k, id).toBeGreaterThanOrEqual(0);
    return k;
  };
  const railIds = (sim: Sim): string[] => sim.s.rail.map((t) => TICKETS[t.k].id);
  const deckIds = (sim: Sim): string[] => sim.s.deck.map((k) => TICKETS[k].id);

  /**
   * Past the tutorial, the deck cut down to these tickets in its order (the rest
   * as if dealt and done), and the next check run: the first of them that can be
   * dealt is on the rail, in its one slot (two only from 200,000 removed).
   */
  function dealOnly(sim: Sim, ...ids: string[]): void {
    pastTutorial(sim);
    const keep = new Set(ids.map(T));
    for (const k of sim.s.deck) if (!keep.has(k)) sim.s.ticketState[k] = TICKET_DONE;
    sim.s.deck = sim.s.deck.filter((k) => keep.has(k));
    toCheck(sim);
    run(sim, 1);
  }

  it('does not come with nothing left to deal: the deck empty, it looks again each minute and never comes', () => {
    const sim = readyGame();
    // hand50 on the rail and nothing left in the deck: no ticket could follow a rush
    dealOnly(sim, 'hand50');
    expect(railIds(sim)).toEqual(['hand50']);
    expect(deckIds(sim)).toEqual([]);
    expect([ticketToCome(sim), deckDone(sim)]).toEqual([false, true]);
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(0);
    expect([sim.s.rush, sim.s.momentLeft[MOMENT_RUSH]]).toEqual([0, MIN]);
    // half an hour on it has looked again every minute (drawing no spacing) and not come; no ticket has printed
    for (let i = 0; i < 30; i++) {
      sim.ev.length = 0;
      run(sim, MIN);
      expect(sim.s.momentLeft[MOMENT_RUSH]).toBe(MIN);
      expect(eventsOf(sim, 'lunchRush')).toHaveLength(0);
      expect(eventsOf(sim, 'ticketPrinted')).toHaveLength(0);
    }
    expect([sim.s.rush, sim.s.momentN[MOMENT_RUSH]]).toEqual([0, 0]);
    expect(railIds(sim)).toEqual(['hand50']);
    expect(deckDone(sim)).toBe(true);
  });

  it('comes only when a ticket is to come: not while the one ticket left waits for its zone’s certificate; then the ticket that follows pays double', () => {
    const sim = readyGame();
    // hand50 on the rail, and left in the deck only dark2k, for zone 2, not certified: nothing can be dealt now and
    // no point is still ahead, though dark2k could be dealt later (the deck is not done)
    dealOnly(sim, 'hand50', 'dark2k');
    expect(railIds(sim)).toEqual(['hand50']);
    expect([ticketToCome(sim), deckDone(sim)]).toEqual([false, false]);
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(0);
    expect([sim.s.rush, sim.s.momentLeft[MOMENT_RUSH]]).toEqual([0, MIN]);
    run(sim, 2 * MIN);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(0);
    expect([sim.s.rush, sim.s.momentLeft[MOMENT_RUSH]]).toEqual([0, MIN]);
    // zone 2 certified: dark2k can be dealt (once the slot is free), and the rush comes when it next looks
    own(sim, { [CERT_ITEM]: 1 });
    expect(ticketToCome(sim)).toBe(true);
    sim.ev.length = 0;
    run(sim, MIN);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(1);
    expect(sim.s.rush).toBe(1);
    expectSpacing(sim.s.momentLeft[MOMENT_RUSH], MOMENT_RUSH);
    // a swap makes room, and the ticket that follows the rush pays double
    const inc = recentIncome(sim, 600) * sim.d.tipMult;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    const [printed] = eventsOf(sim, 'ticketPrinted');
    expect(printed.ticket).toBe(T('dark2k'));
    expect(printed.tip).toBeGreaterThan(0);
    expect(printed.tip).toBe(Math.floor(TICKETS[printed.ticket].tipSecs * inc * 2));
    expect(eventsOf(sim, 'rushServed')).toEqual([{ t: 'rushServed', ticket: printed.ticket, slot: 0 }]);
    expect([sim.s.rush, sim.s.momentN[MOMENT_RUSH]]).toEqual([0, 1]);
  });

  it('a rush waiting goes once the deck is done, quietly, and not before: never while a ticket could still use it', () => {
    const sim = newSim();
    own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
    // past chain30's point, zone after zone (the far tiles first), as a crew's Clean Sweeps would
    const w = sim.world;
    const at = TICKETS[T('chain30')].at;
    for (let z = 1; z <= ZONES.length && removed(sim) < at; z++) {
      for (let k = w.zoneTileCount[z] - 1; k >= 0 && removed(sim) < at; k--) sweepTile(sim, w.tilesByZone[w.zoneTileOffset[z] + k], SRC_ANTS);
    }
    run(sim, 600);
    // hand50 and tiles4 fill the rail's two places, and chain30, which could be dealt now, waits in the deck behind
    // them: the rush comes, and waits
    pastTutorial(sim);
    const keep = ['hand50', 'tiles4', 'chain30'].map(T);
    for (const k of sim.s.deck) if (!keep.includes(k)) sim.s.ticketState[k] = TICKET_DONE;
    sim.s.deck = keep;
    toCheck(sim);
    run(sim, 1);
    expect(railIds(sim)).toEqual(['hand50', 'tiles4']);
    expect(deckIds(sim)).toEqual(['chain30']);
    expect([ticketToCome(sim), deckDone(sim)]).toEqual([true, false]);
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    expect(eventsOf(sim, 'lunchRush')).toHaveLength(1);
    run(sim, 5 * MIN);
    expect(sim.s.rush).toBe(1);
    // every piece of candy on the donut goes: no chain of any size can be set off again, so chain30 can never be
    // dealt, for what its row asks or for a smaller chain, and the deck is done though it is not empty
    for (let tile = 0; tile < TILES; tile++) {
      const c0 = tileOriginCell(tile);
      for (let q = 0; q < 64; q++) {
        const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
        if (isCandyCell(w, cell) && pieceInPlace(sim, cell)) removeBits(sim, cell, 1 << candySlot(w, cell), SRC_ANTS);
      }
    }
    expect([ticketToCome(sim), deckDone(sim)]).toEqual([false, true]);
    // the rush goes at the next check, the tick the deck deals: nothing served, paid or printed
    toCheck(sim);
    expect(sim.s.rush).toBe(1);
    sim.ev.length = 0;
    run(sim, 1);
    expect([sim.s.rush, sim.s.momentN[MOMENT_RUSH]]).toEqual([0, 0]);
    for (const t of ['rushServed', 'ticketPrinted', 'lunchRush'] as const) expect(eventsOf(sim, t), t).toHaveLength(0);
    expect(railIds(sim)).toEqual(['hand50', 'tiles4']);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('a rush waiting goes once the last sprinkle is the only one left, with tickets still in the deck: none is dealt after it', () => {
    const sim = newSim();
    own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
    pastTutorial(sim);
    for (let t = 0; t < TILES; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
    expect(sim.s.remaining).toBe(1);
    // a rush waiting, as one that came while the rail was full would; the deck is not done (the finds lie on the
    // glaze, so a find ticket could still be dealt once the fork has its needle)
    sim.s.momentLeft[MOMENT_RUSH] = momentLeftMax(MOMENT_RUSH);
    sim.s.rush = 1;
    expect(deckDone(sim)).toBe(false);
    run(sim, 1);
    expect(sim.s.lastOne).toBe(0);
    // with it the only one left, everything else stops, and no ticket comes after it: the rush goes on the next tick
    sim.ev.length = 0;
    run(sim, 1);
    expect([sim.s.rush, sim.s.momentN[MOMENT_RUSH]]).toEqual([0, 0]);
    expect(deckDone(sim)).toBe(false);
    run(sim, 20 * MIN);
    for (const t of ['rushServed', 'ticketPrinted', 'lunchRush'] as const) expect(eventsOf(sim, t), t).toHaveLength(0);
    expect(sim.s.rush).toBe(0);
  });
});

describe('small moments: counted for nobody', () => {
  it('are neither the player’s work nor the crew’s', () => {
    expect(isPlayerSource(SRC_MOMENT)).toBe(false);
    expect(isCrewSource(SRC_MOMENT)).toBe(false);
    expect(groupOf(SRC_MOMENT)).toBe(G_OTHER);
    for (let src = 0; src < SRC_COUNT; src++) if (src !== SRC_MOMENT) expect(isPlayerSource(src) !== isCrewSource(src), String(src)).toBe(true);
  });

  it('a find the drip uncovers is not reported as the crew’s, Crew Reports or not', () => {
    const w = worldFor();
    const k = w.finds.findIndex((f) => f.zone === 1);
    expect(k).toBeGreaterThanOrEqual(0);
    const findTile = tileOfCell(w.finds[k].cell);
    /** Zone 1 cleared by the crew but for the find's tile (with nobody reporting), then Crew Reports taken. */
    const setup = (): Sim => {
      const sim = newSim();
      for (let j = 0; j < w.zoneTileCount[1]; j++) {
        const t = w.tilesByZone[w.zoneTileOffset[1] + j];
        if (t !== findTile) sweepTile(sim, t, SRC_ANTS);
      }
      expect(sim.s.finds[k]).not.toBe(FIND_OUT);
      run(sim, 600);
      sim.d.crewReports = 1;
      sim.ev.length = 0;
      return sim;
    };
    const crew = setup();
    sweepTile(crew, findTile, SRC_ANTS);
    expect([crew.s.finds[k], crew.s.findMark[k]]).toEqual([FIND_OUT, MARK_REPORTED]);
    const sim = setup();
    expect(drip(sim).tiles).toEqual([findTile]);
    expect([sim.s.finds[k], sim.s.findMark[k]]).toEqual([FIND_OUT, MARK_NONE]);
  });
});

describe('small moments: nothing taken, nothing counting down', () => {
  it('an hour left alone at the Pass: the mug drips and pays, a fly and the rush wait, and nothing is ever taken away', () => {
    const sim = readyGame();
    own(sim, { 'crew.ants': 1, [CERT_ITEM]: 2 });
    expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
    const s = sim.s;
    let money = s.money;
    let remaining = s.remaining;
    let fallen = 0;
    let flyFrom = -1;
    for (let i = 0; i < 60 * MIN; i++) {
      run(sim, 1);
      expect(s.money >= money).toBe(true);
      expect(s.remaining <= remaining).toBe(true);
      money = s.money;
      remaining = s.remaining;
      for (const e of sim.ev) {
        if (e.t === 'drip') {
          expect(e.n).toBeGreaterThan(0);
          expect(e.mc).toBeGreaterThan(0);
          fallen++;
        }
        if (e.t === 'flyLanded' && flyFrom < 0) flyFrom = i;
      }
      sim.ev.length = 0;
      // once down, a fly stays down until it is shooed
      if (flyFrom >= 0) expect(s.fly).toBe(1);
    }
    expect(fallen).toBe(s.momentN[MOMENT_MUG]);
    expect(fallen).toBeGreaterThanOrEqual(4);
    expect(flyFrom).toBeGreaterThanOrEqual(0);
    expect(s.momentN[MOMENT_FLY]).toBe(0);
    // the rail stayed full (nobody plucked), so the rush that came is still waiting
    expect(s.rush).toBe(1);
    expect(s.momentN[MOMENT_RUSH]).toBe(0);
    assertConservation(sim);
    assertHealthy(sim);
  });
});

describe('small moments: saves', () => {
  const w = worldFor();
  const snap = (sim: Sim): { header: SaveHeader; regions: Uint8Array[]; tileDone: Uint8Array } => {
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(w, sim.s, r));
    return { header: JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader, regions, tileDone: sim.s.tileDone.slice() };
  };

  /** Clocks running, a fly waiting, a rush waiting, a drip fallen and another on its way. */
  function busyGame(): Sim {
    const sim = readyGame();
    landFly(sim);
    due(sim, MOMENT_RUSH);
    run(sim, 1);
    drip(sim);
    lift(sim);
    run(sim, 30);
    expect([sim.s.fly, sim.s.rush, sim.s.momentN[MOMENT_MUG], sim.s.dripLeft]).toEqual([1, 1, 1, DRIP_FALL_TICKS - 30]);
    return sim;
  }

  it('keep the clocks, the fly with its tip, the rush and the drip on its way, and play on the same', () => {
    const sim = busyGame();
    const { header, regions, tileDone } = snap(sim);
    const back = attachSim(w, restoreState(w, header, regions, tileDone));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    // the drip lands after the load where it would have without one
    run(sim, DRIP_FALL_TICKS - 30);
    run(back, DRIP_FALL_TICKS - 30);
    expect(eventsOf(back, 'drip')).toEqual(eventsOf(sim, 'drip'));
    expect(eventsOf(back, 'drip')).toHaveLength(1);
    run(sim, 20 * MIN);
    run(back, 20 * MIN);
    expect(hashState(back.s)).toBe(hashState(sim.s));
  });

  it('refuse a save whose moments disagree with themselves', () => {
    const sim = busyGame();
    const { header, regions, tileDone } = snap(sim);
    const bad = (patch: Partial<SaveHeader>, h: SaveHeader = header): unknown => {
      try {
        restoreState(w, { ...h, ...patch }, regions, tileDone.slice());
        return 'loaded';
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    const at = (arr: number[], k: number, x: number): number[] => arr.map((y, i) => (i === k ? x : y));
    expect(bad({})).toBe('loaded');
    expect(bad({ momentLeft: at(header.momentLeft, MOMENT_MUG, momentLeftMax(MOMENT_MUG) + 1) })).toBe('field');
    expect(bad({ momentLeft: at(header.momentLeft, MOMENT_MUG, -2) })).toBe('field');
    expect(bad({ momentLeft: header.momentLeft.slice(1) })).toBe('field');
    expect(bad({ momentN: at(header.momentN, MOMENT_FLY, -1) })).toBe('field');
    expect(bad({ momentN: at(header.momentN, MOMENT_FLY, 0.5) })).toBe('field');
    // the fly: one or none; none sits nowhere with no tip; one sits on certified frosting with a tip
    expect(bad({ fly: 2 })).toBe('field');
    expect(bad({ fly: 0 })).toBe('field');
    expect(bad({ fly: 0, flyU: 0, flyV: 0, flyMc: 0 })).toBe('loaded');
    expect(bad({ flyMc: 0 })).toBe('field');
    expect(bad({ flyU: TAU })).toBe('field');
    expect(bad({ flyV: V_MAX + 0.01 })).toBe('field');
    expect(bad({ flyU: wrapTau(header.flyU + Math.PI), flyV: 0 })).toBe('field'); // across the donut, beyond the line
    expect(bad({ momentLeft: at(header.momentLeft, MOMENT_FLY, -1) })).toBe('field');
    // the rush: waiting or not, and only once its clock has started
    expect(bad({ rush: 2 })).toBe('field');
    expect(bad({ rush: 0 })).toBe('loaded');
    expect(bad({ momentLeft: at(header.momentLeft, MOMENT_RUSH, -1) })).toBe('field');
    expect(bad({ momentLeft: at(header.momentLeft, MOMENT_RUSH, -1), rush: 0 })).toBe('loaded');
    // the drip on its way: one to four distinct tiles of a cluster in certified zones, landing within the fall
    const dt = header.dripTiles;
    expect(dt.length).toBeGreaterThan(1);
    expect(bad({ dripLeft: 0 })).toBe('field');
    expect(bad({ dripLeft: 0, dripTiles: [] })).toBe('loaded');
    expect(bad({ dripTiles: [] })).toBe('field');
    expect(bad({ dripLeft: DRIP_FALL_TICKS + 1 })).toBe('field');
    expect(bad({ dripLeft: DRIP_FALL_TICKS })).toBe('loaded');
    expect(bad({ dripLeft: 0.5 })).toBe('field');
    expect(bad({ dripTiles: [dt[0], dt[0]] })).toBe('field');
    expect(bad({ dripTiles: [dt[0], -1] })).toBe('field');
    expect(bad({ dripTiles: [dt[0], 65_536] })).toBe('field');
    const [fu, fv] = [tileCenterU(dt[0]), tileCenterV(dt[0])];
    const certified = (t: number): boolean => sim.s.zoneCert[w.tileZone[t]] === 1;
    const cluster = Array.from(tilesInRange(fu, fv, MUG.params.clusterMetres)).filter(certified);
    expect(cluster.length).toBeGreaterThan(MUG.params.tiles);
    expect(bad({ dripTiles: cluster.slice(0, MUG.params.tiles) })).toBe('loaded');
    expect(bad({ dripTiles: cluster.slice(0, MUG.params.tiles + 1) })).toBe('field');
    const across = tileAt(wrapTau(fu + Math.PI), 0); // across the donut, beyond the line
    expect(certified(across)).toBe(false);
    expect(bad({ dripTiles: [dt[0], across] })).toBe('field');
    const outOfReach = Array.from(tilesInRange(fu, fv, 3 * MUG.params.clusterMetres)).find(
      (t) => certified(t) && surfDist(fu, fv, tileCenterU(t), tileCenterV(t)) > MUG.params.clusterMetres,
    );
    expect(outOfReach).toBeDefined();
    expect(bad({ dripTiles: [dt[0], outOfReach!] })).toBe('field');
    expect(bad({ dripTiles: [dt[0]] })).toBe('loaded');
    expect(bad({ dripTiles: 'x' as unknown as number[] })).toBe('field');
    expect(bad({ momentLeft: at(header.momentLeft, MOMENT_MUG, -1) })).toBe('field');
    // a clock cannot have started before the counter passed its moment's threshold
    const early = newSim();
    sweepUntil(early, FLY.from);
    run(early, 1);
    expect(removed(early)).toBeLessThan(MUG.from);
    const e = snap(early);
    const badEarly = (patch: Partial<SaveHeader>): unknown => {
      try {
        restoreState(w, { ...e.header, ...patch }, e.regions, e.tileDone.slice());
        return 'loaded';
      } catch (err) {
        return (err as { reason?: string }).reason;
      }
    };
    expect(badEarly({})).toBe('loaded');
    expect(badEarly({ momentLeft: at(e.header.momentLeft, MOMENT_MUG, MIN) })).toBe('field');
    expect(badEarly({ momentLeft: at(e.header.momentLeft, MOMENT_FLY, -1) })).toBe('loaded');
  });

  it('refuse a fly off the frosting even with every zone certified, where no border check could catch it', () => {
    const sim = readyGame();
    own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length });
    for (let z = 1; z < sim.s.zoneCert.length; z++) expect(sim.s.zoneCert[z]).toBe(1);
    landFly(sim);
    const { header, regions, tileDone } = snap(sim);
    const load = (patch: Partial<SaveHeader>): unknown => {
      try {
        restoreState(w, { ...header, ...patch }, regions, tileDone.slice());
        return 'loaded';
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    expect(load({})).toBe('loaded');
    expect(load({ flyV: V_MAX + 0.01 })).toBe('field');
    expect(load({ flyV: -V_MAX - 0.01 })).toBe('field');
    expect(load({ flyU: TAU })).toBe('field');
    expect(load({ flyU: -0.01 })).toBe('field');
  });
});
