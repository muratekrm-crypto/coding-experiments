// Spawn / start locations. Positions come from the baked airport + landmark data when
// available, with approximate fallbacks so the sim always starts somewhere sensible.
//
// resolveSpawn(engine, id) -> {
//   id, label:{tr,en}, position: Vector3 (aircraft CG reference point on the ground is
//   handled by the aircraft system: for onGround spawns y = ground height),
//   heading (deg true), onGround, speed (m/s TAS), altitude (m MSL, airborne only),
//   config: { flaps: 0..1, gear: 0|1, throttle: 0..1, brakes: 0|1 }
// }

import * as THREE from 'three';
import { lonLatToLocal, dirOfHeading, KT, NM, FT } from './geo.js';

export const SPAWN_LIST = [
  { id: 'sfo-01r',       label: { tr: 'SFO Pist 01R (kalkış, şehre doğru)', en: 'SFO Runway 01R (takeoff)' } },
  { id: 'sfo-28r',       label: { tr: 'SFO Pist 28R (kalkış)', en: 'SFO Runway 28R (takeoff)' } },
  { id: 'sfo-28l-final', label: { tr: 'SFO 28L son yaklaşma (6 NM)', en: 'SFO 28L final approach (6 NM)' } },
  { id: 'goldengate',    label: { tr: 'Golden Gate Köprüsü yaklaşması', en: 'Golden Gate Bridge approach' } },
  { id: 'downtown',      label: { tr: 'Downtown SF üzerinde', en: 'Over Downtown SF' } },
  { id: 'alcatraz',      label: { tr: 'Alcatraz & Körfez', en: 'Alcatraz & the Bay' } },
];

// Fallback runway thresholds (approximate). Real ones come from engine.data.airport.
const FALLBACK_RUNWAYS = {
  '01R': { lat: 37.6078, lon: -122.3830, heading: 28 },
  '01L': { lat: 37.6066, lon: -122.3810, heading: 28 },
  '28R': { lat: 37.6134, lon: -122.3572, heading: 298 },
  '28L': { lat: 37.6117, lon: -122.3587, heading: 298 },
  '10L': { lat: 37.6286, lon: -122.3931, heading: 118 },
  '19L': { lat: 37.6273, lon: -122.3665, heading: 208 },
};

export function findRunwayEnd(engine, ident) {
  const rws = engine.data?.airport?.runways;
  if (rws) {
    for (const rw of rws) for (const e of rw.ends) if (e.ident === ident) return { ...e, width: rw.width, length: rw.length };
  }
  const f = FALLBACK_RUNWAYS[ident];
  if (!f) return null;
  const p = lonLatToLocal(f.lon, f.lat);
  return { ident, x: p.x, y: 4, z: p.z, heading: f.heading, displaced: 0, width: 61, length: 3200 };
}

export function resolveSpawn(engine, id = 'sfo-01r') {
  const ground = (x, z) => engine.world.getGround(x, z).height;
  const mk = (o) => ({ id, config: { flaps: 0, gear: 1, throttle: 0, brakes: 0 }, ...o });

  if (id.startsWith('sfo-') && !id.endsWith('final')) {
    const ident = id.slice(4).toUpperCase();
    const end = findRunwayEnd(engine, ident) || findRunwayEnd(engine, '01R');
    const d = dirOfHeading(end.heading);
    const back = (end.displaced || 0) + 25; // a little past the threshold
    const x = end.x + d.x * back, z = end.z + d.z * back;
    return mk({ position: new THREE.Vector3(x, ground(x, z), z), heading: end.heading, onGround: true, speed: 0,
      config: { flaps: 0.33, gear: 1, throttle: 0, brakes: 1 } });
  }

  if (id === 'sfo-28l-final') {
    const end = findRunwayEnd(engine, '28L');
    const d = dirOfHeading(end.heading);
    const dist = 6 * NM;
    const x = end.x - d.x * dist, z = end.z - d.z * dist;
    const alt = (end.y || 4) + Math.tan((3 * Math.PI) / 180) * dist + 15;
    return mk({ position: new THREE.Vector3(x, alt, z), heading: end.heading, onGround: false, speed: 80 * KT, altitude: alt,
      config: { flaps: 0.66, gear: 1, throttle: 0.35, brakes: 0 } });
  }

  const air = (lat, lon, alt, heading, kt) => {
    const p = lonLatToLocal(lon, lat);
    return mk({ position: new THREE.Vector3(p.x, alt, p.z), heading, onGround: false, speed: kt * KT, altitude: alt,
      config: { flaps: 0, gear: 0, throttle: 0.65, brakes: 0 } });
  };
  if (id === 'goldengate') return air(37.7930, -122.5300, 1000 * FT, 40, 110);   // over the Pacific, heading NE at the bridge
  if (id === 'downtown') return air(37.8050, -122.3450, 2000 * FT, 245, 115);    // over the Bay east of downtown, heading WSW
  if (id === 'alcatraz') return air(37.8450, -122.3950, 1500 * FT, 225, 105);
  return resolveSpawn(engine, 'sfo-01r');
}
