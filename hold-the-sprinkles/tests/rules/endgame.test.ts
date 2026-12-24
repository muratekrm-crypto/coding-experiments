// The end of the shift: Last Call below half a percent, the last sprinkle
// left alone until everything else stops, the free ride home, the pluck by
// hand, the bell and the review; and saves made on the way there.

import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { FINDS, HAIR_INDEX } from '../../src/content/finds.ts';
import { FORK_TUNING, TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { passProp } from '../../src/content/pass.ts';
import { AFTER_BELL_SECS, TICKETS } from '../../src/content/tickets.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, TILES, TOTAL_SPRINKLES, aimAngles, ringAt, slotHash, slotU, slotV, tileOfCell } from '../../src/sim/geom.ts';
import { passTicks } from '../../src/sim/history.ts';
import { printFromDeck } from '../../src/sim/tickets.ts';
import {
  BTN_GUST,
  BTN_USE,
  FIND_OUT,
  FIND_TAKEN,
  MARK_LAST_CALL,
  MARK_NONE,
  PROG_CAP,
  PROG_TICKS,
  REGIONS,
  SRC_ANTS,
  SRC_BRUSH,
  SRC_TWEEZERS,
  STATE_SCHEMA,
  SaveError,
  TICKET_DONE,
  TICKET_GONE,
  TICKET_OPEN,
  TICK_HZ,
  applyCommand,
  atBell,
  atPass,
  attachSim,
  colonyIdle,
  crewHasWork,
  encodeRegion,
  findU,
  findV,
  hashState,
  lastCallAt,
  makeHeader,
  neutralInput,
  refreshDerived,
  removeBits,
  restoreState,
  step,
  sweepTile,
  ticketSlots,
  tilesInRange,
  travelling,
  unreadable,
  type InputFrame,
  type SaveHeader,
  type Sim,
} from '../../src/sim/index.ts';
import { assertConservation, assertHealthy, before7, eventsOf, goodSpot, newSim, worldFor, own } from './helpers.ts';

/** The bell's plaque, earned as the bell ends the shift. */
const BELL_PLAQUE = { t: 'achievement', index: ACHIEVEMENTS.findIndex((a) => a.id === 'bell') } as const;

const MIN = 60 * TICK_HZ;

/** Every zone certified (every certificate owned), and whatever else is asked. */
function certified(extra: Record<string, number> = {}): Sim {
  const sim = newSim();
  own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].zones!.length, ...extra });
  for (let z = 1; z < sim.s.zoneCert.length; z++) expect(sim.s.zoneCert[z]).toBe(1);
  return sim;
}

/** Sweep tiles in order until fewer than `left` sprinkles remain (or every tile is swept). Returns the next tile not swept. */
function sweepDownTo(sim: Sim, left: number, from = 0): number {
  let t = from;
  for (; t < TILES && sim.s.remaining >= left; t++) if (sim.s.tileDone[t] === 0) sweepTile(sim, t, SRC_ANTS);
  return t;
}

function idle(sim: Sim): InputFrame {
  return { ...neutralInput(sim.s.p.yaw), aimYaw: sim.s.p.aimYaw, aimPitch: sim.s.p.aimPitch };
}

function tick(sim: Sim, n = 1, inp?: Partial<InputFrame>): void {
  for (let i = 0; i < n; i++) step(sim, { ...idle(sim), ...inp });
}

/** Where the protected sprinkle lies. */
function lastAt(sim: Sim): { u: number; v: number } {
  const w = sim.world;
  const h = slotHash(w.lastCell, w.lastSlot);
  return { u: slotU(w.lastCell, w.lastSlot, h), v: slotV(w.lastCell, w.lastSlot, h) };
}

/** A metre short of the protected sprinkle, aiming the tweezers at it. */
function aimAtLast(sim: Sim): InputFrame {
  const p = sim.s.p;
  const l = lastAt(sim);
  p.u = l.u - 1 / ringAt(l.v);
  p.v = l.v;
  const out = [0, 0];
  aimAngles(p.u, p.v, EYE_HEIGHT, l.u, l.v, out);
  return { mf: 0, ms: 0, yaw: p.yaw, aimYaw: out[0], aimPitch: out[1], buttons: BTN_USE };
}

/** Stand at the service bell. */
function toBell(sim: Sim): void {
  const b = passProp('bell');
  sim.s.p.u = b.x / R_MAJOR;
  sim.s.p.v = b.y / R_TUBE;
}

/** As if every order but these had been filled and its stars paid: they are the deck, in this order, and the rail is empty. */
function ordersLeft(sim: Sim, ...ids: string[]): number[] {
  const s = sim.s;
  const left = ids.map((id) => TICKETS.findIndex((x) => x.id === id));
  for (let k = 0; k < TICKETS.length; k++) {
    if (left.includes(k)) continue;
    s.ticketState[k] = TICKET_DONE;
    s.ticketPaid[k] = TICKETS[k].stars;
    s.starsBy[2] += TICKETS[k].stars;
  }
  s.deck = left.slice();
  s.rail = [];
  sim.watchStale = true;
  return left;
}

/** Pluck the protected sprinkle, stand at the bell and ring it: the shift has ended. */
function endShift(sim: Sim): void {
  for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
  toBell(sim);
  sim.ev.length = 0;
  expect(applyCommand(sim, { t: 'bell' })).toBe(true);
  expect(sim.s.endTick).toBe(sim.s.tick);
}

/** Everything swept but the protected sprinkle, and one tick run so that the end has begun. */
function lastOneLeft(extra: Record<string, number> = {}): Sim {
  const sim = certified(extra);
  sweepDownTo(sim, 2);
  expect(sim.s.remaining).toBe(1);
  tick(sim);
  expect(sim.s.lastOne).toBeGreaterThanOrEqual(0);
  return sim;
}

describe('Last Call', () => {
  it('begins once fewer than half a percent are left: every find still out there but the Hair is marked', () => {
    const sim = certified();
    const at = lastCallAt(sim);
    expect(at).toBe(157_080);
    // sweep until the next tile would cross the line
    let t = 0;
    for (; t < TILES; t++) {
      if (sim.s.tileDone[t] !== 0) continue;
      if (sim.s.remaining - sim.s.tileRem[t] < at) break;
      sweepTile(sim, t, SRC_ANTS);
    }
    tick(sim);
    expect(sim.s.lastCall).toBe(-1);
    expect(eventsOf(sim, 'lastCall')).toHaveLength(0);
    sweepTile(sim, t, SRC_ANTS);
    sim.ev.length = 0;
    tick(sim);
    expect(sim.s.lastCall).toBe(sim.s.tick - 1);
    expect(eventsOf(sim, 'lastCall')).toEqual([{ t: 'lastCall', left: sim.s.remaining }]);
    const marked = eventsOf(sim, 'findMarked').filter((e) => e.why === 'lastCall').map((e) => e.find);
    expect(marked.length).toBeGreaterThan(0);
    for (let k = 0; k < FINDS.length; k++) {
      if (k === HAIR_INDEX) {
        expect(marked).not.toContain(k);
        continue;
      }
      if (sim.s.finds[k] !== FIND_TAKEN) expect(sim.s.findMark[k]).not.toBe(MARK_NONE);
    }
    expect(marked.every((k) => sim.s.findMark[k] === MARK_LAST_CALL)).toBe(true);
    // once
    sim.ev.length = 0;
    tick(sim, 10);
    expect(eventsOf(sim, 'lastCall')).toHaveLength(0);
  });

  it('comes at two percent with the earlyLastCall perk', () => {
    const sim = certified();
    sim.s.perks[sim.s.perks.length > 0 ? perkSlot('earlyLastCall') : 0] = 1;
    refreshDerived(sim);
    expect(lastCallAt(sim)).toBe(628_319);
    sweepDownTo(sim, lastCallAt(sim));
    tick(sim);
    expect(sim.s.lastCall).toBeGreaterThanOrEqual(0);
  });

  it('is exact at the boundary: floor(share x total) left has begun it, one more has not (0.5% and 2%)', () => {
    for (const [perk, floorLeft] of [[false, 157_079], [true, 628_318]] as const) {
      for (const [left, begun] of [[floorLeft, true], [floorLeft + 1, false]] as const) {
        const sim = certified();
        if (perk) {
          sim.s.perks[perkSlot('earlyLastCall')] = 1;
          refreshDerived(sim);
        }
        sim.s.remaining = left;
        tick(sim);
        expect(sim.s.lastCall >= 0).toBe(begun);
      }
    }
  });

  it('sends a colony with nothing left in reach to open ground, perk or no perk', () => {
    const sim = certified({ 'crew.ants': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
    const c = sim.s.colonies[0];
    for (const t of tilesInRange(c.u, c.v, sim.d.antRange)) if (sim.s.tileRem[t] > 0) sweepTile(sim, t, SRC_ANTS);
    expect(colonyIdle(sim, 0)).toBe(true);
    const u0 = c.u;
    tick(sim, 12 * TICK_HZ);
    expect(sim.s.colonies[0].u).toBe(u0);
    sim.s.lastCall = sim.s.tick;
    sim.ev.length = 0;
    tick(sim, 12 * TICK_HZ);
    expect(eventsOf(sim, 'colonyMoved')).toEqual([{ t: 'colonyMoved', index: 0 }]);
    expect(colonyIdle(sim, 0)).toBe(false);
  });
});

function perkSlot(id: string): number {
  // the perks table order (src/content/perks.ts)
  const sim = newSim();
  const before = sim.d.lastCallShare;
  for (let i = 0; i < sim.s.perks.length; i++) {
    sim.s.perks.fill(0);
    sim.s.perks[i] = 1;
    refreshDerived(sim);
    if (sim.d.lastCallShare !== before) return i;
  }
  throw new Error('no perk for ' + id);
}

describe('the last sprinkle', () => {
  it('when it is the only one left everything stops: the pouch and the hopper are paid, a gust dies, the crew rest', () => {
    const sim = certified({ 'fan.unlock': 1, 'crew.ants': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 6) })).toBe(true);
    sweepDownTo(sim, 2);
    expect(sim.s.remaining).toBe(1);
    // something in hand, and a gust on its way
    sim.s.pouchN = 12;
    sim.s.pouchMc = 34_567;
    sim.s.hopperN = 5;
    sim.s.hopperMc = 8_901;
    sim.s.gust = { u: sim.s.p.u, v: sim.s.p.v, yaw: 0, left: 10, wid: 6, step: 0.2, bounced: 0, n: 7, mc: 70 };
    sim.s.gusts = 1;
    sim.s.fanCd = 3;
    const earned0 = sim.s.earned;
    const poured0 = sim.s.poured;
    sim.ev.length = 0;
    tick(sim);
    expect(sim.s.lastOne).toBe(sim.s.tick - 1);
    expect(eventsOf(sim, 'lastOne')).toEqual([{ t: 'lastOne', mc: 34_567 + 8_901 }]);
    expect(sim.s.pouchN + sim.s.pouchMc + sim.s.hopperN + sim.s.hopperMc).toBe(0);
    expect(sim.s.poured - poured0).toBe(17);
    expect(sim.s.earned - earned0).toBeGreaterThanOrEqual(34_567 + 8_901);
    expect(sim.s.gust).toBeNull();
    expect(eventsOf(sim, 'gustEnd')).toEqual([{ t: 'gustEnd', n: 7, mc: 70, why: 'done' }]);
    expect(sim.s.fanCd).toBe(0);
    expect(crewHasWork(sim)).toBe(false);
    // no gust, no ticket, no small moment comes after; nothing takes it but a hand
    sim.ev.length = 0;
    tick(sim, 1, { buttons: BTN_GUST });
    tick(sim, 20 * MIN);
    const kinds = new Set(sim.ev.map((e) => e.t));
    for (const t of ['gust', 'ticketPrinted', 'mugLifted', 'flyLanded', 'lunchRush'] as const) expect(kinds.has(t), t).toBe(false);
    expect(sim.s.remaining).toBe(1);
    expect(removeBits(sim, sim.world.lastCell, 1 << sim.world.lastSlot, SRC_ANTS)).toBe(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('the ride home: refused before, then a free tube ride to the Pass from wherever the player stands', () => {
    const sim = certified();
    sim.s.p.u = 60 / R_MAJOR;
    expect(applyCommand(sim, { t: 'home' })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['notYet']);
    sweepDownTo(sim, 2);
    tick(sim);
    const money = sim.s.money;
    expect(applyCommand(sim, { t: 'home' })).toBe(true);
    expect(travelling(sim)).toBe(true);
    expect(sim.s.money).toBe(money);
    let n = 0;
    while (travelling(sim) && n < 10 * MIN) {
      tick(sim);
      n++;
    }
    expect(atPass(sim)).toBe(true);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'home' })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['notYet']);
  });

  it('goes only by hand, with the tweezers; the brush passes over it', () => {
    const sim = lastOneLeft({ 'brush.unlock': 1 });
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH })).toBe(true);
    tick(sim, 1);
    const inp = aimAtLast(sim);
    for (let i = 0; i < 60; i++) step(sim, inp);
    expect(sim.s.remaining).toBe(1);
    expect(applyCommand(sim, { t: 'tool', tool: 0 })).toBe(true);
    tick(sim, 1);
    const before = sim.s.removedBy[SRC_TWEEZERS];
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    expect(sim.s.remaining).toBe(0);
    expect(sim.s.lastAlive).toBe(0);
    expect(sim.s.removedBy[SRC_TWEEZERS] - before).toBe(1);
    expect(sim.s.rem[sim.world.lastCell]).toBe(0);
    expect(sim.s.tileRem[tileOfCell(sim.world.lastCell)]).toBe(0);
    assertConservation(sim);
  });

  it('says that only the tweezers take it when another tool is used on it: once a use, never for the tweezers, never before the end', () => {
    const sim = lastOneLeft({ 'brush.unlock': 1, 'scraper.unlock': 1, 'vac.unlock': 1, 'ride.unlock': 1, 'fan.unlock': 1 });
    const said = (s: Sim = sim): number => eventsOf(s, 'blocked').filter((e) => e.why === 'last').length;
    const l = lastAt(sim);
    const ring = ringAt(l.v);
    const p = sim.s.p;
    const still = (buttons = 0): InputFrame => ({ mf: 0, ms: 0, yaw: 0, aimYaw: 0, aimPitch: -0.3, buttons });
    const rest = (): void => {
      for (let i = 0; i < TICK_HZ; i++) step(sim, still());
    };

    // the brush held on it through three strokes: said once; let go and pressed again: said again
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH })).toBe(true);
    const brush = aimAtLast(sim);
    sim.ev.length = 0;
    for (let i = 0; i < 3 * TICK_HZ; i++) step(sim, brush);
    expect(eventsOf(sim, 'stroke').length).toBeGreaterThanOrEqual(3);
    expect(said()).toBe(1);
    for (let i = 0; i < TICK_HZ; i++) step(sim, { ...brush, buttons: 0 });
    for (let i = 0; i < TICK_HZ; i++) step(sim, brush);
    expect(said()).toBe(2);
    expect(sim.s.remaining).toBe(1);

    // the scraper walked over it, blade down: said as the blade passes over it, once
    rest();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_SCRAPER })).toBe(true);
    p.u = l.u - 2 / ring;
    p.v = l.v;
    sim.ev.length = 0;
    for (let i = 0; i < TICK_HZ; i++) step(sim, { ...still(BTN_USE), mf: 1 });
    expect((p.u - l.u) * ring).toBeGreaterThan(1);
    expect(said()).toBe(1);

    // the vac held with it in the cone: said once
    rest();
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_VAC })).toBe(true);
    const vac = aimAtLast(sim);
    sim.ev.length = 0;
    for (let i = 0; i < 2 * TICK_HZ; i++) step(sim, vac);
    expect(said()).toBe(1);

    // the Glazier: parked with its deck over it, nothing; driven over it, said once a pass
    rest();
    p.u = l.u - TOOL_TUNING.deckAhead / ring;
    p.v = l.v;
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_RIDE })).toBe(true);
    sim.ev.length = 0;
    for (let i = 0; i < 30; i++) step(sim, still());
    expect(said()).toBe(0);
    for (let i = 0; i < TICK_HZ; i++) step(sim, { ...still(), mf: 1 });
    expect(said()).toBe(1);
    p.u = l.u - (TOOL_TUNING.deckAhead + 1) / ring;
    for (let i = 0; i < 30; i++) step(sim, { ...still(), mf: 1 });
    expect((p.u - l.u) * ring + TOOL_TUNING.deckAhead).toBeGreaterThan(1);
    expect(said()).toBe(2);
    expect(sim.s.remaining).toBe(1);

    // the fan, well away from it: the gust is refused, and says why once a press, not once a tick
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_TWEEZERS })).toBe(true);
    p.u = l.u + 12 / ring;
    rest();
    sim.ev.length = 0;
    for (let i = 0; i < TICK_HZ; i++) step(sim, still(BTN_GUST));
    expect(said()).toBe(1);
    step(sim, still());
    step(sim, still(BTN_GUST));
    expect(said()).toBe(2);
    expect(eventsOf(sim, 'gust')).toHaveLength(0);
    expect(sim.s.gusts).toBe(0);

    // the tweezers take it, and say nothing of the kind; then there is nothing left to say it about
    rest();
    sim.ev.length = 0;
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    expect(sim.s.remaining).toBe(0);
    rest();
    step(sim, still(BTN_GUST));
    expect(applyCommand(sim, { t: 'tool', tool: TOOL_BRUSH })).toBe(true);
    for (let i = 0; i < TICK_HZ; i++) step(sim, aimAtLast(sim));
    expect(said()).toBe(0);
    assertConservation(sim);

    // before the end the brush passes over it quietly, taking the sprinkles round it
    const early = certified({ 'brush.unlock': 1 });
    expect(applyCommand(early, { t: 'tool', tool: TOOL_BRUSH })).toBe(true);
    const e = aimAtLast(early);
    early.ev.length = 0;
    for (let i = 0; i < 3 * TICK_HZ; i++) step(early, e);
    expect(early.s.removedBy[SRC_BRUSH]).toBeGreaterThan(0);
    expect(early.s.rem[early.world.lastCell] & (1 << early.world.lastSlot)).not.toBe(0);
    expect(said(early)).toBe(0);
  });
});

describe('the bell', () => {
  it('rings anywhere near it; on a clean donut the first ring ends the shift with four stars, five with the Hair', () => {
    const sim = lastOneLeft();
    sim.s.p.u = 30 / R_MAJOR;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'bell' })).toBe(false);
    expect(eventsOf(sim, 'refused').map((e) => e.why)).toEqual(['notAtBell']);
    toBell(sim);
    expect(atBell(sim)).toBe(true);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.ev).toEqual([{ t: 'bell' }]);
    expect(sim.s.endTick).toBe(-1);
    // pluck it, ring again
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    expect(sim.s.remaining).toBe(0);
    toBell(sim);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.ev).toEqual([{ t: 'ending', review: 4 }, BELL_PLAQUE]);
    expect(sim.s.endTick).toBe(sim.s.tick);
    expect(sim.s.review).toBe(4);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.ev).toEqual([{ t: 'bell' }]);
    // the Hair, found afterwards, amends the review
    sim.d.forkNeedle = 1;
    sim.d.forkReadout = 1;
    sim.d.forkRange = FORK_TUNING.hairRange;
    expect(sim.s.finds[HAIR_INDEX]).toBe(FIND_OUT);
    sim.s.p.u = findU(sim, HAIR_INDEX);
    sim.s.p.v = findV(sim, HAIR_INDEX);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'takeFind', find: HAIR_INDEX })).toBe(true);
    expect(sim.s.review).toBe(5);
    expect(eventsOf(sim, 'reviewAmended')).toHaveLength(1);
    // and the game goes on, on the clean donut
    tick(sim, MIN);
    expect(sim.s.remaining).toBe(0);
    assertConservation(sim);
    assertHealthy(sim);
  });

  it('takes the tickets on the rail that want sprinkles down as gone when it ends the shift, quietly; none prints after', () => {
    const sim = lastOneLeft();
    // tickets hang on the rail when the end begins: from then on they stay there, unfilled, until the bell
    ordersLeft(sim, 'hand50', 'tiles60', 'gold200k');
    for (let slot = 0; slot < 2; slot++) expect(printFromDeck(sim, sim.s.deck[0], slot)).toBe(true);
    const hung = sim.s.rail.map((rt) => rt.k);
    expect(ticketSlots(sim)).toBeGreaterThan(hung.length);
    tick(sim, MIN);
    expect(sim.s.rail.map((rt) => rt.k)).toEqual(hung);
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    tick(sim, MIN);
    expect(sim.s.rail.map((rt) => rt.k)).toEqual(hung);
    toBell(sim);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.ev).toEqual([{ t: 'ending', review: 4 }, BELL_PLAQUE]);
    expect(sim.s.rail).toEqual([]);
    for (const k of hung) expect(sim.s.ticketState[k]).toBe(TICKET_GONE);
    tick(sim, 5 * MIN);
    expect(sim.s.rail).toEqual([]);
    assertHealthy(sim);
  });

  it('leaves an order for a find on the rail: one picked up on the clean donut fills it, the one in the deck prints half a minute after the bell, and the plaque for every order can still be earned', () => {
    const sim = lastOneLeft({ 'fork.unlock': 1, 'fork.needle': 1 });
    const [first, second] = ordersLeft(sim, 'find3', 'find4');
    const rail = (): number[] => sim.s.rail.map((rt) => rt.k);
    const pickUp = (k: number): void => {
      sim.s.p.u = findU(sim, k);
      sim.s.p.v = findV(sim, k);
      expect(applyCommand(sim, { t: 'takeFind', find: k })).toBe(true);
    };
    expect(printFromDeck(sim, first, 0)).toBe(true);
    endShift(sim);
    // no word about it: the ending is the event
    expect(sim.ev).toEqual([{ t: 'ending', review: 4 }, BELL_PLAQUE]);
    expect(rail()).toEqual([first]);
    tick(sim, 5 * TICK_HZ);
    pickUp(0);
    const stars = sim.s.starsBy[2];
    sim.ev.length = 0;
    tick(sim, 1);
    expect(eventsOf(sim, 'ticketDone').map((e) => e.ticket)).toEqual([first]);
    expect(sim.s.starsBy[2]).toBe(stars + TICKETS[first].stars);
    expect(sim.s.ticketState[first]).toBe(TICKET_DONE);
    // nothing but the last ticket prints while the ending plays
    tick(sim, (AFTER_BELL_SECS - 6) * TICK_HZ);
    expect(rail()).toEqual([]);
    tick(sim, 2 * TICK_HZ);
    expect(rail()).toEqual([second]);
    pickUp(1);
    sim.ev.length = 0;
    tick(sim, 1);
    expect(sim.s.ticketState[second]).toBe(TICKET_DONE);
    expect(eventsOf(sim, 'achievement').map((e) => ACHIEVEMENTS[e.index].id)).toEqual(['allOrders']);
    tick(sim, MIN);
    expect(rail()).toEqual([]);
    assertHealthy(sim);
  });

  it('counts the last pluck of all for an order it filled, and puts back in the deck an order for a find that is still locked away', () => {
    const sim = lastOneLeft({ 'fork.unlock': 1, 'fork.needle': 1 });
    const [hand, find] = ordersLeft(sim, 'hand50', 'find3');
    // only the Hair is left out there, and the fork is not whole
    for (let k = 0; k < FINDS.length; k++) if (k !== HAIR_INDEX) sim.s.finds[k] = FIND_TAKEN;
    expect(printFromDeck(sim, hand, 0)).toBe(true);
    expect(printFromDeck(sim, find, 1)).toBe(true);
    sim.s.rail[0].base = sim.s.plucked - (sim.s.rail[0].count - 1);
    endShift(sim);
    expect(sim.s.rail.map((rt) => rt.k)).toEqual([hand]);
    expect([sim.s.ticketState[find], sim.s.deck]).toEqual([TICKET_OPEN, [find]]);
    tick(sim, 1);
    expect([sim.s.ticketState[hand], sim.s.rail]).toEqual([TICKET_DONE, []]);
    // the fork made whole on the clean donut: the order comes round for the Hair
    tick(sim, 2 * MIN);
    expect(sim.s.rail).toEqual([]);
    own(sim, { 'fork.range': 3, 'fork.readout': 1 });
    tick(sim, 2 * TICK_HZ);
    expect(sim.s.rail.map((rt) => rt.k)).toEqual([find]);
  });

  it('gives five stars at once when the Hair was found first', () => {
    const sim = lastOneLeft();
    sim.s.finds[HAIR_INDEX] = FIND_TAKEN;
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    toBell(sim);
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    expect(sim.ev).toEqual([{ t: 'ending', review: 5 }, BELL_PLAQUE]);
  });
});

describe('saves at the end of the shift (schema 5)', () => {
  const w = worldFor();
  const snap = (sim: Sim): { json: string; regions: Uint8Array[]; tileDone: Uint8Array } => {
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(sim.world, sim.s, r));
    return { json: JSON.stringify(makeHeader(sim.s)), regions, tileDone: sim.s.tileDone.slice() };
  };
  const load = (x: { json: string; regions: Uint8Array[]; tileDone: Uint8Array }, patch: Record<string, unknown> = {}): Sim => {
    const sim = attachSim(w, restoreState(w, { ...(JSON.parse(x.json) as SaveHeader), ...patch } as SaveHeader, x.regions, x.tileDone));
    refreshDerived(sim);
    return sim;
  };
  const refused = (fn: () => unknown, reason: string): void => {
    let err: unknown = null;
    try {
      fn();
    } catch (e) {
      err = e;
    }
    expect(err, reason).toBeInstanceOf(SaveError);
    expect((err as SaveError).reason).toBe(reason);
  };

  it('round-trips Last Call, the last sprinkle, the ending and the review', () => {
    const sim = lastOneLeft();
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    toBell(sim);
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    const x = snap(sim);
    const back = load(x);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    expect(back.s.lastCall).toBe(sim.s.lastCall);
    expect(back.s.lastOne).toBe(sim.s.lastOne);
    expect(back.s.endTick).toBe(sim.s.endTick);
    expect(back.s.review).toBe(4);
    // an order for a find that outlasted the bell is there too, and counts on
    const on = lastOneLeft({ 'fork.unlock': 1, 'fork.needle': 1 });
    ordersLeft(on, 'find3', 'find4');
    expect(printFromDeck(on, on.s.deck[0], 0)).toBe(true);
    endShift(on);
    const again = load(snap(on));
    expect(again.s.rail).toEqual(on.s.rail);
    expect(again.s.rail).toHaveLength(1);
    expect(hashState(again.s)).toBe(hashState(on.s));
    // what cannot be true is refused
    refused(() => load(x, { review: 5 }), 'field');
    refused(() => load(x, { endTick: -1, review: 4 }), 'field');
    refused(() => load(x, { lastOne: -1 }), 'field');
  });

  it('round-trips a gust on its way, the cooldown and the flag', () => {
    const sim = certified({ 'fan.unlock': 1, 'crew.postCount': 3, 'crew.flies': 1, 'crew.swarm': 2, 'crew.flag': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'flag', ...goodSpot(sim, 'flag', 20) })).toBe(true);
    sim.s.p.u = 40 / R_MAJOR;
    tick(sim, 1, { buttons: BTN_GUST });
    tick(sim, 20);
    expect(sim.s.gust).not.toBeNull();
    const x = snap(sim);
    const back = load(x);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    // and both play on alike
    tick(sim, 3 * TICK_HZ);
    tick(back, 3 * TICK_HZ);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    refused(() => load(x, { fanCd: 99 }), 'field');
    refused(() => load(x, { gusts: 0 }), 'field');
    refused(() => load(x, { swarmAcc: 1.5 }), 'field');
    refused(() => load(x, { gust: { ...(JSON.parse(x.json) as SaveHeader).gust, wid: 99 } }), 'field');
  });

  it('migrates a schema 4 save: no gust, no flag, the end not begun (Last Call, if due, begins on the first tick)', () => {
    const sim = certified();
    sweepDownTo(sim, lastCallAt(sim));
    const x = snap(sim);
    const old = JSON.parse(x.json) as Record<string, unknown>;
    old.schema = 4;
    before7(old);
    for (const k of ['fanCd', 'gust', 'gusts', 'swarmAcc', 'flag', 'lastCall', 'lastOne', 'endTick', 'review', 'prog', 'progEvery', 'endStats']) delete old[k];
    expect(unreadable(old)).toBeNull();
    const s = restoreState(w, old as unknown as SaveHeader, x.regions, x.tileDone);
    expect(s.schema).toBe(STATE_SCHEMA);
    expect(s.gust).toBeNull();
    expect(s.flag).toBeNull();
    expect([s.lastCall, s.lastOne, s.endTick, s.review]).toEqual([-1, -1, -1, 0]);
    const back = attachSim(w, s);
    refreshDerived(back);
    step(back, neutralInput(back.s.p.yaw));
    expect(back.s.lastCall).toBeGreaterThanOrEqual(0);
    expect(eventsOf(back, 'lastCall')).toHaveLength(1);
  });
});

describe('the progress record, for the receipt (schema 6)', () => {
  const w = worldFor();
  const snap = (sim: Sim): { json: string; regions: Uint8Array[]; tileDone: Uint8Array } => {
    const regions: Uint8Array[] = [];
    for (let r = 0; r < REGIONS; r++) regions.push(encodeRegion(sim.world, sim.s, r));
    return { json: JSON.stringify(makeHeader(sim.s)), regions, tileDone: sim.s.tileDone.slice() };
  };
  const load = (x: { json: string; regions: Uint8Array[]; tileDone: Uint8Array }, patch: Record<string, unknown> = {}): Sim => {
    const sim = attachSim(w, restoreState(w, { ...(JSON.parse(x.json) as SaveHeader), ...patch } as SaveHeader, x.regions, x.tileDone));
    refreshDerived(sim);
    return sim;
  };
  const refused = (fn: () => unknown): void => {
    let err: unknown = null;
    try {
      fn();
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(SaveError);
    expect((err as SaveError).reason).toBe('field');
  };
  /** The shift ended: the last one plucked and the bell rung. */
  const rung = (): Sim => {
    const sim = lastOneLeft();
    for (let i = 0; i < 30 && sim.s.remaining > 0; i++) step(sim, aimAtLast(sim));
    toBell(sim);
    expect(applyCommand(sim, { t: 'bell' })).toBe(true);
    return sim;
  };

  it('samples what is left once a minute of the shift clock from the first tick, and where a stretch of away time ends', () => {
    const sim = newSim();
    tick(sim, 1);
    expect(sim.s.prog).toEqual([1, TOTAL_SPRINKLES]);
    sweepDownTo(sim, TOTAL_SPRINKLES - 5000);
    tick(sim, PROG_TICKS - 1);
    expect(sim.s.prog).toHaveLength(2);
    tick(sim, 1);
    expect(sim.s.prog).toEqual([1, TOTAL_SPRINKLES, 1 + PROG_TICKS, sim.s.remaining]);
    expect(sim.s.remaining).toBeLessThan(TOTAL_SPRINKLES - 5000);
    passTicks(sim, 5 * PROG_TICKS);
    expect(sim.s.prog.slice(-2)).toEqual([sim.s.tick, sim.s.remaining]);
  });

  it('is thinned to every other pair, its stretch doubled, when full: never more than PROG_CAP pairs', () => {
    const sim = newSim();
    const s = sim.s;
    for (let k = 0; k < PROG_CAP; k++) s.prog.push(k * PROG_TICKS, TOTAL_SPRINKLES);
    s.tick = PROG_CAP * PROG_TICKS - 1;
    tick(sim, 1);
    expect(s.progEvery).toBe(2 * PROG_TICKS);
    expect(s.prog).toHaveLength(PROG_CAP + 2);
    for (let i = 2; i < s.prog.length - 2; i += 2) expect(s.prog[i] - s.prog[i - 2]).toBe(2 * PROG_TICKS);
    expect(s.prog.slice(-2)).toEqual([PROG_CAP * PROG_TICKS, s.remaining]);
  });

  it('ends on the bell with none left, and samples nothing after it', () => {
    const sim = rung();
    const prog = sim.s.prog;
    expect(prog.slice(-2)).toEqual([sim.s.endTick, 0]);
    for (let i = 2; i < prog.length; i += 2) {
      expect(prog[i]).toBeGreaterThanOrEqual(prog[i - 2]);
      expect(prog[i + 1]).toBeLessThanOrEqual(prog[i - 1]);
    }
    const n = prog.length;
    tick(sim, 3 * PROG_TICKS);
    expect(sim.s.prog).toHaveLength(n);
  });

  it('keeps the rest of the receipt as it stood at the bell: wages earned, money left, metres walked', () => {
    const sim = rung();
    expect(sim.s.endStats).toEqual([sim.s.earned, sim.s.money, sim.s.p.dist]);
    const at = [...sim.s.endStats];
    tick(sim, MIN, { mf: 1 });
    expect(sim.s.p.dist).toBeGreaterThan(at[2]);
    expect(sim.s.endStats).toEqual(at);
    expect(newSim().s.endStats).toEqual([]);
  });

  it('round-trips the record, and refuses one that cannot be', () => {
    const sim = rung();
    const x = snap(sim);
    const back = load(x);
    expect(back.s.prog).toEqual(sim.s.prog);
    expect(back.s.endStats).toEqual(sim.s.endStats);
    expect(back.s.progEvery).toBe(PROG_TICKS);
    expect(hashState(back.s)).toBe(hashState(sim.s));
    const end = sim.s.endTick;
    const prog = sim.s.prog;
    refused(() => load(x, { progEvery: 3 * PROG_TICKS }));
    refused(() => load(x, { prog: prog.slice(0, -1) }));
    refused(() => load(x, { prog: prog.slice(0, -2) }));
    refused(() => load(x, { prog: [sim.s.tick + 1, 0] }));
    refused(() => load(x, { prog: [5, 10, 3, 9, end, 0] }));
    refused(() => load(x, { prog: [1, 10, 2, 11, end, 0] }));
    refused(() => load(x, { prog: [1, TOTAL_SPRINKLES + 1, end, 0] }));
    const [e, m, d] = sim.s.endStats;
    refused(() => load(x, { endStats: [] }));
    refused(() => load(x, { endStats: [e, m] }));
    refused(() => load(x, { endStats: [e + 1, m, d] }));
    refused(() => load(x, { endStats: [e, m, d + 1] }));
    refused(() => load(x, { endStats: [e, -1, d] }));
    refused(() => load(x, { endStats: [e, m + 0.5, d] }));
    // and before the bell there is nothing to keep
    const going = certified();
    tick(going, 10);
    refused(() => load(snap(going), { endStats: [0, 0, 0] }));
  });

  it("migrates a schema 5 save: an empty record, or the bell's own pair once it has rung", () => {
    const old5 = (sim: Sim): { s: ReturnType<typeof restoreState> } => {
      const x = snap(sim);
      const old = JSON.parse(x.json) as Record<string, unknown>;
      old.schema = 5;
      before7(old);
      delete old.prog;
      delete old.progEvery;
      delete old.endStats;
      expect(unreadable(old)).toBeNull();
      return { s: restoreState(w, old as unknown as SaveHeader, x.regions, x.tileDone) };
    };
    const going = certified();
    tick(going, 10);
    const a = old5(going).s;
    expect(a.schema).toBe(STATE_SCHEMA);
    expect([a.prog, a.progEvery, a.endStats]).toEqual([[], PROG_TICKS, []]);
    const ended = rung();
    const b = old5(ended).s;
    expect(b.prog).toEqual([ended.s.endTick, 0]);
    expect(b.endStats).toEqual([ended.s.earned, ended.s.money, ended.s.p.dist]);
  });
});
