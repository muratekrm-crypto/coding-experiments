// Time away (docs/SPEC.md, "Pacing" and "Time away"): while the page is hidden
// or closed the crew keep working, for at most 30 minutes of crew time per
// absence, and the player's own tools stop. The credit moves the shift clock on,
// stops early when the crew run out of work, and is a command like any other,
// so the same log gives the same state on every machine.

import { describe, expect, it } from 'vitest';
import { BOT_TUNING } from '../../src/content/crew.ts';
import { TU_SHIFT, cellAt, ringAt, tileOfCell } from '../../src/sim/geom.ts';
import {
  AWAY_STEP,
  BLOCKS,
  BLOCKS_U,
  G_ANTS,
  HIST_TICKS,
  H_REM,
  SRC_ANTS,
  SRC_BOTS,
  SRC_POSTS,
  SRC_TWEEZERS,
  applyCommand,
  awayCapTicks,
  blockOfTile,
  colonyIdle,
  hashState,
  recent,
  sweepTile,
  syncBots,
  tilesInRange,
  type Sim,
} from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own, run } from './helpers.ts';

/** Ticks in a minute. */
const MIN = 3600;

function antGame(): Sim {
  const sim = newSim();
  own(sim, { 'crew.ants': 1 });
  expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
  sim.ev.length = 0;
  return sim;
}

/** The tiles of block b. */
function tilesOfBlock(b: number): number[] {
  const side = BOT_TUNING.blockTiles;
  const bi = b % BLOCKS_U;
  const bj = Math.floor(b / BLOCKS_U);
  const out: number[] = [];
  for (let tj = bj * side; tj < (bj + 1) * side; tj++) for (let ti = bi * side; ti < (bi + 1) * side; ti++) out.push((tj << TU_SHIFT) | ti);
  return out;
}

/** A block about `metres` along +u from the Pass whose tiles all lie in zones up to `maxZone` and all hold sprinkles. */
function blockIn(sim: Sim, maxZone: number, metres: number): number {
  const v = 0.25;
  for (let m = metres; m < metres + 120; m += 2) {
    const b = blockOfTile(tileOfCell(cellAt(m / ringAt(v), v)));
    if (tilesOfBlock(b).every((t) => sim.world.tileZone[t] <= maxZone && sim.world.tileStart[t] >= 300 && sim.s.tileDone[t] === 0)) return b;
  }
  throw new Error(`no block within zone ${maxZone} near ${metres} m`);
}

/** The block with the most sprinkles whose tiles all lie in zones up to `maxZone`, at least one of them in that zone. */
function blockUpTo(sim: Sim, maxZone: number): number {
  let best = -1;
  let most = 0;
  for (let b = 0; b < BLOCKS; b++) {
    const tiles = tilesOfBlock(b);
    if (!tiles.every((t) => sim.world.tileZone[t] <= maxZone) || !tiles.some((t) => sim.world.tileZone[t] === maxZone)) continue;
    const n = tiles.reduce((a, t) => a + sim.world.tileStart[t], 0);
    if (n > most) {
      most = n;
      best = b;
    }
  }
  if (best < 0) throw new Error(`no block within zone ${maxZone}`);
  return best;
}

/** One of each crew type at work near the Pass: a colony, a post and a bot with a block (zones 1 to 4 certified). */
function crewGame(): Sim {
  const sim = newSim();
  own(sim, { 'paper.cert': 4, 'crew.ants': 1, 'crew.bots': 1, 'crew.posts': 1 });
  expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
  expect(applyCommand(sim, { t: 'place', kind: 'post', ...goodSpot(sim, 'post', 25) })).toBe(true);
  syncBots(sim);
  expect(applyCommand(sim, { t: 'assign', bot: 0, block: blockIn(sim, 5, 30) })).toBe(true);
  sim.ev.length = 0;
  return sim;
}

const crewRemoved = (sim: Sim): number => sim.s.removedBy[SRC_ANTS] + sim.s.removedBy[SRC_BOTS] + sim.s.removedBy[SRC_POSTS];

describe('time away', () => {
  it('the crew work on for at most 30 minutes of crew time, and the shift clock moves on with them', () => {
    const sim = antGame();
    run(sim, 7); // off a step boundary: the first step is a short one
    const s = sim.s;
    const tick0 = s.tick;
    const hist0 = s.histN;
    const act0 = [...s.act];
    const tools0 = [...s.toolWork];
    const pouch0 = s.pouchN;
    const hand0 = s.removedBy[SRC_TWEEZERS];
    const at0 = [s.p.u, s.p.v, s.p.yaw];
    const rem0 = s.remaining;
    const money0 = s.money;
    const earned0 = s.earned;
    expect(awayCapTicks(sim)).toBe(30 * MIN);

    expect(applyCommand(sim, { t: 'away', ticks: 45 * MIN })).toBe(true);
    const got = eventsOf(sim, 'away');
    expect(got.length).toBe(1);
    const r = got[0];
    expect(r).toMatchObject({ asked: 45 * MIN, ticks: 30 * MIN, end: 'cap', repaid: 0 });
    expect(s.tick - tick0).toBe(30 * MIN);
    expect(s.awayTicks).toBe(30 * MIN);
    // the receipt is exact: every sprinkle and every coin the crew made meanwhile
    expect(rem0 - s.remaining).toBe(r.removed[0] + r.removed[1] + r.removed[2] + r.removed[3]);
    expect(r.removed.slice(1)).toEqual([0, 0, 0]);
    expect(s.earned - earned0).toBe(r.mc[0]);
    expect(s.money - money0).toBe(r.mc[0]);
    // the colony kept its rate (Clean Sweep stragglers come on top)
    const rate = sim.d.antRate * 30 * 60;
    expect(r.removed[0]).toBeGreaterThanOrEqual(rate - sim.d.antRate);
    expect(r.removed[0]).toBeLessThan(rate * 1.05);
    expect(r.tiles).toBeGreaterThan(0);
    // the player's own tools stopped: nothing picked, nothing in the pouch, nowhere walked
    expect(s.removedBy[SRC_TWEEZERS]).toBe(hand0);
    expect(s.pouchN).toBe(pouch0);
    expect([s.p.u, s.p.v, s.p.yaw]).toEqual(at0);
    // nobody was at the controls: no activity was counted, and the ring kept its snapshots
    expect([...s.act]).toEqual(act0);
    expect([...s.toolWork]).toEqual(tools0);
    expect(s.histN - hist0).toBe(Math.floor(s.tick / HIST_TICKS) - Math.floor(tick0 / HIST_TICKS));
    // so the last minute on the Time Clock is the colony's own rate
    const w = recent(sim, 60);
    expect(w.secs).toBeGreaterThanOrEqual(60);
    expect(w.c[H_REM + G_ANTS] / w.secs).toBeGreaterThan(sim.d.antRate * 0.95);
    expect(w.c[H_REM + G_ANTS] / w.secs).toBeLessThan(sim.d.antRate * 1.2);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('a shorter absence is credited in full, and the cap follows the stat a perk doubles', () => {
    const sim = antGame();
    // zone 2 certified too, so that the colony has more than 65 minutes of work in its range
    own(sim, { 'crew.ants': 1, 'paper.cert': 1 });
    expect(applyCommand(sim, { t: 'away', ticks: 5 * MIN + 17 })).toBe(true);
    expect(eventsOf(sim, 'away')[0]).toMatchObject({ asked: 5 * MIN + 17, ticks: 5 * MIN + 17, end: 'back' });
    sim.ev.length = 0;
    sim.d.awayMinutes = 60;
    expect(awayCapTicks(sim)).toBe(60 * MIN);
    const tick0 = sim.s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: 75 * MIN })).toBe(true);
    expect(eventsOf(sim, 'away')[0]).toMatchObject({ ticks: 60 * MIN, end: 'cap' });
    expect(sim.s.tick - tick0).toBe(60 * MIN);
    expect(sim.s.awayTicks).toBe(65 * MIN + 17);
  });

  it('with no crew at work the shift clock does not move: an absence is never charged for nothing', () => {
    const sim = newSim();
    run(sim, 30);
    const h = hashState(sim.s);
    expect(applyCommand(sim, { t: 'away', ticks: 10 * MIN })).toBe(false);
    expect(eventsOf(sim, 'away')).toEqual([{ t: 'away', asked: 10 * MIN, ticks: 0, end: 'idle', removed: [0, 0, 0, 0], mc: [0, 0, 0, 0], repaid: 0, tiles: 0, zones: [], credit: [] }]);
    expect(hashState(sim.s)).toBe(h);
  });

  it('stops when the crew run out of work, counting only the time they worked', () => {
    const sim = antGame();
    const s = sim.s;
    const c = s.colonies[0];
    const workable = [...tilesInRange(c.u, c.v, sim.d.antRange)].filter((t) => s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1);
    const keep = workable[0];
    for (const t of workable.slice(1)) sweepTile(sim, t, SRC_TWEEZERS);
    sim.ev.length = 0;
    // the ants need this long for the one tile left: down to its sweep threshold at their rate
    const n = s.tileRem[keep] - sim.sweepAt[keep];
    const secs = n / sim.d.antRate;
    const tick0 = s.tick;
    expect(applyCommand(sim, { t: 'away', ticks: 30 * MIN })).toBe(true);
    const r = eventsOf(sim, 'away')[0];
    expect(r.end).toBe('idle');
    expect(r.tiles).toBe(1);
    expect(s.tileDone[keep]).toBe(1);
    expect(colonyIdle(sim, 0)).toBe(true);
    expect(r.ticks).toBe(s.tick - tick0);
    expect(r.ticks).toBeGreaterThanOrEqual(Math.floor(secs - 1) * 60);
    expect(r.ticks).toBeLessThanOrEqual(Math.ceil(secs + 1) * 60 + AWAY_STEP);
    assertConservation(sim);
  });

  it('pays the credit off from what the crew earn meanwhile, as from any wage', () => {
    const sim = antGame();
    const s = sim.s;
    s.debt = 1_000_000;
    const money0 = s.money;
    expect(applyCommand(sim, { t: 'away', ticks: 10 * MIN })).toBe(true);
    const r = eventsOf(sim, 'away')[0];
    expect(r.repaid).toBe(1_000_000 - s.debt);
    expect(r.repaid).toBeGreaterThan(0);
    expect(r.repaid).toBeLessThanOrEqual(Math.ceil(r.mc[0] / 2));
    expect(s.money - money0 + r.repaid).toBe(r.mc[0]);
  });

  it('gives what staying idle would have given, to within the rounding of its one-second steps', () => {
    const away = crewGame();
    const stay = crewGame();
    expect(hashState(away.s)).toBe(hashState(stay.s));
    expect(applyCommand(away, { t: 'away', ticks: 5 * MIN })).toBe(true);
    run(stay, 5 * MIN);
    expect(away.s.tick).toBe(stay.s.tick);
    for (const src of [SRC_ANTS, SRC_BOTS, SRC_POSTS]) expect(away.s.removedBy[src]).toBeGreaterThan(0);
    const a = crewRemoved(away);
    const b = crewRemoved(stay);
    expect(Math.abs(a - b)).toBeLessThanOrEqual(0.01 * b + 50);
    // never ahead of staying by more than that rounding: stepping away is not a shortcut
    expect(a).toBeLessThanOrEqual(b * 1.01 + 50);
    assertConservation(away);
    assertHealthy(away);
  });

  it('a planned bot that ran out of work takes a block in the zone the credit opens, all while the player is away', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'crew.bots': 1, 'crew.planner': 1 });
    syncBots(sim);
    const s = sim.s;
    // the last work in zones 1 to 3 is one block near the Pass
    const b = blockUpTo(sim, 3);
    const mine = new Set(tilesOfBlock(b));
    for (let t = 0; t < s.tileDone.length; t++) if (sim.world.tileZone[t] <= 3 && !mine.has(t)) sweepTile(sim, t, SRC_TWEEZERS);
    s.money = 0;
    expect(applyCommand(sim, { t: 'assign', bot: 0, block: b })).toBe(true);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'away', ticks: 45 * MIN })).toBe(true);
    const r = eventsOf(sim, 'away')[0];
    // the block, the zone (and the zones before it, where the block held some of them), a certificate on credit for the next one, and on into it
    const done = eventsOf(sim, 'zoneDone').map((e) => e.zone);
    expect(done[done.length - 1]).toBe(3);
    expect(eventsOf(sim, 'cert')).toMatchObject([{ zone: 4, credit: true }]);
    expect(s.bots[0].block).not.toBe(b);
    expect(tilesOfBlock(s.bots[0].block).some((t) => sim.world.tileZone[t] === 4)).toBe(true);
    expect(r.end).toBe('cap');
    expect(r.zones).toEqual(done);
    expect(r.credit).toEqual([4]);
    // the credit taken on meanwhile is being paid off from the bot's wages
    const borrowed = eventsOf(sim, 'cert')[0].mc;
    expect(r.repaid).toBe(borrowed - s.debt);
    expect(r.repaid).toBeGreaterThan(0);
    // the per-tile chatter is folded into the receipt
    expect(eventsOf(sim, 'tileDone')).toEqual([]);
    expect(eventsOf(sim, 'assign')).toEqual([]);
    expect(r.tiles).toBeGreaterThan(32);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('is refused for an absence that is not a positive whole number of ticks', () => {
    const sim = antGame();
    const h = hashState(sim.s);
    for (const ticks of [0, -60, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60]) {
      sim.ev.length = 0;
      expect(applyCommand(sim, { t: 'away', ticks })).toBe(false);
      expect(sim.ev).toEqual([{ t: 'refused', why: 'unknown' }]);
    }
    expect(hashState(sim.s)).toBe(h);
  });
});
