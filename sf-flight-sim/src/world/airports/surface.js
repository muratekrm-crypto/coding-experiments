// Paved-surface lookup for ctx.world.addSurface(): a byte grid (2 m cells) rasterised once from the
// runway / taxiway / apron polygons. sample(x, z) is O(1) and allocation-free (≥ 50 M queries/s).
// Pure JS: no three.js (unit-tested in surface.test.js).

export const SURFACE_TYPES = ['', 'runway', 'taxiway', 'apron'];
export const SURFACE_FRICTION = { runway: 0.8, taxiway: 0.8, apron: 0.75 };

/**
 * @param {{
 *   name: string, height: number, cell?: number,
 *   layers: {type: 'runway'|'taxiway'|'apron', polygons: Float64Array[][]}[]  // drawn in order, later wins
 * }} opts  polygons: [[outerRing, hole…], …] with rings as flat [x, z, …] arrays
 */
export function createSurfaceSampler({ name, height, cell = 2, layers }) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const l of layers)
    for (const p of l.polygons)
      for (const r of p)
        for (let i = 0; i < r.length; i += 2) {
          minX = Math.min(minX, r[i]);
          maxX = Math.max(maxX, r[i]);
          minZ = Math.min(minZ, r[i + 1]);
          maxZ = Math.max(maxZ, r[i + 1]);
        }
  minX = Math.floor(minX - cell);
  minZ = Math.floor(minZ - cell);
  const nx = Math.ceil((maxX - minX) / cell) + 2;
  const nz = Math.ceil((maxZ - minZ) / cell) + 2;
  const grid = new Uint8Array(nx * nz);
  const inv = 1 / cell;

  // scanline fill (even-odd over all rings of a polygon), sampled at cell centres
  const rows = new Array(nz);
  for (const layer of layers) {
    const code = SURFACE_TYPES.indexOf(layer.type);
    if (code <= 0) throw new Error(`unknown surface type ${layer.type}`);
    for (const poly of layer.polygons) {
      let j0 = nz;
      let j1 = -1;
      for (const ring of poly) {
        const n = ring.length;
        for (let i = 0, k = n - 2; i < n; k = i, i += 2) {
          const xa = ring[k];
          const za = ring[k + 1];
          const xb = ring[i];
          const zb = ring[i + 1];
          if (za === zb) continue;
          const zlo = Math.min(za, zb);
          const zhi = Math.max(za, zb);
          // rows whose centre z = minZ + (j + 0.5) * cell lies in [zlo, zhi)
          const ja = Math.max(0, Math.ceil((zlo - minZ) * inv - 0.5));
          const jb = Math.min(nz - 1, Math.ceil((zhi - minZ) * inv - 0.5) - 1);
          for (let j = ja; j <= jb; j++) {
            const zc = minZ + (j + 0.5) * cell;
            const x = xa + ((zc - za) * (xb - xa)) / (zb - za);
            (rows[j] ??= []).push(x);
            if (j < j0) j0 = j;
            if (j > j1) j1 = j;
          }
        }
      }
      for (let j = j0; j <= j1; j++) {
        const xs = rows[j];
        if (!xs) continue;
        xs.sort((a, b) => a - b);
        for (let q = 0; q + 1 < xs.length; q += 2) {
          // cells whose centre lies in [xs[q], xs[q+1])
          const ia = Math.max(0, Math.ceil((xs[q] - minX) * inv - 0.5));
          const ib = Math.min(nx - 1, Math.ceil((xs[q + 1] - minX) * inv - 0.5) - 1);
          if (ib >= ia) grid.fill(code, j * nx + ia, j * nx + ib + 1);
        }
        rows[j] = undefined;
      }
    }
  }

  const results = SURFACE_TYPES.map((type) =>
    type ? Object.freeze({ height, type, friction: SURFACE_FRICTION[type] }) : null,
  );
  const maxXg = minX + nx * cell;
  const maxZg = minZ + nz * cell;

  return {
    name,
    height,
    bounds: { minX, minZ, maxX: maxXg, maxZ: maxZg },
    cell,
    grid,
    nx,
    nz,
    /** @returns {null | {height:number, type:string, friction:number}} shared frozen objects — do not mutate */
    sample(x, z) {
      if (x < minX || z < minZ || x >= maxXg || z >= maxZg) return null;
      return results[grid[((z - minZ) * inv | 0) * nx + ((x - minX) * inv | 0)]];
    },
    /** Surface type code at (x, z): 0 none, 1 runway, 2 taxiway, 3 apron. */
    code(x, z) {
      if (x < minX || z < minZ || x >= maxXg || z >= maxZg) return 0;
      return grid[((z - minZ) * inv | 0) * nx + ((x - minX) * inv | 0)];
    },
  };
}
