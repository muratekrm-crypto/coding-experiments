// Spawn points. OWNED BY THE AIRPORT AGENT (stub written by integrator; refine coordinates).
// position: lat/lon + altitude (m MSL). onGround spawns are placed on the ground by the flight model.
// heading: degrees true (0 = north). speed: m/s (true airspeed along heading) for airborne spawns.
import { latLonToLocal, FT, KT } from '../../core/geo.js';

function spawn(def) {
  const p = latLonToLocal(def.lat, def.lon);
  return Object.freeze({ ...def, x: p.x, z: p.z });
}

export const SPAWNS = [
  spawn({
    id: 'sfo-28r',
    name: 'SFO Runway 28R (ground)',
    lat: 37.61353,
    lon: -122.35714,
    alt: 4,
    heading: 297.9,
    onGround: true,
    speed: 0,
    flaps: 1,
    gearDown: true,
    throttle: 0,
  }),
  spawn({
    id: 'sfo-01r',
    name: 'SFO Runway 01R (ground)',
    lat: 37.60633,
    lon: -122.38101,
    alt: 4,
    heading: 27.9,
    onGround: true,
    speed: 0,
    flaps: 1,
    gearDown: true,
    throttle: 0,
  }),
  spawn({
    id: 'final-28r',
    name: 'Final approach 28R (4 nm)',
    lat: 37.5793,
    lon: -122.2757,
    alt: 1300 * FT,
    heading: 297.9,
    onGround: false,
    speed: 85 * KT,
    flaps: 2,
    gearDown: true,
    throttle: 0.45,
  }),
  spawn({
    id: 'golden-gate',
    name: 'Golden Gate inbound (1,000 ft)',
    lat: 37.8105,
    lon: -122.535,
    alt: 1000 * FT,
    heading: 75,
    onGround: false,
    speed: 100 * KT,
    flaps: 0,
    gearDown: false,
    throttle: 0.7,
  }),
  spawn({
    id: 'downtown',
    name: 'Downtown SF flyover (2,000 ft)',
    lat: 37.745,
    lon: -122.41,
    alt: 2000 * FT,
    heading: 10,
    onGround: false,
    speed: 105 * KT,
    flaps: 0,
    gearDown: false,
    throttle: 0.7,
  }),
];

export function getSpawn(id) {
  return SPAWNS.find((s) => s.id === id) ?? SPAWNS[0];
}
