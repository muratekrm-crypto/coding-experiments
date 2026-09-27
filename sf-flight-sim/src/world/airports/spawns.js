// Spawn points. OWNED BY THE AIRPORT AGENT.
// position: lat/lon + altitude (m MSL) and local x/z. onGround spawns are placed on the ground by
// the flight model (alt = paved surface elevation). heading: degrees true (0 = north).
// speed: m/s (true airspeed along heading) for airborne spawns.
// Runway spawns are derived from RUNWAYS (real threshold coordinates), so they stay exact.
import { latLonToLocal, localToLatLon, FT, KT, NM } from '../../core/geo.js';
import { getRunway } from './runways.js';
import { AIRPORT_DATA } from './airport-data.js';

function spawn(def) {
  if (def.x !== undefined && def.lat === undefined) {
    const ll = localToLatLon(def.x, def.z);
    def.lat = +ll.lat.toFixed(6);
    def.lon = +ll.lon.toFixed(6);
  }
  const p = latLonToLocal(def.lat, def.lon);
  return Object.freeze({ ...def, x: p.x, z: p.z });
}

/** Lined up on a runway, `offsetM` past the start of the pavement. */
function runwaySpawn(id, rwyId, airport, name, offsetM = 45) {
  const r = getRunway(rwyId, airport);
  return spawn({
    id,
    name,
    runway: `${airport} ${r.id}`,
    x: r.start.x + r.dir.x * offsetM,
    z: r.start.z + r.dir.z * offsetM,
    alt: r.elevation,
    heading: r.headingTrue,
    onGround: true,
    speed: 0,
    flaps: 1,
    gearDown: true,
    throttle: 0,
  });
}

/** Established on the 3° glide path `nm` miles before the threshold. */
function finalSpawn(id, rwyId, airport, name, nm, speedKt = 85) {
  const r = getRunway(rwyId, airport);
  const d = nm * NM;
  const tan = Math.tan((r.ils.glideslopeDeg * Math.PI) / 180);
  return spawn({
    id,
    name,
    runway: `${airport} ${r.id}`,
    x: r.threshold.x - r.dir.x * d,
    z: r.threshold.z - r.dir.z * d,
    alt: r.elevation + r.ils.tchM + d * tan,
    heading: r.headingTrue,
    onGround: false,
    speed: speedKt * KT,
    flaps: 2,
    gearDown: true,
    throttle: 0.45,
  });
}

/** An empty gate stand near Terminal 2, facing away from the building (as if pushed back). */
function rampSpawn() {
  const t2 = latLonToLocal(37.6172, -122.3826);
  const stands = AIRPORT_DATA.SFO.gates
    .filter((g) => !g.occupied && g.type !== 'regional')
    .sort((a, b) => Math.hypot(a.x - t2.x, a.z - t2.z) - Math.hypot(b.x - t2.x, b.z - t2.z));
  const g = stands[0];
  const h = ((g.heading + 180) % 360) * (Math.PI / 180);
  return spawn({
    id: 'sfo-ramp',
    name: `SFO gate ${g.ref ?? ''} (ramp)`.replace('  ', ' '),
    x: g.x + Math.sin(h) * 6,
    z: g.z - Math.cos(h) * 6,
    alt: AIRPORT_DATA.SFO.elevation,
    heading: +((g.heading + 180) % 360).toFixed(1),
    onGround: true,
    speed: 0,
    flaps: 0,
    gearDown: true,
    throttle: 0,
  });
}

export const SPAWNS = [
  runwaySpawn('sfo-28r', '28R', 'SFO', 'SFO Runway 28R (ground)'),
  runwaySpawn('sfo-01r', '1R', 'SFO', 'SFO Runway 01R (ground)'),
  finalSpawn('final-28r', '28R', 'SFO', 'Final approach 28R (4 nm)', 4),
  finalSpawn('final-28l', '28L', 'SFO', 'Final approach 28L (6 nm)', 6),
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
  runwaySpawn('oak-30', '30', 'OAK', 'Oakland Runway 30 (ground)'),
  rampSpawn(),
];

export function getSpawn(id) {
  return SPAWNS.find((s) => s.id === id) ?? SPAWNS[0];
}
