// Small moments (docs/SPEC.md, "Small moments"; D134): the mug drip, the
// housefly and the lunch rush, from content/moments.ts. Each comes due after a
// spacing of minutes of play drawn from the run's random stream, once the
// counter has passed its `from`; time away does not count. They only give:
// tiles dissolved and paid for, a tip, a doubled tip. Nothing waits on them,
// nothing is lost when they are ignored, and none of them counts down.

import { MOMENTS } from '../content/moments.ts';
import { tilesInRange } from './crew.ts';
import { TAU, dcos, dsin, wrapTau } from './dmath.ts';
import { recentIncome } from './finds.ts';
import { R_TUBE, TOTAL_SPRINKLES, V_MAX, ringAt, surfDist, tileAt, tileCenterU, tileCenterV } from './geom.ts';
import { rngFloat, rngInt } from './hash.ts';
import { pay, sweepTile } from './removal.ts';
import { SRC_MOMENT, type Sim } from './state.ts';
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
/** How many spots a fly tries before it gives up landing this time (a spot must be on certified ground). */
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

/** One tick of play: the clocks run, a moment that is due happens, a fly waiting is watched. */
export function updateMoments(sim: Sim): void {
  const s = sim.s;
  const removed = TOTAL_SPRINKLES - s.remaining;
  for (let k = 0; k < MOMENTS.length; k++) {
    const m = MOMENTS[k];
    if (s.momentLeft[k] < 0) {
      // the first comes a spacing after the counter passes `from`
      if (removed >= m.from) s.momentLeft[k] = spacing(sim, k);
      continue;
    }
    // the next fly waits until this one has been shooed
    if (k === MOMENT_FLY && s.fly !== 0) continue;
    s.momentLeft[k] = Math.max(0, s.momentLeft[k] - (m.rate === undefined ? 1 : sim.d[m.rate]));
    if (s.momentLeft[k] > 0) continue;
    s.momentLeft[k] = happen(sim, k) ? spacing(sim, k) : RETRY_TICKS;
  }
  if (s.fly !== 0) watchFly(sim);
}

function happen(sim: Sim, k: number): boolean {
  if (k === MOMENT_MUG) return drip(sim);
  if (k === MOMENT_FLY) return land(sim);
  return rush(sim);
}

/** A tile the drip may take: something left on it (a tile is finished exactly when nothing is), in a certified zone. */
function dripTakes(sim: Sim, t: number): boolean {
  const s = sim.s;
  return s.tileRem[t] > 0 && s.zoneCert[sim.world.tileZone[t]] === 1;
}

/**
 * The giant hand lifts the mug: a drip lands on a tile the drip may take within
 * `nearMetres` of the player (any of them, by the stream), and dissolves it and
 * the nearest such tiles around it, `tiles` in all, each finished as by Clean
 * Sweep and paid at its zone's rate, to nobody's account (SRC_MOMENT). With no
 * such tile near (or the player in a tube), it looks again a minute later.
 */
function drip(sim: Sim): boolean {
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
  const r0 = s.remaining;
  const v0 = s.valueBy[SRC_MOMENT];
  for (const t of tiles) sweepTile(sim, t, SRC_MOMENT);
  s.momentN[MOMENT_MUG]++;
  sim.ev.push({ t: 'drip', tiles, n: r0 - s.remaining, mc: s.valueBy[SRC_MOMENT] - v0 });
  return true;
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
 * frosting of a certified zone (nothing points at anything beyond the line):
 * the first of a few spots drawn from the stream that is both. False when none was.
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
    if (!certifiedAt(sim, u, v)) continue;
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

/** The lunch rush: the next ticket to print pays double. One waiting is enough: another adds nothing. */
function rush(sim: Sim): boolean {
  const s = sim.s;
  if (s.rush === 0) {
    s.rush = 1;
    sim.ev.push({ t: 'lunchRush' });
  }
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
