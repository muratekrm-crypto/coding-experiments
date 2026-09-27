// Fast "what paved surface is at (x, z)?" lookup for SFO / OAK. Pure JS (no three.js), unit tested.
//
// Runways (+ stopways / blast pads) are oriented rectangles tested exactly in runway space.
// Taxiways and aprons are arbitrary polygons with holes; each type is indexed by a uniform grid:
// every cell stores the edges crossing it and whether its CENTER is inside (even-odd rule).
// A query flips the center state once for every cell edge crossed by the segment center→point,
// so it touches only a handful of edges regardless of polygon complexity.
import { AIRPORT_DATA } from './airport-data.js';
import { RUNWAY_STRIPS } from './runways.js';

export const FRICTION = { runway: 0.8, taxiway: 0.78, apron: 0.75 };

/** Even-odd region over a set of rings (flat [x0,z0,x1,z1,...] arrays, implicitly closed). */
export class RegionGrid {
  constructor(rings, cellSize = 24) {
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let nEdges = 0;
    for (const r of rings) {
      nEdges += r.length / 2;
      for (let i = 0; i < r.length; i += 2) {
        minX = Math.min(minX, r[i]);
        maxX = Math.max(maxX, r[i]);
        minZ = Math.min(minZ, r[i + 1]);
        maxZ = Math.max(maxZ, r[i + 1]);
      }
    }
    this.cell = cellSize;
    this.minX = minX - cellSize;
    this.minZ = minZ - cellSize;
    this.nx = Math.max(1, Math.ceil((maxX - this.minX + cellSize) / cellSize));
    this.nz = Math.max(1, Math.ceil((maxZ - this.minZ + cellSize) / cellSize));
    this.maxX = this.minX + this.nx * cellSize;
    this.maxZ = this.minZ + this.nz * cellSize;
    const edges = new Float64Array(nEdges * 4);
    let k = 0;
    for (const r of rings) {
      const n = r.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        edges[k++] = r[i * 2];
        edges[k++] = r[i * 2 + 1];
        edges[k++] = r[j * 2];
        edges[k++] = r[j * 2 + 1];
      }
    }
    this.edges = edges;
    this.nEdges = nEdges;

    // --- bin edges into cells (exact conservative column walk) ---------------------------------
    const lists = new Array(this.nx * this.nz);
    const cs = cellSize;
    for (let e = 0; e < nEdges; e++) {
      const x0 = edges[e * 4];
      const z0 = edges[e * 4 + 1];
      const x1 = edges[e * 4 + 2];
      const z1 = edges[e * 4 + 3];
      const ci0 = Math.floor((Math.min(x0, x1) - this.minX) / cs);
      const ci1 = Math.floor((Math.max(x0, x1) - this.minX) / cs);
      for (let ci = ci0; ci <= ci1; ci++) {
        // z-range of the edge within this column
        const cx0 = Math.max(Math.min(x0, x1), this.minX + ci * cs);
        const cx1 = Math.min(Math.max(x0, x1), this.minX + (ci + 1) * cs);
        let za;
        let zb;
        if (x1 === x0) {
          za = z0;
          zb = z1;
        } else {
          const t0 = (cx0 - x0) / (x1 - x0);
          const t1 = (cx1 - x0) / (x1 - x0);
          za = z0 + (z1 - z0) * t0;
          zb = z0 + (z1 - z0) * t1;
        }
        const cj0 = Math.floor((Math.min(za, zb) - this.minZ) / cs);
        const cj1 = Math.floor((Math.max(za, zb) - this.minZ) / cs);
        for (let cj = cj0; cj <= cj1; cj++) {
          const idx = cj * this.nx + ci;
          (lists[idx] ??= []).push(e);
        }
      }
    }
    this.cellEdges = lists.map((l) => (l ? Int32Array.from(l) : null));

    // --- center status per cell by scanline over each row of centers ---------------------------
    const inside = new Uint8Array(this.nx * this.nz);
    const xs = [];
    for (let cj = 0; cj < this.nz; cj++) {
      const zc = this.minZ + (cj + 0.5) * cs;
      xs.length = 0;
      for (let e = 0; e < nEdges; e++) {
        const z0 = edges[e * 4 + 1];
        const z1 = edges[e * 4 + 3];
        if ((z0 <= zc && z1 > zc) || (z1 <= zc && z0 > zc)) {
          const x0 = edges[e * 4];
          const x1 = edges[e * 4 + 2];
          xs.push(x0 + ((zc - z0) / (z1 - z0)) * (x1 - x0));
        }
      }
      xs.sort((p, q) => p - q);
      let m = 0;
      for (let ci = 0; ci < this.nx; ci++) {
        const xc = this.minX + (ci + 0.5) * cs;
        while (m < xs.length && xs[m] < xc) m++;
        inside[cj * this.nx + ci] = m & 1;
      }
    }
    this.inside = inside;
  }

  contains(x, z) {
    if (x < this.minX || z < this.minZ || x >= this.maxX || z >= this.maxZ) return false;
    const cs = this.cell;
    const ci = Math.floor((x - this.minX) / cs);
    const cj = Math.floor((z - this.minZ) / cs);
    const idx = cj * this.nx + ci;
    let state = this.inside[idx];
    const list = this.cellEdges[idx];
    if (!list) return state === 1;
    const cx = this.minX + (ci + 0.5) * cs;
    const cz = this.minZ + (cj + 0.5) * cs;
    const E = this.edges;
    for (let n = 0; n < list.length; n++) {
      const e = list[n] * 4;
      if (segmentsCross(cx, cz, x, z, E[e], E[e + 1], E[e + 2], E[e + 3])) state ^= 1;
    }
    return state === 1;
  }
}

function orient(ax, az, bx, bz, cx, cz) {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

/** Proper crossing test of segments p1p2 and p3p4 (touching endpoints count consistently). */
function segmentsCross(x1, z1, x2, z2, x3, z3, x4, z4) {
  const d1 = orient(x3, z3, x4, z4, x1, z1);
  const d2 = orient(x3, z3, x4, z4, x2, z2);
  if ((d1 > 0 && d2 > 0) || (d1 <= 0 && d2 <= 0)) return false;
  const d3 = orient(x1, z1, x2, z2, x3, z3);
  const d4 = orient(x1, z1, x2, z2, x4, z4);
  return (d3 > 0) !== (d4 > 0);
}

/**
 * Build a surface provider for ctx.world.addSurface().
 * @param {string} airport 'SFO' | 'OAK'
 * @returns {{name:string, bounds:{minX,maxX,minZ,maxZ}, sample(x:number, z:number): null|{height:number,type:string,friction:number}}}
 */
export function createAirportSurface(airport) {
  const ap = AIRPORT_DATA[airport];
  const height = ap.elevation;
  const strips = RUNWAY_STRIPS.filter((s) => s.airport === airport).map((s) => ({
    ax: s.a.x,
    az: s.a.z,
    ux: s.u.x,
    uz: s.u.z,
    s0: -s.ends[0].stopway,
    s1: s.lengthM + s.ends[1].stopway,
    hw: s.widthM / 2,
  }));
  const flatRings = (polys) => polys.flatMap((p) => p);
  const taxi = new RegionGrid(flatRings(ap.taxiways));
  const apron = new RegionGrid(flatRings(ap.aprons));
  const bounds = {
    minX: Math.min(taxi.minX, apron.minX),
    minZ: Math.min(taxi.minZ, apron.minZ),
    maxX: Math.max(taxi.maxX, apron.maxX),
    maxZ: Math.max(taxi.maxZ, apron.maxZ),
  };
  for (const s of strips) {
    for (const t of [s.s0, s.s1]) {
      for (const side of [-1, 1]) {
        const x = s.ax + s.ux * t - s.uz * s.hw * side;
        const z = s.az + s.uz * t + s.ux * s.hw * side;
        bounds.minX = Math.min(bounds.minX, x);
        bounds.maxX = Math.max(bounds.maxX, x);
        bounds.minZ = Math.min(bounds.minZ, z);
        bounds.maxZ = Math.max(bounds.maxZ, z);
      }
    }
  }
  const res = { height, type: 'runway', friction: FRICTION.runway };
  const hit = (type) => {
    res.type = type;
    res.friction = FRICTION[type];
    return res;
  };
  return {
    name: airport,
    bounds,
    elevation: height,
    /** NOTE: returns a shared object — copy the fields if you need to keep them. */
    sample(x, z) {
      if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return null;
      for (let i = 0; i < strips.length; i++) {
        const s = strips[i];
        const dx = x - s.ax;
        const dz = z - s.az;
        const t = dx * s.ux + dz * s.uz;
        if (t < s.s0 || t > s.s1) continue;
        const n = dz * s.ux - dx * s.uz;
        if (n <= s.hw && n >= -s.hw) return hit('runway');
      }
      if (apron.contains(x, z)) return hit('apron');
      if (taxi.contains(x, z)) return hit('taxiway');
      return null;
    },
  };
}
