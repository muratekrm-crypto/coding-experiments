// Landmark / airport exclusion zones: Overture footprints that overlap a hand-built hero model
// (Transamerica Pyramid, Ferry Building, SFO terminals, …) are skipped so the two never z-fight.
//
// Sources (all optional — they may not exist yet while agents work in parallel):
//   src/world/landmarks/exclusions.js  export LANDMARK_EXCLUSIONS
//   src/world/airports/exclusions.js   export AIRPORT_EXCLUSIONS
//   ctx.landmarks.exclusions / ctx.airports.exclusions at runtime (merged by index.js)
// Entry shapes: { id, x, z, r } (disc) and/or { id, polygon: [[x, z], …] } (lat/lon variants accepted).
import { latLonToLocal } from '../../core/geo.js';
import { pointInPolygon, pointInRing } from './geom2d.js';

// import.meta.glob (not a plain dynamic import) so a missing file is simply absent instead of
// breaking this module at transform time.
const MODULES = import.meta.glob(['../landmarks/exclusions.js', '../airports/exclusions.js']);

/** Loads and normalises every static exclusion list that exists. */
export async function loadStaticExclusions() {
  const out = [];
  for (const [path, load] of Object.entries(MODULES)) {
    try {
      const m = await load();
      const list = m.LANDMARK_EXCLUSIONS ?? m.AIRPORT_EXCLUSIONS ?? m.EXCLUSIONS ?? m.default;
      if (Array.isArray(list)) out.push(...list);
    } catch (err) {
      console.warn(`[city] could not load exclusions from ${path}`, err);
    }
  }
  return normalizeExclusions(out);
}

/** FNV-1a 32-bit over the UTF-8 bytes — matches buildings.bin ids (tools/data/buildings.py fnv1a32). */
export function fnv1a32(str) {
  const bytes = new TextEncoder().encode(String(str));
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
  return h >>> 0;
}

const toXZ = (p) => {
  if (Array.isArray(p)) return [Number(p[0]), Number(p[1])];
  if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return [p.x, p.z];
  if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
    const l = latLonToLocal(p.lat, p.lon);
    return [l.x, l.z];
  }
  return null;
};

/**
 * Normalises raw exclusion entries into { id, type: 'disc'|'poly', x, z, r, poly, minX, maxX, minZ, maxZ }.
 * Invalid entries are dropped.
 */
export function normalizeExclusions(list) {
  const out = [];
  for (const e of list ?? []) {
    if (!e) continue;
    const id = e.id ?? e.name ?? 'landmark';
    const ids = Array.isArray(e.overtureIds) && e.overtureIds.length ? e.overtureIds.map(fnv1a32) : null;
    const poly = e.polygon ?? e.poly;
    if (Array.isArray(poly) && poly.length >= 3) {
      const pts = poly.map(toXZ).filter((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (pts.length < 3) continue;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of pts) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
      out.push({ id, type: 'poly', poly: pts, minX, maxX, minZ, maxZ, ids });
      continue;
    }
    let c = null;
    if (Number.isFinite(e.x) && Number.isFinite(e.z)) c = [e.x, e.z];
    else if (Number.isFinite(e.lat) && Number.isFinite(e.lon)) c = toXZ(e);
    const r = Number(e.r ?? e.radius);
    if (!c || !(r > 0)) continue;
    out.push({ id, type: 'disc', x: c[0], z: c[1], r, minX: c[0] - r, maxX: c[0] + r, minZ: c[1] - r, maxZ: c[1] + r, ids });
  }
  return out;
}

/** Stable key of a normalised list (to notice runtime additions). */
export function exclusionKey(list) {
  return list.map((e) => (e.type === 'disc' ? `${e.id}:${e.x.toFixed(1)},${e.z.toFixed(1)},${e.r}` : `${e.id}:${e.poly.length}:${e.minX.toFixed(1)},${e.minZ.toFixed(1)}`)).join('|');
}

function insideExclusion(e, x, z) {
  if (x < e.minX || x > e.maxX || z < e.minZ || z > e.maxZ) return false;
  if (e.type === 'disc') {
    const dx = x - e.x;
    const dz = z - e.z;
    return dx * dx + dz * dz <= e.r * e.r;
  }
  return pointInPolygon(x, z, e.poly);
}

/**
 * Does exclusion `e` claim the footprint? Yes when the footprint's centroid is inside the zone,
 * when at least half of its vertices are, or (discs) when the zone's centre lies in the footprint.
 * Neighbours that merely clip the edge of a zone are kept.
 */
export function exclusionClaims(e, xs, zs, start, length, cx, cz, bb) {
  if (bb.maxX < e.minX || bb.minX > e.maxX || bb.maxZ < e.minZ || bb.minZ > e.maxZ) return false;
  if (insideExclusion(e, cx, cz)) return true;
  if (e.type === 'disc' && pointInRing(e.x, e.z, xs, zs, start, length)) return true;
  let inside = 0;
  for (let k = start, end = start + length; k < end; k++) if (insideExclusion(e, xs[k], zs[k])) inside++;
  return inside * 2 >= length;
}

/**
 * Marks excluded buildings. Returns the number of buildings newly marked.
 * @param {object} b buildings { count, xs, zs, start, length, cx?, cz? }
 * @param {Array} exclusions normalised list
 * @param {Uint8Array} out per-building flag array (1 = excluded), modified in place
 * @param {Float32Array} bboxes per-building [minX, maxX, minZ, maxZ]
 * @param {Uint32Array|number[]} [candidates] optional subset of building indices to test
 */
export function markExcluded(b, exclusions, out, bboxes, candidates) {
  if (!exclusions.length) return 0;
  let marked = 0;
  // explicit Overture ids (FNV-1a hashed) first
  const idSet = new Set();
  for (const e of exclusions) if (e.ids) for (const h of e.ids) idSet.add(h);
  if (idSet.size && b.id) {
    for (let i = 0; i < b.count; i++) {
      if (!out[i] && idSet.has(b.id[i])) {
        out[i] = 1;
        marked++;
      }
    }
  }
  const bb = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  // union bbox prefilter
  let uMinX = Infinity;
  let uMaxX = -Infinity;
  let uMinZ = Infinity;
  let uMaxZ = -Infinity;
  for (const e of exclusions) {
    uMinX = Math.min(uMinX, e.minX);
    uMaxX = Math.max(uMaxX, e.maxX);
    uMinZ = Math.min(uMinZ, e.minZ);
    uMaxZ = Math.max(uMaxZ, e.maxZ);
  }
  const n = candidates ? candidates.length : b.count;
  for (let j = 0; j < n; j++) {
    const i = candidates ? candidates[j] : j;
    if (out[i]) continue;
    bb.minX = bboxes[4 * i];
    bb.maxX = bboxes[4 * i + 1];
    bb.minZ = bboxes[4 * i + 2];
    bb.maxZ = bboxes[4 * i + 3];
    if (bb.maxX < uMinX || bb.minX > uMaxX || bb.maxZ < uMinZ || bb.minZ > uMaxZ) continue;
    const cx = b.cx ? b.cx[i] : (bb.minX + bb.maxX) / 2;
    const cz = b.cz ? b.cz[i] : (bb.minZ + bb.maxZ) / 2;
    for (const e of exclusions) {
      if (exclusionClaims(e, b.xs, b.zs, b.start[i], b.length[i], cx, cz, bb)) {
        out[i] = 1;
        marked++;
        break;
      }
    }
  }
  return marked;
}
