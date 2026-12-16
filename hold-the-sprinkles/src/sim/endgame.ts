// The end of the shift (docs/SPEC.md, "Endgame, ending and after").
//
// Last Call: when fewer than lastCallShare of the sprinkles are left (0.5%;
// 2% with the earlyLastCall perk), every unfinished tile gets a beacon and
// its stragglers glow (presentation reads s.lastCall), the crew retarget
// themselves (crew.ts), and the map lists what is left, nearest first; every
// find still on the donut, the Hair aside, is marked on the map.
//
// The last sprinkle: when the protected sprinkle is the only one left,
// everything else stops. The pouch and the Glazier's hopper are emptied and
// paid, a gust on its way dies, the crew rest, and no ticket, small moment or
// gust comes after. The player is called back to the Pass: one free tube ride
// from wherever they stand ('home'), or a waypoint for those who would rather
// walk. There they pluck it with the tweezers (tools.ts), the only way it can
// go.
//
// The ending: with nothing left, the player rings the service bell at the
// Pass ('bell'). The customer's review card is five stars with the Hair in
// hand and four without; finding the Hair afterwards amends it to five
// (finds.ts). Tickets still on the rail come down as gone: none can be filled
// on a clean donut. The save goes on, on the clean donut, with every mechanic
// as it was. The bell's own pair ends the progress record the receipt draws
// (history.ts).
// Before then the bell just rings.

import { FINDS, HAIR_INDEX } from '../content/finds.ts';
import { passProp, SPAWN } from '../content/pass.ts';
import { TRAVEL } from '../content/travel.ts';
import { wrapPi, wrapTau } from './dmath.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES, slotHash, slotU, slotV } from './geom.ts';
import { atPass } from './catalog.ts';
import { pushProgress } from './history.ts';
import { pay } from './removal.ts';
import { FIND_TAKEN, MARK_LAST_CALL, MARK_NONE, TICKET_GONE, type RefuseReason, type Sim } from './state.ts';
import { depart, travelling } from './travel.ts';
import type { World } from './worldgen.ts';

/** Has Last Call begun? */
export function lastCallOn(sim: Sim): boolean {
  return sim.s.lastCall >= 0;
}

/** Where the protected sprinkle lies (u, v), plucked or not: for the waypoint home, the spotlight and its sign. */
export function lastSprinkleAt(world: World): { u: number; v: number } {
  const h = slotHash(world.lastCell, world.lastSlot);
  return { u: slotU(world.lastCell, world.lastSlot, h), v: slotV(world.lastCell, world.lastSlot, h) };
}

/** Is the protected sprinkle the only one left (or gone), so that everything else has stopped? */
export function endgameStopped(sim: Sim): boolean {
  return sim.s.lastOne >= 0;
}

/** Has the bell been rung on a clean donut? */
export function ended(sim: Sim): boolean {
  return sim.s.endTick >= 0;
}

/**
 * The bound Last Call is tested against: it begins while `remaining < lastCallAt(sim)`, that is while fewer
 * than lastCallShare of the sprinkles are left, exactly (the share is taken in millionths, in integers).
 */
export function lastCallAt(sim: Sim): number {
  const ppm = Math.round(sim.d.lastCallShare * 1_000_000);
  const n = ppm * TOTAL_SPRINKLES;
  return (n - (n % 1_000_000)) / 1_000_000 + (n % 1_000_000 === 0 ? 0 : 1);
}

/** The end's part of a tick: Last Call begins, and the protected sprinkle is left alone. */
export function updateEndgame(sim: Sim): void {
  const s = sim.s;
  if (s.lastCall < 0 && s.remaining < lastCallAt(sim)) beginLastCall(sim);
  if (s.lastOne < 0 && s.remaining <= 1) lastOneLeft(sim);
}

function beginLastCall(sim: Sim): void {
  const s = sim.s;
  s.lastCall = s.tick;
  for (let k = 0; k < FINDS.length; k++) {
    if (k === HAIR_INDEX || s.finds[k] === FIND_TAKEN || s.findMark[k] !== MARK_NONE) continue;
    s.findMark[k] = MARK_LAST_CALL;
    sim.ev.push({ t: 'findMarked', find: k, why: 'lastCall' });
  }
  sim.ev.push({ t: 'lastCall', left: s.remaining });
}

function lastOneLeft(sim: Sim): void {
  const s = sim.s;
  s.lastOne = s.tick;
  // what the player carries is emptied and paid: nothing is left to pour it for
  const mc = s.pouchMc + s.hopperMc;
  s.poured += s.pouchN + s.hopperN;
  s.pouchN = 0;
  s.pouchMc = 0;
  s.hopperN = 0;
  s.hopperMc = 0;
  pay(sim, mc);
  if (s.gust !== null) {
    const g = s.gust;
    s.gust = null;
    sim.ev.push({ t: 'gustEnd', n: g.n, mc: g.mc, why: 'done' });
  }
  s.fanCd = 0;
  s.swarmAcc = 0;
  sim.ev.push({ t: 'lastOne', mc });
}

function refuse(sim: Sim, why: RefuseReason): false {
  sim.ev.push({ t: 'refused', why });
  return false;
}

/**
 * The free tube ride back to the Pass, from wherever the player stands, once
 * the protected sprinkle is the only one left and until the bell is rung.
 */
export function rideHome(sim: Sim): boolean {
  const s = sim.s;
  if (s.lastOne < 0 || s.endTick >= 0 || atPass(sim)) return refuse(sim, 'notYet');
  if (travelling(sim)) return refuse(sim, 'travelling');
  depart(sim, 'tube', TRAVEL.tubeTicks, { u: wrapTau(SPAWN.x / R_MAJOR), v: SPAWN.y / R_TUBE });
  return true;
}

/** Is the player within reach of the service bell? */
export function atBell(sim: Sim): boolean {
  const p = sim.s.p;
  const bell = passProp('bell');
  const dx = wrapPi(p.u) * R_MAJOR - bell.x;
  const dy = p.v * R_TUBE - bell.y;
  return dx * dx + dy * dy <= bell.range * bell.range;
}

/**
 * Ring the service bell at the Pass. On a clean donut, the first ring ends the
 * shift; any other ring is just a ring.
 */
export function ringBell(sim: Sim): boolean {
  const s = sim.s;
  if (travelling(sim)) return refuse(sim, 'travelling');
  if (!atBell(sim)) return refuse(sim, 'notAtBell');
  if (s.remaining === 0 && s.endTick < 0) {
    s.endTick = s.tick;
    s.review = s.finds[HAIR_INDEX] === FIND_TAKEN ? 5 : 4;
    // the progress record ends on the bell: not one left, at the time the shift ended
    pushProgress(s, s.tick, 0);
    // and the rest of the receipt, as the shift stood: the save goes on, and so do the wages and the walking
    s.endStats = [s.earned, s.money, s.p.dist];
    // the order is up: a ticket still on the rail can never be filled on the clean donut (none
    // could from the last one on), so it comes down as gone, and the rail waits for the last ticket
    for (const rt of s.rail) s.ticketState[rt.k] = TICKET_GONE;
    s.rail = [];
    sim.watchStale = true;
    sim.ev.push({ t: 'ending', review: s.review });
    return true;
  }
  sim.ev.push({ t: 'bell' });
  return true;
}

/** Picking the Hair up after the ending amends the review to five stars. */
export function amendReview(sim: Sim, k: number): void {
  const s = sim.s;
  if (k !== HAIR_INDEX || s.endTick < 0 || s.review >= 5) return;
  s.review = 5;
  sim.ev.push({ t: 'reviewAmended' });
}
