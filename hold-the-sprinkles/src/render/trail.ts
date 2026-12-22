// The glossy trail an area tool leaves (the feedback table's "Brush, scraper, vac": "a clean glossy trail is
// left"; JUICE-003; job M6-21). Where the brush, the scraper, the vac or the Glazier's deck took sprinkles in
// the last moment, the glaze is wet: its reflections sharper and brighter for 1.4 s, drying from the edge of
// each patch inward. The glaze's shader (donut.ts) draws it only as far as the glaze there is clean, so the
// trail never makes worked ground (a few stragglers left: D368) read as clean, and it is light, not paint.
//
// A ring of the last sixteen points where the tools were taking sprinkles (each a patch as wide as what was
// taken there), with one bound round all of them so that the shader passes over most of the view at once.

import { Vector4, type IUniform } from 'three';
import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../content/feedback.ts';
import { wrapPi } from '../sim/dmath.ts';
import { DU, DV, R_TUBE, V_MAX, ringAt } from '../sim/geom.ts';

const N = FEEDBACK_CAPS.trailPoints;

/** A new point closer than this share of its patch's radius to the last one, within this many seconds of it, refreshes that one. */
const SAME_SHARE = 0.45;
const SAME_SECS = 0.12;

/** How bright the wet glaze is at its wettest (a factor of the shader's own wet light), and fainter with reduced flashing. */
export const TRAIL_GLOSS = 1;
export const TRAIL_CALM = 0.6;

export class GlossTrail {
  /** Per point: its centre (cell x, y), radius (metres), and when it was laid (the trail's clock). */
  readonly uTrail: IUniform<Vector4[]> = { value: Array.from({ length: N }, () => new Vector4(0, 0, 0, -1e6)) };
  /** The clock now, how long a point stays wet, how many points, how strong. */
  readonly uTrailK: IUniform<Vector4> = { value: new Vector4(0, FEEDBACK_TIMES.trail, 0, TRAIL_GLOSS) };
  /** One circle round every live point: its centre (cell x, y) and radius (metres). */
  readonly uTrailB: IUniform<Vector4> = { value: new Vector4(0, 0, 0, 0) };
  /** For tests: points laid, and points wet now. */
  laid = 0;
  wet = 0;
  calm = false;
  private time = 0;
  private head = 0;
  private count = 0;
  /** u, v (radians), radius (metres) and time laid of each point. */
  private readonly pts = new Float64Array(N * 4);

  /** The tools took sprinkles about (u, v), over a patch `radius` metres across from there. */
  add(u: number, v: number, radius: number): void {
    const p = this.pts;
    if (this.count > 0) {
      const last = ((this.head + N - 1) % N) * 4;
      const d = Math.hypot(wrapPi(u - p[last]) * ringAt(v), (v - p[last + 1]) * R_TUBE);
      if (d < SAME_SHARE * Math.max(radius, p[last + 2]) && this.time - p[last + 3] < SAME_SECS) {
        p[last + 2] = Math.max(p[last + 2], radius);
        p[last + 3] = this.time;
        return;
      }
    }
    const i = this.head * 4;
    p[i] = u;
    p[i + 1] = v;
    p[i + 2] = radius;
    p[i + 3] = this.time;
    this.head = (this.head + 1) % N;
    this.count = Math.min(N, this.count + 1);
    this.laid++;
  }

  /** All dry, and the clock starts again from 0, so that it stays precise. */
  clear(): void {
    this.time = 0;
    this.count = 0;
    this.head = 0;
    this.wet = 0;
    this.uTrailK.value.z = 0;
  }

  /** Once a display frame: move the clock on, drop dried points, and hand the rest to the shader. */
  update(dt: number): void {
    const life = FEEDBACK_TIMES.trail;
    const p = this.pts;
    const out = this.uTrail.value;
    let n = 0;
    let cu = 0;
    let cv = 0;
    let u0 = 0;
    for (let k = 0; k < N; k++) {
      const i = k * 4;
      if (k >= this.count || this.time - p[i + 3] >= life) continue;
      if (n === 0) u0 = p[i];
      // the bound's centre: points measured round the ring from the first
      cu += wrapPi(p[i] - u0);
      cv += p[i + 1];
      out[n].set(p[i] / DU, (p[i + 1] + V_MAX) / DV, p[i + 2], p[i + 3]);
      n++;
    }
    this.wet = n;
    if (n === 0) {
      this.clear();
      return;
    }
    const mu = u0 + cu / n;
    const mv = cv / n;
    let reach = 0;
    for (let k = 0; k < n; k++) {
      const q = out[k];
      const d = Math.hypot(wrapPi(q.x * DU - mu) * ringAt(mv), (q.y * DV - V_MAX - mv) * R_TUBE);
      reach = Math.max(reach, d + q.z);
    }
    this.uTrailB.value.set(mu / DU, (mv + V_MAX) / DV, reach, 0);
    this.uTrailK.value.set(this.time, life, n, TRAIL_GLOSS * (this.calm ? TRAIL_CALM : 1));
    this.time += dt;
  }
}
