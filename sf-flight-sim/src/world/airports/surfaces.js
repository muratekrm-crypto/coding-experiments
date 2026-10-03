// Paved-surface queries for ctx.world.addSurface() (pure JS, no THREE — unit-tested in Node).
//
// Runways (incl. blast pads) are tested analytically as oriented rectangles; taxiways, shoulders and
// aprons are rasterised ONCE into a 2 m byte grid (scanline fill of the same polygons the renderer
// draws), so sample() is O(1), allocation-free and well under 1 µs.

export const SURFACE_FRICTION = Object.freeze({ runway: 0.8, taxiway: 0.75, apron: 0.7 });
const CODE_TYPE = [null, 'apron', 'taxiway', 'taxiway']; // 1 apron, 2 taxiway core, 3 shoulder

/**
 * Scanline-fills polygons ([outer, hole, …] rings of flat [x0, z0, x1, z1, …]) into `grid` with
 * `value` (even-odd rule over all rings of a polygon). Cells whose centre is inside get the value.
 */
export function rasterizePolygons(grid, polygons, value) {
  const { data, cols, rows, minX, minZ, cell } = grid;
  const xs = [];
  for (const rings of polygons) {
    // row range of this polygon
    let zMin = Infinity;
    let zMax = -Infinity;
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i += 2) {
        if (ring[i] < zMin) zMin = ring[i];
        if (ring[i] > zMax) zMax = ring[i];
      }
    }
    const r0 = Math.max(0, Math.floor((zMin - minZ) / cell - 0.5));
    const r1 = Math.min(rows - 1, Math.ceil((zMax - minZ) / cell - 0.5));
    // bucket edge crossings per row
    const buckets = new Array(r1 - r0 + 1);
    for (let r = 0; r < buckets.length; r++) buckets[r] = [];
    for (const ring of rings) {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x0 = ring[2 * i];
        const z0 = ring[2 * i + 1];
        const x1 = ring[2 * j];
        const z1 = ring[2 * j + 1];
        if (z0 === z1) continue;
        const za = Math.min(z0, z1);
        const zb = Math.max(z0, z1);
        // rows whose centre z is in [za, zb)
        const ra = Math.max(r0, Math.ceil((za - minZ) / cell - 0.5));
        const rb = Math.min(r1, Math.ceil((zb - minZ) / cell - 0.5) - 1);
        for (let r = ra; r <= rb; r++) {
          const zc = minZ + (r + 0.5) * cell;
          buckets[r - r0].push(x0 + ((zc - z0) / (z1 - z0)) * (x1 - x0));
        }
      }
    }
    for (let r = 0; r < buckets.length; r++) {
      const b = buckets[r];
      if (b.length < 2) continue;
      b.sort((a, c) => a - c);
      const rowOff = (r + r0) * cols;
      for (let k = 0; k + 1 < b.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((b[k] - minX) / cell - 0.5));
        const c1 = Math.min(cols - 1, Math.ceil((b[k + 1] - minX) / cell - 0.5) - 1);
        if (c1 >= c0) data.fill(value, rowOff + c0, rowOff + c1 + 1);
      }
    }
    xs.length = 0;
  }
}

/**
 * Builds the surface provider of one airport.
 * @param {object} airport  generated data module (data/sfo.js): bounds, aprons, taxiways, shoulders, stopways, elevation
 * @param {object[]} runways RUNWAYS entries of that airport (both ends; each runway is used once)
 * @param {{cell?:number}} [opts]
 */
export function createAirportSurface(airport, runways, { cell = 2 } = {}) {
  const b = airport.bounds;
  const cols = Math.ceil((b.maxX - b.minX) / cell);
  const rows = Math.ceil((b.maxZ - b.minZ) / cell);
  const grid = { data: new Uint8Array(cols * rows), cols, rows, minX: b.minX, minZ: b.minZ, cell };
  // painter's order: lowest priority first
  rasterizePolygons(grid, airport.shoulders, 3);
  rasterizePolygons(grid, airport.aprons, 1);
  rasterizePolygons(grid, airport.taxiways, 2);

  // one oriented rectangle per physical runway (+ blast pads)
  const rects = [];
  const seen = new Set();
  for (const rw of runways) {
    const key = [rw.id, rw.opposite].sort().join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    const pads = airport.stopways?.[`${rw.id}/${rw.opposite}`] ?? airport.stopways?.[`${rw.opposite}/${rw.id}`]?.slice().reverse() ?? [0, 0];
    // pads = [beyond rw.start, beyond rw.end]
    const padStart = pads[0];
    const padEnd = pads[1];
    const len = rw.lengthM + padStart + padEnd;
    const cx = rw.start.x + rw.dir.x * (len / 2 - padStart);
    const cz = rw.start.z + rw.dir.z * (len / 2 - padStart);
    rects.push({ cx, cz, dx: rw.dir.x, dz: rw.dir.z, hl: len / 2, hw: rw.widthM / 2 });
  }

  const height = airport.elevation;
  const out = { height, type: 'runway', friction: SURFACE_FRICTION.runway };
  const nr = rects.length;
  const { data } = grid;
  const minX = b.minX;
  const minZ = b.minZ;
  const inv = 1 / cell;

  return {
    name: `${airport.id} pavement`,
    airport: airport.id,
    height,
    bounds: b,
    grid,
    rects,
    /** @returns {null | {height:number, type:string, friction:number}} (shared object — copy if you keep it) */
    sample(x, z) {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return null;
      for (let i = 0; i < nr; i++) {
        const r = rects[i];
        const px = x - r.cx;
        const pz = z - r.cz;
        const a = px * r.dx + pz * r.dz;
        if (a > r.hl || a < -r.hl) continue;
        const c = pz * r.dx - px * r.dz;
        if (c > r.hw || c < -r.hw) continue;
        out.type = 'runway';
        out.friction = SURFACE_FRICTION.runway;
        return out;
      }
      const col = ((x - minX) * inv) | 0;
      const row = ((z - minZ) * inv) | 0;
      if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
      const code = data[row * cols + col];
      if (code === 0) return null;
      out.type = CODE_TYPE[code];
      out.friction = SURFACE_FRICTION[out.type];
      return out;
    },
  };
}
