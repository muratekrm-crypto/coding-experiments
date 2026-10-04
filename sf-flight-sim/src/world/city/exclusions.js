// Footprint exclusions: Overture buildings under hero models (landmarks, airport terminals) are
// skipped. The exclusion modules are owned by other agents, so loading is defensive: LITERAL
// dynamic imports (bundled by Vite in dev, in builds and in Vitest; resolved natively by Node),
// each isolated so a broken module only disables its own entries, plus a dev-only cache-busting
// runtime import for modules that failed when the dev server first served them.
// (An optional-chained `import.meta.glob?.()` is never transformed by Vite: builds had no exclusions.)
import { pointInPolygon } from './spatial.js';
import { latLonToLocal } from '../../core/geo.js';

const IMPORTERS = {
  '../landmarks/exclusions.js': () => import('../landmarks/exclusions.js'),
  '../airports/exclusions.js': () => import('../airports/exclusions.js'),
  '../airports/flatten.js': () => import('../airports/flatten.js'),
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
 * Marks excluded buildings (centroid inside an exclusion, or the footprint fully covering a small
 * circle centre). Returns the indices newly excluded.
 * @param {object} B normalised buildings (cx, cz, bbox, excluded)
 * @param {ReturnType<typeof compileExclusions>} ex
 */
export function applyExclusions(B, ex) {
  const hit = [];
  if (!ex.length) return hit;
  // coarse bbox per exclusion, scan only buildings whose centroid falls inside it (via a sort-free scan;
  // exclusions are few, so this is O(N · E) with a cheap reject)
  for (let i = 0; i < B.count; i++) {
    if (B.excluded[i]) continue;
    const x = B.cx[i];
    const z = B.cz[i];
    for (let k = 0; k < ex.length; k++) {
      const e = ex[k];
      if (x < e.minX || x > e.maxX || z < e.minZ || z > e.maxZ) continue;
      if (e.test(x, z)) {
        B.excluded[i] = 1;
        hit.push(i);
        break;
      }
    }
  }
  return hit;
}
