// Footprint exclusions for the city: Overture buildings that a landmark model replaces (or that
// would poke through a bridge deck). Static module — the city imports it directly
// (src/world/city/exclusions.js). Entries: { id, polygon [[x, z], …] } or { id, x, z, r } (local m).
import { GG_REF, BB_REF, SITES_REF, CRANES_REF, SM_REF, RSR_REF, DB_REF } from './refData.js';

/** Corridor polygon of half-width hw around a polyline [[x, z], …]. */
function corridor(pts, hw) {
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l;
    const nz = dx / l;
    left.push([+(pts[i][0] + nx * hw).toFixed(1), +(pts[i][1] + nz * hw).toFixed(1)]);
    right.push([+(pts[i][0] - nx * hw).toFixed(1), +(pts[i][1] - nz * hw).toFixed(1)]);
  }
  return [...left, ...right.reverse()];
}

/** Scales a polygon about its vertex mean (grows footprints a little so centroids fall inside). */
function grow(poly, f = 1.05) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, z]) => [+(cx + (x - cx) * f).toFixed(1), +(cz + (z - cz) * f).toFixed(1)]);
}

const S = SITES_REF;
const fp = (id, site, f = 1.05) => ({ id, polygon: grow(site.footprint, f) });

/** @type {({id:string, polygon:number[][]} | {id:string, x:number, z:number, r:number})[]} */
export const LANDMARK_EXCLUSIONS = [
  // bridges: decks (centreline corridors) and tower / anchorage piers
  { id: 'golden-gate', polygon: corridor(GG_REF.centerline, 18) },
  { id: 'golden-gate-s-tower', x: GG_REF.southTower.x, z: GG_REF.southTower.z, r: 35 },
  { id: 'golden-gate-n-tower', x: GG_REF.northTower.x, z: GG_REF.northTower.z, r: 35 },
  { id: 'bay-bridge-west', polygon: corridor(BB_REF.upper, 20) },
  { id: 'bay-bridge-west-lower', polygon: corridor(BB_REF.lower, 20) },
  ...Object.entries(BB_REF.west).map(([k, [x, z]]) => ({ id: `bay-bridge-${k}`, x, z, r: k === 'W4' ? 70 : 40 })),
  { id: 'bay-bridge-east-eb', polygon: corridor(BB_REF.eastEB, 18) },
  { id: 'bay-bridge-east-wb', polygon: corridor(BB_REF.eastWB, 18) },
  { id: 'san-mateo-bridge-a', polygon: corridor(SM_REF.a, 12) },
  { id: 'san-mateo-bridge-b', polygon: corridor(SM_REF.b, 12) },
  { id: 'richmond-san-rafael-bridge-a', polygon: corridor(RSR_REF.a, 14) },
  { id: 'richmond-san-rafael-bridge-b', polygon: corridor(RSR_REF.b, 14) },
  { id: 'dumbarton-bridge-a', polygon: corridor(DB_REF.a, 12) },
  { id: 'dumbarton-bridge-b', polygon: corridor(DB_REF.b, 12) },
  // towers & sites
  fp('salesforce-tower', S.salesforce),
  fp('transamerica-pyramid', S.transamerica),
  fp('coit-tower', S.coit, 1.6),
  fp('city-hall', S.cityhall),
  fp('ferry-building', S.ferry),
  { id: 'ferry-building-tower', x: S.ferry.tower[0], z: S.ferry.tower[1], r: 14 },
  { id: 'palace-of-fine-arts', x: S.palace.x, z: S.palace.z, r: 75 },
  fp('palace-of-fine-arts-hall', S.palace.hall),
  fp('oracle-park', S.oracle),
  fp('chase-center', S.chase),
  fp('fort-point', S.fortpoint, 1.1),
  { id: 'sutro-tower', x: S.sutro.x, z: S.sutro.z, r: 45 },
  { id: 'mount-davidson-cross', x: S.davidson.x, z: S.davidson.z, r: 12 },
  ...Object.entries(S.alcatraz).map(([k, s]) => fp(`alcatraz-${k.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, s, 1.08)),
  ...CRANES_REF.map(([x, z], i) => ({ id: `port-crane-${i}`, x, z, r: 30 })),
];

export default LANDMARK_EXCLUSIONS;
