// Deck building helpers: ribbons along a path (Polyline) with a road elevation function.
// Lateral offsets t are measured to the right of travel; heights dy are relative to the road.
import { MeshBuilder } from './builder.js';

export class PathStrips {
  /**
   * @param {import('./frame.js').Polyline} path
   * @param {(S:number)=>number} roadY  road surface elevation at arc length S
   * @param {number} step sample spacing (m)
   */
  constructor(path, roadY, step = 10, S0 = 0, S1 = path.length) {
    this.path = path;
    this.roadY = roadY;
    this.samples = path.sample(step, S0, S1).map((q) => ({ ...q, y: roadY(q.S), rx: -q.tz, rz: q.tx }));
  }

  at(q, t, dy) {
    return [q.x + q.rx * t, q.y + dy, q.z + q.rz * t];
  }

  /**
   * Horizontal ribbon between lateral offsets t0 < t1 at height dy (faces up, or down with
   * opts.down). t0/t1 may be functions of S. uv = (S, t).
   */
  flat(b, filter, t0, t1, dy, color, opts = {}) {
    b.color(color).glow(opts.glow ?? 0.1);
    if (opts.lattice) b.lattice(...opts.lattice);
    const S = this.samples;
    for (let i = 0; i < S.length - 1; i++) {
      const A = S[i];
      const B = S[i + 1];
      if (filter && !filter((A.S + B.S) / 2)) continue;
      const a0 = typeof t0 === 'function' ? t0(A.S) : t0;
      const a1 = typeof t1 === 'function' ? t1(A.S) : t1;
      const b0 = typeof t0 === 'function' ? t0(B.S) : t0;
      const b1 = typeof t1 === 'function' ? t1(B.S) : t1;
      const dA = typeof dy === 'function' ? dy(A.S) : dy;
      const dB = typeof dy === 'function' ? dy(B.S) : dy;
      const p0 = this.at(A, a0, dA);
      const p1 = this.at(A, a1, dA);
      const p2 = this.at(B, b1, dB);
      const p3 = this.at(B, b0, dB);
      const ny = opts.down ? -1 : 1;
      const i0 = b.vert(p0[0], p0[1], p0[2], 0, ny, 0, A.S, a0);
      const i1 = b.vert(p1[0], p1[1], p1[2], 0, ny, 0, A.S, a1);
      const i2 = b.vert(p2[0], p2[1], p2[2], 0, ny, 0, B.S, b1);
      const i3 = b.vert(p3[0], p3[1], p3[2], 0, ny, 0, B.S, b0);
      if (ny > 0) b.quadIdx(i0, i1, i2, i3);
      else b.quadIdx(i0, i3, i2, i1);
    }
  }

  /**
   * Vertical wall at lateral offset t from dy0 to dy1 facing +t (side = 1) or -t (side = -1).
   * uv = (S + uOffset, height above dy0 + v0).
   */
  wall(b, filter, t, dy0, dy1, side, color, opts = {}) {
    b.color(color).glow(opts.glow ?? 0.1);
    if (opts.lattice) b.lattice(...opts.lattice);
    const S = this.samples;
    const uo = opts.uOffset ?? 0;
    for (let i = 0; i < S.length - 1; i++) {
      const A = S[i];
      const B = S[i + 1];
      if (filter && !filter((A.S + B.S) / 2)) continue;
      const ta = typeof t === 'function' ? t(A.S) : t;
      const tb = typeof t === 'function' ? t(B.S) : t;
      const lo = (q) => (typeof dy0 === 'function' ? dy0(q.S) : dy0);
      const hi = (q) => (typeof dy1 === 'function' ? dy1(q.S) : dy1);
      const p0 = this.at(A, ta, lo(A));
      const p1 = this.at(B, tb, lo(B));
      const p2 = this.at(B, tb, hi(B));
      const p3 = this.at(A, ta, hi(A));
      const nx = A.rx * side;
      const nz = A.rz * side;
      const v0 = opts.v0 ?? 0;
      const i0 = b.vert(p0[0], p0[1], p0[2], nx, 0, nz, A.S + uo, v0);
      const i1 = b.vert(p1[0], p1[1], p1[2], nx, 0, nz, B.S + uo, v0);
      const i2 = b.vert(p2[0], p2[1], p2[2], nx, 0, nz, B.S + uo, v0 + hi(B) - lo(B));
      const i3 = b.vert(p3[0], p3[1], p3[2], nx, 0, nz, A.S + uo, v0 + hi(A) - lo(A));
      if (side > 0) b.quadIdx(i0, i1, i2, i3);
      else b.quadIdx(i0, i3, i2, i1);
    }
  }

  /** Closed box-section ribbon (t0 < t1, dy0 < dy1). */
  box(b, filter, t0, t1, dy0, dy1, color, opts = {}) {
    this.flat(b, filter, t0, t1, dy1, color, opts);
    this.flat(b, filter, t0, t1, dy0, color, { ...opts, down: true });
    this.wall(b, filter, t1, dy0, dy1, 1, color, opts);
    this.wall(b, filter, t0, dy0, dy1, -1, color, opts);
  }

  /** Trapezoidal box girder (streamlined): top width t0..t1, bottom inset by `inset`, depth d. */
  girder(b, filter, t0, t1, dyTop, depth, inset, color, opts = {}) {
    this.flat(b, filter, t0, t1, dyTop, color, opts);
    this.flat(b, filter, t0 + inset, t1 - inset, dyTop - depth, color, { ...opts, down: true });
    // sloped sides as two walls each (outer lip + slope)
    const S = this.samples;
    b.color(color).glow(opts.glow ?? 0.1);
    for (let i = 0; i < S.length - 1; i++) {
      const A = S[i];
      const B = S[i + 1];
      if (filter && !filter((A.S + B.S) / 2)) continue;
      for (const side of [-1, 1]) {
        const tTop = side > 0 ? t1 : t0;
        const tBot = side > 0 ? t1 - inset : t0 + inset;
        const lip = Math.min(1.2, depth * 0.3);
        const quad = (ta, da, tb, db) => {
          const p0 = this.at(A, ta, da);
          const p1 = this.at(B, ta, da);
          const p2 = this.at(B, tb, db);
          const p3 = this.at(A, tb, db);
          const nx = A.rx * side;
          const nz = A.rz * side;
          const ny = (ta - tb) * side < 0 ? -0.5 : 0;
          const i0 = b.vert(p0[0], p0[1], p0[2], nx, ny, nz, A.S, da);
          const i1 = b.vert(p1[0], p1[1], p1[2], nx, ny, nz, B.S, da);
          const i2 = b.vert(p2[0], p2[1], p2[2], nx, ny, nz, B.S, db);
          const i3 = b.vert(p3[0], p3[1], p3[2], nx, ny, nz, A.S, db);
          if (side > 0) b.quadIdx(i0, i1, i2, i3);
          else b.quadIdx(i0, i3, i2, i1);
        };
        // lower (sloped) part first from bottom edge up to the lip, then the vertical lip
        quad(tBot, dyTop - depth, tTop, dyTop - lip);
        quad(tTop, dyTop - lip, tTop, dyTop);
      }
    }
  }

  /** Samples every `every`-th with a callback (for bents, lamps …). */
  each(every, fn) {
    for (let i = 0; i < this.samples.length; i += every) fn(this.samples[i], i);
  }
}

/** Convenience: new builders keyed by name. */
export function builders(names, opts = {}) {
  const out = {};
  for (const n of names) out[n] = new MeshBuilder(opts[n] || {});
  return out;
}
