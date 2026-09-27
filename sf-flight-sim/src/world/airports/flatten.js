// Terrain flatten zones. OWNED BY THE AIRPORT AGENT (stub written by integrator).
// The terrain system imports FLATTEN_ZONES and forces terrain height inside each polygon
// to `height` (meters MSL), blending smoothly over `blend` meters outside the edge, and
// treats the area as land (not water). Polygons are in local meters [[x, z], ...].
import { latLonToLocal } from '../../core/geo.js';

const ll = (lat, lon) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, p.z];
};

export const FLATTEN_ZONES = [
  {
    name: 'SFO airfield',
    height: 4,
    blend: 150,
    // rough airfield outline (clockwise from NW) — refine with real data
    polygon: [
      ll(37.6325, -122.3985),
      ll(37.6335, -122.3805),
      ll(37.6290, -122.3620),
      ll(37.6150, -122.3505),
      ll(37.6075, -122.3530),
      ll(37.6015, -122.3780),
      ll(37.6045, -122.3905),
      ll(37.6200, -122.4000),
    ],
  },
];
