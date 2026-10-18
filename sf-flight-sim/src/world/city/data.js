// Normalised city data + derived per-building arrays.
//
// Normalised buildings  { count, xz Float32Array (local m), ringStart Uint32Array(count+1),
//                         height Float32Array, roof Uint8Array(3·count)|null (sRGB), kind Uint8Array|null (KIND),
//                         names string[]|null, nameIdx Int32Array|null }
// Normalised roads      { count, xz Float32Array, start Uint32Array(count+1), cls Uint8Array (ROAD),
//                         flags Uint8Array (RF), lanes Uint8Array (0 = unknown), names?, nameIdx? }
// Landcover sampler     { sample(x, z, out) -> out {water, tree, built, park} 0..1 }
import { KIND, ROAD, RF, MAJOR_HEIGHT, MAJOR_AREA } from './config.js';

/** Adds bbox / centroid / area / base / excluded / major arrays to normalised buildings. */
export function prepareBuildings(B) {
  const n = B.count;
  const haveC = !!(B.cx && B.cz && B.area && B.cx.length === n);
  B.bbox = new Float32Array(4 * n);
  if (!haveC) {
    B.cx = new Float32Array(n);
    B.cz = new Float32Array(n);
    B.area = new Float32Array(n);
  }
  B.base = new Float32Array(n).fill(NaN);
  B.excluded = new Uint8Array(n);
  B.major = new Uint8Array(n);
  const { xz, ringStart } = B;
  for (let i = 0; i < n; i++) {
    const s = ringStart[i];
    const e = ringStart[i + 1];
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    let sx = 0;
    let sz = 0;
    let a2 = 0;
    for (let k = s, j = e - 1; k < e; j = k++) {
      const x = xz[2 * k];
      const z = xz[2 * k + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
      if (!haveC) {
        sx += x;
        sz += z;
        a2 += xz[2 * j] * z - x * xz[2 * j + 1];
      }
    }
    B.bbox[4 * i] = minX;
    B.bbox[4 * i + 1] = minZ;
    B.bbox[4 * i + 2] = maxX;
    B.bbox[4 * i + 3] = maxZ;
    if (!haveC) {
      const m = Math.max(1, e - s);
      B.cx[i] = sx / m;
      B.cz[i] = sz / m;
      B.area[i] = Math.abs(a2) / 2;
    }
    if (!(B.height[i] > 0)) B.height[i] = 8;
    B.major[i] = B.height[i] >= MAJOR_HEIGHT || B.area[i] >= MAJOR_AREA ? 1 : 0;
  }
  return B;
}

/**
 * Slender free-standing structures (smokestacks, bell towers, spires): tall for their footprint
 * (height / sqrt(area) > SOLID_SLENDER, area < SOLID_MAX_AREA, height ≥ 20 m) AND not a slice of
 * a taller complex — Overture splits towers into building parts, so a thin part touching another
 * part at least 75 % as tall is a tower slice with windows, not a chimney. Sets B.solid (Uint8Array,
 * 1 = plain masonry facade without windows) and returns the number of structures found.
 * @param {object} B prepared buildings (bbox, area, height)
 * @param {{start:Uint32Array, items:Uint32Array, cell:number, nx:number, nz:number, minX:number, minZ:number}} [index]
 *   bbox index (spatial.buildBBoxIndex); without it neighbours are found by a linear scan
 */
export function markSolidStructures(B, index = B.exIndex ?? null) {
  const n = B.count;
  B.solid = new Uint8Array(n);
  let count = 0;
  const bb = B.bbox;
  const near = (i, j, m) => !(bb[4 * j + 2] < bb[4 * i] - m || bb[4 * j] > bb[4 * i + 2] + m || bb[4 * j + 3] < bb[4 * i + 1] - m || bb[4 * j + 1] > bb[4 * i + 3] + m);
  for (let i = 0; i < n; i++) {
    const h = B.height[i];
    const a = B.area[i];
    if (!(h >= 20 && a > 0 && a < SOLID_MAX_AREA && h / Math.sqrt(a) > SOLID_SLENDER)) continue;
    const tall = 0.75 * h;
    let slice = false;
    if (index) {
      const c0 = Math.max(0, Math.floor((bb[4 * i] - 3 - index.minX) / index.cell));
      const c1 = Math.min(index.nx - 1, Math.floor((bb[4 * i + 2] + 3 - index.minX) / index.cell));
      const r0 = Math.max(0, Math.floor((bb[4 * i + 1] - 3 - index.minZ) / index.cell));
      const r1 = Math.min(index.nz - 1, Math.floor((bb[4 * i + 3] + 3 - index.minZ) / index.cell));
      for (let r = r0; r <= r1 && !slice; r++) {
        for (let c = c0; c <= c1 && !slice; c++) {
          const cell = r * index.nx + c;
          for (let k = index.start[cell]; k < index.start[cell + 1]; k++) {
            const j = index.items[k];
            if (j !== i && B.height[j] >= tall && near(i, j, 3)) {
              slice = true;
              break;
            }
          }
        }
      }
    } else {
      for (let j = 0; j < n && !slice; j++) if (j !== i && B.height[j] >= tall && near(i, j, 3)) slice = true;
    }
    if (!slice) {
      B.solid[i] = 1;
      count++;
    }
  }
  return count;
}
/** Slenderness (height / sqrt(footprint area)) above which a small footprint is a solid structure. */
export const SOLID_SLENDER = 5;
/** Largest footprint (m²) treated as a solid structure. */
export const SOLID_MAX_AREA = 400;

/** Name of building i, or undefined. */
export function buildingName(B, i) {
  if (!B.names) return undefined;
  const k = B.nameIdx ? B.nameIdx[i] : i;
  const s = k >= 0 ? B.names[k] : undefined;
  return s || undefined;
}

// ---------------------------------------------------------------------------------------------
// Class string → code maps (Overture / OSM vocabulary), used when the data ships strings.

const KIND_WORDS = [
  [KIND.RESIDENTIAL, /resid|house|apart|detached|semi|terrace|dormitor|bungalow|cabin|home/],
  [KIND.COMMERCIAL, /commerc|office|retail|shop|hotel|supermarket|kiosk|mall|bank|restaurant|parking/],
  [KIND.INDUSTRIAL, /indus|warehouse|hangar|factory|manufact|storage|shed|garage|transport|depot|service|silo|works/],
  [KIND.CIVIC, /civic|school|universit|college|hospital|church|chapel|cathedral|temple|mosque|government|public|museum|library|stadium|education|religio|medical|fire|police|train_station|station|sports/],
];
export function kindFromString(s) {
  if (!s) return KIND.UNKNOWN;
  const t = String(s).toLowerCase();
  for (const [k, re] of KIND_WORDS) if (re.test(t)) return k;
  return KIND.OTHER;
}

const ROAD_WORDS = {
  motorway: ROAD.MOTORWAY,
  trunk: ROAD.TRUNK,
  primary: ROAD.PRIMARY,
  secondary: ROAD.SECONDARY,
  tertiary: ROAD.TERTIARY,
  residential: ROAD.RESIDENTIAL,
  living_street: ROAD.RESIDENTIAL,
  service: ROAD.SERVICE,
  unclassified: ROAD.UNCLASSIFIED,
  unknown: ROAD.UNCLASSIFIED,
  road: ROAD.UNCLASSIFIED,
  track: ROAD.TRACK,
  footway: ROAD.PATH,
  path: ROAD.PATH,
  pedestrian: ROAD.PATH,
  cycleway: ROAD.PATH,
  steps: ROAD.PATH,
  bridleway: ROAD.PATH,
  sidewalk: ROAD.PATH,
  crosswalk: ROAD.PATH,
};
export function roadClassFromString(s) {
  if (s == null) return ROAD.UNCLASSIFIED;
  const t = String(s).toLowerCase();
  if (t in ROAD_WORDS) return ROAD_WORDS[t];
  if (t.endsWith('_link') || t === 'link') return ROAD.LINK;
  for (const [w, c] of Object.entries(ROAD_WORDS)) if (t.includes(w)) return c;
  return ROAD.UNCLASSIFIED;
}

/** Is road class drawn as a ribbon at all? */
export const isDrawnRoad = (cls) => cls !== ROAD.PATH;

/** Flags from booleans. */
export function roadFlags({ bridge, tunnel, oneway, link } = {}) {
  return (bridge ? RF.BRIDGE : 0) | (tunnel ? RF.TUNNEL : 0) | (oneway ? RF.ONEWAY : 0) | (link ? RF.LINK : 0);
}
