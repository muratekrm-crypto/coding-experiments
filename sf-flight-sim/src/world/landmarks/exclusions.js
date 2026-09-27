// Footprints the CITY system must skip (Overture buildings replaced by landmark models, and
// building-tagged bridge structures). Static module: import { LANDMARK_EXCLUSIONS }.
// Entries: { id, x, z, r } (circle) or { id, polygon: [[x, z], …] } (local metres, see geo.js).
// A building should be skipped when its footprint centroid lies inside an entry.
import { latLonToLocal } from '../../core/geo.js';
import { FOOTPRINTS, GOLDEN_GATE, BAY_BRIDGE, RICHMOND_BRIDGE, BUILDINGS } from './refData.js';

const xz = (ll) => {
  const p = latLonToLocal(ll[0], ll[1]);
  return [p.x, p.z];
};

/** Polygon grown outward by `d` metres from its centroid (simple, fine for convex-ish shapes). */
function grow(poly, d) {
  const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length;
  const cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  return poly.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const l = Math.hypot(dx, dz) || 1;
    return [x + (dx / l) * d, z + (dz / l) * d];
  });
}

const circle = (id, ll, r) => {
  const [x, z] = xz(ll);
  return { id, x, z, r };
};
const polygon = (id, lls, d = 3) => ({ id, polygon: grow(lls.map(xz), d) });

export const LANDMARK_EXCLUSIONS = [
  polygon('salesforce', FOOTPRINTS.salesforce),
  polygon('transamerica', FOOTPRINTS.transamerica),
  circle('coit', BUILDINGS.coit.pos, 16),
  polygon('cityHall', FOOTPRINTS.cityHall),
  polygon('ferryBuilding', FOOTPRINTS.ferryBuilding),
  circle('palaceOfFineArts', BUILDINGS.palaceOfFineArts.pos, 42),
  polygon('fortPoint', FOOTPRINTS.fortPoint),
  circle('sutro', BUILDINGS.sutro.pos, 36),
  polygon('chaseCenter', FOOTPRINTS.chaseCenter),
  polygon('oraclePark', FOOTPRINTS.oraclePark),
  circle('alcatraz', BUILDINGS.alcatraz.pos, 330),
  // bridge structures that Overture carries as buildings
  circle('goldenGate-towerS', GOLDEN_GATE.towerSouth, 30),
  circle('goldenGate-towerN', GOLDEN_GATE.towerNorth, 30),
  ...Object.entries(BAY_BRIDGE.towers).map(([k, ll]) => circle(`bayBridge-${k}`, ll, 30)),
  circle('bayBridge-W4', BAY_BRIDGE.centerAnchorage, 50),
  circle('bayBridge-sasTower', BAY_BRIDGE.sasTower, 30),
  ...RICHMOND_BRIDGE.westCantilever.map((ll, i) => circle(`richmond-w${i}`, ll, 25)),
  ...RICHMOND_BRIDGE.eastCantilever.map((ll, i) => circle(`richmond-e${i}`, ll, 25)),
];

/** True when (x, z) falls inside any exclusion (helper for the city pipeline / tests). */
export function isExcluded(x, z, list = LANDMARK_EXCLUSIONS) {
  for (const e of list) {
    if (e.polygon) {
      if (pointInPolygon(x, z, e.polygon)) return e.id;
    } else if ((x - e.x) ** 2 + (z - e.z) ** 2 <= e.r * e.r) return e.id;
  }
  return null;
}

function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
