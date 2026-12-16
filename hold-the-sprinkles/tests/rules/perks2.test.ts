// Rule tests for the last perks of M4 (D135): Colonies on the Move
// (colonyMove), the busbot that follows the player (botFollow) and the fork
// that feels popping candy (forkCandy). None of them adds anything to a save.

import { describe, expect, it } from 'vitest';
import { CERT_ITEM } from '../../src/content/catalog.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { FINDS } from '../../src/content/finds.ts';
import { perkIndex } from '../../src/content/perks.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { PLACE_TUNING } from '../../src/content/place.ts';
import { TAU, wrapTau } from '../../src/sim/dmath.ts';
import { findU, findV } from '../../src/sim/finds.ts';
import { CELLS, DU, GU, GU_MASK, GU_SHIFT, GV, R_TUBE, ROW_V, TILES, TU, TU_SHIFT, V_MAX, ringAt, surfDist, tileAt, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import {
  BLOCKS,
  BLOCK_CELLS,
  BTN_FORK,
  COLONY_MOVE_EVERY,
  CREW_EVERY,
  MARK_NONE,
  MARK_PINNED,
  REGIONS,
  SRC_ANTS,
  SRC_BOTS,
  TICKET_DONE,
  applyCommand,
  attachSim,
  blockCenterU,
  blockCenterV,
  blockOfTile,
  blockWorkable,
  colonyIdle,
  colonySpot,
  crewHasWork,
  encodeRegion,
  generateWorld,
  hashState,
  isCandyCell,
  makeHeader,
  newGameState,
  pieceInPlace,
  playerBlock,
  refreshDerived,
  removeBits,
  restoreState,
  spotRefusal,
  sweepTile,
  syncBots,
  tilesInRange,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { DT } from '../../src/sim/state.ts';
import { assertConservation, assertHealthy, eventsOf, goodSpot, newSim, own, perkPrice, run, worldFor } from './helpers.ts';

const MIN = 3600;

function withPerk(sim: Sim, id: string, on = true): void {
  sim.s.perks[perkIndex(id)] = on ? 1 : 0;
  refreshDerived(sim);
}

/** Put the player at (u, v), standing still. */
function standAt(sim: Sim, u: number, v: number): void {
  const p = sim.s.p;
  p.u = wrapTau(u);
  p.v = v;
  p.ve = 0;
  p.vs = 0;
}

// --- Colonies on the Move ----------------------------------------------------------

/**
 * A colony near the Pass with everything in its reach already taken, as its
 * ants would have, and `more` colonies still to place (by default none: every
 * colony the player owns is out, as players have it).
 */
function idleColony(more = 0): Sim {
  const sim = newSim();
  own(sim, { 'crew.ants': 1, 'crew.colonies': more });
  expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
  const c = sim.s.colonies[0];
  for (const t of tilesInRange(c.u, c.v, sim.d.antRange)) {
    if (sim.s.zoneCert[sim.world.tileZone[t]] === 1 && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
  }
  expect(colonyIdle(sim, 0)).toBe(true);
  sim.ev.length = 0;
  return sim;
}

/** By looking at every tile: the open tile in a certified zone nearest colony i at whose middle a colony may stand, or -1. */
function bruteSpot(sim: Sim, i: number): number {
  const s = sim.s;
  const c = s.colonies[i];
  let best = -1;
  let bestD = Infinity;
  for (let t = 0; t < TILES; t++) {
    if (s.tileRem[t] === 0 || s.zoneCert[sim.world.tileZone[t]] !== 1) continue;
    const u = tileCenterU(t);
    const v = tileCenterV(t);
    if (spotRefusal(sim, 'colony', u, v, i) !== null) continue;
    const d = surfDist(c.u, c.v, u, v);
    if (d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

const standsAt = (sim: Sim, i: number, t: number): boolean => sim.s.colonies[i].u === tileCenterU(t) && sim.s.colonies[i].v === tileCenterV(t);

describe('Colonies on the Move (colonyMove)', () => {
  it('without the perk, a colony with nothing left in reach stays where it is, and the crew have nothing to do', () => {
    const sim = idleColony();
    const at = { u: sim.s.colonies[0].u, v: sim.s.colonies[0].v };
    run(sim, 2 * MIN);
    expect(sim.s.colonies[0]).toMatchObject(at);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([]);
    expect(crewHasWork(sim)).toBe(false);
  });

  it('with it, the colony moves itself at the next ten-second mark to the middle of the nearest open tile in a certified zone where a colony may stand, and its ants carry on there', () => {
    const sim = idleColony();
    run(sim, 1); // past the mark at tick 0: the next is at COLONY_MOVE_EVERY
    withPerk(sim, 'colonyMove');
    expect(crewHasWork(sim)).toBe(true);
    const from = { u: sim.s.colonies[0].u, v: sim.s.colonies[0].v };
    run(sim, COLONY_MOVE_EVERY - sim.s.tick);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([]);
    expect(sim.s.colonies[0]).toMatchObject(from);
    const want = bruteSpot(sim, 0);
    expect(want).toBeGreaterThanOrEqual(0);
    expect(colonySpot(sim, 0)).toBe(want);
    run(sim, 1);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([{ t: 'colonyMoved', index: 0 }]);
    expect(standsAt(sim, 0, want)).toBe(true);
    // beyond its old reach, where nothing was left
    expect(surfDist(from.u, from.v, tileCenterU(want), tileCenterV(want))).toBeGreaterThan(sim.d.antRange);
    expect(colonyIdle(sim, 0)).toBe(false);
    const before = sim.s.removedBy[SRC_ANTS];
    run(sim, MIN);
    expect(sim.s.removedBy[SRC_ANTS]).toBeGreaterThan(before);
    expect(eventsOf(sim, 'colonyMoved')).toHaveLength(1); // with work in reach it stays
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('passes over ground a colony may not stand on: here, beside another colony', () => {
    const sim = idleColony(1);
    withPerk(sim, 'colonyMove');
    const first = colonySpot(sim, 0);
    const u = tileCenterU(first);
    const v = tileCenterV(first);
    expect(spotRefusal(sim, 'colony', u, v)).toBeNull();
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u, v })).toBe(true);
    const want = bruteSpot(sim, 0);
    expect(want).not.toBe(first);
    expect(surfDist(u, v, tileCenterU(want), tileCenterV(want))).toBeGreaterThanOrEqual(PLACE_TUNING.colonySpacing);
    expect(colonySpot(sim, 0)).toBe(want);
    run(sim, 1); // tick 0 is a mark
    expect(eventsOf(sim, 'colonyMoved')).toEqual([{ t: 'colonyMoved', index: 0 }]);
    expect(standsAt(sim, 0, want)).toBe(true);
    expect(standsAt(sim, 1, first)).toBe(true);
  });

  it('with nothing open in any certified zone it stays, and moves once another zone is certified', () => {
    const sim = idleColony();
    withPerk(sim, 'colonyMove');
    for (let t = 0; t < TILES; t++) if (sim.world.tileZone[t] === 1 && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    expect(sim.s.zoneRem[1]).toBe(0);
    expect(colonySpot(sim, 0)).toBe(-1);
    expect(crewHasWork(sim)).toBe(false);
    sim.ev.length = 0;
    run(sim, 3 * COLONY_MOVE_EVERY);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([]);
    own(sim, { [CERT_ITEM]: 1 });
    expect(sim.s.zoneCert[2]).toBe(1);
    // zone 2 begins within the colony's reach: that part taken, it has to move to go on
    const c = sim.s.colonies[0];
    for (const t of tilesInRange(c.u, c.v, sim.d.antRange)) if (sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    expect(colonyIdle(sim, 0)).toBe(true);
    const want = bruteSpot(sim, 0);
    expect(sim.world.tileZone[want]).toBe(2);
    expect(crewHasWork(sim)).toBe(true);
    run(sim, COLONY_MOVE_EVERY);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([{ t: 'colonyMoved', index: 0 }]);
    expect(standsAt(sim, 0, want)).toBe(true);
  });

  it('goes as far as it has to: with the nearest open ground a long way off, even in the last zone, it still goes to the nearest of it', () => {
    const sim = idleColony();
    withPerk(sim, 'colonyMove');
    own(sim, { [CERT_ITEM]: 4 });
    for (let t = 0; t < TILES; t++) if (sim.world.tileZone[t] <= 4 && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    const want = bruteSpot(sim, 0);
    expect(sim.world.tileZone[want]).toBe(5);
    const c = sim.s.colonies[0];
    expect(surfDist(c.u, c.v, tileCenterU(want), tileCenterV(want))).toBeGreaterThan(4 * sim.d.antRange); // well out of its reach
    expect(colonySpot(sim, 0)).toBe(want);
    run(sim, 1); // tick 0 is a mark
    expect(standsAt(sim, 0, want)).toBe(true);
    // with every zone but the last finished
    own(sim, { [CERT_ITEM]: 9 });
    for (let t = 0; t < TILES; t++) if (sim.world.tileZone[t] <= 9 && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    const last = bruteSpot(sim, 0);
    expect(sim.world.tileZone[last]).toBe(10);
    expect(colonySpot(sim, 0)).toBe(last);
    run(sim, COLONY_MOVE_EVERY);
    expect(standsAt(sim, 0, last)).toBe(true);
  });

  it('of two open tiles exactly as near, goes to the lower one, whichever of them the search meets first', () => {
    // a colony that has moved stands in the middle of a tile, and on the regular lattice
    // the tiles either side of it are often exactly as near as each other
    const w = newSim().world;
    const zone1: number[] = [];
    for (let k = w.zoneTileOffset[1]; k < w.zoneTileOffset[1] + w.zoneTileCount[1]; k++) zone1.push(w.tilesByZone[k]);
    const cases = new Map<boolean, number>();
    for (const t of zone1) {
      const i = t & (TU - 1);
      if (i === 0 || i === TU - 1 || !zone1.includes(t - 1) || !zone1.includes(t + 1)) continue;
      const lowerFirst = zone1.indexOf(t - 1) < zone1.indexOf(t + 1);
      const u = tileCenterU(t);
      const v = tileCenterV(t);
      const near = (x: number): number => surfDist(u, v, tileCenterU(x), tileCenterV(x));
      if (cases.has(lowerFirst) || near(t - 1) !== near(t + 1)) continue;
      const sim = newSim();
      own(sim, { 'crew.ants': 1 });
      expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
      const c = sim.s.colonies[0];
      c.u = u;
      c.v = v;
      if (spotRefusal(sim, 'colony', tileCenterU(t - 1), tileCenterV(t - 1), 0) !== null) continue;
      if (spotRefusal(sim, 'colony', tileCenterU(t + 1), tileCenterV(t + 1), 0) !== null) continue;
      for (const x of zone1) if (x !== t - 1 && x !== t + 1 && sim.s.tileRem[x] > 0) sweepTile(sim, x, SRC_ANTS);
      expect(sim.s.tileRem[t - 1] > 0 && sim.s.tileRem[t + 1] > 0).toBe(true);
      expect(colonySpot(sim, 0)).toBe(t - 1);
      cases.set(lowerFirst, t);
    }
    // both orders were met
    expect([...cases.keys()].sort()).toEqual([false, true]);
  });

  it('sees every open tile of a zone: with only the farthest from the Pass left, it goes there', () => {
    const sim = idleColony();
    withPerk(sim, 'colonyMove');
    const w = sim.world;
    const last = w.tilesByZone[w.zoneTileOffset[1] + w.zoneTileCount[1] - 1];
    expect(spotRefusal(sim, 'colony', tileCenterU(last), tileCenterV(last), 0)).toBeNull();
    for (let t = 0; t < TILES; t++) if (t !== last && w.tileZone[t] === 1 && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    expect(sim.s.tileRem[last]).toBeGreaterThan(0);
    expect(colonySpot(sim, 0)).toBe(last);
    run(sim, 1); // tick 0 is a mark
    expect(standsAt(sim, 0, last)).toBe(true);
  });

  it('starts afresh where it moves: it brings no part of a sprinkle, and its ants no longer head for the old tile', () => {
    const sim = idleColony();
    run(sim, 1); // past the mark at tick 0
    withPerk(sim, 'colonyMove');
    run(sim, COLONY_MOVE_EVERY - sim.s.tick);
    // as an idle colony can stand at the mark: part of a sprinkle banked since it last looked for
    // work, and the tile its last sprinkle came from still where its ants are heading
    const c = sim.s.colonies[0];
    const step = sim.d.antRate * (CREW_EVERY * DT);
    expect(step).toBeLessThan(1);
    c.acc = step;
    sim.colonyTarget[0] = tileAt(c.u, c.v);
    run(sim, 1);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([{ t: 'colonyMoved', index: 0 }]);
    // one look's worth from nothing, short of a sprinkle; and no tile to head for until it works
    expect(sim.s.colonies[0].acc).toBe(step);
    expect(sim.colonyTarget[0]).toBe(-1);
  });

  it('moves during an absence too, which then does not end for want of work while it has somewhere to go', () => {
    const plain = idleColony();
    run(plain, 7);
    expect(applyCommand(plain, { t: 'away', ticks: 5 * MIN })).toBe(false);
    expect(eventsOf(plain, 'away')[0]).toMatchObject({ end: 'idle', ticks: 0 });
    const sim = idleColony();
    run(sim, 7); // between marks, as an absence usually starts
    withPerk(sim, 'colonyMove');
    const want = bruteSpot(sim, 0);
    expect(applyCommand(sim, { t: 'away', ticks: 5 * MIN })).toBe(true);
    const away = eventsOf(sim, 'away')[0];
    expect(away).toMatchObject({ end: 'back', ticks: 5 * MIN });
    expect(away.removed[0]).toBeGreaterThan(0); // the ants' line of the receipt
    expect(standsAt(sim, 0, want)).toBe(true);
    assertConservation(sim);
  });
});

// --- the busbot that follows the player ----------------------------------------------

/** A game with every zone certified and `bots` busbots, all waiting. */
function botGame(bots = 1): Sim {
  const sim = newSim();
  own(sim, { 'crew.bots': 1, ...(bots > 1 ? { 'crew.fleet': bots - 1 } : {}), [CERT_ITEM]: 9 });
  syncBots(sim);
  expect(sim.s.bots.length).toBe(bots);
  return sim;
}

/** By looking at every block: the block with work nearest block `from` that no bot but `bot` has, or -1. */
function bruteBlock(sim: Sim, from: number, bot: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let b = 0; b < BLOCKS; b++) {
    if (!blockWorkable(sim, b) || sim.s.bots.some((x, o) => o !== bot && x.block === b)) continue;
    const d = surfDist(blockCenterU(from), blockCenterV(from), blockCenterU(b), blockCenterV(b));
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/** Finish every tile of block b. */
function finishBlock(sim: Sim, b: number): void {
  for (let t = 0; t < TILES; t++) if (blockOfTile(t) === b && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
  expect(blockWorkable(sim, b)).toBe(false);
}

describe('the busbot that follows the player (botFollow)', () => {
  it('without the perk, a bot with no block waits for the player', () => {
    const sim = botGame();
    run(sim, 10 * 60);
    expect(sim.s.bots[0].block).toBe(-1);
    expect(eventsOf(sim, 'assign')).toEqual([]);
    expect(crewHasWork(sim)).toBe(false);
  });

  it('with it, the first bot, waiting, takes the block the player is in at the next whole second, and sweeps it', () => {
    const sim = botGame();
    run(sim, 1);
    // off the crest of the donut, where the blocks either side of it are not alike
    standAt(sim, 0.06, 0.3);
    withPerk(sim, 'botFollow');
    const pb = playerBlock(sim);
    expect(pb).toBe(blockOfTile(tileAt(0.06, 0.3)));
    expect(pb).not.toBe(blockOfTile(tileAt(0.06, -0.3)));
    expect(blockWorkable(sim, pb)).toBe(true);
    expect(crewHasWork(sim)).toBe(true);
    run(sim, 60 - sim.s.tick);
    expect(sim.s.bots[0].block).toBe(-1);
    run(sim, 1);
    expect(sim.s.bots[0].block).toBe(pb);
    expect(eventsOf(sim, 'assign')).toEqual([{ t: 'assign', bot: 0, block: pb, planner: true }]);
    const before = sim.s.removedBy[SRC_BOTS];
    run(sim, MIN);
    expect(sim.s.removedBy[SRC_BOTS]).toBeGreaterThan(before);
    assertConservation(sim);
  });

  it('takes the nearest block to the player’s with work that no other bot has, when the player’s own is taken', () => {
    const sim = botGame(2);
    const pb = playerBlock(sim);
    expect(applyCommand(sim, { t: 'assign', bot: 1, block: pb })).toBe(true);
    withPerk(sim, 'botFollow');
    const want = bruteBlock(sim, pb, 0);
    expect(want).toBeGreaterThanOrEqual(0);
    expect(want).not.toBe(pb);
    run(sim, 1);
    expect(sim.s.bots.map((b) => b.block)).toEqual([want, pb]);
  });

  it('keeps its block while the player walks off, and when that is done comes to the block the player is in then', () => {
    const sim = botGame();
    withPerk(sim, 'botFollow');
    run(sim, 1);
    const first = sim.s.bots[0].block;
    expect(first).toBe(playerBlock(sim));
    standAt(sim, sim.s.p.u + 1, sim.s.p.v); // some 170 m round the ring
    const there = playerBlock(sim);
    expect(there).not.toBe(first);
    expect(blockWorkable(sim, there)).toBe(true);
    run(sim, 5 * 60);
    expect(sim.s.bots[0].block).toBe(first);
    finishBlock(sim, first);
    sim.ev.length = 0;
    run(sim, 60);
    expect(sim.s.bots[0].block).toBe(there);
    expect(eventsOf(sim, 'assign')).toEqual([{ t: 'assign', bot: 0, block: there, planner: true }]);
    expect(eventsOf(sim, 'botDone')).toEqual([]);
  });

  it('is the first bot only; with the route planner, the others plan from their own blocks', () => {
    const sim = botGame(3);
    withPerk(sim, 'botFollow');
    run(sim, 2 * 60);
    const pb = playerBlock(sim);
    expect(sim.s.bots.map((b) => b.block)).toEqual([pb, -1, -1]);
    own(sim, { 'crew.planner': 1 });
    // bot 1, given a block across the donut and done with it, plans from there
    const far = blockOfTile(tileAt(sim.s.p.u + Math.PI, sim.s.p.v));
    expect(blockWorkable(sim, far)).toBe(true);
    expect(applyCommand(sim, { t: 'assign', bot: 1, block: far })).toBe(true);
    finishBlock(sim, far);
    const want = bruteBlock(sim, far, 1);
    expect(want).not.toBe(bruteBlock(sim, pb, 1));
    run(sim, 60);
    expect(sim.s.bots.map((b) => b.block)).toEqual([pb, want, -1]);
  });

  it('works through an absence, from where the player stands', () => {
    const plain = botGame();
    run(plain, 7);
    expect(applyCommand(plain, { t: 'away', ticks: MIN })).toBe(false);
    expect(eventsOf(plain, 'away')[0]).toMatchObject({ end: 'idle', ticks: 0 });
    const sim = botGame();
    run(sim, 7);
    withPerk(sim, 'botFollow');
    const pb = playerBlock(sim);
    expect(applyCommand(sim, { t: 'away', ticks: MIN })).toBe(true);
    const away = eventsOf(sim, 'away')[0];
    expect(away).toMatchObject({ end: 'back', ticks: MIN });
    expect(away.removed[1]).toBeGreaterThan(0); // the bots' line of the receipt
    expect(sim.s.bots[0].block).toBe(pb);
  });

  it('keeps an absence going that starts while it drives off to unload from a block just finished', () => {
    const sim = botGame();
    withPerk(sim, 'botFollow');
    for (let n = 0; sim.s.bots[0].trip === 0 && n < 600; n++) run(sim, 6);
    expect(sim.s.bots[0].trip).toBeGreaterThan(1);
    const first = sim.s.bots[0].block;
    finishBlock(sim, first);
    expect(crewHasWork(sim)).toBe(true);
    expect(applyCommand(sim, { t: 'away', ticks: MIN })).toBe(true);
    expect(eventsOf(sim, 'away')[0]).toMatchObject({ end: 'back', ticks: MIN });
    expect(sim.s.bots[0].block).not.toBe(first);
  });

  it('put back, stops: the bot finishes its block, then waits', () => {
    const sim = botGame();
    withPerk(sim, 'botFollow');
    run(sim, 1);
    const pb = sim.s.bots[0].block;
    withPerk(sim, 'botFollow', false);
    finishBlock(sim, pb);
    sim.ev.length = 0;
    run(sim, 10 * 60);
    expect(sim.s.bots[0].block).toBe(pb);
    expect(sim.s.bots[0].k).toBe(BLOCK_CELLS);
    expect(eventsOf(sim, 'assign')).toEqual([]);
    expect(eventsOf(sim, 'botDone')).toEqual([{ t: 'botDone', bot: 0, block: pb }]);
  });
});

// --- the fork that feels popping candy -----------------------------------------------

let allCandy: number[] | null = null;
/** Every popping-candy cell of the house donut, found by looking at every cell. */
function candyCells(sim: Sim): number[] {
  if (allCandy) return allCandy;
  const out: number[] = [];
  for (let c = 0; c < CELLS; c++) if (isCandyCell(sim.world, c)) out.push(c);
  allCandy = out;
  return out;
}
const cellU = (cell: number): number => ((cell & GU_MASK) + 0.5) * DU;
const cellV = (cell: number): number => ROW_V[cell >>> GU_SHIFT];

/** By looking at every piece: the piece in place in a certified zone nearest the player, no farther than `range`; the lower cell of two as near. */
function bruteCandy(sim: Sim, range: number): { cell: number; d: number } {
  const p = sim.s.p;
  let cell = -1;
  let d = range;
  for (const c of candyCells(sim)) {
    if (!pieceInPlace(sim, c) || sim.s.zoneCert[sim.world.tileZone[tileOfCell(c)]] !== 1) continue;
    const e = surfDist(p.u, p.v, cellU(c), cellV(c));
    if (e < d || (e === d && (cell < 0 || c < cell))) {
      cell = c;
      d = e;
    }
  }
  return { cell, d };
}

/** A game with `certs` certificates, the fork in hand and no find left for it to feel. */
function forkGame(certs = 2): Sim {
  const sim = newSim();
  own(sim, { [CERT_ITEM]: certs, 'fork.unlock': 1 });
  for (let k = 0; k < FINDS.length; k++) sim.s.findMark[k] = MARK_PINNED;
  return sim;
}

/** Ticks with the fork held. */
function dowse(sim: Sim, ticks = 1): void {
  run(sim, ticks, { yaw: sim.s.p.yaw, buttons: BTN_FORK });
}

/** A piece of candy in zone 3, away from the edge of the frosting. */
function aPiece(sim: Sim): number {
  for (const c of candyCells(sim)) if (sim.world.tileZone[tileOfCell(c)] === 3 && Math.abs(cellV(c)) < 1) return c;
  throw new Error('no candy in zone 3');
}

describe('the fork that feels popping candy (forkCandy)', () => {
  it('without the perk, feels no candy however near', () => {
    const sim = forkGame();
    const c = aPiece(sim);
    standAt(sim, cellU(c) + 3 / ringAt(cellV(c)), cellV(c));
    dowse(sim);
    expect(sim.fork.out).toBe(true);
    expect([sim.fork.target, sim.fork.candy, sim.fork.heat]).toEqual([-1, -1, 0]);
  });

  it('with it, points at the nearest piece still in place in a certified zone, warmer the nearer, and never pins it; the fork still widens for want of finds', () => {
    const sim = forkGame();
    withPerk(sim, 'forkCandy');
    const c = aPiece(sim);
    standAt(sim, cellU(c) + 3 / ringAt(cellV(c)), cellV(c));
    const dry = sim.s.forkDry;
    sim.ev.length = 0;
    dowse(sim);
    const f = sim.fork;
    const want = bruteCandy(sim, f.range);
    expect(want.cell).toBeGreaterThanOrEqual(0);
    expect(want.d).toBeLessThanOrEqual(3);
    expect([f.target, f.candy, f.dist]).toEqual([-1, want.cell, want.d]);
    expect(f.heat).toBe(1 - want.d / f.range);
    expect([f.u, f.v]).toEqual([cellU(want.cell), cellV(want.cell)]);
    expect(sim.s.forkDry).toBe(dry + 1);
    expect(eventsOf(sim, 'findMarked')).toEqual([]);
    // that piece gone, the next nearest
    removeBits(sim, want.cell, 0xffff, SRC_ANTS);
    expect(pieceInPlace(sim, want.cell)).toBe(false);
    dowse(sim);
    const next = bruteCandy(sim, sim.fork.range);
    expect(next.cell).not.toBe(want.cell);
    expect([sim.fork.candy, sim.fork.dist]).toEqual([next.cell, next.d]);
  });

  it('stops at the border: candy in an uncertified zone is not felt', () => {
    const sim = forkGame(1); // zone 2 only; the candy starts in zone 3
    withPerk(sim, 'forkCandy');
    const c = aPiece(sim);
    standAt(sim, cellU(c), cellV(c));
    dowse(sim);
    expect(sim.fork.candy).toBe(-1);
    own(sim, { [CERT_ITEM]: 2 });
    dowse(sim);
    expect(sim.fork.candy).toBe(c); // standing on it
    expect(sim.fork.dist).toBe(0);
  });

  it('a find as near wins; a piece nearer than the find takes the needle, and the find within pinning reach is pinned all the same', () => {
    const sim = forkGame();
    withPerk(sim, 'forkCandy');
    let k = -1;
    let c = -1;
    for (let j = 0; j < FINDS.length && k < 0; j++) {
      if (FINDS[j].hair || sim.s.zoneCert[sim.world.finds[j].zone] !== 1) continue;
      for (const x of candyCells(sim)) {
        if (sim.s.zoneCert[sim.world.tileZone[tileOfCell(x)]] !== 1) continue;
        const e = surfDist(findU(sim, j), findV(sim, j), cellU(x), cellV(x));
        if (e > 0.5 && e < 5) {
          k = j;
          c = x;
          break;
        }
      }
    }
    expect(k).toBeGreaterThanOrEqual(0);
    sim.s.findMark[k] = MARK_NONE;
    standAt(sim, findU(sim, k), findV(sim, k));
    sim.ev.length = 0;
    dowse(sim);
    expect([sim.fork.target, sim.fork.candy, sim.fork.dist]).toEqual([k, -1, 0]);
    expect(sim.s.findMark[k]).toBe(MARK_PINNED);
    sim.s.findMark[k] = MARK_NONE;
    sim.s.forkDry = 1000;
    standAt(sim, cellU(c), cellV(c));
    sim.ev.length = 0;
    dowse(sim);
    expect([sim.fork.target, sim.fork.candy, sim.fork.dist]).toEqual([-1, c, 0]);
    expect(eventsOf(sim, 'findMarked')).toEqual([{ t: 'findMarked', find: k, why: 'pinned' }]);
    expect(sim.s.forkDry).toBe(0);
  });

  it('a find buried under a piece of candy, exactly as near, keeps the needle', () => {
    // the world generator may hide a find under a candy cell; a donut of our own makes one
    const w = generateWorld(HOUSE_SEED);
    let k = -1;
    for (let j = 0; j < FINDS.length && k < 0; j++) if (!FINDS[j].hair && w.finds[j].zone === 3) k = j;
    expect(k).toBeGreaterThanOrEqual(0);
    const cell = w.finds[k].cell;
    w.candy[cell >> 3] |= 1 << (cell & 7);
    const sim = attachSim(w, newGameState(w, 0));
    refreshDerived(sim);
    own(sim, { [CERT_ITEM]: 2, 'fork.unlock': 1 });
    for (let j = 0; j < FINDS.length; j++) sim.s.findMark[j] = j === k ? MARK_NONE : MARK_PINNED;
    withPerk(sim, 'forkCandy');
    expect(pieceInPlace(sim, cell)).toBe(true);
    standAt(sim, findU(sim, k), findV(sim, k));
    dowse(sim);
    expect([sim.fork.target, sim.fork.candy, sim.fork.dist]).toEqual([k, -1, 0]);
  });

  it('of two pieces exactly as near, points at the lower cell, whichever of them the search meets first', () => {
    const w0 = generateWorld(HOUSE_SEED);
    const at = (row: number, col: number): number => (row << GU_SHIFT) | col;
    const fits = (c: number): boolean => w0.orig[c] !== 0 && w0.tileZone[tileOfCell(c)] >= 1;
    const tileRow = (c: number): number => tileOfCell(c) >>> TU_SHIFT;
    /** On a donut whose only candy is cells a and b, the fork, held once at the centre of cell `on`. */
    const feel = (a: number, b: number, on: number): number => {
      const w = generateWorld(HOUSE_SEED);
      w.candy.fill(0);
      for (const c of [a, b]) w.candy[c >> 3] |= 1 << (c & 7);
      const sim = attachSim(w, newGameState(w, 0));
      refreshDerived(sim);
      own(sim, { [CERT_ITEM]: 9, 'fork.unlock': 1 });
      for (let k = 0; k < FINDS.length; k++) sim.s.findMark[k] = MARK_PINNED;
      withPerk(sim, 'forkCandy');
      for (const c of [a, b]) expect(pieceInPlace(sim, c) && sim.s.zoneCert[w.tileZone[tileOfCell(c)]] === 1).toBe(true);
      standAt(sim, cellU(on), cellV(on));
      dowse(sim);
      expect(sim.fork.target).toBe(-1);
      return sim.fork.candy;
    };
    const tie = (on: number, a: number, b: number): boolean => {
      const [u, v] = [cellU(on), cellV(on)];
      return surfDist(u, v, cellU(a), cellV(a)) === surfDist(u, v, cellU(b), cellV(b));
    };
    // one above the other, the player on the top cell row of a tile row: the upper piece lies in
    // the tile row above, which the search looks along before the player's own
    let above: number[] | null = null;
    for (let g = 1; g < GV - 1 && above === null; g++) {
      for (const col of [1603, 2603, 603, 3603]) {
        const [on, lo, hi] = [at(g, col), at(g - 1, col), at(g + 1, col)];
        if (tileRow(hi) === tileRow(on) + 1 && tileRow(lo) === tileRow(on) && fits(lo) && fits(hi) && tie(on, lo, hi)) {
          above = [on, lo, hi];
          break;
        }
      }
    }
    // side by side in one row: the search meets the lower first
    let beside: number[] | null = null;
    for (let col = 1600; col < GU - 1 && beside === null; col++) {
      const g = GV / 2 + 3;
      const [on, lo, hi] = [at(g, col), at(g, col - 1), at(g, col + 1)];
      if (fits(lo) && fits(hi) && tie(on, lo, hi)) beside = [on, lo, hi];
    }
    expect(above).not.toBeNull();
    expect(beside).not.toBeNull();
    for (const [on, lo, hi] of [above!, beside!]) expect(feel(lo, hi, on)).toBe(lo);
  });

  it('points where a look at every piece would, anywhere on the frosting, with some pieces gone', () => {
    const sim = forkGame(9);
    withPerk(sim, 'forkCandy');
    const all = candyCells(sim);
    for (let i = 0; i < all.length; i += 3) removeBits(sim, all[i], 0xffff, SRC_ANTS);
    let seed = 20261210;
    const rand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let felt = 0;
    for (let i = 0; i < 300; i++) {
      if (i % 2 === 0) {
        // anywhere, the seam of u and the edges of the frosting included
        const u = i < 20 ? TAU - 1e-4 * rand() : rand() * TAU;
        const v = i >= 20 && i < 40 ? (i % 4 === 0 ? 1 : -1) * (V_MAX - 0.01 * rand()) : (2 * rand() - 1) * V_MAX;
        standAt(sim, u, v);
      } else {
        // a few metres from some piece
        const x = all[Math.floor(rand() * all.length)];
        const a = rand() * TAU;
        const r = 8 * rand();
        standAt(sim, cellU(x) + (r * Math.cos(a)) / ringAt(cellV(x)), Math.max(-V_MAX, Math.min(V_MAX, cellV(x) + (r * Math.sin(a)) / R_TUBE)));
      }
      sim.s.forkDry = 20 * MIN; // the widest the fork gets
      dowse(sim);
      const want = bruteCandy(sim, sim.fork.range);
      expect([sim.fork.candy, sim.fork.dist], `spot ${i}`).toEqual(want.cell >= 0 ? [want.cell, want.d] : [-1, 0]);
      if (want.cell >= 0) felt++;
    }
    expect(felt).toBeGreaterThan(150);
  });
});

// --- saves ---------------------------------------------------------------------------

describe('the last perks in a save', () => {
  it('need nothing new: a game with all three at work saves, loads and plays on the same', () => {
    const w = worldFor();
    const sim = newSim();
    own(sim, { 'crew.ants': 1, 'crew.colonies': 1, 'crew.bots': 1, 'crew.fleet': 1, [CERT_ITEM]: 4, 'fork.unlock': 1 });
    syncBots(sim);
    expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
    // the first four zones finished and zone 2's party order filled, for the stars the three perks cost; the crew must go out to zone 5
    for (let t = 0; t < TILES; t++) if (w.tileZone[t] <= 4 && sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    const party = TICKETS.findIndex((t) => t.party === true && t.zone === 2);
    sim.s.ticketState[party] = TICKET_DONE;
    sim.s.ticketPaid[party] = TICKETS[party].stars;
    sim.s.deck = sim.s.deck.filter((k) => k !== party);
    sim.s.starsBy[2] += TICKETS[party].stars;
    run(sim, 1);
    const three = ['colonyMove', 'botFollow', 'forkCandy'];
    expect(Array.from(sim.s.starsBy).reduce((a, x) => a + x, 0)).toBeGreaterThanOrEqual(three.reduce((n, id) => n + perkPrice(id), 0));
    for (const id of three) withPerk(sim, id);
    sim.ev.length = 0;
    run(sim, 30 * 60 + 17, { buttons: BTN_FORK });
    expect(eventsOf(sim, 'colonyMoved')).toHaveLength(1);
    expect(sim.s.bots[0].block).toBeGreaterThanOrEqual(0);
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(w, sim.s, r));
    const header = JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader;
    const back = attachSim(w, restoreState(w, header, regions, sim.s.tileDone.slice()));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    for (const x of [sim, back]) run(x, 5 * MIN, { buttons: BTN_FORK });
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect([back.fork.target, back.fork.candy, back.fork.dist]).toEqual([sim.fork.target, sim.fork.candy, sim.fork.dist]);
  });
});
