// Footprint exclusions: Overture buildings under hero models (landmarks, airport terminals) are
// skipped. The exclusion modules are owned by other agents, so loading is defensive: LITERAL
// dynamic imports (bundled by Vite in dev, in builds and in Vitest; resolved natively by Node),
// each isolated so a broken module only disables its own entries, plus a dev-only cache-busting
// runtime import for modules that failed when the dev server first served them.
// (An optional-chained `import.meta.glob?.()` is never transformed by Vite: builds had no exclusions.)
import { pointInPolygon, pointInRing, buildBBoxIndex } from './spatial.js';
import { latLonToLocal } from '../../core/geo.js';

const IMPORTERS = {
  '../landmarks/exclusions.js': () => import('../landmarks/exclusions.js'),
  '../airports/exclusions.js': () => import('../airports/exclusions.js'),
  '../airports/flatten.js': () => import('../airports/flatten.js'),
  '../airports/runways.js': () => import('../airports/runways.js'),
};

const SOURCES = [
  { path: '../landmarks/exclusions.js', names: ['LANDMARK_EXCLUSIONS', 'EXCLUSIONS', 'default'] },
  { path: '../airports/exclusions.js', names: ['AIRPORT_EXCLUSIONS', 'EXCLUSIONS', 'default'] },
];

async function importOne(path) {
  try {
    return await IMPORTERS[path]();
  } catch {
    /* fall through to the dev runtime import */
  }
  if (import.meta.env?.DEV) {
    try {
      const url = new URL(path, import.meta.url).href;
      return await import(/* @vite-ignore */ `${url}?t=${Date.now()}`);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Airfield polygons (airport flatten zones: runways, taxiways and the grass between them) as
 * exclusion entries [{ name, polygon }] — trees and street furniture stay off them. Never throws.
 */
export async function loadAirfields() {
  const mod = await importOne('../airports/flatten.js');
  const zones = mod?.FLATTEN_ZONES;
  if (!Array.isArray(zones)) return [];
  return zones.filter((z) => Array.isArray(z?.polygon) && z.polygon.length >= 3).map((z) => ({ name: z.name, polygon: z.polygon }));
}

/** RUNWAYS of the airport system's public module ([] when unavailable). Never throws. */
export async function loadRunways() {
  const mod = await importOne('../airports/runways.js');
  return Array.isArray(mod?.RUNWAYS) ? mod.RUNWAYS : [];
}

/**
 * Obstacle clearance around runways (no trees there): the runway strip plus a transitional margin
 * (`lateral` m either side of the centreline, over the runway length: the whole airfield between
 * the parallel runways and the shore) and the approach / runway
 * protection zones (`endLength` m beyond each end, `endLateral` m either side). A 30 m tree
 * 80 m from a centreline pierces the transitional surface (1:7 from the strip edge).
 * @param {Array<{threshold:{x:number,z:number}, end:{x:number,z:number}}>} runways ctx.airports.RUNWAYS
 * @returns {{count:number, test:(x:number, z:number) => boolean}}
 */
export function compileRunwayClearance(runways, { lateral = 300, endLength = 600, endLateral = 250 } = {}) {
  const segs = [];
  const seen = new Set();
  for (const r of runways ?? []) {
    const a = r?.threshold;
    const b = r?.end;
    if (!a || !b || ![a.x, a.z, b.x, b.z].every(Number.isFinite)) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const L = Math.hypot(dx, dz);
    if (L < 1) continue;
    // reciprocal directions (28R / 10L) share one strip
    const key = [a.x, a.z, b.x, b.z].map((v) => Math.round(v / 50)).sort((p, q) => p - q).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const pad = Math.max(lateral, endLateral) + endLength;
    segs.push({
      ax: a.x,
      az: a.z,
      ux: dx / L,
      uz: dz / L,
      L,
      minX: Math.min(a.x, b.x) - pad,
      maxX: Math.max(a.x, b.x) + pad,
      minZ: Math.min(a.z, b.z) - pad,
      maxZ: Math.max(a.z, b.z) + pad,
    });
  }
  return {
    count: segs.length,
    test(x, z) {
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
        const px = x - s.ax;
        const pz = z - s.az;
        const along = px * s.ux + pz * s.uz;
        const lat = Math.abs(pz * s.ux - px * s.uz);
        if (along >= 0 && along <= s.L) {
          if (lat < lateral) return true;
        } else if (along >= -endLength && along <= s.L + endLength && lat < endLateral) return true;
      }
      return false;
    },
  };
}

/**
 * Loads every exclusion source. Returns { list, found: {landmarks, airports} }.
 * Never throws.
 */
export async function loadExclusions() {
  const list = [];
  const found = {};
  await Promise.all(
    SOURCES.map(async (src, i) => {
      const mod = await importOne(src.path);
      if (!mod) return;
      for (const n of src.names) {
        const v = mod[n];
        if (Array.isArray(v)) {
          list.push(...v);
          found[i === 0 ? 'landmarks' : 'airports'] = v.length;
          break;
        }
      }
    }),
  );
  return { list, found };
}

const toXZ = (p) => {
  if (Array.isArray(p)) return [Number(p[0]), Number(p[1])];
  if (p && typeof p === 'object') {
    if ('x' in p) return [Number(p.x), Number(p.z ?? p.y)];
    if ('lat' in p) {
      const q = latLonToLocal(p.lat, p.lon ?? p.lng);
      return [q.x, q.z];
    }
  }
  return [NaN, NaN];
};

/**
 * Normalises exclusion entries of any plausible shape into tester objects:
 *  { polygon: [[x,z]…] | [{x,z}…] | [{lat,lon}…] } · { x, z, r } · { lat, lon, r } · { minX, minZ, maxX, maxZ }.
 * @returns {{minX:number,minZ:number,maxX:number,maxZ:number,test:(x:number,z:number)=>boolean, name?:string}[]}
 */
export function compileExclusions(entries) {
  const out = [];
  for (const e of entries ?? []) {
    if (!e) continue;
    const poly = e.polygon ?? e.poly ?? e.footprint ?? (Array.isArray(e) ? e : null);
    if (Array.isArray(poly) && poly.length >= 3) {
      const pts = poly.map(toXZ).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (pts.length < 3) continue;
      let minX = Infinity;
      let minZ = Infinity;
      let maxX = -Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of pts) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      out.push({ name: e.name ?? e.id, minX, minZ, maxX, maxZ, test: (x, z) => pointInPolygon(pts, x, z) });
      continue;
    }
    const r = Number(e.r ?? e.radius);
    if (Number.isFinite(r) && r > 0) {
      const [cx, cz] = 'lat' in e ? toXZ(e) : [Number(e.x), Number(e.z)];
      if (!Number.isFinite(cx) || !Number.isFinite(cz)) continue;
      out.push({ name: e.name ?? e.id, minX: cx - r, minZ: cz - r, maxX: cx + r, maxZ: cz + r, test: (x, z) => (x - cx) ** 2 + (z - cz) ** 2 <= r * r });
      continue;
    }
    if ([e.minX, e.minZ, e.maxX, e.maxZ].every(Number.isFinite)) {
      out.push({ name: e.name ?? e.id, minX: e.minX, minZ: e.minZ, maxX: e.maxX, maxZ: e.maxZ, test: () => true });
    }
  }
  return out;
}

/**
 * Fraction (0..1) of building i's footprint inside exclusion e, from a lattice of ≤ ~64 samples
 * over the footprint. Only called when a vertex is inside (cheap pre-test).
 */
function coveredFraction(B, i, e) {
  const s = B.ringStart[i];
  const t = B.ringStart[i + 1];
  const x0 = B.bbox[4 * i];
  const z0 = B.bbox[4 * i + 1];
  const x1 = B.bbox[4 * i + 2];
  const z1 = B.bbox[4 * i + 3];
  const step = Math.max(0.5, Math.sqrt(((x1 - x0) * (z1 - z0)) / 64));
  let n = 0;
  let inside = 0;
  for (let z = z0 + step / 2; z < z1; z += step) {
    for (let x = x0 + step / 2; x < x1; x += step) {
      if (!pointInRing(B.xz, s, t, x, z)) continue;
      n++;
      if (e.test(x, z)) inside++;
    }
  }
  return n ? inside / n : 0;
}

/**
 * Marks buildings excluded by hero models: the centroid is inside an exclusion, or at least
 * `minCover` of the footprint is (sampled — e.g. a building half inside a bridge-approach corridor
 * or a terminal annex overlapping the airport's model). Returns the indices newly excluded.
 * @param {object} B normalised buildings (cx, cz, bbox, ringStart, xz, excluded)
 * @param {ReturnType<typeof compileExclusions>} ex
 * @param {{minCover?: number}} [opts]
 */
export function applyExclusions(B, ex, { minCover = 0.3 } = {}) {
  const hit = [];
  if (!ex.length || !B.count) return hit;
  // bbox index: normally built by the decode worker (sourceWorker.js), else built here once
  const I = (B.exIndex ??= buildBBoxIndex(B));
  I.stamp ??= new Uint32Array(B.count);
  I.tag ??= 0;
  const bb = B.bbox;
  for (const e of ex) {
    const tag = (I.tag = (I.tag + 1) >>> 0 || 1);
    const cx0 = Math.max(0, Math.floor((e.minX - I.minX) / I.cell));
    const cz0 = Math.max(0, Math.floor((e.minZ - I.minZ) / I.cell));
    const cx1 = Math.min(I.nx - 1, Math.floor((e.maxX - I.minX) / I.cell));
    const cz1 = Math.min(I.nz - 1, Math.floor((e.maxZ - I.minZ) / I.cell));
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const c = cz * I.nx + cx;
        for (let k = I.start[c]; k < I.start[c + 1]; k++) {
          const i = I.items[k];
          if (I.stamp[i] === tag) continue;
          I.stamp[i] = tag;
          if (B.excluded[i]) continue;
          if (bb[4 * i + 2] < e.minX || bb[4 * i] > e.maxX || bb[4 * i + 3] < e.minZ || bb[4 * i + 1] > e.maxZ) continue;
          let out = e.test(B.cx[i], B.cz[i]);
          if (!out && minCover < 1) {
            let any = false;
            for (let v = B.ringStart[i]; v < B.ringStart[i + 1] && !any; v++) any = e.test(B.xz[2 * v], B.xz[2 * v + 1]);
            out = any && coveredFraction(B, i, e) >= minCover;
          }
          if (out) {
            B.excluded[i] = 1;
            hit.push(i);
          }
        }
      }
    }
  }
  return hit.sort((a, b) => a - b);
}
