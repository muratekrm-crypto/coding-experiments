// Grass-verge fade fields (pure JS, no THREE): shared by verge.js on the main thread and by
// vergeWorker.js, which computes them off the main thread. See verge.js for what the verges are.
//
// Input of one airfield (plain, structured-clone friendly — verge.js vergeInput() builds it):
//   { id, bounds {minX,maxX,minZ,maxZ}, height (flatten-zone height, m MSL),
//     grid { data: Uint8Array, cols, rows, minX, minZ, cell }   paved raster of surfaces.js (taxiways, aprons, shoulders)
//     rects [{ cx, cz, dx, dz, hl, hw }]                         runways + blast pads (surfaces.js)
//     zones [flat ring [x0, z0, x1, z1, …]]                       the airfield's flatten zone(s) }
import { rasterizePolygons } from './surfaces.js';

/**
 * In-place separable box blur (running sums) of a W×H Float32 field, radius `r` cells. O(W·H).
 * One box pass per axis = a square kernel: across a straight edge it gives a linear ramp.
 */
export function boxBlur(f, W, H, r) {
  const n = 2 * r + 1;
  const line = new Float32Array(Math.max(W, H));
  for (let y = 0; y < H; y++) {
    const o = y * W;
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += x >= 0 && x < W ? f[o + x] : 0;
    for (let x = 0; x < W; x++) {
      line[x] = acc / n;
      const add = x + r + 1;
      const sub = x - r;
      if (add < W) acc += f[o + add];
      if (sub >= 0) acc -= f[o + sub];
    }
    f.set(line.subarray(0, W), o);
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += y >= 0 && y < H ? f[y * W + x] : 0;
    for (let y = 0; y < H; y++) {
      line[y] = acc / n;
      const add = y + r + 1;
      const sub = y - r;
      if (add < H) acc += f[add * W + x];
      if (sub >= 0) acc -= f[sub * W + x];
    }
    for (let y = 0; y < H; y++) f[y * W + x] = line[y];
  }
  return f;
}

/**
 * Verge fade field of one airfield: Uint8 (255 = full tint) on a `res`-metre grid over the airport
 * bounds (row 0 = minZ). Ramps from 1 at the pavement edge to 0 about `reach` metres out (box-blurred
 * paved mask), times a ramp-in from the flatten-zone edge so the overlay never ends abruptly.
 * @returns {{ data: Uint8Array, W:number, H:number, res:number, minX:number, minZ:number, height:number, cells:number }}
 */
export function computeVergeField(input, { res = 4, reach = 16, zoneFade = 10 } = {}) {
  const b = input.bounds;
  const W = Math.ceil((b.maxX - b.minX) / res);
  const H = Math.ceil((b.maxZ - b.minZ) / res);
  const paved = new Float32Array(W * H);
  // downsample the 2 m surface raster (taxiways, aprons, shoulders)
  const g = input.grid;
  const colX = new Int32Array(g.cols);
  for (let c = 0; c < g.cols; c++) {
    const x = Math.floor((g.minX + (c + 0.5) * g.cell - b.minX) / res);
    colX[c] = x >= 0 && x < W ? x : -1;
  }
  for (let r = 0; r < g.rows; r++) {
    const y = Math.floor((g.minZ + (r + 0.5) * g.cell - b.minZ) / res);
    if (y < 0 || y >= H) continue;
    const row = r * g.cols;
    const yW = y * W;
    for (let c = 0; c < g.cols; c++) {
      if (g.data[row + c] === 0 || colX[c] < 0) continue;
      paved[yW + colX[c]] = 1;
    }
  }
  // runways + blast pads (analytic rectangles)
  for (const rc of input.rects) {
    const ex = Math.abs(rc.dx) * rc.hl + Math.abs(rc.dz) * rc.hw;
    const ez = Math.abs(rc.dz) * rc.hl + Math.abs(rc.dx) * rc.hw;
    const x0 = Math.max(0, Math.floor((rc.cx - ex - b.minX) / res));
    const x1 = Math.min(W - 1, Math.ceil((rc.cx + ex - b.minX) / res));
    const y0 = Math.max(0, Math.floor((rc.cz - ez - b.minZ) / res));
    const y1 = Math.min(H - 1, Math.ceil((rc.cz + ez - b.minZ) / res));
    for (let y = y0; y <= y1; y++) {
      const pz = b.minZ + (y + 0.5) * res - rc.cz;
      for (let x = x0; x <= x1; x++) {
        const px = b.minX + (x + 0.5) * res - rc.cx;
        const a = px * rc.dx + pz * rc.dz;
        const cr = pz * rc.dx - px * rc.dz;
        if (a <= rc.hl && a >= -rc.hl && cr <= rc.hw && cr >= -rc.hw) paved[y * W + x] = 1;
      }
    }
  }
  // flatten zone(s) of this airport (terrain is exactly flat inside)
  const zoneGrid = { data: new Uint8Array(W * H), cols: W, rows: H, minX: b.minX, minZ: b.minZ, cell: res };
  rasterizePolygons(zoneGrid, input.zones.map((ring) => [ring]), 1);
  const zone = new Float32Array(W * H);
  for (let i = 0; i < zone.length; i++) zone[i] = zoneGrid.data[i];
  const isPaved = Uint8Array.from(paved);
  // box radius = reach: at a straight edge the blurred mask is 0.5, falling linearly to 0 at `reach`
  boxBlur(paved, W, H, Math.max(1, Math.round(reach / res)));
  boxBlur(zone, W, H, Math.max(1, Math.round(zoneFade / res)));
  const data = new Uint8Array(W * H);
  let any = 0;
  for (let i = 0; i < data.length; i++) {
    if (!zoneGrid.data[i]) continue;
    const p = isPaved[i] ? 1 : Math.min(1, paved[i] * 2);
    const zf = Math.min(1, Math.max(0, zone[i] * 2 - 1));
    const f = p * p * (3 - 2 * p) * zf; // smooth shoulder at the far end
    if (f > 0.004) {
      data[i] = Math.round(255 * f);
      any++;
    }
  }
  return { data, W, H, res, minX: b.minX, minZ: b.minZ, height: input.height, cells: any };
}

/**
 * Overlay mesh arrays for all airfields (one draw): `quad`-metre quads wherever a fade field is
 * non-zero, texture coordinates into a shared R8 atlas of the fields (fields side by side).
 * @param {ReturnType<typeof computeVergeField>[]} vf
 * @returns {{ atlas: Uint8Array, AW:number, AH:number, pos: Float32Array, uv: Float32Array,
 *   idx: Uint16Array|Uint32Array, quads:number }}
 */
export function vergeMeshArrays(vf, { quad = 32 } = {}) {
  const AW = vf.reduce((s, v) => s + v.W, 0);
  const AH = Math.max(...vf.map((v) => v.H));
  const atlas = new Uint8Array(AW * AH);
  // pass 1: mark the quads touching any non-zero texel (incl. its one-texel bilinear footprint)
  const marks = [];
  let quads = 0;
  for (const v of vf) {
    const n = Math.ceil(quad / v.res);
    const QW = Math.ceil(v.W / n);
    const QH = Math.ceil(v.H / n);
    const used = new Uint8Array(QW * QH);
    for (let ty = 0; ty < v.H; ty++) {
      const row = ty * v.W;
      const qy0 = (Math.max(ty - 1, 0) / n) | 0;
      const qy1 = (Math.min(ty + 1, v.H - 1) / n) | 0;
      for (let tx = 0; tx < v.W; tx++) {
        if (!v.data[row + tx]) continue;
        const qx0 = (Math.max(tx - 1, 0) / n) | 0;
        const qx1 = (Math.min(tx + 1, v.W - 1) / n) | 0;
        used[qy0 * QW + qx0] = 1;
        used[qy0 * QW + qx1] = 1;
        used[qy1 * QW + qx0] = 1;
        used[qy1 * QW + qx1] = 1;
      }
    }
    for (let i = 0; i < used.length; i++) quads += used[i];
    marks.push({ n, QW, QH, used });
  }
  const pos = new Float32Array(quads * 12);
  const uv = new Float32Array(quads * 8);
  const idx = quads * 4 > 65535 ? new Uint32Array(quads * 6) : new Uint16Array(quads * 6);
  let q = 0;
  let ox = 0;
  vf.forEach((v, k) => {
    for (let y = 0; y < v.H; y++) atlas.set(v.data.subarray(y * v.W, (y + 1) * v.W), y * AW + ox);
    const { n, QW, QH, used } = marks[k];
    const y = v.height + 0.02;
    for (let qy = 0; qy < QH; qy++) {
      for (let qx = 0; qx < QW; qx++) {
        if (!used[qy * QW + qx]) continue;
        const x0 = v.minX + qx * n * v.res;
        const x1 = v.minX + Math.min((qx + 1) * n, v.W) * v.res;
        const z0 = v.minZ + qy * n * v.res;
        const z1 = v.minZ + Math.min((qy + 1) * n, v.H) * v.res;
        for (let c = 0; c < 4; c++) {
          const x = c === 0 || c === 3 ? x0 : x1;
          const z = c < 2 ? z0 : z1;
          const p = q * 12 + c * 3;
          pos[p] = x;
          pos[p + 1] = y;
          pos[p + 2] = z;
          uv[q * 8 + c * 2] = (ox + (x - v.minX) / v.res) / AW;
          uv[q * 8 + c * 2 + 1] = (z - v.minZ) / v.res / AH;
        }
        // corners (x0,z0) (x1,z0) (x1,z1) (x0,z1); CCW seen from above (+Y): 0 → 3 → 2, 0 → 2 → 1
        const base = q * 4;
        const t = q * 6;
        idx[t] = base;
        idx[t + 1] = base + 3;
        idx[t + 2] = base + 2;
        idx[t + 3] = base;
        idx[t + 4] = base + 2;
        idx[t + 5] = base + 1;
        q++;
      }
    }
    ox += v.W;
  });
  return { atlas, AW, AH, pos, uv, idx, quads };
}

/** Buffers of a vergeMeshArrays() result (for postMessage transfer lists). */
export function vergeTransferables(arr) {
  return [arr.atlas.buffer, arr.pos.buffer, arr.uv.buffer, arr.idx.buffer];
}
