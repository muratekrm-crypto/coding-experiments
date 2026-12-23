// Looking at a model without a graphics card, for tests of how it is made (models.test.ts): a view of it straight on
// from any side, the nearest face at every point, and the lines where two of its faces meet, softly or in a knife edge.

import type { MeshBuilder } from '../../src/render/build.ts';

/** What a view shows at each of its points: the face (its index, -1 where there is nothing) and whether that face looks this way. */
export interface Look {
  w: number;
  h: number;
  face: Int32Array;
  toward: Uint8Array;
}

/** How finely a model is looked at: points across the longer side of the view. */
const ACROSS = 160;

type V3 = readonly [number, number, number];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * The model seen straight on from `from` (the way from the model to the eye), nothing hidden but by its own parts.
 * Its faces from number `both` on are drawn from both sides (the signs' pictures are).
 */
export function lookAt(b: MeshBuilder, from: V3, both = Infinity): Look {
  const z = unit(from);
  const x = unit(cross(Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1], z));
  const y = cross(z, x);
  const n = b.pos.length / 3;
  const p = new Float64Array(n * 3);
  const lo = [Infinity, Infinity];
  const hi = [-Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const v: V3 = [b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]];
    p.set([dot(v, x), dot(v, y), dot(v, z)], i * 3);
    for (let d = 0; d < 2; d++) {
      lo[d] = Math.min(lo[d], p[i * 3 + d]);
      hi[d] = Math.max(hi[d], p[i * 3 + d]);
    }
  }
  const step = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / ACROSS;
  const w = Math.ceil((hi[0] - lo[0]) / step) + 1;
  const h = Math.ceil((hi[1] - lo[1]) / step) + 1;
  const face = new Int32Array(w * h).fill(-1);
  const toward = new Uint8Array(w * h);
  const near = new Float64Array(w * h).fill(-Infinity);
  for (let t = 0; t < b.idx.length; t += 3) {
    const [i, j, k] = [b.idx[t] * 3, b.idx[t + 1] * 3, b.idx[t + 2] * 3];
    const q = [i, j, k].map((c) => [(p[c] - lo[0]) / step, (p[c + 1] - lo[1]) / step]);
    const area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0])));
    const x1 = Math.min(w - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1])));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const [cx, cy] = [px + 0.5, py + 0.5];
        const u = ((q[1][0] - cx) * (q[2][1] - cy) - (q[2][0] - cx) * (q[1][1] - cy)) / area;
        const v = ((q[2][0] - cx) * (q[0][1] - cy) - (q[0][0] - cx) * (q[2][1] - cy)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const depth = u * p[i + 2] + v * p[j + 2] + (1 - u - v) * p[k + 2];
        const at = py * w + px;
        const facing = area > 0 || t / 3 >= both ? 1 : 0;
        // of a sheet's two sides, lying one on the other, the one that looks this way is seen
        if (depth < near[at] - 1e-7 || (depth < near[at] + 1e-7 && toward[at] >= facing)) continue;
        near[at] = depth;
        face[at] = t / 3;
        toward[at] = facing;
      }
    }
  }
  return { w, h, face, toward };
}

/** Of all the points where the view shows the model, the share at which its nearest face looks away (and is not drawn: one sees into it). */
export function holes(look: Look): number {
  let seen = 0;
  let away = 0;
  for (let i = 0; i < look.face.length; i++) {
    if (look.face[i] < 0) continue;
    seen++;
    if (look.toward[i] === 0) away++;
  }
  return away / seen;
}

/** The different paints a view shows, and the largest share of it that is one flat face of one paint. */
export function blank(b: MeshBuilder, look: Look): { paints: number; flat: number } {
  const paints = new Set<string>();
  const flats = new Map<string, number>();
  let seen = 0;
  for (const f of look.face) {
    if (f < 0) continue;
    seen++;
    const c = b.idx[f * 3];
    const paint = [b.col[c * 4], b.col[c * 4 + 1], b.col[c * 4 + 2], b.surf[c * 4 + 2]].map((v) => v.toFixed(2)).join();
    paints.add(paint);
    const flat = paint + [0, 1, 2].map((d) => b.nor[c * 3 + d].toFixed(1)).join();
    flats.set(flat, (flats.get(flat) ?? 0) + 1);
  }
  return { paints: paints.size, flat: Math.max(...flats.values()) / seen };
}

/** The edges of a model where its surface turns outward, metres of them. */
export interface Edges {
  /** Where it turns a little (5 to 35 degrees), as a round thing made of flat faces does, and how much of that shows as a crease. */
  round: number;
  creased: number;
  /** Where it turns a corner (more than 35 degrees), and how much of that is a knife edge: from one face's light to the other's with nothing between. */
  corner: number;
  knife: number;
}

const cosOf = (deg: number): number => Math.cos((deg * Math.PI) / 180);
const [LITTLE, CORNER, SAME] = [cosOf(5), cosOf(35), cosOf(4)];

export function edgesOf(b: MeshBuilder): Edges {
  const names = Array.from({ length: b.pos.length / 3 }, (_, c) => [0, 1, 2].map((d) => Math.round(b.pos[c * 3 + d] * 1e5)).join());
  const open = new Map<string, { a: number; b: number; n: V3; far: V3 }>();
  const e: Edges = { round: 0, creased: 0, corner: 0, knife: 0 };
  const at = (c: number): V3 => [b.pos[c * 3], b.pos[c * 3 + 1], b.pos[c * 3 + 2]];
  const minus = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const shade = (c: number): V3 => unit([b.nor[c * 3], b.nor[c * 3 + 1], b.nor[c * 3 + 2]]);
  for (let t = 0; t < b.idx.length; t += 3) {
    const tri = [b.idx[t], b.idx[t + 1], b.idx[t + 2]];
    const n = unit(cross(minus(at(tri[1]), at(tri[0])), minus(at(tri[2]), at(tri[0]))));
    for (let s = 0; s < 3; s++) {
      const [i, j, k] = [tri[s], tri[(s + 1) % 3], tri[(s + 2) % 3]];
      const other = open.get(`${names[j]} ${names[i]}`);
      if (!other) {
        open.set(`${names[i]} ${names[j]}`, { a: i, b: j, n, far: at(k) });
        continue;
      }
      open.delete(`${names[j]} ${names[i]}`);
      // outward: the other face falls away behind this one
      const turn = dot(n, other.n);
      if (turn > LITTLE || dot(n, minus(other.far, at(i))) > -1e-9) continue;
      const long = Math.hypot(...minus(at(i), at(j)));
      // how alike the light is on its two sides, at the end where it is more so
      const alike = Math.max(dot(shade(i), shade(other.b)), dot(shade(j), shade(other.a)));
      if (turn < CORNER) {
        e.corner += long;
        if (alike < CORNER) e.knife += long;
      } else {
        e.round += long;
        if (alike < SAME) e.creased += long;
      }
    }
  }
  return e;
}
