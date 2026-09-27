// Buildings the airport system models itself (owner: airport agent). The city system must SKIP every
// Overture building / building part whose footprint centroid lies inside one of these areas (or whose
// Overture id is listed in `overtureIds`), otherwise the two would overlap.
//
//   { id, x, z, r }                         circle (local meters)
//   { id, polygon: [[x, z], …], overtureIds } footprint polygon (CCW, local meters)
//
// SFO: the International Terminal main hall + Boarding Areas A and G, Harvey Milk Terminal 1,
// Terminal 2 and Terminal 3 (including their boarding-area piers) and the air traffic control tower
// (a building part of Terminal 2).
import { AIRPORT_DATA } from './airport-data.js';

const sfo = AIRPORT_DATA.SFO;

/** @type {readonly ({id:string, x:number, z:number, r:number} | {id:string, polygon:number[][], overtureIds:string[]})[]} */
export const AIRPORT_EXCLUSIONS = Object.freeze([
  Object.freeze({ id: 'sfo-atct', label: 'SFO Air Traffic Control Tower', x: sfo.tower.x, z: sfo.tower.z, r: 16 }),
  ...Object.entries(sfo.terminals)
    .filter(([, t]) => !t.link)
    .map(([key, t]) => Object.freeze({ id: `sfo-${key}`, label: t.name, polygon: t.exclusion ?? t.poly, overtureIds: [t.id] })),
]);

/** True when (x, z) lies inside an exclusion (point-in-polygon / circle). */
export function isExcluded(x, z) {
  for (const e of AIRPORT_EXCLUSIONS) {
    if (e.r !== undefined) {
      if ((x - e.x) ** 2 + (z - e.z) ** 2 <= e.r * e.r) return true;
    } else if (pointInPolygon(x, z, e.polygon)) return true;
  }
  return false;
}

/** Even-odd point in polygon test for [[x, z], …]. */
export function pointInPolygon(x, z, poly) {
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
