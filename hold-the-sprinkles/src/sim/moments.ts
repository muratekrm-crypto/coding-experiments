// Small moments (docs/SPEC.md, "Small moments"; D134): the mug drip, the
// housefly and the lunch rush, from content/moments.ts. Each comes due after a
// spacing of minutes of play drawn from the run's random stream, once the
// counter has passed its `from`; time away does not count. They only give:
// tiles dissolved and paid for, a tip, a doubled tip. Nothing waits on them,
// nothing is lost when they are ignored, and none of them counts down. The
// rush promises the next ticket, so it comes only when a ticket is to come, and
// one that waits goes once none can follow it any more: the deck done, or the
// last sprinkle the only one left. For that it asks the deck (tickets.ts),
// which in turn asks it what a ticket's tip is multiplied by: the two files
// import each other's functions, which only a running tick calls (nothing
// crosses while the modules load).

import { MOMENTS } from '../content/moments.ts';
import { tilesInRange } from './crew.ts';
import { TAU, dcos, dsin, wrapTau } from './dmath.ts';
import { recentIncome } from './finds.ts';
import { R_TUBE, TOTAL_SPRINKLES, V_MAX, ringAt, surfDist, tileAt, tileCenterU, tileCenterV } from './geom.ts';
import { rngFloat, rngInt } from './hash.ts';
import { propAt } from './player.ts';
import { pay, sweepTile } from './removal.ts';
import { SRC_MOMENT, TICK_HZ, type Sim } from './state.ts';
import { deckDone, ticketToCome } from './tickets.ts';
import { travelling } from './travel.ts';

/** The three moments' places in the table. */
export const MOMENT_MUG = MOMENTS.findIndex((m) => m.id === 'mugDrip');
export const MOMENT_FLY = MOMENTS.findIndex((m) => m.id === 'housefly');
export const MOMENT_RUSH = MOMENTS.findIndex((m) => m.id === 'lunchRush');

const TICKS_PER_MIN = 3600;
/** A moment that found nothing to do (no open tile near, the player in a tube) looks again this much later. */
const RETRY_TICKS = TICKS_PER_MIN;
/** Keeps a landing fly off the very edge of the frosting (radians of v). */
const EDGE = 0.01;
/** How many spots a fly tries before it gives up landing this time (a spot must be on certified ground, clear of the furniture). */
const LAND_TRIES = 8;

/** Ticks of play until moment k comes due again: its spacing, drawn between its two numbers. */
function spacing(sim: Sim, k: number): number {
  const [a, b] = MOMENTS[k].every;
  return Math.round((a + rngFloat(sim.s.rng) * (b - a)) * TICKS_PER_MIN);
}

/** The most a moment's clock can hold: its longest spacing (a look again a minute later is shorter). */
export function momentLeftMax(k: number): number {
  return Math.round(MOMENTS[k].every[1] * TICKS_PER_MIN);
}

/** Ticks from the mug being lifted to its drip landing. */
export const DRIP_FALL_TICKS = Math.round(MOMENTS[MOMENT_MUG].params.landSecs * TICK_HZ);

/**
 * One tick of play: a rush that no ticket can follow any more goes, a drip on
 * its way falls, the clocks run, a moment that is due happens, a fly waiting is
 * watched.
 */
export function updateMoments(sim: Sim): void {
  const s = sim.s;
  // with one sprinkle left, everything else stops (endgame.ts): no ticket comes after it, so a rush waiting goes
  if (s.lastOne >= 0) {
    s.rush = 0;
    return;
  }
  // and once the deck can deal nothing more (looked at once a second, on the tick the deck deals)
  if (s.rush !== 0 && s.tick % 60 === 0 && deckDone(sim)) s.rush = 0;
  if (s.dripLeft > 0 && --s.dripLeft === 0) landDrip(sim);
  const removed = TOTAL_SPRINKLES - s.remaining;
  for (let k = 0; k < MOMENTS.length; k++) {
    const m = MOMENTS[k];
    if (s.momentLeft[k] < 0) {
      // the first comes a spacing after the counter passes `from`
      if (removed >= m.from) s.momentLeft[k] = spacing(sim, k);
      continue;
    }
    // the next fly waits until this one has been shooed, the next drip until this one has landed
    if (k === MOMENT_FLY && s.fly !== 0) continue;
    if (k === MOMENT_MUG && s.dripLeft !== 0) continue;
    s.momentLeft[k] = Math.max(0, s.momentLeft[k] - (m.rate === undefined ? 1 : sim.d[m.rate]));
    if (s.momentLeft[k] > 0) continue;
    s.momentLeft[k] = happen(sim, k) ? spacing(sim, k) : RETRY_TICKS;
  }
  if (s.fly !== 0) watchFly(sim);
}

function happen(sim: Sim, k: number): boolean {
  if (k === MOMENT_MUG) return lift(sim);
  if (k === MOMENT_FLY) return land(sim);
  return rush(sim);
}

/** A tile the drip may take: something left on it (a tile is finished exactly when nothing is), in a certified zone. */
function dripTakes(sim: Sim, t: number): boolean {
  const s = sim.s;
  return s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1;
}

/**
 * The giant hand lifts the mug: a drip falls toward a tile the drip may take
 * within `nearMetres` of the player (any of them, by the stream), for it and the
 * nearest such tiles around it, `tiles` in all. It lands `landSecs` later
 * (landDrip). With no such tile near (or the player in a tube), it looks again
 * a minute later.
 */
function lift(sim: Sim): boolean {
  const s = sim.s;
  if (travelling(sim)) return false;
  const p = MOMENTS[MOMENT_MUG].params;
  const near = tilesInRange(s.p.u, s.p.v, p.nearMetres).filter((t) => dripTakes(sim, t));
  if (near.length === 0) return false;
  const first = near[rngInt(s.rng, near.length)];
  const tiles = [first];
  for (const t of tilesInRange(tileCenterU(first), tileCenterV(first), p.clusterMetres)) {
    if (tiles.length >= p.tiles) break;
    if (t !== first && dripTakes(sim, t)) tiles.push(t);
  }
  s.dripTiles = tiles;
  s.dripLeft = DRIP_FALL_TICKS;
  sim.ev.push({ t: 'mugLifted', tiles: tiles.slice(), u: tileCenterU(first), v: tileCenterV(first), ticks: DRIP_FALL_TICKS });
  return true;
}

/**
 * The drip lands: each of its tiles that is still open (the player may have
 * finished one meanwhile) is finished as by Clean Sweep and paid at its zone's
 * rate, to nobody's account (SRC_MOMENT). It lands even when none is: the drip
 * has fallen, and that is all.
 */
function landDrip(sim: Sim): void {
  const s = sim.s;
  const r0 = s.remaining;
  const v0 = s.valueBy[SRC_MOMENT];
  const tiles = s.dripTiles.filter((t) => dripTakes(sim, t));
  for (const t of tiles) sweepTile(sim, t, SRC_MOMENT);
  s.dripTiles = [];
  s.momentN[MOMENT_MUG]++;
  sim.ev.push({ t: 'drip', tiles, n: r0 - s.remaining, mc: s.valueBy[SRC_MOMENT] - v0 });
}

/**
 * A housefly lands near the player (not while they ride a tube: it waits for
 * them), carrying a tip of `tipSecs` of the last ten minutes' income, fixed now
 * as a ticket's is. With nothing earned in ten minutes it looks again a minute
 * later: a fly never leaves nothing.
 */
function land(sim: Sim): boolean {
  if (travelling(sim)) return false;
  const mc = Math.floor(MOMENTS[MOMENT_FLY].params.tipSecs * recentIncome(sim, 600) * sim.d.tipMult);
  if (mc <= 0) return false;
  sim.s.flyMc = mc;
  if (placeFly(sim)) return true;
  sim.s.flyMc = 0;
  return false;
}

/** Is the ground at (u, v) in a certified zone? */
function certifiedAt(sim: Sim, u: number, v: number): boolean {
  return sim.s.zoneCert[sim.world.tileZone[tileAt(u, v)]] === 1;
}

/**
 * Put the fly down between `landMin` and `landMetres` from the player, on the
 * frosting of a certified zone (nothing points at anything beyond the line),
 * and somewhere the player can stand, not among the furniture of the Pass,
 * where it would sit inside a prop, out of sight and out of reach: the first of
 * a few spots drawn from the stream that is all three. False when none was.
 */
function placeFly(sim: Sim): boolean {
  const s = sim.s;
  const p = MOMENTS[MOMENT_FLY].params;
  for (let i = 0; i < LAND_TRIES; i++) {
    const a = rngFloat(s.rng) * TAU;
    const d = p.landMin + rngFloat(s.rng) * (p.landMetres - p.landMin);
    const v = s.p.v + (d * dsin(a)) / R_TUBE;
    if (Math.abs(v) > V_MAX - EDGE) continue;
    const u = wrapTau(s.p.u + (d * dcos(a)) / ringAt(0.5 * (s.p.v + v)));
    if (!certifiedAt(sim, u, v) || propAt(u, v)) continue;
    s.fly = 1;
    s.flyU = u;
    s.flyV = v;
    sim.ev.push({ t: 'flyLanded', u, v, mc: s.flyMc });
    return true;
  }
  return false;
}

/**
 * A fly waits as long as it takes. Walking up to it (within `shooMetres`)
 * shoos it, and it leaves its tip; a player who walks off (beyond
 * `followMetres`) is followed, and it lands near them again, once they stand on
 * certified ground (until then it stays where it is).
 */
function watchFly(sim: Sim): void {
  const s = sim.s;
  if (travelling(sim)) return;
  const p = MOMENTS[MOMENT_FLY].params;
  const d = surfDist(s.p.u, s.p.v, s.flyU, s.flyV);
  if (d <= p.shooMetres) {
    const mc = s.flyMc;
    pay(sim, mc);
    s.tipsMc += mc;
    s.fly = 0;
    s.flyU = 0;
    s.flyV = 0;
    s.flyMc = 0;
    s.momentN[MOMENT_FLY]++;
    sim.ev.push({ t: 'flyShooed', mc });
  } else if (d > p.followMetres && certifiedAt(sim, s.p.u, s.p.v)) placeFly(sim);
}

/**
 * The lunch rush: the next ticket to print pays double. One waiting is enough:
 * another adds nothing. It comes only when a ticket is to come to use it (one
 * the deck can deal now, or one whose progress point is still ahead:
 * tickets.ts), for which a ticket filled or swapped makes room; with none, it
 * looks again a minute later.
 */
function rush(sim: Sim): boolean {
  const s = sim.s;
  if (s.rush !== 0) return true;
  if (!ticketToCome(sim)) return false;
  s.rush = 1;
  sim.ev.push({ t: 'lunchRush' });
  return true;
}

/** What the next ticket's tip is multiplied by: the rush's while it waits, else 1. */
export function rushMult(sim: Sim): number {
  return sim.s.rush !== 0 ? MOMENTS[MOMENT_RUSH].params.tipMult : 1;
}

/** A ticket printed with a tip while the rush waited: the rush is served (one printed without a tip leaves it waiting). */
export function serveRush(sim: Sim, ticket: number, slot: number, tip: number): void {
  const s = sim.s;
  if (s.rush === 0 || tip <= 0) return;
  s.rush = 0;
  s.momentN[MOMENT_RUSH]++;
  sim.ev.push({ t: 'rushServed', ticket, slot });
}
