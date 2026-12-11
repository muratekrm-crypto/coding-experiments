// Busbots and suction posts (docs/SPEC.md, "Crew"). A busbot sweeps the block
// of tiles it was given in lanes, and the trips to the nearest inlet take their
// share of its time; the route planner gives it the next block. A post clears a
// circle around itself and is also a tube inlet. Both stop at uncertified zones,
// never take the last sprinkle, bank nothing while idle, and are paid at once.
// Placed things can be moved in one go, keeping every index.

import { describe, expect, it } from 'vitest';
import { catalogIndex } from '../../src/content/catalog.ts';
import { BOT_TUNING } from '../../src/content/crew.ts';
import { GU_MASK, GU_SHIFT, R_TUBE, ROW_AREA, TILES, TU_SHIFT, cellAt, ringAt, surfDist, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import { colonyWorkCell } from '../../src/sim/crew.ts';
import { removeBits } from '../../src/sim/removal.ts';
import {
  BLOCKS,
  BLOCKS_U,
  BLOCK_CELLS,
  BTN_POUR,
  BTN_USE,
  CREW_EVERY,
  G_BOTS,
  H_REM,
  H_VAL,
  PAYBACK_WINDOW,
  SRC_BOTS,
  SRC_POSTS,
  SRC_TWEEZERS,
  applyCommand,
  blockCenterU,
  blockCenterV,
  blockOfTile,
  blockWorkable,
  botCellOf,
  botDuty,
  botRate,
  botTripSecs,
  estimateGain,
  inletInReach,
  nearestInletDist,
  postIdle,
  playWindow,
  refreshDerived,
  spotRefusal,
  step,
  hashState,
  neutralInput,
  sweepTile,
  syncBots,
  type PlaceKind,
  type Sim,
} from '../../src/sim/index.ts';
import { aimAtNearest, assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own, run } from './helpers.ts';

/** A test-only shortcut: every zone certified. */
function certifyAll(sim: Sim): void {
  for (let z = 1; z < sim.s.zoneCert.length; z++) sim.s.zoneCert[z] = 1;
}

function popcount(m: number): number {
  let n = 0;
  for (let x = m; x !== 0; x &= x - 1) n++;
  return n;
}

/** The tiles of block b. */
function tilesOfBlock(b: number): number[] {
  const bi = b % BLOCKS_U;
  const bj = Math.floor(b / BLOCKS_U);
  const side = BOT_TUNING.blockTiles;
  const out: number[] = [];
  for (let tj = bj * side; tj < (bj + 1) * side; tj++) for (let ti = bi * side; ti < (bi + 1) * side; ti++) out.push((tj << TU_SHIFT) | ti);
  return out;
}

/** A block about `metres` along +u from the Pass whose every tile holds sprinkles, away from the last one. */
function blockAt(sim: Sim, metres: number): number {
  const v = 0.25;
  const lastTile = tileOfCell(sim.world.lastCell);
  for (let m = metres; m < metres + 90; m += 2) {
    const b = blockOfTile(tileOfCell(cellAt(m / ringAt(v), v)));
    if (tilesOfBlock(b).every((t) => sim.world.tileStart[t] >= 300 && t !== lastTile)) return b;
  }
  throw new Error(`no full block near ${metres} m`);
}

/** Crew steps in the ticks [t0, t0 + n). */
const crewSteps = (t0: number, n: number): number => Math.floor((t0 + n - 1) / CREW_EVERY) - Math.floor((t0 - 1) / CREW_EVERY);

describe('busbots', () => {
  function botGame(levels: Record<string, number> = {}): Sim {
    const sim = newSim();
    own(sim, { 'crew.bots': 1, ...levels });
    certifyAll(sim);
    syncBots(sim);
    return sim;
  }

  it('come with the unlock and the fleet, and never go away', () => {
    const sim = newSim();
    syncBots(sim);
    expect(sim.s.bots).toEqual([]);
    own(sim, { 'crew.bots': 1 });
    run(sim, CREW_EVERY);
    expect(sim.s.bots).toEqual([{ block: -1, k: 0, acc: 0, fill: 0, trip: 0, tripLen: 0 }]);
    own(sim, { 'crew.fleet': 2 });
    run(sim, CREW_EVERY);
    expect(sim.s.bots.length).toBe(1 + 2);
    expect(sim.s.bots.length).toBeLessThanOrEqual(8);
  });

  it('lay their lanes across the block, each lane the other way from the one before', () => {
    const rows = BOT_TUNING.laneRows;
    const side = BOT_TUNING.blockTiles * 8;
    const laneCells = rows * side;
    for (const b of [0, 777, BLOCKS - 1]) {
      const seen = new Set<number>();
      for (let k = 0; k < BLOCK_CELLS; k++) {
        const cell = botCellOf(b, k);
        expect(blockOfTile(tileOfCell(cell))).toBe(b);
        seen.add(cell);
      }
      expect(seen.size).toBe(BLOCK_CELLS);
      const col = (k: number): number => botCellOf(b, k) & GU_MASK;
      const row = (k: number): number => botCellOf(b, k) >>> GU_SHIFT;
      for (let lane = 0; lane < BLOCK_CELLS / laneCells; lane++) {
        const k0 = lane * laneCells;
        // a column of the lane at a time, one column on from the last, in the lane's direction
        const dir = lane % 2 === 0 ? 1 : -1;
        for (let c = 1; c < side; c++) expect(col(k0 + c * rows)).toBe(col(k0 + (c - 1) * rows) + dir);
        for (let r = 1; r < rows; r++) expect(row(k0 + r)).toBe(row(k0) + r);
        // the lane starts beside where the one before it ended: a U-turn, not a drive back
        if (lane > 0) {
          expect(col(k0)).toBe(col(k0 - 1));
          expect(row(k0)).toBe(row(k0 - 1) + 1);
        }
      }
    }
  });

  it('sweep at width x speed, take everything they cover and nothing past it, and are paid at once', () => {
    const sim = botGame();
    const b = blockAt(sim, 30);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    expect(eventsOf(sim, 'assign')).toEqual([{ t: 'assign', bot: 0, block: b, planner: false }]);
    const money0 = sim.s.money;
    const t0 = sim.s.tick;
    run(sim, 600);
    const bot = sim.s.bots[0];
    // ten seconds is half a hopper: all of it went on sweeping
    const secs = crewSteps(t0, 600) * (CREW_EVERY / 60);
    const budget = sim.d.botWidth * sim.d.botSpeed * secs;
    expect(bot.fill).toBeCloseTo(secs, 9);
    expect(bot.trip).toBe(0);
    let area = 0;
    let taken = 0;
    let value = 0;
    for (let k = 0; k < bot.k; k++) {
      const cell = botCellOf(b, k);
      area += ROW_AREA[cell >>> GU_SHIFT];
      const n = popcount(sim.world.orig[cell]);
      taken += n;
      value += sim.valTool[sim.world.tileZone[tileOfCell(cell)]] * n;
      expect(sim.s.rem[cell]).toBe(0);
    }
    for (let k = bot.k; k < BLOCK_CELLS; k++) {
      const cell = botCellOf(b, k);
      expect(sim.s.rem[cell]).toBe(sim.world.orig[cell]);
    }
    // ten seconds is under one lane, and a tile needs two: nothing was swept up besides
    expect(eventsOf(sim, 'tileDone')).toEqual([]);
    expect(bot.k).toBeGreaterThan(15);
    expect(area + bot.acc).toBeCloseTo(budget, 9);
    expect(bot.acc).toBeGreaterThanOrEqual(0);
    expect(bot.acc).toBeLessThan(ROW_AREA[botCellOf(b, bot.k) >>> GU_SHIFT]);
    expect(sim.s.removedBy[SRC_BOTS]).toBe(taken);
    expect(sim.s.valueBy[SRC_BOTS]).toBe(value);
    expect(sim.s.money - money0).toBe(value);
    expect(sim.botCell[0]).toBe(botCellOf(b, bot.k));
    // the rate while sweeping, against what the sprinkles on those cells came to
    const sweeping = taken / secs;
    const full = botRate(sim, b) / botDuty(sim, b);
    expect(sweeping).toBeGreaterThan(full * 0.85);
    expect(sweeping).toBeLessThan(full * 1.15);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('given the block it is sweeping again, carries on from where it is; a finished block it starts again', () => {
    const sim = botGame();
    const b = blockAt(sim, 30);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    run(sim, 600);
    const bot = sim.s.bots[0];
    const at = { ...bot };
    expect(at.k).toBeGreaterThan(0);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    expect(eventsOf(sim, 'assign')).toEqual([{ t: 'assign', bot: 0, block: b, planner: false }]);
    expect({ ...bot }).toEqual(at);
    // the same block once it is finished: the lanes from the start
    bot.k = BLOCK_CELLS;
    bot.acc = 0;
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    expect(bot.k).toBe(0);
    expect(bot.block).toBe(b);
    // another block: from its start, whatever was carried
    run(sim, 120);
    const other = blockAt(sim, 60);
    expect(other).not.toBe(b);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: other })).toBe(true);
    expect(bot.block).toBe(other);
    expect(bot.k).toBe(0);
    expect(bot.acc).toBe(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('drive to the nearest inlet and back when the hopper is full, sweeping nothing on the way; over each cycle that is their duty', () => {
    const sim = botGame();
    const b = blockAt(sim, 30);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    const bot = sim.s.bots[0];
    const t = BOT_TUNING;
    const trip = botTripSecs(sim, b);
    // the trip: there and back at travelMult times the sweeping speed, and the unloading
    const dist = nearestInletDist(sim, blockCenterU(b), blockCenterV(b));
    expect(trip).toBeCloseTo((2 * dist) / (sim.d.botSpeed * t.travelMult) + t.unloadSecs, 12);
    expect(botDuty(sim, b)).toBeCloseTo(t.hopperSecs / (t.hopperSecs + trip), 12);
    let ticks = 0;
    while (bot.trip === 0 && ticks < 30 * 60) {
      run(sim, 1);
      ticks++;
    }
    // the hopper filled after hopperSecs of sweeping (to the crew step)
    expect(Math.abs(ticks / 60 - t.hopperSecs)).toBeLessThanOrEqual(CREW_EVERY / 60);
    expect(bot.fill).toBe(t.hopperSecs);
    expect(bot.tripLen).toBeCloseTo(trip, 9);
    expect(bot.trip).toBeLessThanOrEqual(bot.tripLen);
    const k0 = bot.k;
    const taken0 = sim.s.removedBy[SRC_BOTS];
    const cell0 = sim.botCell[0];
    // on the way: nothing is swept and the lanes wait where they were
    run(sim, Math.floor((bot.trip - 0.2) * 60));
    expect(bot.trip).toBeGreaterThan(0);
    expect(bot.k).toBe(k0);
    expect(sim.s.removedBy[SRC_BOTS]).toBe(taken0);
    expect(sim.botCell[0]).toBe(cell0);
    run(sim, 30);
    // back: the hopper is empty and the bot sweeps on from where it stopped
    expect(bot.trip).toBe(0);
    expect(bot.tripLen).toBe(0);
    expect(bot.fill).toBeLessThan(0.5);
    expect(sim.s.removedBy[SRC_BOTS]).toBeGreaterThan(taken0);
    // over three whole cycles the bot takes what the map quotes (the density of these cells against the average)
    const before = sim.s.removedBy[SRC_BOTS];
    const cycle = t.hopperSecs + trip;
    run(sim, Math.round(3 * cycle * 60));
    const rate = (sim.s.removedBy[SRC_BOTS] - before) / (3 * cycle);
    expect(rate).toBeGreaterThan(botRate(sim, b) * 0.85);
    expect(rate).toBeLessThan(botRate(sim, b) * 1.15);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('sweep less of their time the further the nearest inlet is; an inlet beside the work is a felt step up', () => {
    const sim = botGame({ 'carry.apron': 4, 'legs.permits': 1 });
    const t = BOT_TUNING;
    const duty = (d: number): number => t.hopperSecs / (t.hopperSecs + (2 * d) / (sim.d.botSpeed * t.travelMult) + t.unloadSecs);
    // the starting speed's numbers, as the tuning table states them
    expect(duty(5)).toBeCloseTo(0.81, 2);
    expect(duty(20)).toBeCloseTo(0.61, 2);
    expect(duty(60)).toBeCloseTo(0.37, 2);
    let prev = 2;
    for (const m of [20, 45, 80]) {
      const b = blockAt(sim, m);
      const d = nearestInletDist(sim, blockCenterU(b), blockCenterV(b));
      expect(botDuty(sim, b)).toBeCloseTo(duty(d), 12);
      expect(botDuty(sim, b)).toBeLessThan(prev);
      prev = botDuty(sim, b);
    }
    const far = blockAt(sim, 80);
    const before = botRate(sim, far);
    // an inlet placed by the block
    let placed = false;
    for (let a = 0; a < 6.28 && !placed; a += 0.3) {
      const u = blockCenterU(far) + (6 * Math.cos(a)) / ringAt(blockCenterV(far));
      const v = blockCenterV(far) + (6 * Math.sin(a)) / R_TUBE;
      if (spotRefusal(sim, 'inlet', u, v) === null) placed = applyCommand(sim, { t: 'place', kind: 'inlet', u, v });
    }
    expect(placed).toBe(true);
    expect(nearestInletDist(sim, blockCenterU(far), blockCenterV(far))).toBeLessThanOrEqual(6 + 1e-9);
    expect(botRate(sim, far) / before).toBeGreaterThanOrEqual(1.1);
  });

  it('have their upgrades judged by the bots at work: what they would sweep more, at what a sprinkle of theirs earned lately', () => {
    const sim = botGame({ 'crew.fleet': 2 });
    expect(sim.s.bots.length).toBe(3);
    const blocks = [blockAt(sim, 30), blockAt(sim, 60), blockAt(sim, 90)];
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: blocks[0] })).toBe(true);
    run(sim, 60 * 150); // the payback window has seen this one bot at work
    const speed = catalogIndex('crew.botSpeed');
    const fleet = catalogIndex('crew.fleet');
    /** What the bots at work sweep a second, from fresh glaze (the rate the map quotes). */
    const atWork = (): number => sim.s.bots.reduce((a, b) => a + (b.block >= 0 ? botRate(sim, b.block) : 0), 0);
    /** What they would sweep more with one more level of `item`. */
    const more = (item: number): number => {
      const now = atWork();
      sim.s.levels[item]++;
      refreshDerived(sim);
      const next = atWork();
      sim.s.levels[item]--;
      refreshDerived(sim);
      return next - now;
    };
    /** What a sprinkle the bots took in the window earned, bonuses included (the estimate's window: two minutes of play, D137). */
    const earned = (): number => {
      const w = playWindow(sim, PAYBACK_WINDOW);
      return w.c[H_VAL + G_BOTS] / w.c[H_REM + G_BOTS];
    };
    const one = estimateGain(sim, speed)!;
    expect(one).toBeGreaterThan(0);
    expect(one).toBeCloseTo(more(speed) * earned(), 6);
    // two more bots set to work ten seconds ago: their few seconds in the window do not hide them
    for (const k of [1, 2]) expect(applyCommand(sim, { t: 'assign', bot: k, block: blocks[k] })).toBe(true);
    run(sim, 60 * 10);
    const three = estimateGain(sim, speed)!;
    expect(three).toBeCloseTo(more(speed) * earned(), 6);
    expect(three / one).toBeGreaterThan(2);
    // one more bot sweeps what each bot at work sweeps, at what their sprinkles earned
    expect(estimateGain(sim, fleet)!).toBeCloseTo((atWork() / 3) * earned(), 6);
  });

  it('stop at uncertified zones, never take the last sprinkle, and bank nothing at the end of their block', () => {
    const sim = botGame();
    const w = sim.world;
    const lastBlock = blockOfTile(tileOfCell(w.lastCell));
    // a quick bot, so that it gets to the end of the block within seconds
    sim.d.botWidth = 30;
    sim.d.botSpeed = 30;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: lastBlock })).toBe(true);
    for (let i = 0; i < 1200 && eventsOf(sim, 'botDone').length === 0; i++) step(sim, { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: 0 });
    expect(eventsOf(sim, 'botDone')).toEqual([{ t: 'botDone', bot: 0, block: lastBlock }]);
    expect(sim.s.lastAlive).toBe(1);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    for (const t of tilesOfBlock(lastBlock)) expect(sim.s.tileRem[t] === 0 || sim.s.tileDone[t] === 1).toBe(true);
    expect(sim.s.bots[0]).toMatchObject({ block: lastBlock, k: BLOCK_CELLS, acc: 0 });
    expect(sim.botCell[0]).toBe(-1);
    const taken = sim.s.removedBy[SRC_BOTS];
    run(sim, 600);
    expect(sim.s.removedBy[SRC_BOTS]).toBe(taken);
    expect(sim.s.bots[0].acc).toBe(0);

    // a block in a zone with no certificate: passed over, nothing taken
    const z = newSim();
    own(z, { 'crew.bots': 1 });
    syncBots(z);
    let closed = -1;
    for (let b = 0; b < BLOCKS && closed < 0; b++) {
      const tiles = tilesOfBlock(b);
      if (tiles.every((t) => z.world.tileStart[t] > 0 && z.s.zoneCert[z.world.tileZone[t]] === 0)) closed = b;
    }
    expect(closed).toBeGreaterThanOrEqual(0);
    z.ev.length = 0;
    expect(applyCommand(z, { t: 'assign', bot: 0, block: closed })).toBe(true);
    run(z, 120);
    expect(z.s.removedBy[SRC_BOTS]).toBe(0);
    expect(eventsOf(z, 'botDone')).toEqual([{ t: 'botDone', bot: 0, block: closed }]);
    assertConservation(sim);
    assertConservation(z);
    assertHealthy(sim);
  });

  it('with the route planner, move on to the nearest block with work that no other bot has', () => {
    const sim = botGame({ 'crew.fleet': 1, 'crew.planner': 1 });
    expect(sim.s.bots.length).toBe(2);
    const a = blockAt(sim, 30);
    const held = a + 1;
    expect(blockWorkable(sim, held)).toBe(true);
    // the player cleared block a by hand; bot 0 stands at its last cell, bot 1 holds the block beside it
    for (const t of tilesOfBlock(a)) {
      for (let k = 0; k < BLOCK_CELLS; k++) {
        const cell = botCellOf(a, k);
        if (tileOfCell(cell) === t && sim.s.rem[cell] !== 0) removeBits(sim, cell, sim.s.rem[cell], SRC_TWEEZERS);
      }
    }
    expect(blockWorkable(sim, a)).toBe(false);
    expect(applyCommand(sim, { t: 'assign', bot: 1, block: held })).toBe(true);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: a })).toBe(true);
    sim.s.bots[0].k = BLOCK_CELLS - 1;
    sim.ev.length = 0;
    run(sim, CREW_EVERY);
    const moved = eventsOf(sim, 'assign');
    expect(moved.length).toBe(1);
    expect(moved[0]).toMatchObject({ t: 'assign', bot: 0, planner: true });
    // the nearest block with work, worked out the slow way
    let best = -1;
    let bestD = Infinity;
    for (let x = 0; x < BLOCKS; x++) {
      if (x === held || !blockWorkable(sim, x)) continue;
      const d = surfDist(blockCenterU(a), blockCenterV(a), blockCenterU(x), blockCenterV(x));
      if (d < bestD || (d === bestD && x < best)) {
        bestD = d;
        best = x;
      }
    }
    expect(moved[0].block).toBe(best);
    expect(sim.s.bots[0]).toMatchObject({ block: best, k: 0 });
    expect(eventsOf(sim, 'botDone')).toEqual([]);
    assertConservation(sim);
  });

  it('a planned bot that found no block looks again only once one may be free, and finds what a fresh look finds', () => {
    // eight bots with the planner; every tile swept but three blocks and the uncertified last zone
    const Z = 10;
    const stage = (): { sim: Sim; open: number[] } => {
      const sim = botGame({ 'crew.fleet': 5, 'crew.planner': 1 });
      sim.s.zoneCert[Z] = 0;
      const open = [blockAt(sim, 30), blockAt(sim, 60), blockAt(sim, 90)];
      const keep = new Set(open.flatMap(tilesOfBlock));
      for (let t = 0; t < TILES; t++) if (!keep.has(t) && sim.world.tileZone[t] !== Z) sweepTile(sim, t, SRC_TWEEZERS);
      for (let i = 0; i < 8; i++) expect(applyCommand(sim, { t: 'assign', bot: i, block: i < 3 ? open[i] : open[0] + 1 + i })).toBe(true);
      sim.ev.length = 0;
      return { sim, open };
    };
    const a = stage();
    const b = stage();
    expect(a.sim.s.bots.length).toBe(8);
    // b forgets every look that found nothing, so it searches again each time: the slow way
    const both = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        step(a.sim, neutralInput(a.sim.s.p.yaw));
        b.sim.planNone.length = 0;
        step(b.sim, neutralInput(b.sim.s.p.yaw));
      }
    };
    both(30 * 60);
    // five waited, each remembering a look that found nothing; the three swept on
    expect(eventsOf(a.sim, 'assign')).toEqual([]);
    expect(a.sim.planNone.filter((x) => x !== undefined).length).toBe(5);
    expect(hashState(a.sim.s)).toBe(hashState(b.sim.s));
    // the player takes bot 1 off its block: within a second a waiting bot has it
    for (const x of [a, b]) expect(applyCommand(x.sim, { t: 'assign', bot: 1, block: -1 })).toBe(true);
    both(60);
    const freed = eventsOf(a.sim, 'assign').filter((e) => e.planner);
    expect(freed.length).toBe(1);
    expect(freed[0].block).toBe(a.open[1]);
    // the last zone is certified: within a second the bots still waiting have blocks in it
    for (const x of [a, b]) x.sim.s.zoneCert[Z] = 1;
    a.sim.ev.length = 0;
    both(60);
    const into = eventsOf(a.sim, 'assign').filter((e) => e.planner);
    expect(into.length).toBe(4);
    for (const e of into) expect(tilesOfBlock(e.block).some((t) => a.sim.world.tileZone[t] === Z)).toBe(true);
    both(30 * 60);
    expect(hashState(a.sim.s)).toBe(hashState(b.sim.s));
    assertConservation(a.sim);
    assertHealthy(a.sim);
  });

  it('are given a block by command, or have it taken away; what does not exist is refused', () => {
    const sim = botGame();
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'assign', bot: 1, block: 5 })).toBe(false);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: BLOCKS })).toBe(false);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: 2.5 })).toBe(false);
    expect(applyCommand(sim, { t: 'assign', bot: -1, block: 5 })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['unknown', 'spot', 'spot', 'unknown']);
    const b = blockAt(sim, 30);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    run(sim, 60);
    const taken = sim.s.removedBy[SRC_BOTS];
    expect(taken).toBeGreaterThan(0);
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: -1 })).toBe(true);
    run(sim, 120);
    expect(sim.s.removedBy[SRC_BOTS]).toBe(taken);
    expect(sim.botCell[0]).toBe(-1);
    expect(sim.s.bots[0]).toMatchObject({ block: -1, k: 0, acc: 0 });
  });
});

describe('suction posts', () => {
  function postGame(levels: Record<string, number> = {}): { sim: Sim; at: number; u: number; v: number } {
    const sim = newSim();
    own(sim, { 'crew.posts': 1, ...levels });
    const spot = goodSpot(sim, 'post', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'post', u: spot.u, v: spot.v })).toBe(true);
    return { sim, at: sim.s.inlets.length - 1, ...spot };
  }

  it('clear the tiles within their radius, nearest first, at their pull, paid at once', () => {
    const { sim, at, u, v } = postGame();
    expect(sim.s.inlets[at]).toMatchObject({ kind: 2, acc: 0 });
    expect(sim.d.postPull).toBe(40);
    const money0 = sim.s.money;
    sim.ev.length = 0;
    const t0 = sim.s.tick;
    run(sim, 20 * 60);
    const swept = eventsOf(sim, 'tileDone')
      .filter((e) => e.src === SRC_POSTS)
      .reduce((n, e) => n + e.n, 0);
    expect(sim.s.removedBy[SRC_POSTS]).toBe(sim.d.postPull * crewSteps(t0, 20 * 60) * (CREW_EVERY / 60) + swept);
    expect(sim.s.money - money0).toBe(sim.s.valueBy[SRC_POSTS]);
    const lastTile = tileOfCell(sim.world.lastCell);
    const worked: number[] = [];
    for (let t = 0; t < TILES; t++) if (t !== lastTile && sim.s.tileRem[t] < sim.world.tileStart[t]) worked.push(t);
    expect(worked.length).toBeGreaterThan(0);
    const dist = (t: number): number => surfDist(u, v, tileCenterU(t), tileCenterV(t));
    for (const t of worked) expect(dist(t)).toBeLessThanOrEqual(sim.d.postRadius);
    let nearest = -1;
    for (let t = 0; t < TILES; t++) {
      if (t === lastTile || sim.world.tileStart[t] === 0 || sim.s.zoneCert[sim.world.tileZone[t]] !== 1) continue;
      if (nearest < 0 || dist(t) < dist(nearest)) nearest = t;
    }
    expect(worked).toContain(nearest);
    expect(sim.inletTarget[at]).toBeGreaterThanOrEqual(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('are tube inlets: the player pours into one, and a bot counts it as its nearest inlet', () => {
    const { sim, at, u, v } = postGame({ 'crew.bots': 1 });
    sim.s.p.u = u;
    sim.s.p.v = v + 0.9 / R_TUBE;
    for (let i = 0; i < 400 && sim.s.pouchN < 5; i++) {
      const inp = aimAtNearest(sim, i * 0.05);
      if (!inp) break;
      step(sim, { ...inp, buttons: BTN_USE }); // the pour button would empty the pouch into the post at once
    }
    expect(sim.s.pouchN).toBeGreaterThanOrEqual(5);
    sim.s.p.u = u;
    sim.s.p.v = v + 0.9 / R_TUBE;
    expect(inletInReach(sim)).toBe(at);
    sim.ev.length = 0;
    const money0 = sim.s.money;
    for (let i = 0; i < 300 && sim.s.pouchN > 0; i++) step(sim, { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_POUR });
    expect(eventsOf(sim, 'pourStart')[0]).toEqual({ t: 'pourStart', inlet: at });
    expect(sim.s.pouchN).toBe(0);
    expect(sim.s.money).toBeGreaterThan(money0);
    expect(nearestInletDist(sim, u, v)).toBe(0);
    assertConservation(sim);
  });

  it('are capped by their count, keep the inlets\' spacing, and can be picked up again', () => {
    const { sim, at, u, v } = postGame();
    sim.ev.length = 0;
    const next = goodSpot(sim, 'post', 15, ['noPermit']);
    expect(spotRefusal(sim, 'post', next.u, next.v)).toBe('noPermit');
    expect(applyCommand(sim, { t: 'place', kind: 'post', u: next.u, v: next.v })).toBe(false);
    own(sim, { 'crew.postCount': 1 });
    expect(spotRefusal(sim, 'post', next.u, next.v)).toBe(null);
    expect(spotRefusal(sim, 'post', u + 2 / ringAt(v), v)).toBe('crowded');
    expect(applyCommand(sim, { t: 'place', kind: 'post', u: next.u, v: next.v })).toBe(true);
    expect(applyCommand(sim, { t: 'pickup', kind: 'post', index: at })).toBe(true);
    expect(sim.s.inlets.filter((i) => i.kind === 2).length).toBe(1);
    // the chute is not a post, and a post is not a placed tube inlet
    expect(applyCommand(sim, { t: 'pickup', kind: 'post', index: 0 })).toBe(false);
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: sim.s.inlets.length - 1 })).toBe(false);
  });

  it('stop at uncertified zones, never take the last sprinkle, and bank nothing while idle', () => {
    const sim = newSim();
    own(sim, { 'crew.posts': 1 });
    const w = sim.world;
    const spot = goodSpot(sim, 'post', 5);
    expect(applyCommand(sim, { t: 'place', kind: 'post', u: spot.u, v: spot.v })).toBe(true);
    const at = sim.s.inlets.length - 1;
    // a strong, wide post, so that it runs out of work within a minute
    sim.d.postPull = 4000;
    sim.d.postRadius = 40;
    run(sim, 60 * 60);
    expect(postIdle(sim, at)).toBe(true);
    expect(sim.s.inlets[at].acc).toBe(0);
    let zone2InRange = 0;
    let zone2Touched = 0;
    for (let t = 0; t < TILES; t++) {
      if (w.tileZone[t] !== 2 || w.tileStart[t] === 0) continue;
      if (surfDist(spot.u, spot.v, tileCenterU(t), tileCenterV(t)) <= 40) zone2InRange++;
      if (sim.s.tileRem[t] !== w.tileStart[t]) zone2Touched++;
    }
    expect(zone2InRange).toBeGreaterThan(0);
    expect(zone2Touched).toBe(0);
    expect(sim.s.lastAlive).toBe(1);
    expect(sim.s.rem[w.lastCell] & (1 << w.lastSlot)).not.toBe(0);
    const taken = sim.s.removedBy[SRC_POSTS];
    run(sim, 30 * 60);
    expect(sim.s.removedBy[SRC_POSTS]).toBe(taken);
    assertConservation(sim);
    assertHealthy(sim);
  });
});

describe('moving what has been placed', () => {
  it('moves an inlet, a post or a colony in one go, every index kept, by the same rules as placing', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 1, 'crew.posts': 1, 'crew.ants': 1 });
    const a = goodSpot(sim, 'inlet', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: a.u, v: a.v })).toBe(true);
    const b = goodSpot(sim, 'post', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'post', u: b.u, v: b.v })).toBe(true);
    const c = goodSpot(sim, 'colony', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u: c.u, v: c.v })).toBe(true);
    run(sim, 60);
    expect(sim.s.colonies[0].acc).toBeGreaterThanOrEqual(0);
    const before = sim.s.inlets.map((i) => i.kind);
    const to = goodSpot(sim, 'inlet', 20, ['noPermit']);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'move', kind: 'inlet', index: 1, u: to.u, v: to.v })).toBe(true);
    expect(sim.s.inlets.map((i) => i.kind)).toEqual(before);
    expect(sim.s.inlets[1]).toMatchObject({ u: to.u, v: to.v, kind: 1 });
    expect(eventsOf(sim, 'move')).toEqual([{ t: 'move', kind: 'inlet', index: 1 }]);
    // a thing does not crowd itself: moved a step, it may land within its own spacing
    expect(applyCommand(sim, { t: 'move', kind: 'inlet', index: 1, u: to.u + 1 / ringAt(to.v), v: to.v })).toBe(true);
    // the same rules as placing, without needing a free permit
    expect(applyCommand(sim, { t: 'move', kind: 'post', index: 2, u: 0, v: 0 })).toBe(false);
    expect(applyCommand(sim, { t: 'move', kind: 'post', index: 2, u: sim.s.inlets[1].u, v: sim.s.inlets[1].v })).toBe(false);
    expect(applyCommand(sim, { t: 'move', kind: 'post', index: 1, u: to.u, v: to.v })).toBe(false);
    expect(applyCommand(sim, { t: 'move', kind: 'inlet', index: 0, u: to.u, v: to.v })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['pad', 'crowded', 'unknown', 'unknown']);
    const away = goodSpot(sim, 'colony', 25, ['noPermit']);
    expect(applyCommand(sim, { t: 'move', kind: 'colony', index: 0, u: away.u, v: away.v })).toBe(true);
    expect(sim.s.colonies[0]).toEqual({ u: away.u, v: away.v, acc: 0 });
    run(sim, 600);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('keeps what each colony and post is shown working in step when one is picked up or moved', () => {
    const sim = newSim();
    own(sim, { 'crew.ants': 1, 'crew.colonies': 1, 'crew.posts': 1, 'crew.postCount': 1 });
    certifyAll(sim);
    for (const [kind, from] of [['colony', 8], ['colony', 20], ['post', 30], ['post', 45]] as const) {
      const p = goodSpot(sim, kind, from);
      expect(applyCommand(sim, { t: 'place', kind, u: p.u, v: p.v })).toBe(true);
    }
    expect(sim.s.colonies.length).toBe(2);
    expect(sim.s.inlets.map((x) => x.kind)).toEqual([0, 2, 2]);
    run(sim, 60);
    const ants = [sim.colonyTarget[0], sim.colonyTarget[1]];
    const posts = [sim.inletTarget[1], sim.inletTarget[2]];
    expect([...ants, ...posts].every((t) => t >= 0)).toBe(true);
    // picked up: the one after it is shown working what it was working, and the place it leaves is empty
    expect(applyCommand(sim, { t: 'pickup', kind: 'colony', index: 0 })).toBe(true);
    expect([sim.colonyTarget[0], sim.colonyTarget[1]]).toEqual([ants[1], -1]);
    expect(colonyWorkCell(sim, 1)).toBe(-1);
    expect(applyCommand(sim, { t: 'pickup', kind: 'post', index: 1 })).toBe(true);
    expect([sim.inletTarget[1], sim.inletTarget[2]]).toEqual([posts[1], -1]);
    // moved: nothing is shown until it finds a tile from its new spot
    const c = goodSpot(sim, 'colony', 60, ['noPermit']);
    expect(applyCommand(sim, { t: 'move', kind: 'colony', index: 0, u: c.u, v: c.v })).toBe(true);
    expect(sim.colonyTarget[0]).toBe(-1);
    const q = goodSpot(sim, 'post', 70, ['noPermit']);
    expect(applyCommand(sim, { t: 'move', kind: 'post', index: 1, u: q.u, v: q.v })).toBe(true);
    expect(sim.inletTarget[1]).toBe(-1);
    run(sim, 60);
    expect(sim.colonyTarget[0]).toBeGreaterThanOrEqual(0);
    expect(sim.inletTarget[1]).toBeGreaterThanOrEqual(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('refuses a kind of thing there is not, to place, pick up or move, and changes nothing', () => {
    const sim = newSim();
    own(sim, { 'legs.permits': 1, 'crew.posts': 1, 'crew.ants': 1 });
    const a = goodSpot(sim, 'inlet', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: a.u, v: a.v })).toBe(true);
    const hash = hashState(sim.s);
    sim.ev.length = 0;
    const b = goodSpot(sim, 'post', 20);
    // a command log or a file may say anything; these are what the type allows only on paper
    for (const kind of ['banana', 'constructor', '', 'Inlet'] as unknown as PlaceKind[]) {
      expect(applyCommand(sim, { t: 'place', kind, u: b.u, v: b.v })).toBe(false);
      expect(applyCommand(sim, { t: 'pickup', kind, index: 1 })).toBe(false);
      expect(applyCommand(sim, { t: 'move', kind, index: 1, u: b.u, v: b.v })).toBe(false);
    }
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(Array(12).fill('unknown'));
    expect(sim.s.inlets.length).toBe(2);
    expect(sim.s.colonies.length).toBe(0);
    expect(hashState(sim.s)).toBe(hash);
  });

  it('ends a pour into an inlet that is moved', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 1 });
    const a = goodSpot(sim, 'inlet', 8);
    expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: a.u, v: a.v })).toBe(true);
    sim.s.p.u = a.u;
    sim.s.p.v = a.v + 0.9 / R_TUBE;
    for (let i = 0; i < 600 && sim.s.pouchN < 15; i++) {
      const inp = aimAtNearest(sim, i * 0.05);
      if (!inp) break;
      step(sim, { ...inp, buttons: BTN_USE }); // the pour button would empty the pouch into the inlet at once
    }
    expect(sim.s.pouchN).toBeGreaterThanOrEqual(15);
    sim.s.p.u = a.u;
    sim.s.p.v = a.v + 0.9 / R_TUBE;
    step(sim, { mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.6, buttons: BTN_POUR });
    expect(sim.s.pourInlet).toBe(1);
    sim.ev.length = 0;
    const to = goodSpot(sim, 'inlet', 20, ['noPermit']);
    expect(applyCommand(sim, { t: 'move', kind: 'inlet', index: 1, u: to.u, v: to.v })).toBe(true);
    expect(sim.s.pourInlet).toBe(-1);
    expect(eventsOf(sim, 'pourEnd').length).toBe(1);
    assertConservation(sim);
  });
});
