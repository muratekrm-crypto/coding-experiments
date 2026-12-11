// The light narrows to a spotlight on the last sprinkle (docs/SPEC.md, "The
// last sprinkle": "There the light narrows to a spotlight, the counter reads
// 1"). From the moment the protected sprinkle is the only one left until the
// bell is rung, coming within SPOT.near of it narrows the light: a circle of
// light closes in on it from SPOT.wide to SPOT.radius while the rest of the
// donut, the room and the sky go down to a share of their light (never dark:
// there is only the one sprinkle to see, and it is in the light). Walking off
// past SPOT.away opens it again; so does the bell, more slowly. The glaze, the
// sprinkles, the furniture and the crew read it in the shared lighting chunk
// (spotAt in glsl.ts); the room, the fog and the clear colour are scaled by
// the renderer. Reads state only; no three.js here, so the rules tests can
// check it.

import { lastSprinkleAt } from '../sim/endgame.ts';
import { surfDist } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';

export const SPOT = {
  /** The light narrows once the player comes this close to the last one, and opens again past `away`, metres. */
  near: 9,
  away: 15,
  /** The circle of light at its narrowest, and where it closes in from, metres. */
  radius: 1.1,
  wide: 30,
  /** At full narrowing: light outside the circle on the donut, on the room beyond it, and inside the circle (shares of full). */
  dim: 0.26,
  room: 0.22,
  lift: 1.15,
  /** Seconds to narrow all the way, and to open again. */
  narrow: 1.6,
  open: 2.4,
} as const;

function smooth(x: number): number {
  return x * x * (3 - 2 * x);
}

export class SpotlightClock {
  /** How far the light has narrowed, 0..1, along the way (eased with `share`). */
  k = 0;
  private want = 0;
  /** Where the last one lies, for the circle's centre (u, v). */
  readonly at = { u: 0, v: 0 };

  /** A new world: the light as it should be there and then, with no easing. */
  snap(sim: Sim, u: number, v: number): void {
    const at = lastSprinkleAt(sim.world);
    this.at.u = at.u;
    this.at.v = at.v;
    this.want = 0;
    this.want = this.target(sim, u, v);
    this.k = this.want;
  }

  /** Follow the state and where the player stands; true when the light changed. */
  update(sim: Sim, u: number, v: number, dt: number): boolean {
    this.want = this.target(sim, u, v);
    if (this.k === this.want) return false;
    if (this.want > this.k) this.k = Math.min(this.want, this.k + dt / SPOT.narrow);
    else this.k = Math.max(this.want, this.k - dt / SPOT.open);
    // steps of a frame's time do not add up to exactly 1: the last sliver is taken with the step before it
    if (Math.abs(this.want - this.k) < 1e-9) this.k = this.want;
    return true;
  }

  /** How far the light has narrowed, eased: what the shaders are given. */
  get share(): number {
    return smooth(this.k);
  }

  /** The circle of light now, metres: wide as it starts to narrow, SPOT.radius at the end. */
  get radius(): number {
    return SPOT.wide + (SPOT.radius - SPOT.wide) * this.share;
  }

  /** The light at full narrowing, or open: from the last one alone until the bell, near it (with some slack on the way out). */
  private target(sim: Sim, u: number, v: number): number {
    const s = sim.s;
    if (s.lastOne < 0 || s.endTick >= 0) return 0;
    const d = surfDist(u, v, this.at.u, this.at.v);
    if (d <= SPOT.near) return 1;
    if (d >= SPOT.away) return 0;
    return this.want;
  }
}
