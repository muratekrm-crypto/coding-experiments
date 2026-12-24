// Order tickets (M4, D132, D162): a fixed deck dealt by progress from the
// top, one slot early and up to three later; each pays its stars and a tip
// fixed when it prints (seconds of the income of the ten minutes before);
// never expires; swapped once a minute (to the bottom of the deck); replaced at
// no cost when what it asks for has run out (back into the deck, next in
// line); dealt again, once what its row asks is gone for good, for something
// of its kind that there is, as a plain order (D202), so that every ticket can
// be filled; counts the player's own work only. The first four are the
// tutorial: pluck ten, pour them, buy something, finish a tile.

import { describe, expect, it } from 'vitest';
import { passProp } from '../../src/content/pass.ts';
import { PERKS, perkIndex } from '../../src/content/perks.ts';
import { CATALOG } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { READ_SECS, RETURN_LAST, RETURN_STEP, TICKETS } from '../../src/content/tickets.ts';
import { TOOLS } from '../../src/content/tools.ts';
import { t, ticketNoteKey, toppingNameKey, variantNameKey, zoneNameKey } from '../../src/i18n/index.ts';
import { ticketsDone } from '../../src/sim/achieve.ts';
import { ticketText } from '../../src/ui/ticketdata.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { HOUSE_SEED, ZONES } from '../../src/content/zones.ts';
import { EYE_HEIGHT, GU_MASK, GU_SHIFT, GV, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, aimAngles, slotHash, slotRoll, surfDist, tileOfCell, variantOfRoll } from '../../src/sim/geom.ts';
import { sweepTile, tileOriginCell } from '../../src/sim/removal.ts';
import {
  BTN_POUR,
  FIND_TAKEN,
  REGIONS,
  SRC_ANTS,
  SRC_BRUSH,
  SRC_POSTS,
  SRC_SCRAPER,
  SRC_TWEEZERS,
  STATE_SCHEMA,
  TICKET_DONE,
  TICKET_GONE,
  TICKET_OPEN,
  TICKET_VARIANT,
  applyCommand,
  attachSim,
  candySlot,
  chainParts,
  chainPossible,
  deckDone,
  encodeRegion,
  generateWorld,
  hashState,
  retargeted,
  ticketStars,
  isCandyCell,
  makeHeader,
  migrateHeader,
  unreadable,
  neutralInput,
  newGameState,
  nextInDeck,
  nextPrice,
  pieceInPlace,
  recentIncome,
  refreshDerived,
  removeBits,
  restoreState,
  step,
  swapRefusal,
  swapWait,
  ticketProgress,
  ticketSlots,
  ticketToCome,
  zoneColours,
  type InputFrame,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { ROW_VARIANT, ROW_ZONE } from '../../src/sim/tickets.ts';
import { aimAtNearest, assertConservation, assertHealthy, before9, eventsOf, newSim, own, run, worldFor } from './helpers.ts';

const T = (id: string): number => {
  const k = TICKETS.findIndex((t) => t.id === id);
  if (k < 0) throw new Error('no ticket ' + id);
  return k;
};
const TUTORIAL = TICKETS.flatMap((t, k) => (t.tutorial ? [k] : []));
const railIds = (sim: Sim): string[] => sim.s.rail.map((t) => TICKETS[t.k].id);
const removed = (sim: Sim): number => TOTAL_SPRINKLES - sim.s.remaining;
/** What ticket k's row asks for, as a rail ticket holds it. */
const asRow = (k: number): { count: number; zone: number; variant: number } => ({ count: TICKETS[k].count, zone: ROW_ZONE[k], variant: ROW_VARIANT[k] });

/** As if the tutorial had been done: its tickets spiked (their stars paid), the rail empty. */
function pastTutorial(sim: Sim): void {
  const s = sim.s;
  for (const k of TUTORIAL) {
    s.ticketState[k] = TICKET_DONE;
    s.ticketPaid[k] = TICKETS[k].stars;
    s.starsBy[2] += TICKETS[k].stars;
  }
  s.deck = s.deck.filter((k) => !TICKETS[k].tutorial);
  s.rail = [];
  sim.watchStale = true;
}

/** Put these tickets first in the deck, in this order. */
function dealFirst(sim: Sim, ...ids: string[]): void {
  const ks = ids.map(T);
  sim.s.deck = [...ks, ...sim.s.deck.filter((k) => !ks.includes(k))];
}

/** As if every ticket in the deck but these had been dealt and done: the deck cut down to them, in its order. */
function onlyInDeck(sim: Sim, ...ids: string[]): void {
  const keep = new Set(ids.map(T));
  for (const k of sim.s.deck) if (!keep.has(k)) sim.s.ticketState[k] = TICKET_DONE;
  sim.s.deck = sim.s.deck.filter((k) => keep.has(k));
}

/** Step through the next once-a-second ticket check (it runs in the step of a tick that is a multiple of 60). */
function throughCheck(sim: Sim, inp?: Partial<InputFrame>): void {
  do run(sim, 1, inp);
  while (sim.s.tick % 60 !== 1);
}

/** The cells of zone `z`, tile by tile: nearest the Pass first, or farthest first. */
function* zoneCells(sim: Sim, z: number, far = false): Generator<number> {
  const w = sim.world;
  const n = w.zoneTileCount[z];
  for (let k = 0; k < n; k++) {
    const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[z] + (far ? n - 1 - k : k)]);
    for (let q = 0; q < 64; q++) yield c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
  }
}

/**
 * Remove whole cells as `src`, zone by zone from `zones` (farthest tiles from
 * the Pass first, so that the tweezers still find work beside it), until `n`
 * sprinkles have gone in all.
 */
function removeUntil(sim: Sim, n: number, src: number, zones: number[] = [1]): void {
  for (const z of zones) {
    for (const cell of zoneCells(sim, z, true)) {
      if (removed(sim) >= n) return;
      if (sim.s.rem[cell] !== 0) removeBits(sim, cell, 0xffff, src);
    }
  }
  expect(removed(sim)).toBeGreaterThanOrEqual(n);
}

/**
 * The crew take zone `z` down to exactly `n` sprinkles, one at a time,
 * farthest tiles first (no Clean Sweep meanwhile, so that no tile goes early).
 */
function leaveInZone(sim: Sim, z: number, n: number): void {
  sim.sweepAt.fill(0);
  try {
    for (const cell of zoneCells(sim, z, true)) {
      let m = sim.s.rem[cell];
      if (cell === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
      while (m !== 0 && sim.s.zoneRem[z] > n) {
        const b = 31 - Math.clz32(m & -m);
        m &= m - 1;
        removeBits(sim, cell, 1 << b, SRC_ANTS);
      }
      if (sim.s.zoneRem[z] <= n) break;
    }
  } finally {
    refreshDerived(sim);
  }
  expect(sim.s.zoneRem[z]).toBe(n);
}

const nVariants = (z: number): number => TOPPINGS[ZONES[z - 1].topping].variants.length;
const variantOf = (cell: number, b: number, z: number): number => variantOfRoll(slotRoll(slotHash(cell, b)), nVariants(z));

/** Remove, as `src`, the sprinkles of colour `v` in zone `z`, at most `max` of them (whatever a sweep takes besides). */
function removeColour(sim: Sim, z: number, v: number, src: number, max = Infinity): number {
  let n = 0;
  for (const cell of zoneCells(sim, z)) {
    let m = sim.s.rem[cell];
    if (cell === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
    while (m !== 0 && n < max) {
      const b = 31 - Math.clz32(m & -m);
      m &= m - 1;
      if (variantOf(cell, b, z) === v) n += removeBits(sim, cell, 1 << b, src);
    }
    if (n >= max) break;
  }
  return n;
}

/** Zone z's colours, counted from scratch from the mask. */
function recount(sim: Sim, z: number): number[] {
  const out = new Array<number>(nVariants(z)).fill(0);
  for (const cell of zoneCells(sim, z)) {
    let m = sim.s.rem[cell];
    if (cell === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
    while (m !== 0) {
      const b = 31 - Math.clz32(m & -m);
      m &= m - 1;
      out[variantOf(cell, b, z)]++;
    }
  }
  return out;
}

/** Pluck `n` sprinkles with the tweezers beside the Pass (into a pouch made big enough; nothing is poured). */
function pluck(sim: Sim, n: number): void {
  const want = sim.s.plucked + n;
  sim.d.pouchCap = Math.max(sim.d.pouchCap, sim.s.pouchN + n);
  for (let i = 0; i < 60 * 120 && sim.s.plucked < want; i++) {
    const inp = aimAtNearest(sim, i * 0.05) ?? neutralInput(sim.s.p.yaw);
    inp.buttons &= ~BTN_POUR;
    if (sim.s.plucked + 1 > want) break;
    step(sim, inp);
  }
  expect(sim.s.plucked).toBe(want);
}

/**
 * Pluck and pour until `item`'s next level is affordable. The first plucks pay
 * about a cent each, and a tip printed in the first minutes is seconds of the
 * income averaged over ten minutes, so it does not buy anything on its own.
 */
function earnFor(sim: Sim, item: string): void {
  const price = nextPrice(sim, CATALOG.findIndex((i) => i.id === item));
  for (let i = 0; i < 40 && sim.s.money < price; i++) {
    pluck(sim, 5);
    pourAll(sim);
  }
  expect(sim.s.money).toBeGreaterThanOrEqual(price);
}

/** Walk to the chute and pour the pouch. */
function pourAll(sim: Sim): void {
  const s = sim.s;
  const chute = passProp('chute');
  const out = [0, 0];
  for (let i = 0; i < 60 * 20 && s.pouchN > 0; i++) {
    aimAngles(s.p.u, s.p.v, EYE_HEIGHT, chute.x / R_MAJOR, chute.y / R_TUBE, out);
    const far = surfDist(s.p.u, s.p.v, chute.x / R_MAJOR, chute.y / R_TUBE) > 1.0;
    step(sim, { mf: far ? 1 : 0, ms: 0, yaw: out[0], aimYaw: out[0], aimPitch: -0.5, buttons: BTN_POUR });
  }
  expect(s.pouchN).toBe(0);
}

/** A tile of zone `z` with work left, finished by `src` (its sprinkles removed one cell at a time until Clean Sweep takes it). */
function finishTile(sim: Sim, z: number, src: number, skip = 0): number {
  const w = sim.world;
  for (let k = 0; k < w.zoneTileCount[z]; k++) {
    const tile = w.tilesByZone[w.zoneTileOffset[z] + k];
    if (sim.s.tileDone[tile] !== 0 || skip-- > 0) continue;
    const c0 = tileOriginCell(tile);
    for (let q = 0; q < 64 && sim.s.tileDone[tile] === 0; q++) removeBits(sim, c0 + ((q >> 3) << GU_SHIFT) + (q & 7), 0xffff, src);
    expect(sim.s.tileDone[tile]).toBe(1);
    return tile;
  }
  throw new Error(`no tile left in zone ${z}`);
}

/** Candy cells of a zone, in tile order. */
function candyCells(sim: Sim, z: number): number[] {
  const out: number[] = [];
  for (const cell of zoneCells(sim, z)) if (isCandyCell(sim.world, cell)) out.push(cell);
  return out;
}

/** The chains the player could set off now, each as the cells of its pieces, by brute force (the same neighbourhood as the fuse). */
function chains(sim: Sim): number[][] {
  const w = sim.world;
  const reach = 1 + Math.max(0, Math.round(sim.d.candyGap));
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let z = 1; z <= ZONES.length; z++) {
    if (sim.s.zoneCert[z] !== 1) continue;
    for (const start of candyCells(sim, z)) {
      if (seen.has(start) || !pieceInPlace(sim, start)) continue;
      seen.add(start);
      const todo = [start];
      const cells: number[] = [];
      while (todo.length) {
        const c = todo.pop()!;
        cells.push(c);
        for (let dj = -reach; dj <= reach; dj++) {
          const j = (c >>> GU_SHIFT) + dj;
          if (j < 0 || j >= GV) continue;
          for (let di = -reach; di <= reach; di++) {
            const nb = (j << GU_SHIFT) | (((c & GU_MASK) + di) & GU_MASK);
            if (seen.has(nb) || !isCandyCell(w, nb) || !pieceInPlace(sim, nb) || sim.s.zoneCert[w.tileZone[tileOfCell(nb)]] !== 1) continue;
            seen.add(nb);
            todo.push(nb);
          }
        }
      }
      out.push(cells);
    }
  }
  return out;
}

/** The largest chain the player could set off now. */
const largestChain = (sim: Sim): number => chains(sim).reduce((m, c) => Math.max(m, c.length), 0);

/**
 * The first chain ticket's point, reached with zones 1 to 4 certified: zones 1
 * and 2 (no candy) and the far side of zone 4 go, quietly (the crew light no
 * fuse); zone 3 and its veins are untouched, and `ids` come first in the deck.
 */
function toChainTicket(sim: Sim, ...ids: string[]): void {
  own(sim, { 'paper.cert': 3 });
  pastTutorial(sim);
  dealFirst(sim, ...ids);
  removeUntil(sim, TICKETS[T('chain30')].at, SRC_ANTS, [1, 2, 4]);
  expect(sim.s.zoneRem[3]).toBe(sim.world.zoneStart[3]);
}

/** Step until no chain is burning. */
function burn(sim: Sim): void {
  for (let i = 0; i < 60 * 60 && (sim.s.chains.length > 0 || sim.s.pops.length > 0); i++) run(sim, 1);
  expect(sim.s.chains.length).toBe(0);
}

describe('order tickets: the tutorial', () => {
  it('opens with pluck ten, pour them, buy something, finish a tile: one at a time, each paying a star and a tip fixed at print', () => {
    const sim = newSim();
    run(sim, 1);
    expect(railIds(sim)).toEqual(['tut.pluck']);
    // printed as the shift opens, before anyone has earned anything: the tip is nothing
    expect(eventsOf(sim, 'ticketPrinted')).toEqual([{ t: 'ticketPrinted', ticket: T('tut.pluck'), slot: 0, tip: 0 }]);
    pluck(sim, 9);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(9);
    sim.ev.length = 0;
    pluck(sim, 1);
    expect(railIds(sim)).toEqual([]);
    expect(eventsOf(sim, 'ticketDone')).toEqual([{ t: 'ticketDone', ticket: T('tut.pluck'), slot: 0, stars: 1, mc: 0 }]);
    expect(sim.s.starsBy[2]).toBe(1);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tut.pour']);
    const pourTip = sim.s.rail[0].tip;
    expect(pourTip).toBeGreaterThan(0); // the plucks were income
    const money0 = sim.s.money;
    pourAll(sim);
    expect(sim.s.ticketState[T('tut.pour')]).toBe(TICKET_DONE);
    expect(sim.s.tipsMc).toBe(pourTip);
    expect(sim.s.money).toBeGreaterThanOrEqual(money0 + pourTip);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tut.buy']);
    const buyTip = sim.s.rail[0].tip;
    earnFor(sim, 'tweezers.speed');
    expect(sim.s.rail[0].tip).toBe(buyTip); // fixed at print, whatever comes in after
    expect(applyCommand(sim, { t: 'buy', item: 'tweezers.speed' })).toBe(true);
    run(sim, 1);
    expect(sim.s.ticketState[T('tut.buy')]).toBe(TICKET_DONE);
    expect(sim.s.tipsMc).toBe(pourTip + buyTip);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tut.tile']);
    finishTile(sim, 1, SRC_TWEEZERS);
    run(sim, 1);
    expect(sim.s.ticketState[T('tut.tile')]).toBe(TICKET_DONE);
    expect(sim.s.starsBy[2]).toBe(4);
    // nothing more until the counter reaches the deck's first ticket; then it prints
    throughCheck(sim);
    expect(removed(sim)).toBeLessThan(TICKETS[T('hand50')].at);
    expect(railIds(sim)).toEqual([]);
    removeUntil(sim, TICKETS[T('hand50')].at, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('comes one ticket at a time even with a second slot, never swaps, and never runs out of time', () => {
    const sim = newSim();
    sim.s.perks[perkIndex('thirdHand')] = 1;
    refreshDerived(sim);
    expect(ticketSlots(sim)).toBe(2);
    run(sim, 60 * 60 * 10); // ten idle minutes
    expect(railIds(sim)).toEqual(['tut.pluck']);
    expect(swapRefusal(sim, 0)).toBe('locked');
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(false);
    expect(eventsOf(sim, 'refused').at(-1)).toEqual({ t: 'refused', why: 'locked' });
  });
});

describe('order tickets: dealing', () => {
  it('deals by progress, not by the clock: one slot early, two from 200,000 removed, three from 3,000,000, one more with the perk', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    pastTutorial(sim);
    run(sim, 60 * 60 * 5);
    expect(railIds(sim)).toEqual([]); // five minutes of nothing earn nothing
    removeUntil(sim, 1000, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    removeUntil(sim, 199_000, SRC_ANTS, [3, 2]);
    throughCheck(sim);
    expect(sim.s.rail.length).toBe(1);
    removeUntil(sim, 200_000, SRC_ANTS, [3, 2]);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'red200']);
    // the slot table itself, read at its boundaries
    const keep = sim.s.remaining;
    for (const [at, n] of [
      [199_999, 1],
      [200_000, 2],
      [2_999_999, 2],
      [3_000_000, 3],
      [TOTAL_SPRINKLES, 3],
    ]) {
      sim.s.remaining = TOTAL_SPRINKLES - at;
      expect(ticketSlots(sim), `at ${at}`).toBe(n);
      sim.s.perks[perkIndex('thirdHand')] = 1;
      refreshDerived(sim);
      expect(ticketSlots(sim), `at ${at} with the perk`).toBe(n + 1);
      sim.s.perks[perkIndex('thirdHand')] = 0;
      refreshDerived(sim);
    }
    sim.s.remaining = keep;
  });

  it('keeps a ticket the perk made room for when the perk goes back, but deals no more into that room', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 1 });
    pastTutorial(sim);
    sim.s.perks[perkIndex('thirdHand')] = 1;
    refreshDerived(sim);
    removeUntil(sim, 5000, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'red200']);
    sim.s.perks[perkIndex('thirdHand')] = 0;
    refreshDerived(sim);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'red200']);
    pluck(sim, 50); // hand50 is done; one slot, one ticket: nothing new
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['red200']);
  });

  it('waits for what a ticket needs: a find ticket only once the fork has its needle, passed over meanwhile', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 6, 'fork.unlock': 1 });
    pastTutorial(sim);
    dealFirst(sim, 'find3', 'hand50', 'tiles4', 'hand100', 'tiles8');
    removeUntil(sim, TICKETS[T('find3')].at, SRC_ANTS, [5, 6, 7]);
    throughCheck(sim);
    // its point has come but not its needle: it stays at the head of the deck while the next ones are dealt
    expect(railIds(sim)).toEqual(['hand50', 'tiles4', 'hand100']);
    expect(sim.s.deck[0]).toBe(T('find3'));
    own(sim, { 'fork.needle': 1 });
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'tiles4', 'hand100']); // the rail is full
    pluck(sim, 50);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tiles4', 'hand100', 'find3']);
  });
});

describe('order tickets: the reward', () => {
  it("prints a tip of its seconds of the last ten minutes' income, times the tip multiplier: fixed then, never expiring, paid on completion", () => {
    const sim = newSim();
    pastTutorial(sim);
    pluck(sim, 40); // some income
    run(sim, 120 * 60); // then two quiet minutes, so that the last minute's income is not the last ten minutes'
    removeUntil(sim, TICKETS[T('hand50')].at, SRC_ANTS); // the crew's removal: only the Clean Sweeps it sets off are paid
    sim.d.tipMult = 1.5;
    run(sim, (60 - (sim.s.tick % 60)) % 60); // to the tick of the next check
    expect(sim.s.tick % 60).toBe(0);
    const want = Math.floor(TICKETS[T('hand50')].tipSecs * recentIncome(sim, 600) * 1.5);
    expect(want).toBeGreaterThan(0);
    expect(Math.floor(TICKETS[T('hand50')].tipSecs * recentIncome(sim, 60) * 1.5)).not.toBe(want);
    run(sim, 1);
    expect(eventsOf(sim, 'ticketPrinted').at(-1)).toEqual({ t: 'ticketPrinted', ticket: T('hand50'), slot: 0, tip: want });
    // half an hour later it is still there, tip and all: tickets never expire
    run(sim, 60 * 60 * 30);
    expect(railIds(sim)).toEqual(['hand50']);
    expect(sim.s.rail[0].tip).toBe(want);
    // fixed at print: more income later does not change it
    pluck(sim, 49);
    expect(sim.s.rail[0].tip).toBe(want);
    const stars = sim.s.starsBy[2];
    const tips = sim.s.tipsMc;
    const earned = sim.s.earned;
    sim.ev.length = 0;
    pluck(sim, 1);
    expect(eventsOf(sim, 'ticketDone')).toEqual([{ t: 'ticketDone', ticket: T('hand50'), slot: 0, stars: 1, mc: want }]);
    expect(sim.s.starsBy[2]).toBe(stars + 1);
    expect(sim.s.tipsMc).toBe(tips + want);
    expect(sim.s.earned).toBe(earned + want);
  });
});

describe('order tickets: the player’s own work', () => {
  it('a hand ticket counts the tweezers’ plucks: not a sweep, not the crew, not another tool', () => {
    const sim = newSim();
    own(sim, { 'brush.unlock': 1 });
    pastTutorial(sim);
    removeUntil(sim, 1000, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    removeUntil(sim, 3000, SRC_ANTS);
    removeUntil(sim, 3500, SRC_BRUSH);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(0);
    pluck(sim, 20);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(20);
    // a tile the tweezers finish off: their removal, but what the sweep takes was not plucked
    const by = sim.s.removedBy[SRC_TWEEZERS];
    finishTile(sim, 1, SRC_TWEEZERS);
    expect(sim.s.removedBy[SRC_TWEEZERS]).toBeGreaterThan(by);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(20);
  });

  it('a colour ticket counts its colour as the player removes it, by any tool, and not what the crew take', () => {
    const sim = newSim();
    own(sim, { 'brush.unlock': 1 });
    pastTutorial(sim);
    dealFirst(sim, 'red200');
    removeUntil(sim, TICKETS[T('red200')].at, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['red200']);
    const red = TICKET_VARIANT[T('red200')];
    expect(TOPPINGS[ZONES[0].topping].variants[red].key).toBe('red');
    const t = sim.s.rail[0];
    expect(removeColour(sim, 1, red, SRC_ANTS, 30)).toBe(30);
    expect(t.got).toBe(0);
    expect(removeColour(sim, 1, (red + 1) % nVariants(1), SRC_BRUSH, 30)).toBe(30);
    expect(t.got).toBe(0);
    const before = zoneColours(sim, 1)[red];
    expect(removeColour(sim, 1, red, SRC_BRUSH, 25)).toBe(25);
    expect(removeColour(sim, 1, red, SRC_TWEEZERS, 15)).toBe(15);
    // every red the player took, sweeps they set off included
    expect(t.got).toBe(before - zoneColours(sim, 1)[red]);
    expect(t.got).toBeGreaterThanOrEqual(40);
  });

  it("a tiles ticket counts tiles the player's tools finish, not the crew's", () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 1 });
    pastTutorial(sim);
    dealFirst(sim, 'tiles4');
    removeUntil(sim, TICKETS[T('tiles4')].at, SRC_ANTS, [1, 2]);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tiles4']);
    finishTile(sim, 2, SRC_ANTS);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(0);
    finishTile(sim, 2, SRC_BRUSH);
    finishTile(sim, 2, SRC_TWEEZERS);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(2);
    expect(sim.s.tilesMine).toBeLessThan(sim.s.tilesDone);
  });

  it('a tool ticket waits for its tool, then counts that tool’s removal only', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 3 });
    pastTutorial(sim);
    dealFirst(sim, 'scraper20k');
    removeUntil(sim, TICKETS[T('scraper20k')].at, SRC_ANTS, [1, 2, 3]);
    throughCheck(sim);
    // no scraper yet: the ticket waits at the head of the deck while the next ones are dealt
    expect(sim.s.rail.length).toBe(2); // 200,000 removed opens a second slot
    expect(railIds(sim)).not.toContain('scraper20k');
    expect(sim.s.deck[0]).toBe(T('scraper20k'));
    own(sim, { 'scraper.unlock': 1 });
    applyCommand(sim, { t: 'swapTicket', slot: 0 }); // the first swap is free
    expect(railIds(sim)[0]).toBe('scraper20k');
    removeUntil(sim, removed(sim) + 5000, SRC_BRUSH, [4]);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(0);
    const before = sim.s.removedBy[SRC_SCRAPER];
    removeUntil(sim, removed(sim) + 5000, SRC_SCRAPER, [4]);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(sim.s.removedBy[SRC_SCRAPER] - before);
  });
});

describe('order tickets: colours counted exactly', () => {
  it('keeps every zone’s colour count equal to a recount from the mask, whoever removes what', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'brush.unlock': 1 });
    for (const z of [1, 2, 3]) expect(Array.from(zoneColours(sim, z)), `zone ${z} at the start`).toEqual(recount(sim, z));
    removeUntil(sim, 20_000, SRC_ANTS);
    removeColour(sim, 2, 0, SRC_BRUSH, 3000);
    finishTile(sim, 2, SRC_TWEEZERS);
    finishTile(sim, 3, SRC_ANTS);
    removeColour(sim, 3, 2, SRC_POSTS, 500);
    for (const z of [1, 2, 3]) expect(Array.from(zoneColours(sim, z)), `zone ${z}`).toEqual(recount(sim, z));
    // a zone counted for the first time after work has begun is counted as it is
    const late = newSim();
    own(late, { 'paper.cert': 2 });
    removeUntil(late, 40_000, SRC_ANTS, [1, 2]);
    expect(Array.from(zoneColours(late, 2))).toEqual(recount(late, 2));
  });

  it('counts every zone ahead, a few tiles a tick, within the first minute and a half, and stays exact while sprinkles go from tiles counted and not counted yet', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 9, 'brush.unlock': 1 });
    const whole = (): number => ZONES.filter((_, k) => sim.colourTo[k + 1] === sim.world.zoneTileCount[k + 1]).length;
    /** The zone the count has got to, a good way in: some of its tiles counted, some not. */
    const under = (): number => ZONES.findIndex((_, k) => sim.colourTo[k + 1] > 400 && sim.colourTo[k + 1] < sim.world.zoneTileCount[k + 1] - 400) + 1;
    let halves = 0;
    for (let i = 0; i < 90 * 60 && whole() < ZONES.length; i++) {
      step(sim, neutralInput());
      const z = under();
      if (i % 300 !== 0 || z === 0) continue;
      // two tiles go, one counted and one not, and a hundred more of a colour wherever they lie
      halves++;
      const at = sim.world.zoneTileOffset[z] + sim.colourTo[z];
      for (const k of [at - 1 - (halves % 7), at + (halves % 7)]) sweepTile(sim, sim.world.tilesByZone[k], halves % 2 === 0 ? SRC_ANTS : SRC_BRUSH);
      removeColour(sim, z, 0, SRC_POSTS, 100);
      if (halves === 3) expect(Array.from(zoneColours(sim, z)), `zone ${z}, asked about half way`).toEqual(recount(sim, z));
    }
    expect(halves).toBeGreaterThan(5);
    expect(whole(), 'zones counted').toBe(ZONES.length);
    for (let z = 1; z <= ZONES.length; z++) expect(Array.from(sim.colours[z]!), `zone ${z}`).toEqual(recount(sim, z));
  });
});

describe('order tickets: running out', () => {
  it('replaces a colour ticket whose colour has run out, at no cost, with the next in the deck, in its slot; it comes back for a colour there is, for one star', () => {
    const sim = newSim();
    pastTutorial(sim);
    dealFirst(sim, 'red200', 'hand50');
    removeUntil(sim, TICKETS[T('red200')].at, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['red200']);
    const red = TICKET_VARIANT[T('red200')];
    expect(removeColour(sim, 1, red, SRC_TWEEZERS, 60)).toBe(60);
    expect(sim.s.rail[0].got).toBe(60);
    // the crew take the rest of the reds but exactly the 140 still wanted: it can still be done
    removeColour(sim, 1, red, SRC_ANTS, zoneColours(sim, 1)[red] - 140);
    expect(zoneColours(sim, 1)[red]).toBe(140);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['red200']);
    // one more: it cannot
    expect(removeColour(sim, 1, red, SRC_ANTS, 1)).toBe(1);
    const money = sim.s.money;
    const stars = sim.s.starsBy[2];
    sim.ev.length = 0;
    throughCheck(sim);
    // its red can never come back to zone 1, but there are other colours: it goes back in the deck, not down for good
    expect(eventsOf(sim, 'ticketBack')).toEqual([{ t: 'ticketBack', ticket: T('red200'), slot: 0 }]);
    expect(eventsOf(sim, 'ticketGone')).toEqual([]);
    expect(sim.s.ticketState[T('red200')]).toBe(TICKET_OPEN);
    expect(railIds(sim)).toEqual(['hand50']);
    expect(sim.s.money).toBe(money);
    expect(sim.s.starsBy[2]).toBe(stars);
    expect(sim.s.deck[0]).toBe(T('red200'));
    // hand50 is filled: red200 prints again, for zone 1's commonest colour, two hundred of them, as a plain order
    pluck(sim, 50);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['red200']);
    const rt = sim.s.rail[0];
    const c = zoneColours(sim, 1);
    const most = c.indexOf(Math.max(...c));
    expect(most).not.toBe(red);
    expect(rt).toMatchObject({ count: 200, zone: 1, variant: most, got: 0 });
    expect(retargeted(rt)).toBe(true);
    expect(ticketStars(rt)).toBe(1);
    // the player's removal of that colour fills it; its one star is paid and kept on the ticket
    const before = sim.s.starsBy[2];
    expect(removeColour(sim, 1, most, SRC_TWEEZERS, 200)).toBe(200);
    run(sim, 1);
    expect(sim.s.ticketState[T('red200')]).toBe(TICKET_DONE);
    expect(sim.s.starsBy[2]).toBe(before + 1);
    expect(sim.s.ticketPaid[T('red200')]).toBe(1);
  });

  it('never deals a colour ticket that asks for more than is left: one whose colour is gone asks for one there is', () => {
    const sim = newSim();
    pastTutorial(sim);
    dealFirst(sim, 'red200', 'hand50');
    const red = TICKET_VARIANT[T('red200')];
    removeColour(sim, 1, red, SRC_ANTS, zoneColours(sim, 1)[red] - 199);
    removeUntil(sim, TICKETS[T('red200')].at, SRC_ANTS);
    throughCheck(sim);
    expect(zoneColours(sim, 1)[red]).toBeLessThan(200);
    expect(railIds(sim)).toEqual(['red200']);
    const rt = sim.s.rail[0];
    expect(rt.zone).toBe(1);
    expect(rt.variant).not.toBe(red);
    expect(zoneColours(sim, 1)[rt.variant]).toBeGreaterThanOrEqual(rt.count);
    expect(rt.count).toBe(200);
  });

  it('waits to print a colour order for something else while a zone not yet certified has enough of a colour, and asks for half the most there is when none has', () => {
    const sim = newSim();
    pastTutorial(sim);
    onlyInDeck(sim, 'red200');
    // zone 1 is left with 300 sprinkles, no colour 200 strong: zone 2, not yet certified, has plenty
    leaveInZone(sim, 1, 300);
    throughCheck(sim);
    expect(removed(sim)).toBeGreaterThan(TICKETS[T('red200')].at);
    expect(Math.max(...zoneColours(sim, 1))).toBeLessThan(200);
    expect(railIds(sim)).toEqual([]);
    expect(nextInDeck(sim)).toBe(-1);
    // zone 2 is certified: the order is printed there, for its commonest colour, two hundred
    own(sim, { 'paper.cert': 1 });
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['red200']);
    const c2 = zoneColours(sim, 2);
    expect(sim.s.rail[0]).toMatchObject({ count: 200, zone: 2, variant: c2.indexOf(Math.max(...c2)) });
    // with no colour two hundred strong left anywhere on the donut, it asks for half the most of one colour in a certified zone
    const other = newSim();
    pastTutorial(other);
    onlyInDeck(other, 'red200');
    own(other, { 'paper.cert': ZONES.length - 1 });
    for (let z = 2; z <= ZONES.length; z++) for (const cell of zoneCells(other, z)) if (other.s.rem[cell] !== 0) removeBits(other, cell, 0xffff, SRC_ANTS);
    leaveInZone(other, 1, 300);
    throughCheck(other);
    const c1 = zoneColours(other, 1);
    const most = Math.max(...c1);
    expect(most).toBeLessThan(200);
    expect(railIds(other)).toEqual(['red200']);
    expect(other.s.rail[0]).toMatchObject({ count: Math.floor(most / 2), zone: 1, variant: c1.indexOf(most) });
  });

  it('puts a chain ticket back in the deck once no chain that big is left in the certified zones, whatever smaller chains went off, and deals it again when a zone opens one', () => {
    const sim = newSim();
    toChainTicket(sim, 'chain30', 'hand50', 'tiles4');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    // the player sets off a chain short of thirty: the ticket keeps its size and still wants one of thirty
    const all = chains(sim);
    const short = all.filter((c) => c.length >= 15 && c.length < 30).sort((a, b) => b.length - a.length);
    expect(short.length).toBeGreaterThanOrEqual(2);
    const k = short[0].length;
    removeBits(sim, short[0][0], 1 << candySlot(sim.world, short[0][0]), SRC_TWEEZERS);
    burn(sim);
    expect(sim.s.rail[0].got).toBe(k);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    // the crew quietly take every group of thirty or more: chains as long as the rest of thirty are left, none of thirty
    for (const c of all) if (c.length >= 30) for (const cell of c) removeBits(sim, cell, 1 << candySlot(sim.world, cell), SRC_ANTS);
    const left = largestChain(sim);
    expect(left).toBeLessThan(30);
    expect(left).toBeGreaterThanOrEqual(30 - k);
    const money = sim.s.money;
    const stars = sim.s.starsBy[2];
    sim.ev.length = 0;
    throughCheck(sim);
    // replaced at no cost by the next in the deck, and back in the deck next in line (where tiles4 was), not gone: zone 5 has veins
    expect(eventsOf(sim, 'ticketBack')).toEqual([{ t: 'ticketBack', ticket: T('chain30'), slot: 0 }]);
    expect(eventsOf(sim, 'ticketGone')).toEqual([]);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_OPEN);
    expect(railIds(sim)).toEqual(['tiles4', 'hand50']);
    expect(sim.s.deck[0]).toBe(T('chain30'));
    expect(sim.s.money).toBe(money);
    expect(sim.s.starsBy[2]).toBe(stars);
    // zone 5 opens: it is dealt again (by a swap here: tiles4 goes to the bottom) as new, counting only chains lit from now on
    own(sim, { 'paper.cert': 4 });
    expect(chainPossible(sim, 30)).toBe(true);
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    expect(sim.s.deck.at(-1)).toBe(T('tiles4'));
    expect(sim.s.rail[0]).toMatchObject({ base: sim.s.chainSeq, got: 0 });
  });

  it('takes a ticket down for good only when what it asks for can never come back', () => {
    const sim = newSim();
    toChainTicket(sim, 'chain30', 'hand50', 'tiles4');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    // every zone is certified and every piece of candy on the donut goes: no chain of thirty can ever be set off again
    own(sim, { 'paper.cert': ZONES.length - 1 });
    for (let z = 1; z <= ZONES.length; z++) {
      for (const cell of candyCells(sim, z)) if (pieceInPlace(sim, cell)) removeBits(sim, cell, 1 << candySlot(sim.world, cell), SRC_ANTS);
    }
    sim.ev.length = 0;
    throughCheck(sim);
    expect(eventsOf(sim, 'ticketGone')).toEqual([{ t: 'ticketGone', ticket: T('chain30'), slot: 0 }]);
    expect(eventsOf(sim, 'ticketBack')).toEqual([]);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_GONE);
    expect(sim.s.deck).not.toContain(T('chain30'));
    expect(railIds(sim)).toEqual(['tiles4', 'hand50']);
  });

  it('puts a ticket back in the deck when the certified zones run out of what it asks for, and deals it again, as new, once a certificate brings more', () => {
    const sim = newSim();
    pastTutorial(sim);
    dealFirst(sim, 'hand50');
    removeUntil(sim, TICKETS[T('hand50')].at, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    pluck(sim, 10);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(10);
    // the crew take zone 1 down to 39 (short of the 40 still wanted; no certificate on credit while any is left)
    leaveInZone(sim, 1, 39);
    expect(sim.s.zoneCert[2]).toBe(0);
    const money = sim.s.money;
    const stars = sim.s.starsBy[2];
    sim.ev.length = 0;
    throughCheck(sim);
    expect(eventsOf(sim, 'ticketBack')).toEqual([{ t: 'ticketBack', ticket: T('hand50'), slot: 0 }]);
    expect(eventsOf(sim, 'ticketGone')).toEqual([]);
    // nothing else asks for what is left in zone 1 (red200's red is gone from it, but zone 2 has plenty: it waits)
    expect(railIds(sim)).toEqual([]);
    expect(sim.s.deck[0]).toBe(T('hand50'));
    expect(sim.s.ticketState[T('hand50')]).toBe(TICKET_OPEN);
    expect(sim.s.money).toBe(money);
    expect(sim.s.starsBy[2]).toBe(stars);
    // still nothing to deal it into: it waits in the deck
    throughCheck(sim);
    expect(railIds(sim)).toEqual([]);
    // zone 2 is certified: it prints again, its progress counted from now
    own(sim, { 'paper.cert': 1 });
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(0);
    expect(sim.s.rail[0].base).toBe(sim.s.plucked);
  });

  it('keeps a tutorial ticket on the rail while what it asks for has run out: it waits', () => {
    const sim = newSim();
    run(sim, 1);
    expect(railIds(sim)).toEqual(['tut.pluck']);
    leaveInZone(sim, 1, 5);
    sim.ev.length = 0;
    throughCheck(sim);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tut.pluck']);
    expect(eventsOf(sim, 'ticketBack')).toEqual([]);
    expect(eventsOf(sim, 'ticketGone')).toEqual([]);
    expect(sim.s.ticketState[T('tut.pluck')]).toBe(TICKET_OPEN);
  });
});

describe('order tickets: chains and finds', () => {
  it('knows exactly how big a chain could still be set off, and keeps knowing as pieces go and zones open', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    const check = (): void => {
      const best = largestChain(sim);
      expect(chainPossible(sim, best)).toBe(true);
      expect(chainPossible(sim, best + 1)).toBe(false);
      expect(chainPossible(sim, 1)).toBe(best >= 1);
    };
    check();
    const cells = candyCells(sim, 3);
    for (let i = 0; i < cells.length; i += 3) removeBits(sim, cells[i], 1 << candySlot(sim.world, cells[i]), SRC_ANTS);
    check();
    own(sim, { 'paper.cert': 3 });
    check();
    sim.d.candyGap = 1;
    check();
  });

  it('has a world’s candy mapped ahead of play, in parts, for every reach a fuse can have: a question maps nothing then, and is answered the same', () => {
    const mapped = generateWorld(HOUSE_SEED);
    for (const part of chainParts(mapped)) part();
    // (the map is made by going through every byte of the world's candy; a question about single pieces reads none of it)
    let reads = 0;
    const candy = mapped.candy;
    Object.defineProperty(mapped, 'candy', { get: () => (reads++, candy) });
    const ahead = attachSim(mapped, newGameState(mapped, 0));
    const asked = newSim();
    for (const sim of [ahead, asked]) own(sim, { 'paper.cert': 9 });
    // the two there are: a fuse that jumps no gap, and the perk's
    for (const gap of [0, PERKS[perkIndex('candyJump')].sets!.candyGap!]) {
      const answers = [ahead, asked].map((sim) => {
        sim.d.candyGap = gap;
        return [5, 30, 60, 120, 240, 1000].map((need) => chainPossible(sim, need));
      });
      expect(answers[0], `gap ${gap}`).toEqual(answers[1]);
      expect(answers[0]).toContain(true);
    }
    expect(reads).toBe(0);
  });

  it('a chain ticket is filled by a chain the player sets off, not by one the suction posts set off', () => {
    const sim = newSim();
    toChainTicket(sim, 'chain30', 'hand50');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    sim.d.postCandy = 1;
    const cells = candyCells(sim, 3);
    const big = (min: number): number => {
      for (const c of cells) {
        if (!pieceInPlace(sim, c)) continue;
        const probe = attachSim(sim.world, structuredClone(sim.s));
        refreshDerived(probe);
        probe.d.postCandy = 1;
        removeBits(probe, c, 1 << candySlot(probe.world, c), SRC_TWEEZERS);
        const f = eventsOf(probe, 'fuse');
        if (f.length && f[0].pieces >= min) return c;
      }
      throw new Error('no chain that big');
    };
    const a = big(30);
    removeBits(sim, a, 1 << candySlot(sim.world, a), SRC_POSTS);
    burn(sim);
    expect(sim.s.rail[0].got).toBe(0);
    const b = big(30);
    sim.ev.length = 0;
    removeBits(sim, b, 1 << candySlot(sim.world, b), SRC_TWEEZERS);
    const pieces = eventsOf(sim, 'fuse')[0].pieces;
    expect(pieces).toBeGreaterThanOrEqual(30);
    burn(sim);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_DONE);
    expect(eventsOf(sim, 'ticketDone').map((e) => e.ticket)).toEqual([T('chain30')]);
  });

  it('a chain ticket counts only chains lit after it printed, and a vein already burning neither deals it nor counts as one to come', () => {
    const sim = newSim();
    toChainTicket(sim, 'chain30', 'hand50');
    const veins = chains(sim).sort((a, b) => b.length - a.length);
    expect(veins[1].length).toBeGreaterThanOrEqual(30);
    // the biggest vein is lit before the ticket prints; while it burns, only the others count as chains to come
    expect(chainPossible(sim, veins[0].length)).toBe(true);
    removeBits(sim, veins[0][0], 1 << candySlot(sim.world, veins[0][0]), SRC_TWEEZERS);
    expect(eventsOf(sim, 'fuse')[0].pieces).toBe(veins[0].length);
    expect(chainPossible(sim, veins[1].length)).toBe(true);
    expect(chainPossible(sim, veins[1].length + 1)).toBe(false); // the burning one is not counted
    throughCheck(sim);
    expect(sim.s.chains.length).toBe(1); // still burning when it printed
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    expect(sim.s.rail[0].base).toBe(sim.s.chainSeq);
    burn(sim);
    expect(sim.s.rail[0].got).toBe(0);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_OPEN);
    // one lit after it printed fills it
    removeBits(sim, veins[1][0], 1 << candySlot(sim.world, veins[1][0]), SRC_TWEEZERS);
    burn(sim);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_DONE);
  });

  it('keeps a chain ticket on the rail while the chain that will fill it burns through the last vein big enough', () => {
    const sim = newSim();
    toChainTicket(sim, 'chain30', 'hand50');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    // the crew take every vein of thirty but the biggest
    const veins = chains(sim).sort((a, b) => b.length - a.length);
    for (const c of veins.slice(1)) if (c.length >= 30) for (const cell of c) removeBits(sim, cell, 1 << candySlot(sim.world, cell), SRC_ANTS);
    expect(chainPossible(sim, 30)).toBe(true);
    // the player lights it two ticks before a check: the check comes while it burns
    while ((sim.s.tick + 2) % 60 !== 0) run(sim, 1);
    removeBits(sim, veins[0][0], 1 << candySlot(sim.world, veins[0][0]), SRC_TWEEZERS);
    expect(chainPossible(sim, 30)).toBe(false);
    sim.ev.length = 0;
    throughCheck(sim);
    expect(sim.s.chains.length).toBe(1);
    expect(eventsOf(sim, 'ticketBack')).toEqual([]);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    burn(sim);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_DONE);
  });

  it('a find ticket is dealt while a find is left to pick up in a certified zone, the Hair only with the full fork', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 9, 'fork.unlock': 1, 'fork.needle': 1 });
    pastTutorial(sim);
    dealFirst(sim, 'find3');
    removeUntil(sim, TICKETS[T('find3')].at, SRC_ANTS, [1, 2, 3, 4, 5, 6, 7]);
    const hair = sim.world.finds.length - 1;
    for (let k = 0; k < hair; k++) sim.s.finds[k] = FIND_TAKEN;
    throughCheck(sim);
    // the needle, but only the Hair is left, and the fork is not whole
    expect(railIds(sim)).not.toContain('find3');
    own(sim, { 'fork.range': 3, 'fork.readout': 1 });
    sim.s.rail = [];
    throughCheck(sim);
    expect(railIds(sim)[0]).toBe('find3');
    run(sim, READ_SECS * 60);
    sim.s.finds[hair] = FIND_TAKEN; // picked up
    run(sim, 1);
    expect(sim.s.ticketState[T('find3')]).toBe(TICKET_DONE);
  });

  it('an order for a find that prints once every find is on the shelf is filled by those brought back before, stars, tip and all', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 9, 'fork.unlock': 1, 'fork.needle': 1, 'fork.range': 3, 'fork.readout': 1 });
    pastTutorial(sim);
    dealFirst(sim, 'find4');
    sim.s.finds.fill(FIND_TAKEN);
    // before its time it waits, as any order does
    throughCheck(sim);
    expect(railIds(sim)).not.toContain('find4');
    expect(sim.s.deck).toContain(T('find4'));
    removeUntil(sim, TICKETS[T('find4')].at, SRC_ANTS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    sim.s.rail = [];
    sim.ev.length = 0;
    const stars = sim.s.starsBy[2];
    throughCheck(sim);
    const printed = eventsOf(sim, 'ticketPrinted').find((e) => e.ticket === T('find4'));
    expect(printed).toBeDefined();
    const rt = sim.s.rail.find((x) => x.k === T('find4'))!;
    expect(ticketProgress(sim, rt)).toBe(1);
    // it hangs there filled for a moment, to be read, and is not taken for one that nothing can fill
    run(sim, READ_SECS * 60 - (sim.s.tick - rt.at));
    expect(railIds(sim)).toContain('find4');
    expect(eventsOf(sim, 'ticketBack')).toEqual([]);
    run(sim, 1);
    expect(eventsOf(sim, 'ticketDone')).toEqual([{ t: 'ticketDone', ticket: T('find4'), slot: printed!.slot, stars: TICKETS[T('find4')].stars, mc: printed!.tip }]);
    expect(sim.s.ticketState[T('find4')]).toBe(TICKET_DONE);
    expect(sim.s.starsBy[2]).toBe(stars + TICKETS[T('find4')].stars);
    // and its hook takes the next order
    throughCheck(sim);
    expect(sim.s.rail.length).toBe(ticketSlots(sim));
    assertHealthy(sim);
  });
});

describe('order tickets: swapping', () => {
  it('swaps for free once a minute: the next ticket prints in its place, the old one goes to the bottom of the deck', () => {
    const sim = newSim();
    pastTutorial(sim);
    removeUntil(sim, 5000, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    const deck = sim.s.deck.slice();
    expect(deck[0]).toBe(T('red200'));
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(sim.ev.filter((e) => e.t !== 'stars')).toEqual([
      { t: 'ticketSwapped', ticket: T('hand50'), slot: 0 },
      { t: 'ticketPrinted', ticket: T('red200'), slot: 0, tip: sim.s.rail[0].tip },
    ]);
    expect(railIds(sim)).toEqual(['red200']);
    expect(sim.s.deck).toEqual([...deck.slice(1), T('hand50')]);
    expect(sim.s.ticketState[T('hand50')]).toBe(TICKET_OPEN);
    expect(swapRefusal(sim, 0)).toBe('tooSoon');
    run(sim, 60 * 60 - 1);
    expect(swapRefusal(sim, 0)).toBe('tooSoon');
    run(sim, 1);
    expect(swapRefusal(sim, 0)).toBeNull();
    // the next ticket's point (dark2k's) has not come: the slot stands empty, and hand50 waits behind the rest of the deck
    pluck(sim, 10);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(sim.ev.filter((e) => e.t !== 'stars')).toEqual([{ t: 'ticketSwapped', ticket: T('red200'), slot: 0 }]);
    expect(railIds(sim)).toEqual([]);
    expect(sim.s.deck.slice(-2)).toEqual([T('hand50'), T('red200')]);
    run(sim, 60 * 60);
    expect(railIds(sim)).toEqual([]);
    // once the deck above it has gone, the old one comes back as new: a fresh tip, counted from now
    onlyInDeck(sim, 'hand50', 'red200');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    expect(ticketProgress(sim, sim.s.rail[0])).toBe(0);
    expect(swapRefusal(sim, 1)).toBe('unknown');
    expect(swapRefusal(sim, -1)).toBe('unknown');
    expect(swapRefusal(sim, 0.5)).toBe('unknown');
    // filled by a command this frame, before the tick that spikes it: there is nothing to swap
    run(sim, 60 * 60);
    expect(swapRefusal(sim, 0)).toBeNull();
    sim.s.plucked += 50;
    expect(swapRefusal(sim, 0)).toBe('maxed');
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(false);
    run(sim, 1);
    expect(sim.s.ticketState[T('hand50')]).toBe(TICKET_DONE);
  });

  it('swaps with no wait with the perk, each ticket to the bottom, until the next point has not come and the slot stands empty', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    pastTutorial(sim);
    removeUntil(sim, TICKETS[T('mint4k')].at, SRC_ANTS, [3]);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    sim.s.perks[perkIndex('swapAnytime')] = 1;
    refreshDerived(sim);
    const due = ['hand50', 'red200', 'dark2k', 'tiles4', 'hand100', 'mint4k'];
    for (let i = 1; i < due.length; i++) {
      expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
      expect(railIds(sim)).toEqual([due[i]]);
    }
    // tiles8's point has not come: the slot stands empty, and the swapped ones wait behind it, in the order they went
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(railIds(sim)).toEqual([]);
    expect(sim.s.deck.slice(-due.length)).toEqual(due.map(T));
    throughCheck(sim);
    expect(railIds(sim)).toEqual([]);
  });

  it('refuses a swap only when nothing else could come: no ticket can be dealt now and no point is still ahead', () => {
    const sim = newSim();
    pastTutorial(sim);
    removeUntil(sim, TICKETS[T('dark2k')].at, SRC_ANTS);
    onlyInDeck(sim, 'hand50', 'dark2k');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    // dark2k asks for zone 2, not certified: nothing can be dealt, and nothing is still to come
    expect(swapRefusal(sim, 0)).toBe('noOther');
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(false);
    expect(eventsOf(sim, 'refused').at(-1)).toEqual({ t: 'refused', why: 'noOther' });
    own(sim, { 'paper.cert': 1 });
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(railIds(sim)).toEqual(['dark2k']);
    expect(sim.s.deck).toEqual([T('hand50')]);
  });
});

describe('order tickets: what is still to come (for the lunch rush)', () => {
  it('a ticket is to come while the deck can deal one now or holds one whose point is ahead; the deck is done only when nothing in it could ever be dealt', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 3 });
    pastTutorial(sim);
    removeUntil(sim, TICKETS[T('scraper20k')].at, SRC_ANTS, [1, 2, 3]);
    const now = (): [boolean, boolean] => [ticketToCome(sim), deckDone(sim)];
    const deckOf = (...ids: string[]): void => {
      sim.s.deck = ids.map(T);
    };
    // chain30's point is still ahead: a ticket is to come
    deckOf('scraper20k', 'chain30');
    expect(now()).toEqual([true, false]);
    // without it nothing can be dealt now, and no point is ahead; but scraper20k waits only for its tool, which can
    // still be bought: the deck is not done
    deckOf('scraper20k');
    expect(nextInDeck(sim)).toBe(-1);
    expect(now()).toEqual([false, false]);
    own(sim, { 'scraper.unlock': 1 });
    expect(nextInDeck(sim)).toBe(0);
    expect(now()).toEqual([true, false]);
    // zones 1 and 2 are bare, so red200 and dark2k can never be dealt as their rows ask: they are dealt for a colour
    // that there is (as colour orders swapped before their zones were finished), so a ticket is to come
    expect([zoneColours(sim, 1)[TICKET_VARIANT[T('red200')]], zoneColours(sim, 2)[TICKET_VARIANT[T('dark2k')]]]).toEqual([0, 0]);
    deckOf('red200', 'dark2k');
    expect(nextInDeck(sim)).toBe(0);
    expect(now()).toEqual([true, false]);
    // chain30's point has come, every zone is certified and every piece of candy on the donut has gone: no chain of
    // any size can be set off again, so a deck left with it alone is done though it is not empty; and empty, done
    removeUntil(sim, TICKETS[T('chain30')].at, SRC_ANTS, [3, 4, 5]);
    own(sim, { 'paper.cert': ZONES.length - 1 });
    for (let z = 1; z <= ZONES.length; z++) {
      for (const cell of candyCells(sim, z)) if (pieceInPlace(sim, cell)) removeBits(sim, cell, 1 << candySlot(sim.world, cell), SRC_ANTS);
    }
    deckOf('chain30');
    expect(now()).toEqual([false, true]);
    sim.s.deck = [];
    expect(now()).toEqual([false, true]);
  });
});

describe('order tickets: after the last row (LG-4)', () => {
  it('once the point of the last row has come, what is left in the deck comes round one at a time by progress, not all together', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': ZONES.length - 1 });
    pastTutorial(sim);
    const last = Math.max(...TICKETS.map((r) => r.at));
    expect(last).toBe(TICKETS[T('hand1k')].at);
    // two orders swapped away earlier are all that is left in the deck once the last row's point has come
    onlyInDeck(sim, 'hand50', 'hand100');
    const zones = ZONES.map((_, i) => i + 1);
    removeUntil(sim, last, SRC_ANTS, zones);
    throughCheck(sim);
    // with two left, the first waits until RETURN_LAST - 2 x RETURN_STEP have gone; a ticket is still to come
    expect(railIds(sim)).toEqual([]);
    expect(nextInDeck(sim)).toBe(-1);
    expect([ticketToCome(sim), deckDone(sim)]).toEqual([true, false]);
    removeUntil(sim, RETURN_LAST - 2 * RETURN_STEP - 100, SRC_ANTS, zones);
    throughCheck(sim);
    expect(railIds(sim)).toEqual([]);
    removeUntil(sim, RETURN_LAST - 2 * RETURN_STEP, SRC_ANTS, zones);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    expect(sim.s.deck).toEqual([T('hand100')]);
    // the last one waits for its own turn, RETURN_STEP later; the ticket on the rail can still be swapped meanwhile
    expect(nextInDeck(sim)).toBe(-1);
    expect(swapRefusal(sim, 0)).toBeNull();
    removeUntil(sim, RETURN_LAST - RETURN_STEP - 100, SRC_ANTS, zones);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50']);
    removeUntil(sim, RETURN_LAST - RETURN_STEP, SRC_ANTS, zones);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'hand100']);
    expect(sim.s.deck).toEqual([]);
  });
});

describe('order tickets: every ticket can be filled', () => {
  it('deals a swapped party order again after its zone is finished, for a colour of the oldest certified zone with enough, as a plain order', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 2 });
    pastTutorial(sim);
    onlyInDeck(sim, 'dark2k', 'tiles4');
    removeUntil(sim, TICKETS[T('dark2k')].at, SRC_ANTS);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['dark2k']);
    const party = sim.s.rail[0];
    expect(retargeted(party)).toBe(false);
    expect(ticketText(sim, party)).toMatchObject({ table: 'TABLE 2 · PARTY OF 9', stars: 9, order: '2,000 dark chocolate jimmies' });
    // swapped away: tiles4's point is still ahead, so the slot stands empty and dark2k waits at the bottom
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(sim.s.deck).toEqual([T('tiles4'), T('dark2k')]);
    // the crew finish zone 2 meanwhile: no dark chocolate is left anywhere, and never will be
    for (const cell of zoneCells(sim, 2)) if (sim.s.rem[cell] !== 0) removeBits(sim, cell, 0xffff, SRC_ANTS);
    expect(sim.s.zoneRem[2]).toBe(0);
    removeUntil(sim, TICKETS[T('tiles4')].at, SRC_ANTS, [3]);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['tiles4']);
    for (let i = 0; i < 4; i++) finishTile(sim, 1, SRC_TWEEZERS);
    sim.ev.length = 0;
    throughCheck(sim);
    // tiles4 spiked, dark2k prints again: the oldest certified zone with 2,000 of one colour, that colour
    expect(railIds(sim)).toEqual(['dark2k']);
    const rt = sim.s.rail[0];
    let z = 1;
    while (Math.max(...zoneColours(sim, z)) < 2000) z++;
    const c = zoneColours(sim, z);
    const v = c.indexOf(Math.max(...c));
    expect(rt).toMatchObject({ k: T('dark2k'), count: 2000, zone: z, variant: v, got: 0 });
    expect(eventsOf(sim, 'ticketPrinted')).toEqual([{ t: 'ticketPrinted', ticket: T('dark2k'), slot: 0, tip: rt.tip }]);
    // printed as a plain order: the table's own line, one star, the colour and the zone it asks for now
    const top = ZONES[z - 1].topping;
    expect(ticketText(sim, rt)).toMatchObject({
      table: 'TABLE 2',
      stars: 1,
      order: `2,000 ${t(toppingNameKey(top))} (${t(variantNameKey(top, v))})`,
      where: t(zoneNameKey(z)),
      note: t(ticketNoteKey(T('dark2k'))),
    });
    // filled by the player's removal of that colour: one star, kept as what it paid
    const stars = sim.s.starsBy[2];
    expect(removeColour(sim, z, v, SRC_TWEEZERS, 2000)).toBe(2000);
    sim.ev.length = 0;
    run(sim, 1);
    expect(eventsOf(sim, 'ticketDone')).toEqual([{ t: 'ticketDone', ticket: T('dark2k'), slot: 0, stars: 1, mc: rt.tip }]);
    expect(sim.s.starsBy[2]).toBe(stars + 1);
    expect(sim.s.ticketPaid[T('dark2k')]).toBe(1);
    expect(sim.s.ticketPaid[T('tiles4')]).toBe(1);
  });

  it('puts a chain ticket whose chain is gone from the whole donut back in the deck, and deals it again for half the biggest chain left', () => {
    const sim = newSim();
    toChainTicket(sim, 'chain30', 'hand50', 'tiles4');
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    // every zone certified; every piece of candy on the donut goes but one chain short of thirty
    own(sim, { 'paper.cert': ZONES.length - 1 });
    const keep = chains(sim)
      .filter((ch) => ch.length >= 10 && ch.length < 30)
      .sort((a, b) => b.length - a.length)[0];
    expect(keep).toBeDefined();
    const kept = new Set(keep);
    for (let z = 1; z <= ZONES.length; z++) {
      for (const cell of candyCells(sim, z)) if (!kept.has(cell) && pieceInPlace(sim, cell)) removeBits(sim, cell, 1 << candySlot(sim.world, cell), SRC_ANTS);
    }
    expect(largestChain(sim)).toBe(keep.length);
    sim.ev.length = 0;
    throughCheck(sim);
    // a chain of thirty can never be set off again, but a chain can: back in the deck, not down for good
    expect(eventsOf(sim, 'ticketBack')).toEqual([{ t: 'ticketBack', ticket: T('chain30'), slot: 0 }]);
    expect(eventsOf(sim, 'ticketGone')).toEqual([]);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_OPEN);
    expect(railIds(sim)).toEqual(['tiles4', 'hand50']);
    expect(sim.s.deck[0]).toBe(T('chain30'));
    // swapped in (tiles4 to the bottom): a chain of half the one that is left
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(railIds(sim)).toEqual(['chain30', 'hand50']);
    const rt = sim.s.rail[0];
    expect(rt).toMatchObject({ count: Math.floor(keep.length / 2), zone: 0, variant: 0, base: sim.s.chainSeq, got: 0 });
    expect(ticketText(sim, rt).order).toBe(`Set off a candy chain of ${Math.floor(keep.length / 2)}`);
    // the player sets it off: filled, for one star, and it counts toward every ticket
    removeBits(sim, keep[0], 1 << candySlot(sim.world, keep[0]), SRC_TWEEZERS);
    burn(sim);
    expect(sim.s.ticketState[T('chain30')]).toBe(TICKET_DONE);
    expect(sim.s.ticketPaid[T('chain30')]).toBe(1);
    expect(ticketsDone(sim.s)).toBe(TUTORIAL.length + 1);
  });

  it('a player who swaps every ticket away once, as soon as a swap is allowed, and fills it when it comes back, fills all of them', { timeout: 600_000 }, () => {
    const sim = newSim();
    own(sim, { 'paper.cert': ZONES.length - 1, 'scraper.unlock': 1, 'vac.unlock': 1, 'ride.unlock': 1, 'fan.unlock': 1, 'fork.unlock': 1, 'fork.needle': 1 });
    pastTutorial(sim);
    // the crew clear the donut zone by zone, the oldest first, a cell at a time; the player's work comes from the same cells
    const ahead = (function* () {
      for (let z = 1; z <= ZONES.length; z++) yield* zoneCells(sim, z);
    })();
    let cell = -1;
    const nextCell = (): boolean => {
      for (;;) {
        if (cell >= 0 && (sim.s.rem[cell] & ~(cell === sim.world.lastCell ? 1 << sim.world.lastSlot : 0)) !== 0) return true;
        const r = ahead.next();
        if (r.done) return false;
        cell = r.value;
      }
    };
    /** Remove `n` sprinkles as `src`, one at a time (a pluck counts with the tweezers). */
    const take = (n: number, src: number): void => {
      while (n > 0 && nextCell()) {
        let m = sim.s.rem[cell];
        if (cell === sim.world.lastCell) m &= ~(1 << sim.world.lastSlot);
        const got = removeBits(sim, cell, m & -m, src);
        n -= got;
        if (src === SRC_TWEEZERS) sim.s.plucked += got;
      }
    };
    const clear = (n: number): void => {
      const want = removed(sim) + n;
      while (removed(sim) < want && nextCell()) removeBits(sim, cell, 0xffff, SRC_ANTS);
    };
    /** Do what ticket `rt` asks, as the player. */
    const fill = (rt: (typeof sim.s.rail)[number]): void => {
      const def = TICKETS[rt.k];
      const need = rt.count - ticketProgress(sim, rt);
      if (need <= 0) return;
      switch (def.kind) {
        case 'colour':
          expect(removeColour(sim, rt.zone, rt.variant, SRC_TWEEZERS, need)).toBe(need);
          break;
        case 'hand':
          take(need, SRC_TWEEZERS);
          break;
        case 'tool':
          take(need, TOOLS.findIndex((x) => x.id === def.tool));
          break;
        case 'tiles':
          for (let i = 0; i < need; i++) {
            let z = 1;
            while (sim.s.zoneRem[z] === 0) z++;
            finishTile(sim, z, SRC_TWEEZERS);
          }
          break;
        case 'find': {
          // picked up (the walk to it is not what is tested here)
          const f = sim.s.finds.findIndex((x, k) => x !== FIND_TAKEN && !FINDS[k].hair);
          sim.s.finds[f] = FIND_TAKEN;
          break;
        }
        case 'chain': {
          const ch = chains(sim).reduce((a, b) => (b.length > a.length ? b : a));
          expect(ch.length).toBeGreaterThanOrEqual(rt.count);
          removeBits(sim, ch[0], 1 << candySlot(sim.world, ch[0]), SRC_TWEEZERS);
          burn(sim);
          break;
        }
        default:
          throw new Error(`no hands for ${def.kind}`);
      }
    };
    const swapped = new Set<number>();
    const printed: { k: number; again: boolean; retargeted: boolean }[] = [];
    const seenPrint = new Set<string>();
    const note = (): void => {
      for (const rt of sim.s.rail) {
        const id = `${rt.k}:${rt.at}`;
        if (seenPrint.has(id)) continue;
        seenPrint.add(id);
        printed.push({ k: rt.k, again: swapped.has(rt.k), retargeted: retargeted(rt) });
      }
    };
    let rounds = 0;
    while (ticketsDone(sim.s) < TICKETS.length && sim.s.remaining > 1000 && rounds++ < 5000) {
      clear(50_000);
      throughCheck(sim);
      for (let pass = 0; pass < 20; pass++) {
        note();
        let acted = false;
        for (let slot = 0; slot < sim.s.rail.length && !acted; slot++) {
          const rt = sim.s.rail[slot];
          if (!swapped.has(rt.k)) {
            if (swapRefusal(sim, slot) === 'tooSoon') run(sim, Math.ceil(swapWait(sim) * 60));
            if (applyCommand(sim, { t: 'swapTicket', slot })) {
              swapped.add(rt.k);
              acted = true;
              continue;
            }
          }
          fill(rt);
          acted = true;
        }
        if (!acted) break;
        throughCheck(sim);
      }
    }
    const gone = TICKETS.flatMap((d, k) => (sim.s.ticketState[k] === TICKET_GONE ? [d.id] : []));
    const open = TICKETS.flatMap((d, k) => (sim.s.ticketState[k] === TICKET_OPEN ? [d.id] : []));
    expect({ gone, open }).toEqual({ gone: [], open: [] });
    expect(ticketsDone(sim.s)).toBe(TICKETS.length);
    // every ticket of the deck was swapped away once and came back; the colour orders whose zones were finished came back for another
    expect(swapped.size).toBe(TICKETS.length - TUTORIAL.length);
    const again = printed.filter((p) => p.again);
    expect(new Set(again.map((p) => p.k)).size).toBe(TICKETS.length - TUTORIAL.length);
    const moved = again.filter((p) => p.retargeted).map((p) => TICKETS[p.k].id);
    expect(moved).toEqual(expect.arrayContaining(['red200', 'dark2k', 'mint4k']));
    expect(moved.every((id) => TICKETS[T(id)].kind === 'colour')).toBe(true);
    // the stars: the row's for a ticket printed as its row asks, one for one printed for something else
    let paid = 0;
    for (let k = 0; k < TICKETS.length; k++) paid += sim.s.ticketPaid[k];
    expect(sim.s.starsBy[2]).toBe(paid);
    expect(sim.s.remaining).toBeGreaterThan(1000);
  });
});

describe('order tickets: saves', () => {
  const w = worldFor();
  const snap = (sim: Sim): { header: SaveHeader; regions: Uint8Array[]; tileDone: Uint8Array } => {
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(w, sim.s, r));
    return { header: JSON.parse(JSON.stringify(makeHeader(sim.s))) as SaveHeader, regions, tileDone: sim.s.tileDone.slice() };
  };

  /** A shift partway through: the tutorial done, a swap made, two tickets on the rail (one colour, partly done). */
  function midShift(): Sim {
    const sim = newSim();
    own(sim, { 'paper.cert': 2, 'brush.unlock': 1 });
    run(sim, 1);
    pluck(sim, 10);
    throughCheck(sim);
    pourAll(sim);
    throughCheck(sim);
    earnFor(sim, 'tweezers.speed');
    expect(applyCommand(sim, { t: 'buy', item: 'tweezers.speed' })).toBe(true);
    throughCheck(sim);
    finishTile(sim, 1, SRC_TWEEZERS);
    removeUntil(sim, 200_000, SRC_ANTS, [3, 2]);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'red200']);
    expect(applyCommand(sim, { t: 'swapTicket', slot: 1 })).toBe(true);
    throughCheck(sim);
    expect(railIds(sim)).toEqual(['hand50', 'dark2k']);
    return sim;
  }

  it('round-trip the rail, the deck, the swap clock and the counters, and play on exactly as before', () => {
    const sim = midShift();
    const colour = sim.s.rail.find((t) => TICKETS[t.k].kind === 'colour');
    expect(colour).toBeDefined();
    const v = TICKET_VARIANT[colour!.k];
    const z = TICKETS[colour!.k].zone!;
    removeColour(sim, z, v, SRC_BRUSH, 20);
    expect(colour!.got).toBeGreaterThanOrEqual(20);
    const { header, regions, tileDone } = snap(sim);
    const back = attachSim(w, restoreState(w, header, regions, tileDone.slice()));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    // both play on with the same hands: the loaded one counts its colours from the mask and keeps step
    for (const s of [sim, back]) {
      removeColour(s, z, v, SRC_BRUSH, 15);
      removeColour(s, z, v, SRC_ANTS, 15);
      run(s, 125);
    }
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(Array.from(zoneColours(back, z))).toEqual(Array.from(zoneColours(sim, z)));
  });

  it('refuse tickets that do not add up', () => {
    const sim = midShift();
    const { header, regions, tileDone } = snap(sim);
    const bad = (patch: Partial<SaveHeader>): unknown => {
      try {
        restoreState(w, { ...header, ...patch }, regions, tileDone.slice());
        return 'loaded';
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    const r0 = header.rail[0];
    const at = (arr: number[], k: number, x: number): number[] => arr.map((y, i) => (i === k ? x : y));
    expect(bad({})).toBe('loaded');
    expect(bad({ deck: [...header.deck, header.deck[0]] })).toBe('tickets'); // twice in the deck
    expect(bad({ deck: [...header.deck, r0.k] })).toBe('tickets'); // in the deck and on the rail
    expect(bad({ deck: header.deck.slice(1) })).toBe('tickets'); // open, but nowhere
    expect(bad({ deck: [...header.deck, TUTORIAL[0]] })).toBe('tickets'); // done, and in the deck
    expect(bad({ deck: [...header.deck, TICKETS.length] })).toBe('tickets');
    expect(bad({ ticketState: at(header.ticketState, TUTORIAL[0], TICKET_OPEN) })).toBe('tickets');
    expect(bad({ ticketState: at(header.ticketState, header.deck[0], 3) })).toBe('tickets');
    expect(bad({ ticketState: header.ticketState.slice(1) })).toBe('field');
    // more than the rail can ever hold (each of them fine on its own)
    const more = header.deck.slice(0, 3);
    expect(more.every((k) => TICKETS[k].kind === 'hand' || TICKETS[k].kind === 'tiles' || TICKETS[k].kind === 'colour')).toBe(true);
    expect(bad({ rail: [...header.rail, ...more.map((k) => ({ k, at: 0, tip: 0, base: 0, got: 0, ...asRow(k) }))], deck: header.deck.slice(3) })).toBe('tickets');
    expect(bad({ rail: [...header.rail, ...more.slice(0, 2).map((k) => ({ k, at: 0, tip: 0, base: 0, got: 0, ...asRow(k) }))], deck: header.deck.slice(2) })).toBe('loaded');
    expect(bad({ rail: [{ ...r0, at: header.tick + 1 }, ...header.rail.slice(1)] })).toBe('tickets');
    expect(bad({ rail: [{ ...r0, tip: -1 }, ...header.rail.slice(1)] })).toBe('field');
    expect(bad({ rail: [{ ...r0, tip: 0.5 }, ...header.rail.slice(1)] })).toBe('field');
    const counter = header.rail.find((t) => TICKETS[t.k].kind !== 'colour' && TICKETS[t.k].kind !== 'chain')!;
    const ci = header.rail.indexOf(counter);
    const withRail = (t: (typeof header.rail)[number], i: number): SaveHeader['rail'] => header.rail.map((x, j) => (j === i ? t : x));
    expect(bad({ rail: withRail({ ...counter, base: 1e9 }, ci) })).toBe('tickets'); // past its counter
    expect(bad({ rail: withRail({ ...counter, got: 3 }, ci) })).toBe('tickets');
    const colour = header.rail.find((t) => TICKETS[t.k].kind === 'colour')!;
    expect(bad({ rail: withRail({ ...colour, base: 2 }, header.rail.indexOf(colour)) })).toBe('tickets');
    // a chain ticket counts the chains numbered from where the next fuse was when it printed: never past the save's
    const chainK = T('chain30');
    const chainRail = (base: number): Partial<SaveHeader> => ({ rail: [...header.rail, { k: chainK, at: 0, tip: 0, base, got: 0, ...asRow(chainK) }], deck: header.deck.filter((k) => k !== chainK) });
    expect(bad(chainRail(header.chainSeq))).toBe('loaded');
    expect(bad(chainRail(header.chainSeq + 1))).toBe('tickets');
    expect(bad({ rail: withRail({ ...colour, got: 1e9 }, header.rail.indexOf(colour)) })).toBe('tickets');
    expect(bad({ starsBy: at(header.starsBy, 2, header.starsBy[2] + 1) })).toBe('stars');
    expect(bad({ swapAt: header.tick + 1 })).toBe('field');
    expect(bad({ swapAt: -2 })).toBe('field');
    expect(bad({ plucked: header.removedBy[SRC_TWEEZERS] + 1 })).toBe('tickets');
    expect(bad({ tilesMine: header.tilesDone + 1 })).toBe('tickets');
    expect(bad({ bought: 1000 })).toBe('tickets');
    expect(bad({ poured: -1 })).toBe('field');
  });

  it('round-trip a ticket printed for something other than its row, and refuse what a ticket could not ask for or pay', () => {
    const sim = newSim();
    pastTutorial(sim);
    dealFirst(sim, 'red200', 'hand50');
    const red = TICKET_VARIANT[T('red200')];
    removeColour(sim, 1, red, SRC_ANTS, zoneColours(sim, 1)[red] - 199);
    removeUntil(sim, TICKETS[T('red200')].at, SRC_ANTS);
    throughCheck(sim);
    const rt = sim.s.rail[0];
    expect(rt.k).toBe(T('red200'));
    expect(retargeted(rt)).toBe(true);
    removeColour(sim, 1, rt.variant, SRC_BRUSH, 20);
    expect(rt.got).toBe(20);
    const { header, regions, tileDone } = snap(sim);
    const back = attachSim(w, restoreState(w, header, regions, tileDone.slice()));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    for (const s of [sim, back]) {
      removeColour(s, 1, rt.variant, SRC_BRUSH, 200);
      run(s, 61);
    }
    expect(back.s.ticketState[T('red200')]).toBe(TICKET_DONE);
    expect(back.s.ticketPaid[T('red200')]).toBe(1);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    const bad = (patch: Partial<SaveHeader>): unknown => {
      try {
        restoreState(w, { ...header, ...patch }, regions, tileDone.slice());
        return 'loaded';
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    const r0 = header.rail[0];
    const paid = (k: number, x: number): number[] => header.ticketPaid.map((y, i) => (i === k ? x : y));
    expect(bad({})).toBe('loaded');
    expect(bad({ rail: [{ ...r0, count: 201 }] })).toBe('tickets'); // more than its row asks
    expect(bad({ rail: [{ ...r0, count: 0 }] })).toBe('tickets');
    expect(bad({ rail: [{ ...r0, zone: 2 }] })).toBe('tickets'); // a zone not certified
    expect(bad({ rail: [{ ...r0, zone: 0 }] })).toBe('tickets');
    expect(bad({ rail: [{ ...r0, zone: ZONES.length + 1 }] })).toBe('tickets');
    expect(bad({ rail: [{ ...r0, variant: 99 }] })).toBe('tickets');
    expect(bad({ rail: [{ ...r0, variant: -1 }] })).toBe('field');
    expect(bad({ rail: [{ ...r0, count: 1.5 }] })).toBe('field');
    // a ticket of another kind asks for no zone or colour
    const hand = T('hand50');
    const handRail = (zone: number, variant: number): Partial<SaveHeader> => ({ rail: [r0, { k: hand, at: 0, tip: 0, base: 0, got: 0, ...asRow(hand), zone, variant }], deck: header.deck.filter((k) => k !== hand) });
    expect(bad(handRail(0, 0))).toBe('loaded');
    expect(bad(handRail(1, 0))).toBe('tickets');
    expect(bad(handRail(0, 1))).toBe('tickets');
    const tut = TUTORIAL[0];
    // the stars each ticket done paid: its row's or the plain star, and none for one not done
    expect(bad({ ticketPaid: paid(tut, 2), starsBy: header.starsBy.map((y, i) => (i === 2 ? y + 1 : y)) })).toBe('tickets');
    expect(bad({ ticketPaid: paid(T('red200'), 1), starsBy: header.starsBy.map((y, i) => (i === 2 ? y + 1 : y)) })).toBe('tickets');
    expect(bad({ ticketPaid: header.ticketPaid.slice(1) })).toBe('field');
    expect(bad({ ticketPaid: paid(tut, 0) })).toBe('tickets');
  });

  it('migrate a schema 8 save: each ticket on the rail asks what its row does, and each ticket done paid the stars of its row', () => {
    const sim = midShift();
    // a party order done, as under schema 8
    const party = sim.s.rail.findIndex((r) => TICKETS[r.k].party);
    expect(party).toBeGreaterThanOrEqual(0);
    const pk = sim.s.rail[party].k;
    const z = TICKETS[pk].zone!;
    removeColour(sim, z, TICKET_VARIANT[pk], SRC_BRUSH, TICKETS[pk].count);
    run(sim, 1);
    expect(sim.s.ticketPaid[pk]).toBe(TICKETS[pk].stars);
    const { header, regions, tileDone } = snap(sim);
    const old = JSON.parse(JSON.stringify(header)) as Record<string, unknown>;
    old.schema = 8;
    before9(old);
    expect('ticketPaid' in old).toBe(false);
    expect(Object.keys((old.rail as object[])[0])).toEqual(['k', 'at', 'tip', 'base', 'got']);
    expect(unreadable(old)).toBeNull();
    const back = attachSim(w, restoreState(w, old as unknown as SaveHeader, regions, tileDone.slice()));
    refreshDerived(back);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(back.s.rail.map((r) => retargeted(r))).toEqual(sim.s.rail.map(() => false));
    for (const s of [sim, back]) run(s, 125);
    expect(hashState(back.s)).toBe(hashState(sim.s));
  });

  it('migrate a schema 9 save: a mid-game hand order on the rail, a tile order now, goes back to the top of the deck and prints again as its row asks', () => {
    const sim = midShift();
    const tiles = T('tiles10');
    expect(TICKETS[tiles]).toMatchObject({ kind: 'tiles', count: 10 });
    expect(removed(sim)).toBeGreaterThanOrEqual(TICKETS[tiles].at);
    const { header, regions, tileDone } = snap(sim);
    // under schema 9 the row was a hand order of 200: printed in the second slot, the colour order there back in the deck
    const colour = header.rail[1].k;
    const old = JSON.parse(JSON.stringify(header)) as Record<string, unknown>;
    old.schema = 9;
    old.rail = [header.rail[0], { k: tiles, at: header.tick, tip: 1234, base: header.plucked, got: 0, count: 200, zone: 0, variant: 0 }];
    old.deck = [colour, ...header.deck.filter((k) => k !== tiles)];
    expect(unreadable(old)).toBeNull();
    const back = attachSim(w, restoreState(w, old as unknown as SaveHeader, regions, tileDone.slice()));
    refreshDerived(back);
    expect(back.s.schema).toBe(STATE_SCHEMA);
    expect(railIds(back)).toEqual(['hand50']);
    expect(back.s.deck.slice(0, 2)).toEqual([tiles, colour]);
    expect(back.s.ticketState[tiles]).toBe(TICKET_OPEN);
    // its point has come and its slot is free: it prints on the next check, for ten tiles, with a tip of now
    throughCheck(back);
    expect(railIds(back)).toEqual(['hand50', 'tiles10']);
    expect(back.s.rail[1]).toMatchObject({ count: 10, got: 0, zone: 0, variant: 0 });
    expect(back.s.rail[1].tip).not.toBe(1234);
    // a schema 9 save without one on the rail loads as it was saved
    const plain = JSON.parse(JSON.stringify(header)) as Record<string, unknown>;
    plain.schema = 9;
    const same = attachSim(w, restoreState(w, plain as unknown as SaveHeader, regions, tileDone.slice()));
    refreshDerived(same);
    expect(hashState(same.s)).toBe(hashState(sim.s));
  });

  it('migrate a schema 9 save: a find order on the rail, a tile order now (LG-8), goes back to the top of the deck and prints again as its row asks', () => {
    for (const [id, count] of [
      ['tiles15', 15],
      ['tiles25', 25],
    ] as const) {
      const sim = midShift();
      const k = T(id);
      expect(TICKETS[k]).toMatchObject({ kind: 'tiles', count });
      expect(TICKETS[k].needs).toBeUndefined();
      // played on to the row's point, with the zones it took certified
      own(sim, { 'paper.cert': 5 });
      removeUntil(sim, TICKETS[k].at, SRC_ANTS, [4, 5, 6]);
      const { header, regions, tileDone } = snap(sim);
      expect(header.rail.length).toBe(ticketSlots(sim));
      // under schema 9 the row was a find order: printed in the second slot, the colour order there back in the deck
      const colour = header.rail[1].k;
      const old = JSON.parse(JSON.stringify(header)) as Record<string, unknown>;
      old.schema = 9;
      old.rail = [header.rail[0], { k, at: header.tick, tip: 1234, base: 0, got: 0, count: 1, zone: 0, variant: 0 }];
      old.deck = [colour, ...header.deck.filter((x) => x !== k)];
      expect(unreadable(old), id).toBeNull();
      const back = attachSim(w, restoreState(w, old as unknown as SaveHeader, regions, tileDone.slice()));
      refreshDerived(back);
      expect(back.s.schema).toBe(STATE_SCHEMA);
      expect(railIds(back), id).toEqual(['hand50']);
      expect(back.s.deck.slice(0, 2), id).toEqual([k, colour]);
      expect(back.s.ticketState[k], id).toBe(TICKET_OPEN);
      // its point has come and its slot is free: it prints on the next check, as a tile order, with a tip of now
      throughCheck(back);
      expect(railIds(back), id).toEqual(['hand50', id]);
      expect(back.s.rail[1], id).toMatchObject({ count, got: 0, zone: 0, variant: 0 });
      expect(back.s.rail[1].tip, id).not.toBe(1234);
    }
  });

  it('migrate a schema 9 save with the busbots at a fourth speed level: the third stays and the fourth is paid back (LG-7)', () => {
    const sim = midShift();
    const { header } = snap(sim);
    const botSpeed = CATALOG.find((c) => c.id === 'crew.botSpeed')!;
    expect(botSpeed.values?.length).toBe(3);
    const old = JSON.parse(JSON.stringify(header)) as Record<string, unknown>;
    old.schema = 9;
    old.levels = { ...(old.levels as Record<string, number>), 'crew.botSpeed': 4 };
    const { header: up, fromSchema } = migrateHeader(old);
    expect(fromSchema).toBe(9);
    expect(up.schema).toBe(STATE_SCHEMA);
    expect(up.levels['crew.botSpeed']).toBe(3);
    expect(up.money).toBe(header.money + 6_000_000 * 100_000);
    // at the third level or below, nothing changes
    for (const n of [1, 3]) {
      const ok = JSON.parse(JSON.stringify(header)) as Record<string, unknown>;
      ok.schema = 9;
      ok.levels = { ...(ok.levels as Record<string, number>), 'crew.botSpeed': n };
      const { header: same } = migrateHeader(ok);
      expect(same.levels['crew.botSpeed']).toBe(n);
      expect(same.money).toBe(header.money);
    }
  });

  it('refuse a tutorial ticket on the rail before the one ahead of it is done, and a ticket whose wait is not over', () => {
    const sim = newSim();
    run(sim, 1);
    const { header, regions, tileDone } = snap(sim);
    const bad = (patch: Partial<SaveHeader>): unknown => {
      try {
        restoreState(w, { ...header, ...patch }, regions, tileDone.slice());
        return 'loaded';
      } catch (e) {
        return (e as { reason?: string }).reason;
      }
    };
    expect(bad({})).toBe('loaded');
    // a tutorial ticket asks for what its row asks, always
    expect(bad({ rail: [{ ...header.rail[0], count: 5 }] })).toBe('tickets');
    const second = TUTORIAL[1];
    expect(bad({ rail: [...header.rail, { k: second, at: 0, tip: 0, base: 0, got: 0, ...asRow(second) }], deck: header.deck.filter((k) => k !== second) })).toBe('tickets');
    const chain = T('chain30');
    expect(bad({ rail: [{ k: chain, at: 0, tip: 0, base: 0, got: 0, ...asRow(chain) }], deck: [...header.deck.filter((k) => k !== chain), header.rail[0].k] })).toBe('tickets');
  });

  it('a schema 3 save starts with the whole deck and an empty rail, and the tutorial deals on the first tick', () => {
    const sim = newSim();
    run(sim, 30);
    const { header, regions, tileDone } = snap(sim);
    const old = { ...header, schema: 3 } as Record<string, unknown>;
    for (const k of ['starsBy', 'milestone', 'perks', 'chains', 'pops', 'chainSeq', 'finds', 'findMark', 'findAt', 'forkDry', 'tipsMc', 'rail', 'deck', 'ticketState', 'swapAt', 'plucked', 'poured', 'bought', 'tilesMine', 'momentLeft', 'momentN', 'fly', 'flyU', 'flyV', 'flyMc', 'rush']) delete old[k];
    const s = restoreState(w, old as unknown as SaveHeader, regions, tileDone.slice());
    expect(s.rail).toEqual([]);
    expect(s.deck).toEqual(TICKETS.map((_, k) => k));
    expect(Array.from(s.ticketState).every((x) => x === TICKET_OPEN)).toBe(true);
    expect(s.swapAt).toBe(-1);
    expect([s.plucked, s.poured, s.bought, s.tilesMine]).toEqual([0, 0, 0, 0]);
    const back = attachSim(w, s);
    refreshDerived(back);
    sim.ev.length = 0;
    throughCheck(back);
    expect(back.s.rail.map((t) => TICKETS[t.k].id)).toEqual(['tut.pluck']);
  });
});
