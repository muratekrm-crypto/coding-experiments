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

/**
 * Bakes FLATTEN_ZONES into every grid: inside a polygon terrain = zone.height; outside it blends
 * back to the natural terrain over `zone.blend` metres (smoothstep of the distance to the edge).
 * Row-wise: only edges whose z-extent (± blend) reaches the row are tested, so detailed polygons
 * stay cheap.
 * @param {Grid[]} grids
 * @param {{polygon:number[][], height:number, blend?:number}[]} zones
 */
export function bakeFlattenZones(grids, zones) {
  for (const zone of zones ?? []) {
    const poly = zone.polygon;
    if (!poly || poly.length < 3 || !Number.isFinite(zone.height)) continue;
    const blend = Math.max(zone.blend ?? 100, 1e-3);
    const b = polygonBounds(poly);
    const n = poly.length;
    // edge list: x1, z1, x2, z2
    const ex1 = new Float64Array(n);
    const ez1 = new Float64Array(n);
    const ex2 = new Float64Array(n);
    const ez2 = new Float64Array(n);
    for (let e = 0; e < n; e++) {
      const p = poly[e];
      const q = poly[(e + 1) % n];
      ex1[e] = p[0];
      ez1[e] = p[1];
      ex2[e] = q[0];
      ez2[e] = q[1];
    }
    const near = new Int32Array(n);
    const crossX = new Float64Array(n);
    for (const g of grids) {
      const i0 = Math.max(0, Math.floor((b.minX - blend - g.x0) / g.dx));
      const i1 = Math.min(g.nx - 1, Math.ceil((b.maxX + blend - g.x0) / g.dx));
      const j0 = Math.max(0, Math.floor((b.minZ - blend - g.z0) / g.dx));
      const j1 = Math.min(g.nz - 1, Math.ceil((b.maxZ + blend - g.z0) / g.dx));
      for (let j = j0; j <= j1; j++) {
        const z = g.z0 + j * g.dx;
        // edges relevant for this row (distance) and scanline crossings (inside test)
        let nn = 0;
        let nc = 0;
        for (let e = 0; e < n; e++) {
          const za = ez1[e];
          const zb = ez2[e];
          if (Math.min(za, zb) - blend <= z && Math.max(za, zb) + blend >= z) near[nn++] = e;
          if (za > z !== zb > z) crossX[nc++] = ((ex2[e] - ex1[e]) * (z - za)) / (zb - za) + ex1[e];
        }
        if (nn === 0) continue;
        for (let i = i0; i <= i1; i++) {
          const x = g.x0 + i * g.dx;
          let inside = false;
          for (let c = 0; c < nc; c++) if (x < crossX[c]) inside = !inside;
          const k = j * g.nx + i;
          if (inside) {
            g.h[k] = zone.height;
            continue;
          }
          let d2 = Infinity;
          for (let m = 0; m < nn; m++) {
            const e = near[m];
            const ax = ex1[e];
            const az = ez1[e];
            const dxe = ex2[e] - ax;
            const dze = ez2[e] - az;
            const len2 = dxe * dxe + dze * dze;
            let t = len2 > 0 ? ((x - ax) * dxe + (z - az) * dze) / len2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const px = ax + dxe * t - x;
            const pz = az + dze * t - z;
            const dd = px * px + pz * pz;
            if (dd < d2) d2 = dd;
          }
          const d = Math.sqrt(d2);
          if (d >= blend) continue;
          const w = smoothstep(1 - d / blend);
          g.h[k] += (zone.height - g.h[k]) * w;
        }
      }
    }
  }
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
