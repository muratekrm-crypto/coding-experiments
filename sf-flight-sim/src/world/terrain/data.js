// Terrain data layer (pure JS, no THREE): decodes terrain.bin, bakes the airport flatten zones and
// blends the nested grids into each other so the combined height function is continuous.
//
// terrain.bin / terrain.json are produced by tools/terrain/build_terrain.py. Each grid is a vertex
// lattice: sample (i, j) sits at x = x0 + i*dx, z = z0 + j*dx (row j = 0 is the NORTH edge, minZ).
// Encoding per grid (one zlib stream): q = decimetres, residual r = q - (left + up - upleft),
// zigzag -> uint16, stored as a plane of low bytes followed by a plane of high bytes.

/**
 * @typedef {object} Grid
 * @property {string} name   'hi' | 'base' | 'far'
 * @property {number} x0     x of sample column 0 (m)
 * @property {number} z0     z of sample row 0 (m, north edge)
 * @property {number} dx     sample spacing (m)
 * @property {number} nx     columns
 * @property {number} nz     rows
 * @property {Float32Array} h heights (m MSL), row-major, h[j * nx + i]
 */

/** Inflates a zlib stream (browser + Node >= 18 via DecompressionStream). */
async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('terrain: DecompressionStream is not supported');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Reverses the planar predictor + zigzag coding of one grid into metres. */
export function unpredict(planes, nx, nz, scale = 0.1) {
  const n = nx * nz;
  if (planes.length !== 2 * n) throw new Error(`terrain: grid payload is ${planes.length} bytes, expected ${2 * n}`);
  const out = new Float32Array(n);
  let prev = new Int32Array(nx);
  let cur = new Int32Array(nx);
  let k = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++, k++) {
      const u = planes[k] | (planes[n + k] << 8);
      const r = (u >>> 1) ^ -(u & 1);
      let pred;
      if (j === 0) pred = i === 0 ? 0 : cur[i - 1];
      else if (i === 0) pred = prev[0];
      else pred = cur[i - 1] + prev[i] - prev[i - 1];
      const q = r + pred;
      cur[i] = q;
      out[k] = q * scale;
    }
    const t = prev;
    prev = cur;
    cur = t;
  }
  return out;
}

/**
 * Decodes terrain.bin into grids, finest first.
 * @param {ArrayBuffer|Uint8Array} buffer terrain.bin contents
 * @param {object} meta parsed terrain.json
 * @returns {Promise<Grid[]>}
 */
export async function decodeTerrain(buffer, meta) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const scale = meta.encoding?.scale ?? 0.1;
  const grids = await Promise.all(
    meta.grids.map(async (g) => {
      const planes = await inflate(bytes.subarray(g.byteOffset, g.byteOffset + g.byteLength));
      return { name: g.name, x0: g.x0, z0: g.z0, dx: g.dx, nx: g.nx, nz: g.nz, h: unpredict(planes, g.nx, g.nz, scale) };
    }),
  );
  return grids.sort((a, b) => a.dx - b.dx);
}

/** Bilinear sample of one grid with coordinates clamped to it. */
export function sampleGrid(g, x, z) {
  let fx = (x - g.x0) / g.dx;
  let fz = (z - g.z0) / g.dx;
  const mx = g.nx - 1;
  const mz = g.nz - 1;
  if (fx < 0) fx = 0;
  else if (fx > mx) fx = mx;
  if (fz < 0) fz = 0;
  else if (fz > mz) fz = mz;
  let i = fx | 0;
  let j = fz | 0;
  if (i >= mx) i = mx - 1;
  if (j >= mz) j = mz - 1;
  const tx = fx - i;
  const tz = fz - j;
  const h = g.h;
  const k = j * g.nx + i;
  const a = h[k] + (h[k + 1] - h[k]) * tx;
  const b = h[k + g.nx] + (h[k + g.nx + 1] - h[k + g.nx]) * tx;
  return a + (b - a) * tz;
}

const smoothstep = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Axis-aligned bounds of a polygon [[x, z], …]. */
export function polygonBounds(poly) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ };
}

/** Even-odd point-in-polygon test. */
export function pointInPolygon(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Edge list of a polygon as flat typed arrays (x1, z1, x2, z2 per edge). */
function edgeArrays(poly) {
  const n = poly.length;
  const e = { n, x1: new Float64Array(n), z1: new Float64Array(n), x2: new Float64Array(n), z2: new Float64Array(n) };
  for (let k = 0; k < n; k++) {
    const p = poly[k];
    const q = poly[(k + 1) % n];
    e.x1[k] = p[0];
    e.z1[k] = p[1];
    e.x2[k] = q[0];
    e.z2[k] = q[1];
  }
  return e;
}

/**
 * Scans a lattice row by row and calls visit(i, j, x, z, inside, dist) for every node within
 * `reach` metres of the polygon (dist = distance to the polygon outline, 0 inside).
 * Only edges whose z-extent (± reach) touches a row are tested, so detailed polygons stay cheap.
 */
function scanPolygon(e, b, reach, x0, z0, dx, nx, nz, visit) {
  const i0 = Math.max(0, Math.floor((b.minX - reach - x0) / dx));
  const i1 = Math.min(nx - 1, Math.ceil((b.maxX + reach - x0) / dx));
  const j0 = Math.max(0, Math.floor((b.minZ - reach - z0) / dx));
  const j1 = Math.min(nz - 1, Math.ceil((b.maxZ + reach - z0) / dx));
  const near = new Int32Array(e.n);
  const crossX = new Float64Array(e.n);
  for (let j = j0; j <= j1; j++) {
    const z = z0 + j * dx;
    let nn = 0;
    let nc = 0;
    for (let k = 0; k < e.n; k++) {
      const za = e.z1[k];
      const zb = e.z2[k];
      if (Math.min(za, zb) - reach <= z && Math.max(za, zb) + reach >= z) near[nn++] = k;
      if (za > z !== zb > z) crossX[nc++] = ((e.x2[k] - e.x1[k]) * (z - za)) / (zb - za) + e.x1[k];
    }
    if (nn === 0) continue;
    for (let i = i0; i <= i1; i++) {
      const x = x0 + i * dx;
      let inside = false;
      for (let c = 0; c < nc; c++) if (x < crossX[c]) inside = !inside;
      if (inside) {
        visit(i, j, x, z, true, 0);
        continue;
      }
      let d2 = reach * reach;
      for (let m = 0; m < nn; m++) {
        const k = near[m];
        const ax = e.x1[k];
        const bx = e.x2[k];
        if ((x < ax && x < bx && Math.min(ax, bx) - x >= reach) || (x > ax && x > bx && x - Math.max(ax, bx) >= reach)) continue;
        const az = e.z1[k];
        const dxe = bx - ax;
        const dze = e.z2[k] - az;
        const len2 = dxe * dxe + dze * dze;
        let t = len2 > 0 ? ((x - ax) * dxe + (z - az) * dze) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = ax + dxe * t - x;
        const pz = az + dze * t - z;
        const dd = px * px + pz * pz;
        if (dd < d2) d2 = dd;
      }
      const d = Math.sqrt(d2);
      if (d < reach) visit(i, j, x, z, false, d);
    }
  }
}

/** Seawall width (m): over water the flattened fill ends in a short, steep slope (riprap). */
export const SEAWALL_BLEND = 10;

/**
 * Blend width at a point outside a zone: the zone's `blend` over land, a steep seawall where the
 * natural terrain is under water (a 50 m ramp into the Bay would show a strip of imagery-water on dry
 * land, and real airport fills end in a riprap wall anyway).
 */
function effectiveBlend(zone, hNatural) {
  const b = Math.max(zone.blend ?? 100, 1e-3);
  const t = hNatural <= -1 ? 0 : hNatural >= 1 ? 1 : (hNatural + 1) / 2;
  const s = t * t * (3 - 2 * t);
  return Math.min(b, SEAWALL_BLEND) + (b - Math.min(b, SEAWALL_BLEND)) * s;
}

/**
 * Bakes FLATTEN_ZONES into every grid: inside a polygon terrain = zone.height; outside it blends
 * back to the natural terrain over `zone.blend` metres (smoothstep of the distance to the edge), or
 * over SEAWALL_BLEND metres where the natural terrain is under water.
 * @param {Grid[]} grids
 * @param {{polygon:number[][], height:number, blend?:number}[]} zones
 */
export function bakeFlattenZones(grids, zones) {
  for (const zone of zones ?? []) {
    const poly = zone.polygon;
    if (!poly || poly.length < 3 || !Number.isFinite(zone.height)) continue;
    const blend = Math.max(zone.blend ?? 100, 1e-3);
    const e = edgeArrays(poly);
    const b = polygonBounds(poly);
    for (const g of grids) {
      scanPolygon(e, b, blend, g.x0, g.z0, g.dx, g.nx, g.nz, (i, j, x, z, inside, d) => {
        const k = j * g.nx + i;
        if (inside) {
          g.h[k] = zone.height;
          return;
        }
        const bw = effectiveBlend(zone, g.h[k]);
        if (d >= bw) return;
        g.h[k] += (zone.height - g.h[k]) * smoothstep(1 - d / bw);
      });
    }
  }
}

/**
 * Rasterises the flatten zones' influence (1 inside, the bake's blend weight outside) into an R8
 * atlas: one tile per zone at `res` metres, stacked vertically. The shader uses it to colour the
 * raised seawall band (riprap instead of imagery water) and to style airfield grass.
 * Call BEFORE bakeFlattenZones (needs the natural heights for the seawall rule).
 * @param {Grid[]} grids finest first
 * @returns {{width:number, height:number, data:Uint8Array, tiles:{minX:number,minZ:number,maxX:number,maxZ:number,v0:number,v1:number}[]}}
 */
export function rasterizeZoneMasks(grids, zones, res = 5, maxZones = 4) {
  const natural = (x, z) => {
    for (const g of grids) {
      const fx = (x - g.x0) / g.dx;
      const fz = (z - g.z0) / g.dx;
      if (fx >= 0 && fz >= 0 && fx < g.nx - 1 && fz < g.nz - 1) return sampleGrid(g, x, z);
    }
    return sampleGrid(grids[grids.length - 1], x, z);
  };
  const list = (zones ?? []).filter((zn) => zn.polygon?.length >= 3 && Number.isFinite(zn.height)).slice(0, maxZones);
  const tiles = [];
  let width = 1;
  let height = 0;
  for (const zone of list) {
    const blend = Math.max(zone.blend ?? 100, 1e-3);
    const b = polygonBounds(zone.polygon);
    const t = { minX: b.minX - blend, minZ: b.minZ - blend, w: 0, h: 0, row0: height };
    t.w = Math.ceil((b.maxX + blend - t.minX) / res) + 1;
    t.h = Math.ceil((b.maxZ + blend - t.minZ) / res) + 1;
    width = Math.max(width, t.w);
    height += t.h;
    tiles.push(t);
  }
  const data = new Uint8Array(Math.max(width * height, 1));
  list.forEach((zone, zi) => {
    const t = tiles[zi];
    const blend = Math.max(zone.blend ?? 100, 1e-3);
    // texel centres at minX + (i + 0.5) res
    scanPolygon(edgeArrays(zone.polygon), polygonBounds(zone.polygon), blend, t.minX + 0.5 * res, t.minZ + 0.5 * res, res, t.w, t.h, (i, j, x, z, inside, d) => {
      let w = 1;
      if (!inside) {
        const bw = effectiveBlend(zone, natural(x, z));
        w = d >= bw ? 0 : smoothstep(1 - d / bw);
      }
      const k = (t.row0 + j) * width + i;
      const v = Math.round(w * 255);
      if (v > data[k]) data[k] = v;
    });
  });
  return {
    width,
    height: Math.max(height, 1),
    data,
    tiles: tiles.map((t) => ({
      minX: t.minX,
      minZ: t.minZ,
      maxX: t.minX + t.w * res,
      maxZ: t.minZ + t.h * res,
      v0: t.row0 / Math.max(height, 1),
      v1: (t.row0 + t.h) / Math.max(height, 1),
      uMax: t.w / width,
    })),
  };
}

/**
 * Makes the nested grids continuous: within `band` metres of a finer grid's border its samples fade
 * to the next coarser grid (so at the border both grids agree and getHeight / the GPU mesh never step).
 * @param {Grid[]} grids finest first
 * @param {Record<string, number>} bands blend band (m) per finer grid name
 */
export function blendGridEdges(grids, bands = { hi: 300, base: 1500 }) {
  for (let gi = grids.length - 2; gi >= 0; gi--) {
    const g = grids[gi];
    const c = grids[gi + 1];
    const band = bands[g.name] ?? 8 * g.dx;
    const nb = Math.ceil(band / g.dx);
    for (let j = 0; j < g.nz; j++) {
      const dzEdge = Math.min(j, g.nz - 1 - j);
      const rowInBand = dzEdge < nb;
      for (let i = 0; i < g.nx; i++) {
        const de = Math.min(dzEdge, i, g.nx - 1 - i);
        if (de >= nb) {
          if (!rowInBand) i = g.nx - 1 - nb; // skip the interior of this row
          continue;
        }
        const w = smoothstep((de * g.dx) / band);
        const k = j * g.nx + i;
        const hc = sampleGrid(c, g.x0 + i * g.dx, g.z0 + j * g.dx);
        g.h[k] = hc + (g.h[k] - hc) * w;
      }
    }
  }
}

/**
 * Per-sample unit normals packed as RG8 (x, z mapped from [-1, 1] to [0, 255]; y is reconstructed).
 * Central differences; one-sided at the borders.
 * @returns {Uint8Array} length nx * nz * 2
 */
export function computeNormalsRG8(g) {
  const { nx, nz, h } = g;
  const out = new Uint8Array(nx * nz * 2);
  const inv2 = 0.5 / g.dx;
  const inv1 = 1 / g.dx;
  for (let j = 0; j < nz; j++) {
    const row = j * nx;
    const rowN = (j > 0 ? j - 1 : j) * nx;
    const rowS = (j < nz - 1 ? j + 1 : j) * nx;
    const sz = j > 0 && j < nz - 1 ? inv2 : inv1;
    // borders (one-sided)
    for (const i of [0, nx - 1]) {
      const iw = i > 0 ? i - 1 : i;
      const ie = i < nx - 1 ? i + 1 : i;
      const ddx = (h[row + ie] - h[row + iw]) * inv1;
      const ddz = (h[rowS + i] - h[rowN + i]) * sz;
      const r = 127.5 / Math.sqrt(ddx * ddx + 1 + ddz * ddz);
      out[(row + i) * 2] = 128 - ddx * r;
      out[(row + i) * 2 + 1] = 128 - ddz * r;
    }
    // interior: Uint8Array stores truncate, so 128 - v == round(127.5 - v)
    for (let i = 1; i < nx - 1; i++) {
      const ddx = (h[row + i + 1] - h[row + i - 1]) * inv2;
      const ddz = (h[rowS + i] - h[rowN + i]) * sz;
      const r = 127.5 / Math.sqrt(ddx * ddx + 1 + ddz * ddz);
      const k = (row + i) << 1;
      out[k] = 128 - ddx * r;
      out[k + 1] = 128 - ddz * r;
    }
  }
  return out;
}
