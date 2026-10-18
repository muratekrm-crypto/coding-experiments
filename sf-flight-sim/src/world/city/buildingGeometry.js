// Building tile geometry (runs in the city worker; pure, unit-tested in node).
//
// Vertex layout (31 B / vertex; hard-edged: every wall quad and roof face has its own vertices and
// an explicit normal — derivative-based flat normals glint/speckle on low-roughness glass):
//   position  Float32 ×3  tile-local metres (origin = job.origin, y absolute MSL) — packed to
//                         Int16 ×3 (1/8 m) for the GPU by packGeometry()
//   normal    Int8    ×3  normalised
//   uv        Float32 ×2  walls: (perimeter distance m, height above base m); roofs: (0, height) —
//                         packed to Uint16 ×2 (1/32 m)
//   color     Uint8   ×3  facade colour (walls) / roof colour (roofs), sRGB — decoded in the shader
//   aBld      Uint8   ×4  (style (0–6) + 8·pier + 16·roof + 32·major, seed, height/2 m, variation)
//             pier: over-water building (pier shed) — the shader draws the deck substructure
import { ShapeUtils, Vector2 } from 'three';
import { STYLE, KIND } from './config.js';
import { ORIGIN, M_PER_DEG_LAT, M_PER_DEG_LON } from '../../core/geo.js';

/** sRGB facade palettes per style (index = STYLE value). */
const PALETTES = [
  // RESIDENTIAL: San Francisco stucco — whites/creams dominate, then pastels, greys, a few darker
  [0xe6e0d4, 0xe8e4dc, 0xddd3bf, 0xd9c9a3, 0xe3dccd, 0xc3d1c4, 0xbfcbd6, 0xd8bdb5, 0xd9bf9c, 0xcdc6b8, 0xa9b4b8, 0xd4cfbf, 0x9fae98, 0xc7b49a, 0xcdb9c3, 0xb7a48d, 0x9c9a94, 0xe4d9c0],
  // OFFICE: stone, concrete, granite, brick
  [0xbcb3a3, 0x9d978e, 0x8a8075, 0xc6bfb1, 0xa99d8a, 0xb2b0aa, 0x8c8882, 0xa48d75, 0x7d746a, 0xc9c2b4],
  // GLASS tint
  [0x5c7a8a, 0x4b6878, 0x7a8e97, 0x3e5e6c, 0x6a7d85, 0x56707e, 0x8494a0, 0x6f7f7a, 0x8a8f96],
  // INDUSTRIAL
  [0xb0aca3, 0x979b98, 0xb8ac96, 0x878d93, 0xc4c0b6, 0x9e927f, 0x8f7f6a],
  // CIVIC: limestone, brick
  [0xcbc0aa, 0xa97f62, 0xbaa88e, 0xd6d1c6, 0x9a735a],
  // HIGHRISE_RES
  [0xcdc8be, 0xb8afa2, 0xaea89d, 0xd2cabb, 0x9e9488, 0xc2b9ab, 0xa58e78],
  // SOLID: weathered concrete / granite (smokestacks, campaniles, spires)
  [0xb9b4aa, 0xa8a399, 0xc8c2b6, 0x9d978d, 0xd2cbbd],
];
/** Fallback roof colours (sRGB) when the data has none: grey membranes, tar, gravel. */
const ROOFS = [0x8d8c88, 0x6f6e6b, 0x9b968c, 0x5e5d5b, 0xa7a49c, 0x7b766d];

/** Integer hash → 0..2^32-1 (deterministic per building). */
export function hash32(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}

/**
 * Facade style for a building. `solid` (data.markSolidStructures: slender, free-standing — not a
 * slice of a taller tower) → STYLE.SOLID: plain masonry, no windows, no storefront.
 */
export function pickStyle(kind, height, area, h, solid = false) {
  if (solid) return STYLE.SOLID;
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
 * Minimum-area oriented bounding rectangle of ring [s, e) (exact for the convex hull: one side is
 * collinear with some ring edge, so every edge direction is tried). When the rectangle is much
 * larger than the footprint (L / U shapes, courtyards) it is shrunk around the area centroid so the
 * far LOD keeps the building's mass instead of filling the whole lot.
 * @param {ArrayLike<number>} xz flat ring coordinates
 * @param {number} s first vertex
 * @param {number} e end vertex (exclusive)
 * @param {Float64Array|number[]} out receives 4 corners (x0,z0,…,x3,z3) in the ring's winding sense
 * @returns {boolean} false for degenerate rings
 */
export function orientedBox(xz, s, e, out) {
  const m = e - s;
  if (m < 3) return false;
  let best = Infinity;
  let bux = 1, buz = 0, b0 = 0, b1 = 0, c0 = 0, c1 = 0;
  const ox = xz[2 * s];
  const oz = xz[2 * s + 1];
  for (let i = s, j = e - 1; i < e; j = i++) {
    let ux = xz[2 * i] - xz[2 * j];
    let uz = xz[2 * i + 1] - xz[2 * j + 1];
    const l = Math.hypot(ux, uz);
    if (l < 0.3) continue;
    ux /= l;
    uz /= l;
    let mina = Infinity, maxa = -Infinity, minb = Infinity, maxb = -Infinity;
    for (let k = s; k < e; k++) {
      const px = xz[2 * k] - ox;
      const pz = xz[2 * k + 1] - oz;
      const a = px * ux + pz * uz;
      const b = -px * uz + pz * ux;
      if (a < mina) mina = a;
      if (a > maxa) maxa = a;
      if (b < minb) minb = b;
      if (b > maxb) maxb = b;
    }
    const ar = (maxa - mina) * (maxb - minb);
    if (ar < best) {
      best = ar;
      bux = ux;
      buz = uz;
      b0 = mina;
      b1 = maxa;
      c0 = minb;
      c1 = maxb;
    }
  }
  if (!(best < Infinity) || best <= 0) return false;
  // true footprint area + centroid (shoelace)
  let a2 = 0, sx = 0, sz = 0;
  for (let i = s, j = e - 1; i < e; j = i++) {
    const xj = xz[2 * j] - ox, zj = xz[2 * j + 1] - oz, xi = xz[2 * i] - ox, zi = xz[2 * i + 1] - oz;
    const c = xj * zi - xi * zj;
    a2 += c;
    sx += (xj + xi) * c;
    sz += (zj + zi) * c;
  }
  const area = Math.abs(a2) / 2;
  let ca = (b0 + b1) / 2, cb = (c0 + c1) / 2;
  let ha = (b1 - b0) / 2, hb = (c1 - c0) / 2;
  if (area > 0 && best > area * 1.2) {
    const k = Math.sqrt(Math.max(0.45, (area * 1.1) / best));
    ha *= k;
    hb *= k;
    // move toward the area centroid (stays inside the original box)
    const gx = sx / (3 * a2), gz = sz / (3 * a2);
    const ga = gx * bux + gz * buz, gb = -gx * buz + gz * bux;
    ca = Math.min(b1 - ha, Math.max(b0 + ha, ga));
    cb = Math.min(c1 - hb, Math.max(c0 + hb, gb));
  }
  // corners in (a, b) then back to x/z; keep the input winding (sign of a2)
  const ccw = a2 > 0;
  const A = [ca - ha, ca + ha, ca + ha, ca - ha];
  const Bv = ccw ? [cb - hb, cb - hb, cb + hb, cb + hb] : [cb + hb, cb + hb, cb - hb, cb - hb];
  for (let k = 0; k < 4; k++) {
    out[2 * k] = ox + A[k] * bux - Bv[k] * buz;
    out[2 * k + 1] = oz + A[k] * buz + Bv[k] * bux;
  }
  return true;
}

/**
 * Far-LOD version of a job: every footprint with more than 4 vertices becomes its oriented box
 * (10 triangles per building instead of ~23 on average).
 */
export function boxedJob(job, filter = null) {
  const { xz, ringStart } = job;
  const n = ringStart.length - 1;
  let nv = 0;
  for (let b = 0; b < n; b++) nv += filter ? ringStart[b + 1] - ringStart[b] : Math.min(4, ringStart[b + 1] - ringStart[b]);
  const oxz = new Float32Array(nv * 2);
  const ors = new Uint32Array(n + 1);
  const box = new Float64Array(8);
  let o = 0;
  for (let b = 0; b < n; b++) {
    const s = ringStart[b];
    const e = ringStart[b + 1];
    if (e - s > 4 && (!filter || filter(b, s, e)) && orientedBox(xz, s, e, box)) {
      for (let k = 0; k < 8; k++) oxz[2 * o + k] = box[k];
      o += 4;
    } else {
      const m = filter ? e - s : Math.min(4, e - s);
      for (let k = 0; k < m; k++) {
        oxz[2 * (o + k)] = xz[2 * (s + k)];
        oxz[2 * (o + k) + 1] = xz[2 * (s + k) + 1];
      }
      o += m;
    }
    ors[b + 1] = o;
  }
  return { ...job, xz: oxz.subarray(0, 2 * o), ringStart: ors, aviationHeight: filter ? job.aviationHeight : 0 };
}

/** Triangulation of a (possibly concave) quad: split along the diagonal that stays inside. */
function quadFaces(xz, s) {
  // cross products at vertices 0 and 2: if both have the same sign as the ring area the 0-2
  // diagonal is inside (a concave quad has its reflex vertex at 1 or 3 then)
  const cross = (i) => {
    const a = s + ((i + 3) % 4), b = s + i, c = s + ((i + 1) % 4);
    return (xz[2 * b] - xz[2 * a]) * (xz[2 * c + 1] - xz[2 * b + 1]) - (xz[2 * b + 1] - xz[2 * a + 1]) * (xz[2 * c] - xz[2 * b]);
  };
  const c0 = cross(0), c1 = cross(1), c2 = cross(2), c3 = cross(3);
  const sgn = Math.sign(c0 + c1 + c2 + c3);
  if (Math.sign(c1) !== sgn || Math.sign(c3) !== sgn) return [[1, 2, 3], [1, 3, 0]];
  return [[0, 1, 2], [0, 2, 3]];
}

// San Francisco proper (flat-roofed row houses) vs suburbs (hipped roofs): a coarse box in the
// local frame — county line ≈ 37.708°N, Golden Gate ≈ 37.8125°N, Bay shore east of −122.355°.
const SF_Z_SOUTH = -(37.7081 - ORIGIN.lat) * M_PER_DEG_LAT;
const SF_Z_NORTH = -(37.8125 - ORIGIN.lat) * M_PER_DEG_LAT;
const SF_X_EAST = (-122.355 - ORIGIN.lon) * M_PER_DEG_LON;

/**
 * Per building: 1 if it gets a hipped roof (small detached houses outside San Francisco).
 * @returns {Uint8Array}
 */
export function pitchedRoofs(job) {
  const n = job.ringStart.length - 1;
  const out = new Uint8Array(n);
  for (let b = 0; b < n; b++) if (job.ringStart[b + 1] - job.ringStart[b] === 4 && isHouse(job, b)) out[b] = 1;
  return out;
}

/** Small detached house outside San Francisco (hipped-roof candidate)? */
export function isHouse(job, b) {
  const { xz, ringStart, height, kind, ids } = job;
  const s = ringStart[b];
  const e = ringStart[b + 1];
  if (e - s < 4 || e - s > 8) return false;
  const k = kind ? kind[b] : KIND.UNKNOWN;
  if (k !== KIND.RESIDENTIAL && k !== KIND.UNKNOWN) return false;
  const h = height[b];
  if (h > 12 || h < 3.5) return false;
  const x = xz[2 * s], z = xz[2 * s + 1];
  if (z < SF_Z_SOUTH && z > SF_Z_NORTH && x < SF_X_EAST) return false;
  let a2 = 0;
  for (let i = s, j = e - 1; i < e; j = i++) a2 += xz[2 * j] * xz[2 * i + 1] - xz[2 * i] * xz[2 * j + 1];
  const area = Math.abs(a2) / 2;
  if (area < 45 || area > 450) return false;
  return (hash32(ids[b] ^ 0x51ed) & 1023) >= 150; // ~15 % keep a flat roof anyway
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
 * @param {Uint8Array} [job.pier] 1 = over-water building standing on a pier deck (facade flag)
 * @param {Uint8Array} [job.solid] 1 = slender free-standing structure (STYLE.SOLID facade)
 * @param {Uint32Array} job.ids global building ids (seed)
 * @param {number} [job.major] 1 for coarse "major" tiles
 */
export function buildBuildingGeometry(job) {
  const { xz, ringStart, height, base, roof, kind, ids } = job;
  const [ox, oz] = job.origin;
  const n = ringStart.length - 1;
  const majorBit = job.major ? 32 : 0;
  // upper bound on vertex/index counts (walls: 4 vertices per edge; roofs: ring or hip 14)
  let vmax = 0;
  let imax = 0;
  for (let b = 0; b < n; b++) {
    const m = ringStart[b + 1] - ringStart[b];
    if (m < 3) continue;
    vmax += 4 * m + Math.max(m, 14);
    imax += 6 * m + Math.max(3 * (m - 2), 18);
  }
  const pos = new Float32Array(vmax * 3);
  const nrm = new Int8Array(vmax * 3);
  const uv = new Float32Array(vmax * 2);
  const col = new Uint8Array(vmax * 3);
  const bld = new Uint8Array(vmax * 4);
  const idx = vmax > 65535 ? new Uint32Array(imax) : new Uint16Array(imax);
  let v = 0;
  let k = 0;
  let tris = 0;
  const contour = [];
  const aviation = []; // roof centres of very tall buildings (x, y, z world, height)
  let NX = 0, NY = 127, NZ = 0; // current normal (Int8, normalised)
  const setN = (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    NX = Math.round((x / l) * 127);
    NY = Math.round((y / l) * 127);
    NZ = Math.round((z / l) * 127);
  };

  const put = (x, y, z, u, vv, rgb, b0, b1, b2, b3) => {
    pos[3 * v] = x - ox;
    pos[3 * v + 1] = y;
    pos[3 * v + 2] = z - oz;
    nrm[3 * v] = NX;
    nrm[3 * v + 1] = NY;
    nrm[3 * v + 2] = NZ;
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
  // triangle facing `side` (+1: normal along +y / outward as given by the (a,b,c) cross product)
  const triUp = (a, b2, c2) => {
    const ax = pos[3 * a], az = pos[3 * a + 2];
    const cr = (pos[3 * b2 + 2] - az) * (pos[3 * c2] - ax) - (pos[3 * b2] - ax) * (pos[3 * c2 + 2] - az);
    idx[k++] = a;
    idx[k++] = cr < 0 ? c2 : b2;
    idx[k++] = cr < 0 ? b2 : c2;
    tris++;
  };

  for (let b = 0; b < n; b++) {
    const s = ringStart[b];
    const e = ringStart[b + 1];
    const m = e - s;
    if (m < 3) continue;
    const h = Math.max(2, height[b]);
    const y0 = base[b];
    let y1 = y0 + h;
    // hipped roof (suburban houses): walls stop at the eave, the roof rises to the full height
    let rh = 0;
    if (m === 4 && job.pitched && job.pitched[b]) {
      const l01 = Math.hypot(xz[2 * s + 2] - xz[2 * s], xz[2 * s + 3] - xz[2 * s + 1]);
      const l12 = Math.hypot(xz[2 * s + 4] - xz[2 * s + 2], xz[2 * s + 5] - xz[2 * s + 3]);
      rh = Math.min(Math.max(Math.min(l01, l12) * 0.27, 1.2), 4.5, h - 2.6);
      if (rh < 1) rh = 0;
      y1 -= rh;
    }
    const hs = hash32(ids[b] + 0x9e37);
    // signed shoelace area in (x, z): > 0 = clockwise on a north-up map
    let area2 = 0;
    for (let i = s, j = e - 1; i < e; j = i++) area2 += xz[2 * j] * xz[2 * i + 1] - xz[2 * i] * xz[2 * j + 1];
    const area = Math.abs(area2) / 2;
    const style = pickStyle(kind ? kind[b] : 0, h, area, hs, !!(job.solid && job.solid[b]));
    const pal = PALETTES[style];
    const facade = pal[(hs >>> 8) % pal.length];
    let roofRgb = 0;
    if (roof && (roof[3 * b] | roof[3 * b + 1] | roof[3 * b + 2])) roofRgb = (roof[3 * b] << 16) | (roof[3 * b + 1] << 8) | roof[3 * b + 2];
    else roofRgb = ROOFS[(hs >>> 4) % ROOFS.length];
    const seed = (hs >>> 16) & 255;
    const hq = Math.min(255, Math.round(h / 2));
    const varn = (hs >>> 24) & 255;
    const pierBit = job.pier && job.pier[b] ? 8 : 0;
    const wflag = style | pierBit | majorBit;
    const rflag = style | pierBit | 16 | majorBit;

    // --- walls: 4 vertices per edge (hard edges, explicit outward normal), u = running perimeter.
    // Outward normal of edge d = (dx, dz): (dz, -dx) for a positive-area ring, (-dz, dx) otherwise.
    const sg = area2 > 0 ? 1 : -1;
    let u = 0;
    for (let i = s, j = e - 1; i < e; j = i++) {
      // edge j → i
      const xa = xz[2 * j], za = xz[2 * j + 1];
      const xb = xz[2 * i], zb = xz[2 * i + 1];
      const dx = xb - xa;
      const dz = zb - za;
      const len = Math.hypot(dx, dz);
      if (len < 1e-3) continue;
      setN(sg * dz, 0, -sg * dx);
      // facade u wraps every 512 m of perimeter at a corner (keeps the packed Uint16 range small)
      if (u >= 512) u %= 512;
      const a0 = put(xa, y0, za, u, 0, facade, wflag, seed, hq, varn);
      put(xa, y1, za, u, h - rh, facade, wflag, seed, hq, varn);
      put(xb, y0, zb, u + len, 0, facade, wflag, seed, hq, varn);
      put(xb, y1, zb, u + len, h - rh, facade, wflag, seed, hq, varn);
      u += len;
      // outward-facing (counter-clockwise seen from outside):
      // (a1 - a0) × (b0 - a0) = (0,H,0) × (dx,0,dz) = H·(dz, 0, -dx) = sg·H·n
      if (sg > 0) {
        idx[k++] = a0; idx[k++] = a0 + 1; idx[k++] = a0 + 2;
        idx[k++] = a0 + 2; idx[k++] = a0 + 1; idx[k++] = a0 + 3;
      } else {
        idx[k++] = a0; idx[k++] = a0 + 2; idx[k++] = a0 + 1;
        idx[k++] = a0 + 2; idx[k++] = a0 + 3; idx[k++] = a0 + 1;
      }
      tris += 2;
    }

    if (rh > 0) {
      // --- hipped roof on a quad: ridge along the long axis, 45° hips at the short ends
      const P = [];
      for (let i = s; i < e; i++) P.push(xz[2 * i], xz[2 * i + 1]);
      const l01 = Math.hypot(P[2] - P[0], P[3] - P[1]);
      const l12 = Math.hypot(P[4] - P[2], P[5] - P[3]);
      const o = l01 >= l12 ? 0 : 1; // A→B is a long edge
      const A = o, B = (o + 1) % 4, C = (o + 2) % 4, D = (o + 3) % 4;
      const L = Math.max(l01, l12);
      const S = Math.min(l01, l12);
      const mdx = (P[2 * D] + P[2 * A]) / 2, mdz = (P[2 * D + 1] + P[2 * A + 1]) / 2;
      const mbx = (P[2 * B] + P[2 * C]) / 2, mbz = (P[2 * B + 1] + P[2 * C + 1]) / 2;
      const t = Math.min(0.5, S / 2 / Math.max(L, 1e-3));
      const yr = y1 + rh;
      const r0x = mdx + (mbx - mdx) * t, r0z = mdz + (mbz - mdz) * t;
      const r1x = mbx + (mdx - mbx) * t, r1z = mbz + (mdz - mbz) * t;
      const face = (pts) => {
        // planar face (eave points at y1, ridge points at yr): normal from the first triangle, up
        const [ax, ay, az] = pts[0], [bx, by, bz] = pts[1], [cx, cy, cz] = pts[2];
        const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        setN(nx, ny, nz);
        const v0 = v;
        for (const p of pts) put(p[0], p[1], p[2], 0, h, roofRgb, rflag, seed, hq, varn);
        triUp(v0, v0 + 1, v0 + 2);
        if (pts.length === 4) triUp(v0, v0 + 2, v0 + 3);
      };
      const E = (q) => [P[2 * q], y1, P[2 * q + 1]];
      const R0 = [r0x, yr, r0z];
      const R1 = [r1x, yr, r1z];
      face([E(A), E(B), R1, R0]);
      face([E(C), E(D), R0, R1]);
      face([E(B), E(C), R1]);
      face([E(D), E(A), R0]);
    } else {
      // --- flat roof
      contour.length = 0;
      for (let i = s; i < e; i++) contour.push(new Vector2(xz[2 * i], xz[2 * i + 1]));
      let faces;
      try {
        faces = m === 3 ? [[0, 1, 2]] : m === 4 ? quadFaces(xz, s) : ShapeUtils.triangulateShape(contour, []);
      } catch {
        faces = [];
      }
      setN(0, 1, 0);
      const r0 = v;
      for (let i = s; i < e; i++) put(xz[2 * i], y1, xz[2 * i + 1], 0, h, roofRgb, rflag, seed, hq, varn);
      for (const f of faces) triUp(r0 + f[0], r0 + f[1], r0 + f[2]);
    }
    if (job.aviationHeight && h >= job.aviationHeight) {
      // light at the roof centre-ish (vertex mean of the ring) slightly above the roof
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
    normal: nrm.subarray(0, v * 3),
    uv: uv.subarray(0, v * 2),
    color: col.subarray(0, v * 3),
    bld: bld.subarray(0, v * 4),
    index: idx.subarray(0, k),
    vertices: v,
    triangles: tris,
    aviation: new Float32Array(aviation),
  };
}

/** Packed vertex format of tile meshes: Int16 positions (1/POS_SCALE m, around the tile centre) and
 *  Uint16 facade coordinates (1/FAC_SCALE m). The mesh is scaled by 1/POS_SCALE. */
export const POS_SCALE = 8;
export const FAC_SCALE = 32;

/**
 * Bounds of packed Int16 positions (packed units, like three's computeBoundingBox/-Sphere on the
 * packed attribute): [minX, minY, minZ, maxX, maxY, maxZ, cx, cy, cz, radius]. Computed in the
 * worker so installing a ~100k-vertex tile costs the main thread no extra passes over its vertices.
 */
export function packedBounds(position) {
  const n = position.length / 3;
  const b = new Float32Array(10);
  if (!n) return b;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < n * 3; i += 3) {
    const x = position[i], y = position[i + 1], z = position[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  let r2 = 0;
  for (let i = 0; i < n * 3; i += 3) {
    const dx = position[i] - cx, dy = position[i + 1] - cy, dz = position[i + 2] - cz;
    const d = dx * dx + dy * dy + dz * dz;
    if (d > r2) r2 = d;
  }
  b.set([x0, y0, z0, x1, y1, z1, cx, cy, cz, Math.sqrt(r2)]);
  return b;
}

/** Tight, packed copies of a geometry result (ready to transfer to the main thread). */
export function packGeometry(r) {
  if (!r) return r;
  const n = r.vertices;
  const position = new Int16Array(n * 3);
  for (let i = 0; i < n * 3; i++) position[i] = Math.max(-32767, Math.min(32767, Math.round(r.position[i] * POS_SCALE)));
  const uv = new Uint16Array(n * 2);
  for (let i = 0; i < n * 2; i++) uv[i] = Math.max(0, Math.min(65535, Math.round(r.uv[i] * FAC_SCALE)));
  return {
    position,
    normal: r.normal.slice(),
    uv,
    color: r.color.slice(),
    bld: r.bld.slice(),
    index: r.index.slice(),
    vertices: r.vertices,
    triangles: r.triangles,
    aviation: r.aviation,
    bounds: packedBounds(position),
    packed: true,
  };
}
const tight = packGeometry;

/**
 * One tile job → { geometry } with tight buffers ready to transfer. job.lod: 'near' (full
 * footprints; suburban houses become boxes with hipped roofs when job.houses) or 'far' (oriented-box
 * LOD). Used by the worker and by the main-thread fallback.
 */
export function buildTile(job) {
  let j = job;
  if (job.lod === 'far') j = boxedJob(job);
  else if (job.houses) j = boxedJob(job, (b) => isHouse(job, b));
  return { geometry: tight(buildBuildingGeometry({ ...j, pitched: job.houses ? pitchedRoofs(j) : null })) };
}

/** Transferable buffers of a buildTile() result. */
export function tileTransferables(res) {
  const out = [];
  for (const r of [res.geometry]) {
    if (!r) continue;
    out.push(r.position.buffer, r.normal.buffer, r.uv.buffer, r.color.buffer, r.bld.buffer, r.index.buffer, r.aviation.buffer);
    if (r.bounds) out.push(r.bounds.buffer);
  }
  return out;
}
