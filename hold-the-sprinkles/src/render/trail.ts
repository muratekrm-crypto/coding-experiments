// The glossy trail an area tool leaves (the feedback table's "Brush, scraper, vac": "a clean glossy trail is
// left"; JUICE-003; job M6-21). Where the brush, the scraper, the vac or the Glazier's deck took sprinkles in
// the last moment, the glaze is wet: its reflections sharper and brighter for 1.4 s, drying from the edge of
// each patch inward. The glaze's shader (donut.ts) draws it only as far as the glaze there is clean, so the
// trail never makes worked ground (a few stragglers left: D368) read as clean, and it is light, not paint.
//
// The glaze keeps the tool's own mark while it is wet: the brush's bristles leave lines along the way they were drawn, the blade a
// smooth band with a low lip along either side, and the vac nothing but the shine. A finished tile stays wet, too, once its gloss wipe has
// crossed it.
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

/** What laid a point: the vac (the shine only), the brush, a blade (the scraper's, the deck's), a finished tile's wipe. */
export const WET_VAC = 0;
export const WET_BRUSH = 1;
export const WET_BLADE = 2;
export const WET_TILE = 3;

export class GlossTrail {
  /** Per point: its centre (cell x, y), radius (metres), and when it was laid (the trail's clock). */
  readonly uTrail: IUniform<Vector4[]> = { value: Array.from({ length: N }, () => new Vector4(0, 0, 0, -1e6)) };
  /** ... and the way it was drawn (cos, sin in metres along u, v), what laid it (WET_*), and a seed for its lines. */
  readonly uTrailWay: IUniform<Vector4[]> = { value: Array.from({ length: N }, () => new Vector4(1, 0, 0, 0)) };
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
  /** ... and its heading and what laid it. */
  private readonly way = new Float64Array(N * 2);

  /** The tools took sprinkles about (u, v), over a patch `radius` metres across from there, drawn along `heading` (radians from +u toward +v). */
  add(u: number, v: number, radius: number, heading = 0, kind = WET_VAC): void {
    const p = this.pts;
    if (this.count > 0) {
      const last = (this.head + N - 1) % N;
      const l = last * 4;
      const du = wrapPi(u - p[l]) * ringAt(v);
      const dv = (v - p[l + 1]) * R_TUBE;
      if (this.way[last * 2 + 1] === kind && Math.sqrt(du * du + dv * dv) < SAME_SHARE * Math.max(radius, p[l + 2]) && this.time - p[l + 3] < SAME_SECS) {
        p[l + 2] = Math.max(p[l + 2], radius);
        p[l + 3] = this.time;
        return;
      }
    }
    this.lay(u, v, radius, heading, kind, 0);
    this.laid++;
  }

  /** The tile about (u, v) is finished: wet once its gloss wipe has crossed it, `delay` seconds from now. */
  tile(u: number, v: number, radius: number, delay: number): void {
    this.lay(u, v, radius, 0, WET_TILE, delay);
  }

  private lay(u: number, v: number, radius: number, heading: number, kind: number, delay: number): void {
    const i = this.head * 4;
    const p = this.pts;
    p[i] = u;
    p[i + 1] = v;
    p[i + 2] = radius;
    p[i + 3] = this.time + delay;
    this.way[this.head * 2] = heading;
    this.way[this.head * 2 + 1] = kind;
    this.head = (this.head + 1) % N;
    this.count = Math.min(N, this.count + 1);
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
    // (the newest first: it is the wettest, and the shader passes over every point that cannot be wetter than what it has)
    for (let j = 1; j <= this.count; j++) {
      const k = (this.head + N - j) % N;
      const i = k * 4;
      if (this.time - p[i + 3] >= life) continue;
      if (n === 0) u0 = p[i];
      // the bound's centre: points measured round the ring from the first
      cu += wrapPi(p[i] - u0);
      cv += p[i + 1];
      out[n].set(p[i] / DU, (p[i + 1] + V_MAX) / DV, p[i + 2], p[i + 3]);
      const a = this.way[k * 2];
      this.uTrailWay.value[n].set(Math.cos(a), Math.sin(a), this.way[k * 2 + 1], (p[i + 3] * 7.31 + k * 0.37) % 1);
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
