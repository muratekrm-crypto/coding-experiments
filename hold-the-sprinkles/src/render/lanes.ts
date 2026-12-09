// The faint guide for lane work with the scraper (the brief: "a faint guide
// showing the edge of the previous lane"). It remembers the last straight run
// the blade made and points at the edge of that lane on the player's side, so
// the next lane can be laid alongside without a gap or much overlap.
// Decoration only: it watches the player and decides nothing in the rules.

import { wrapPi } from '../sim/dmath.ts';
import { R_TUBE, ringAt, surfDist } from '../sim/geom.ts';

/** A run shorter than this is not a lane (a nudge, a turn on the spot). */
export const MIN_RUN = 3;
/** Turning further than this from the run's own direction ends it, radians. */
export const TURN = 0.5;

export interface LaneRun {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Direction of the run in the tangent plane, radians from +u toward +v. */
  dir: number;
  /** Half the blade width, metres. */
  half: number;
  len: number;
}

export interface GuideLine {
  /** A point on the guide. */
  u: number;
  v: number;
  /** Its direction, as a unit vector in metres along +u and +v. */
  cos: number;
  sin: number;
}

export class LaneGuide {
  prev: LaneRun | null = null;
  private cur: LaneRun | null = null;

  /** Once a frame: where the feet are, the walking heading, whether the blade is at work, and half its width. */
  update(u: number, v: number, yaw: number, working: boolean, half: number): void {
    if (!working) {
      this.finish();
      return;
    }
    const cur = this.cur;
    if (cur && cur.len > 1 && Math.abs(wrapPi(yaw - cur.dir)) > TURN) this.finish();
    if (!this.cur) {
      this.cur = { u0: u, v0: v, u1: u, v1: v, dir: yaw, half, len: 0 };
      return;
    }
    const run = this.cur;
    run.u1 = u;
    run.v1 = v;
    run.half = half;
    run.len = surfDist(run.u0, run.v0, u, v);
    // once it is long enough, the run's own direction is where it actually went
    if (run.len > 1) {
      const ring = ringAt(0.5 * (run.v0 + v));
      run.dir = Math.atan2((v - run.v0) * R_TUBE, wrapPi(u - run.u0) * ring);
    }
  }

  private finish(): void {
    if (this.cur && this.cur.len >= MIN_RUN) this.prev = this.cur;
    this.cur = null;
  }

  /** The guide for a player standing at (u, v): the previous lane's edge on their side, or null. */
  guide(u: number, v: number): GuideLine | null {
    const r = this.prev;
    if (!r) return null;
    const c = Math.cos(r.dir);
    const s = Math.sin(r.dir);
    const ring = ringAt(0.5 * (r.v0 + v));
    const dx = wrapPi(u - r.u0) * ring;
    const dy = (v - r.v0) * R_TUBE;
    const side = c * dy - s * dx >= 0 ? 1 : -1;
    // the normal (-s, c) points to the +side
    const ox = -s * r.half * side;
    const oy = c * r.half * side;
    return { u: r.u0 + ox / ringAt(r.v0), v: r.v0 + oy / R_TUBE, cos: c, sin: s };
  }

  reset(): void {
    this.prev = null;
    this.cur = null;
  }
}
