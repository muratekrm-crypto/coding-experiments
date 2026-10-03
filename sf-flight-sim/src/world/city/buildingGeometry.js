// Building tile geometry (runs in the city worker; pure, unit-tested in node).
//
// Vertex layout (28 B / vertex, flat-shaded: normals come from screen derivatives, so the wall ring
// shares vertices between neighbouring walls):
//   position  Float32 ×3  tile-local metres (origin = job.origin, y absolute MSL)
//   uv        Float32 ×2  walls: (perimeter distance m, height above base m); roofs: (0, height)
//   color     Uint8   ×3  facade colour (walls) / roof colour (roofs), sRGB — decoded in the shader
//   aBld      Uint8   ×4  (style + 16·roof + 32·major, seed, height/2 m, variation)
import { ShapeUtils, Vector2 } from 'three';
import { STYLE, KIND } from './config.js';

/** sRGB facade palettes per style (index = STYLE value). */
const PALETTES = [
  // RESIDENTIAL: San Francisco pastels, mostly whites/creams
  [0xf1ece2, 0xe9dcc4, 0xeadba8, 0xcfe0d2, 0xc9d7e3, 0xe9cbc4, 0xecccac, 0xd9d3c7, 0xb9c6cc, 0xe6e1d2, 0xb0bea8, 0xf4f1ea, 0xd7c7b0, 0xe2d0d8],
  // OFFICE: stone, concrete, granite
  [0xcbc3b5, 0xa9a49c, 0x948a7e, 0xd6d0c4, 0xb8ad9b, 0xc2c0bb, 0x9a9690],
  // GLASS tint
  [0x5c7a8a, 0x4b6878, 0x7a8e97, 0x3e5e6c, 0x6a7d85, 0x56707e, 0x8494a0],
  // INDUSTRIAL
  [0xbab6ad, 0xa0a4a1, 0xc3b7a1, 0x8f959b, 0xd1cdc3, 0xa89c8a],
  // CIVIC: limestone, brick
  [0xd8cdb8, 0xb98a6a, 0xc9b79c, 0xe2ddd2, 0xa77e62],
  // HIGHRISE_RES
  [0xd9d4ca, 0xc4bbae, 0xbab4a9, 0xe0d8c8, 0xaaa094, 0xcfc6b8],
];
/** Fallback roof colours (sRGB) when the data has none: grey membranes, tar, gravel. */
const ROOFS = [0x8d8c88, 0x6f6e6b, 0x9b968c, 0x5e5d5b, 0xa7a49c, 0x7b766d];

/** Integer hash → 0..2^32-1 (deterministic per building). */
export function hash32(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}

/** Facade style for a building. */
export function pickStyle(kind, height, area, h) {
  const r = (h & 0xffff) / 65536;
  if (kind === KIND.INDUSTRIAL) return height > 40 ? STYLE.OFFICE : STYLE.INDUSTRIAL;
  if (kind === KIND.CIVIC) return height > 45 ? STYLE.OFFICE : STYLE.CIVIC;
  if (height >= 60) {
    if (kind === KIND.RESIDENTIAL) return r < 0.25 ? STYLE.GLASS : STYLE.HIGHRISE_RES;
    return r < 0.62 ? STYLE.GLASS : STYLE.OFFICE;
  }
  if (height >= 24) {
    if (kind === KIND.RESIDENTIAL) return r < 0.12 ? STYLE.GLASS : STYLE.HIGHRISE_RES;
    if (kind === KIND.COMMERCIAL) return r < 0.35 ? STYLE.GLASS : STYLE.OFFICE;
    return r < 0.2 ? STYLE.GLASS : r < 0.6 ? STYLE.OFFICE : STYLE.HIGHRISE_RES;
  }
  if (kind === KIND.COMMERCIAL) return area > 2500 && height < 12 ? STYLE.INDUSTRIAL : STYLE.OFFICE;
  if (kind === KIND.RESIDENTIAL) return STYLE.RESIDENTIAL;
  // unknown: big low boxes read as warehouses/retail, the rest as houses
  if (area > 3000 && height < 14) return STYLE.INDUSTRIAL;
  if (area > 1200 && height >= 12) return STYLE.HIGHRISE_RES;
  return STYLE.RESIDENTIAL;
}

/**
 * Builds merged geometry for a set of buildings.
 * @param {object} job
 * @param {[number, number]} job.origin tile origin (x, z) — output positions are relative to it
 * @param {Float32Array} job.xz world x/z of every ring vertex (rings concatenated, no repeated closing vertex)
 * @param {Uint32Array} job.ringStart per building start vertex (+1 sentinel)
 * @param {Float32Array} job.height building height (m)
 * @param {Float32Array} job.base base height (m MSL, already below the lowest terrain point)
 * @param {Uint8Array} [job.roof] roof sRGB (3 per building; 0,0,0 = unknown)
 * @param {Uint8Array} [job.kind] KIND codes
 * @param {Uint32Array} job.ids global building ids (seed)
 * @param {number} [job.major] 1 for coarse "major" tiles
 */
export function buildBuildingGeometry(job) {
  const { xz, ringStart, height, base, roof, kind, ids } = job;
  const [ox, oz] = job.origin;
  const n = ringStart.length - 1;
  const majorBit = job.major ? 32 : 0;
  // upper bound on vertex/index counts
  let vmax = 0;
  let imax = 0;
  for (let b = 0; b < n; b++) {
    const m = ringStart[b + 1] - ringStart[b];
    if (m < 3) continue;
    vmax += 3 * m + 2;
    imax += 6 * m + 3 * (m - 2);
  }
  const pos = new Float32Array(vmax * 3);
  const uv = new Float32Array(vmax * 2);
  const col = new Uint8Array(vmax * 3);
  const bld = new Uint8Array(vmax * 4);
  const idx = vmax > 65535 ? new Uint32Array(imax) : new Uint16Array(imax);
  let v = 0;
  let k = 0;
  let tris = 0;
  const contour = [];
  const aviation = []; // roof corners of very tall buildings (x, y, z world)

  const put = (x, y, z, u, vv, rgb, b0, b1, b2, b3) => {
    pos[3 * v] = x - ox;
    pos[3 * v + 1] = y;
    pos[3 * v + 2] = z - oz;
    uv[2 * v] = u;
    uv[2 * v + 1] = vv;
    col[3 * v] = (rgb >> 16) & 255;
    col[3 * v + 1] = (rgb >> 8) & 255;
    col[3 * v + 2] = rgb & 255;
    bld[4 * v] = b0;
    bld[4 * v + 1] = b1;
    bld[4 * v + 2] = b2;
    bld[4 * v + 3] = b3;
    return v++;
  };

  for (let b = 0; b < n; b++) {
    const s = ringStart[b];
    const e = ringStart[b + 1];
    const m = e - s;
    if (m < 3) continue;
    const h = Math.max(2, height[b]);
    const y0 = base[b];
    const y1 = y0 + h;
    const hs = hash32(ids[b] + 0x9e37);
    // orientation: walls must wind counter-clockwise seen from outside → ring clockwise on a north-up map,
    // which is a positive shoelace sum in (x, z)
    let area2 = 0;
    for (let i = s, j = e - 1; i < e; j = i++) area2 += xz[2 * j] * xz[2 * i + 1] - xz[2 * i] * xz[2 * j + 1];
    const rev = area2 < 0;
    const area = Math.abs(area2) / 2;
    const style = pickStyle(kind ? kind[b] : 0, h, area, hs);
    const pal = PALETTES[style];
    const facade = pal[(hs >>> 8) % pal.length];
    let roofRgb = 0;
    if (roof && (roof[3 * b] | roof[3 * b + 1] | roof[3 * b + 2])) roofRgb = (roof[3 * b] << 16) | (roof[3 * b + 1] << 8) | roof[3 * b + 2];
    else roofRgb = ROOFS[(hs >>> 4) % ROOFS.length];
    const seed = (hs >>> 16) & 255;
    const hq = Math.min(255, Math.round(h / 2));
    const varn = (hs >>> 24) & 255;

    // --- walls: shared ring vertices, u = running perimeter
    const w0 = v;
    let u = 0;
    let px = 0;
    let pz = 0;
    for (let t = 0; t <= m; t++) {
      const i = rev ? s + ((m - (t % m)) % m) : s + (t % m);
      const x = xz[2 * i];
      const z = xz[2 * i + 1];
      if (t > 0) u += Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
      put(x, y0, z, u, 0, facade, style | majorBit, seed, hq, varn);
      put(x, y1, z, u, h, facade, style | majorBit, seed, hq, varn);
    }
    for (let t = 0; t < m; t++) {
      const a = w0 + 2 * t; // bottom of vertex t
      const c = a + 2; // bottom of vertex t+1
      // ring is clockwise on the map (positive area): edge t→t+1 seen from outside goes right→left,
      // so outward-facing CCW = (c, a, a+1), (c, a+1, c+1)
      idx[k++] = c;
      idx[k++] = a;
      idx[k++] = a + 1;
      idx[k++] = c;
      idx[k++] = a + 1;
      idx[k++] = c + 1;
      tris += 2;
    }

    // --- flat roof
    contour.length = 0;
    for (let i = s; i < e; i++) contour.push(new Vector2(xz[2 * i], xz[2 * i + 1]));
    let faces;
    try {
      faces = m === 3 ? [[0, 1, 2]] : ShapeUtils.triangulateShape(contour, []);
    } catch {
      faces = [];
    }
    const r0 = v;
    for (let i = s; i < e; i++) put(xz[2 * i], y1, xz[2 * i + 1], 0, h, roofRgb, style | 16 | majorBit, seed, hq, varn);
    for (const f of faces) {
      const a = f[0];
      let b1 = f[1];
      let c1 = f[2];
      // roof must face up: (b - a) × (c - a) has +y when (bz-az)(cx-ax) - (bx-ax)(cz-az) > 0
      const ax = xz[2 * (s + a)];
      const az = xz[2 * (s + a) + 1];
      const cr = (xz[2 * (s + b1) + 1] - az) * (xz[2 * (s + c1)] - ax) - (xz[2 * (s + b1)] - ax) * (xz[2 * (s + c1) + 1] - az);
      if (cr < 0) [b1, c1] = [c1, b1];
      idx[k++] = r0 + a;
      idx[k++] = r0 + b1;
      idx[k++] = r0 + c1;
      tris++;
    }
    if (job.aviationHeight && h >= job.aviationHeight) {
      // light at the roof centre-ish (bbox centre of the ring) slightly above the roof
      let cx = 0;
      let cz = 0;
      for (let i = s; i < e; i++) {
        cx += xz[2 * i];
        cz += xz[2 * i + 1];
      }
      aviation.push(cx / m, y1 + 1.5, cz / m, h);
    }
  }
  return {
    position: pos.subarray(0, v * 3),
    uv: uv.subarray(0, v * 2),
    color: col.subarray(0, v * 3),
    bld: bld.subarray(0, v * 4),
    index: idx.subarray(0, k),
    vertices: v,
    triangles: tris,
    aviation: new Float32Array(aviation),
  };
}
