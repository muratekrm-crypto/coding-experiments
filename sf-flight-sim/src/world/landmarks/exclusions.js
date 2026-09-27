// Zones where the city system must NOT draw Overture buildings because a hand-built landmark
// model stands there. Pure data (local metres) — imported by src/world/city.
//
//   LANDMARK_EXCLUSIONS: [{ name, x, z, r } | { name, poly: [[x, z], ...] }]  (tested against the
//                        building footprint centroid)
//   LANDMARK_EXCLUDE_NAMES: Overture building names that are replaced by landmark models
import { latLonToLocal } from '../../core/geo.js';
import { FOOTPRINTS, ROADS } from './refData.js';

const toLocal = (ring) =>
  ring.map(([lat, lon]) => {
    const p = latLonToLocal(lat, lon);
    return [p.x, p.z];
  });

/** Grow a polygon by `m` metres away from its vertex centroid (good enough for convex-ish shapes). */
function grow(ring, m) {
  let cx = 0;
  let cz = 0;
  for (const [x, z] of ring) {
    cx += x;
    cz += z;
  }
  cx /= ring.length;
  cz /= ring.length;
  return ring.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz) || 1;
    return [x + (dx / d) * m, z + (dz / d) * m];
  });
}

const circle = (name, lat, lon, r) => {
  const p = latLonToLocal(lat, lon);
  return { name, x: p.x, z: p.z, r };
};

export const LANDMARK_EXCLUSIONS = [
  { name: 'Salesforce Tower', poly: grow(toLocal(FOOTPRINTS.salesforce), 4) },
  { name: 'Transamerica Pyramid', poly: grow(toLocal(FOOTPRINTS.transamerica), 4) },
  { name: 'Coit Tower', poly: grow(toLocal(FOOTPRINTS.coit), 4) },
  { name: 'Ferry Building', poly: grow(toLocal(FOOTPRINTS.ferry), 3) },
  { name: 'Palace of Fine Arts', poly: grow(toLocal(FOOTPRINTS.palace), 6) },
  { name: 'Oracle Park', poly: toLocal(FOOTPRINTS.oraclePark) },
  { name: 'Alcatraz cellhouse', poly: grow(toLocal(FOOTPRINTS.cellhouse), 2) },
  circle('Alcatraz lighthouse', 37.826254, -122.422295, 8),
  circle('Alcatraz water tower', 37.827573, -122.423932, 12),
  circle('Sutro Tower', 37.75524, -122.45285, 50),
];

export const LANDMARK_EXCLUDE_NAMES = new Set([
  'Salesforce Tower',
  'Transamerica Pyramid',
  'Coit Tower',
  'San Francisco Ferry Building',
  'Palace of Fine Arts',
  'Main Prison',
  'Alcatraz Island Lighthouse',
  'Sutro Tower',
]);

// SFO control tower (modelled by the airport system)
LANDMARK_EXCLUSIONS.push(circle('SFO control tower', 37.6166, -122.3844, 25));

// ------------------------------------------------------------------------------------------------
// Corridors of the modelled bridges (the roads layer must not drape its own copy of these decks).
const BRIDGE_LINES = [ROADS.ggA, ROADS.bbWestA, ROADS.bbTunnel, ROADS.bbYbiEastA, ROADS.bbEastA, ROADS.bbEastB, ROADS.smA, ROADS.smB].map(toLocal);

/** True if (x, z) lies within `tol` metres of one of the landmark bridge alignments. */
export function nearLandmarkBridge(x, z, tol = 45) {
  const t2 = tol * tol;
  for (const line of BRIDGE_LINES) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i];
      const dx = bx - ax;
      const dz = bz - az;
      const l2 = dx * dx + dz * dz || 1;
      let t = ((x - ax) * dx + (z - az) * dz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + dx * t - x;
      const pz = az + dz * t - z;
      if (px * px + pz * pz < t2) return true;
    }
  }
  return false;
}
