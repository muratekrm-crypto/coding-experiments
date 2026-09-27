// Start locations. Runway data comes from engine.data.airport when available (fallbacks below).
// resolveSpawn(engine, id) -> { id, position: Vector3, heading (deg true), onGround, speed (m/s),
//   altitude (m MSL, airborne), config: { flaps 0..1, gear 0|1, throttle 0..1, brakes 0|1 } }
import * as THREE from 'three';
import { lonLatToLocal, dirOfHeading, KT, NM, FT } from './geo.js';

export const SPAWN_LIST = [
  { id: 'sfo-01r', label: { en: 'SFO Runway 01R — takeoff toward the city', tr: 'SFO Pist 01R — şehre doğru kalkış' } },
  { id: 'sfo-28r', label: { en: 'SFO Runway 28R — takeoff', tr: 'SFO Pist 28R — kalkış' } },
  { id: 'sfo-28l-final', label: { en: 'SFO 28L — 6 NM final', tr: 'SFO 28L — 6 NM son yaklaşma' } },
  { id: 'goldengate', label: { en: 'Golden Gate Bridge approach', tr: 'Golden Gate Köprüsü yaklaşması' } },
  { id: 'downtown', label: { en: 'Over Downtown San Francisco', tr: 'Downtown San Francisco üzerinde' } },
  { id: 'alcatraz', label: { en: 'Alcatraz & the Bay', tr: 'Alcatraz ve Körfez' } },
];

const FALLBACK = { // approximate thresholds (true headings)
  '01R': { lat: 37.6078, lon: -122.3830, heading: 27.8 }, '01L': { lat: 37.6066, lon: -122.3810, heading: 27.8 },
  '28R': { lat: 37.6134, lon: -122.3572, heading: 297.8 }, '28L': { lat: 37.6117, lon: -122.3587, heading: 297.8 },
};

export function findRunwayEnd(engine, ident) {
  for (const rw of engine.data?.airport?.runways || []) for (const e of rw.ends) if (e.ident === ident) return { ...e, width: rw.width, length: rw.length };
  const f = FALLBACK[ident]; if (!f) return null;
  const p = lonLatToLocal(f.lon, f.lat);
  return { ident, x: p.x, y: 3, z: p.z, heading: f.heading, displaced: 0, width: 61, length: 3000 };
}

export function resolveSpawn(engine, id = 'sfo-01r') {
  const mk = (o) => ({ id, config: { flaps: 0, gear: 1, throttle: 0, brakes: 0 }, ...o });
  if (id.startsWith('sfo-') && !id.endsWith('final')) {
    const end = findRunwayEnd(engine, id.slice(4).toUpperCase()) || findRunwayEnd(engine, '01R');
    const d = dirOfHeading(end.heading), back = (end.displaced || 0) + 30;
    const x = end.x + d.x * back, z = end.z + d.z * back;
    return mk({ position: new THREE.Vector3(x, engine.world.getGround(x, z).height, z), heading: end.heading, onGround: true, speed: 0, config: { flaps: 0.33, gear: 1, throttle: 0, brakes: 1 } });
  }
  if (id === 'sfo-28l-final') {
    const end = findRunwayEnd(engine, '28L'), d = dirOfHeading(end.heading), dist = 6 * NM;
    const alt = (end.y || 3) + Math.tan((3 * Math.PI) / 180) * dist + 15;
    return mk({ position: new THREE.Vector3(end.x - d.x * dist, alt, end.z - d.z * dist), heading: end.heading, onGround: false, speed: 80 * KT, altitude: alt, config: { flaps: 0.66, gear: 1, throttle: 0.35, brakes: 0 } });
  }
  const air = (lat, lon, alt, heading, kt) => { const p = lonLatToLocal(lon, lat); return mk({ position: new THREE.Vector3(p.x, alt, p.z), heading, onGround: false, speed: kt * KT, altitude: alt, config: { flaps: 0, gear: 0, throttle: 0.65, brakes: 0 } }); };
  if (id === 'goldengate') return air(37.7930, -122.5300, 1000 * FT, 40, 110);
  if (id === 'downtown') return air(37.8050, -122.3450, 2000 * FT, 245, 115);
  if (id === 'alcatraz') return air(37.8450, -122.3950, 1500 * FT, 225, 105);
  return resolveSpawn(engine, 'sfo-01r');
}
