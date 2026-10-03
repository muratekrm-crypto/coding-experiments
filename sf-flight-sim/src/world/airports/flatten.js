// Terrain flatten zones. OWNED BY THE AIRPORT AGENT (integrator stub).
// The terrain system imports FLATTEN_ZONES and bakes them into the heightmap at load time: inside
// `polygon` ([[x, z], …] local meters) terrain = `height` (m MSL) and is land (never water), blending
// smoothly over `blend` meters outside the edge. Keep pavement a few cm ABOVE `height`.
import { latLonToLocal } from '../../core/geo.js';

const ll = (lat, lon) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, p.z];
};

export const FLATTEN_ZONES = [
  {
    name: 'SFO airfield (rough stub)',
    height: 3.9,
    blend: 150,
    polygon: [
      ll(37.6325, -122.3985), ll(37.6335, -122.3805), ll(37.629, -122.362), ll(37.615, -122.3505),
      ll(37.6075, -122.353), ll(37.6015, -122.378), ll(37.6045, -122.3905), ll(37.62, -122.4),
    ],
  },
];
