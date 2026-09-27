// Spawn points (owner: airport agent). Imported statically by main.js — keep it light (no three.js).
//
// Spawn: { id, name {tr,en}, description {tr,en}, lat, lon, x, z, alt (m MSL), heading (deg true),
//          onGround, speed (m/s along heading), flaps (generic notch 0..3), gearDown, throttle 0..1,
//          phase: 'ground' | 'approach' | 'cruise', airport?, runway? }
// onGround spawns: alt = pavement elevation; the flight model puts the gear on the ground.
// Airborne spawns: `speed` suits the default C172; `phase` lets the flight model substitute an
// aircraft-appropriate speed (e.g. ~1.3 × Vref on 'approach') and re-solve the throttle.
import { latLonToLocal, localToLatLon, FT, KT, NM } from '../../core/geo.js';
import { AIRPORT_DATA } from './airport-data.js';
import { getRunway } from './runways.js';

const DEG = Math.PI / 180;

function make(def) {
  let { lat, lon, x, z } = def;
  if (x === undefined) ({ x, z } = latLonToLocal(lat, lon));
  else ({ lat, lon } = localToLatLon(x, z));
  return Object.freeze({
    ...def,
    lat: +lat.toFixed(7),
    lon: +lon.toFixed(7),
    x: +x.toFixed(2),
    z: +z.toFixed(2),
    name: Object.freeze(def.name),
    description: Object.freeze(def.description),
  });
}

/** Lined up on a runway: `back` meters after the start of the pavement, on the centerline. */
function lineUp(id, rwyId, airport, name, description, back = 25) {
  const r = getRunway(rwyId, airport);
  return make({
    id,
    name,
    description,
    x: r.start.x + r.dir.x * back,
    z: r.start.z + r.dir.z * back,
    alt: r.elevation,
    heading: r.headingTrue,
    onGround: true,
    speed: 0,
    flaps: 1,
    gearDown: true,
    throttle: 0,
    phase: 'ground',
    airport,
    runway: r.id,
  });
}

/** On the glide path of a runway end: at `altFt` MSL, or `distNm` from the threshold. */
function onFinal(id, rwyId, { altFt, distNm }, name, description) {
  const r = getRunway(rwyId, 'SFO');
  const gs = r.ils.glideslopeDeg * DEG;
  let d; // horizontal distance from the landing threshold (m)
  let alt;
  if (altFt !== undefined) {
    alt = altFt * FT;
    d = (alt - r.elevation - r.ils.tchM) / Math.tan(gs);
  } else {
    d = distNm * NM;
    alt = r.elevation + r.ils.tchM + d * Math.tan(gs);
  }
  return make({
    id,
    name,
    description,
    x: r.threshold.x - r.dir.x * d,
    z: r.threshold.z - r.dir.z * d,
    alt,
    heading: r.headingTrue,
    onGround: false,
    speed: 75 * KT,
    flaps: 2,
    gearDown: true,
    throttle: 0.4,
    phase: 'approach',
    airport: 'SFO',
    runway: r.id,
    distanceNm: +(d / NM).toFixed(2),
  });
}

/** Airborne spawn at (x, z) heading toward (tx, tz). */
function toward(def, tx, tz) {
  const { x, z } = def.x !== undefined ? def : latLonToLocal(def.lat, def.lon);
  const heading = ((Math.atan2(tx - x, -(tz - z)) / DEG) % 360 + 360) % 360;
  return make({ ...def, heading: +heading.toFixed(1) });
}

// International Terminal gate for `sfo-gate`: Boarding Area G, gate G5 (parked nose-out, facing the
// taxilane; the jet bridge at this gate is retracted and no airliner is parked there).
export const GATE_SPAWN_STAND = 'G5';
function gateSpawn() {
  const s = AIRPORT_DATA.SFO.stands.find((st) => st.ref === GATE_SPAWN_STAND);
  // stand center, facing away from the terminal (toward the taxilane)
  const hdg = (s.heading + 180) % 360;
  const dx = Math.sin(hdg * DEG);
  const dz = -Math.cos(hdg * DEG);
  // keep the player's aircraft a little further out than a parked widebody's center
  const back = 6;
  return make({
    id: 'sfo-gate',
    name: { tr: 'SFO Uluslararası Terminal · Kapı G5', en: 'SFO International Terminal · Gate G5' },
    description: {
      tr: 'Uluslararası Terminal G kapılarında park halinde. Taksi yoluna doğru dönük; pistlere taksi yapın.',
      en: 'Parked at an International Terminal G gate, facing the taxilane. Taxi out to the runways.',
    },
    x: s.x + dx * back,
    z: s.z + dz * back,
    alt: AIRPORT_DATA.SFO.pavement,
    heading: +hdg.toFixed(1),
    onGround: true,
    speed: 0,
    flaps: 0,
    gearDown: true,
    throttle: 0,
    phase: 'ground',
    airport: 'SFO',
    stand: s.ref,
  });
}

const GG = { x: -8766, z: -22042 }; // Golden Gate Bridge mid-span
const SALESFORCE = { x: -1607, z: -18691 };
const BAY_BRIDGE_WEST = latLonToLocal(37.7983, -122.3778); // west span between SF and Yerba Buena

/** @type {readonly object[]} */
export const SPAWNS = Object.freeze([
  lineUp(
    'sfo-28r',
    '28R',
    'SFO',
    { tr: 'SFO Pist 28R', en: 'SFO Runway 28R' },
    {
      tr: 'San Francisco Uluslararası Havalimanı, pist 28R başında kalkışa hazır. Körfez arkanızda, şehir önünüzde.',
      en: 'Lined up on runway 28R at San Francisco International, the Bay behind you and the city ahead.',
    },
  ),
  lineUp(
    'sfo-28l',
    '28L',
    'SFO',
    { tr: 'SFO Pist 28L', en: 'SFO Runway 28L' },
    {
      tr: 'Pist 28L başında kalkışa hazır — SFO’nun paralel pistlerinden güneydeki.',
      en: 'Lined up on runway 28L, the southern of SFO’s parallel runways.',
    },
  ),
  lineUp(
    'sfo-01r',
    '1R',
    'SFO',
    { tr: 'SFO Pist 01R', en: 'SFO Runway 01R' },
    {
      tr: 'Pist 01R başında — kuzeydoğuya, körfezin üzerine klasik SFO kalkışı.',
      en: 'Lined up on runway 01R — the classic SFO departure north-east over the Bay.',
    },
  ),
  gateSpawn(),
  onFinal(
    'final-28r',
    '28R',
    { altFt: 1300 },
    { tr: 'Son yaklaşma 28R (4 nm)', en: 'Final approach 28R (4 nm)' },
    {
      tr: 'ILS 28R süzülme yolunda, 1300 ft, piste yaklaşık 4 deniz mili. Yaklaşma ışıklarını ve PAPI’yi izleyin.',
      en: 'On the ILS 28R glide path at 1,300 ft, about 4 nm out. Follow the approach lights and the PAPI.',
    },
  ),
  onFinal(
    'final-28l',
    '28L',
    { distNm: 6 },
    { tr: 'Son yaklaşma 28L (6 nm)', en: 'Final approach 28L (6 nm)' },
    {
      tr: 'ILS 28L süzülme yolunda (2,85°), piste 6 deniz mili, San Mateo Köprüsü’nün kuzeyinde.',
      en: 'On the ILS 28L glide path (2.85°), 6 nm out, just north of the San Mateo Bridge.',
    },
  ),
  lineUp(
    'oak-30',
    '30',
    'OAK',
    { tr: 'OAK Pist 30', en: 'OAK Runway 30' },
    {
      tr: 'Oakland Uluslararası Havalimanı, pist 30 başında. Körfezi geçip San Francisco’ya uçun.',
      en: 'Lined up on runway 30 at Oakland International. Cross the Bay to San Francisco.',
    },
  ),
  toward(
    {
      id: 'golden-gate',
      name: { tr: 'Golden Gate yaklaşması', en: 'Golden Gate inbound' },
      description: {
        tr: 'Pasifik üzerinde 1000 ft, Golden Gate Köprüsü’ne doğru. Altından geçmeye cesaretiniz var mı?',
        en: '1,000 ft over the Pacific, heading for the Golden Gate Bridge. Dare to fly under it?',
      },
      x: GG.x - 5200,
      z: GG.z + 1100,
      alt: 1000 * FT,
      onGround: false,
      speed: 100 * KT,
      flaps: 0,
      gearDown: false,
      throttle: 0.7,
      phase: 'cruise',
    },
    GG.x,
    GG.z,
  ),
  toward(
    {
      id: 'downtown',
      name: { tr: 'Şehir merkezi turu', en: 'Downtown flyover' },
      description: {
        tr: '2000 ft, San Francisco şehir merkezine ve Salesforce Kulesi’ne doğru kuzeye uçuyorsunuz.',
        en: '2,000 ft, flying north toward downtown San Francisco and the Salesforce Tower.',
      },
      lat: 37.745,
      lon: -122.41,
      alt: 2000 * FT,
      onGround: false,
      speed: 105 * KT,
      flaps: 0,
      gearDown: false,
      throttle: 0.7,
      phase: 'cruise',
    },
    SALESFORCE.x,
    SALESFORCE.z,
  ),
  toward(
    {
      id: 'bay-tour',
      name: { tr: 'Körfez turu', en: 'Bay tour' },
      description: {
        tr: 'Körfezin ortasında 1500 ft, kuzeye Bay Bridge ve Alcatraz’a doğru.',
        en: '1,500 ft over the middle of the Bay, heading north toward the Bay Bridge and Alcatraz.',
      },
      lat: 37.7,
      lon: -122.3,
      alt: 1500 * FT,
      onGround: false,
      speed: 100 * KT,
      flaps: 0,
      gearDown: false,
      throttle: 0.65,
      phase: 'cruise',
    },
    BAY_BRIDGE_WEST.x,
    BAY_BRIDGE_WEST.z,
  ),
]);

/** Spawn by id; unknown ids fall back to the default (sfo-28r). */
export function getSpawn(id) {
  return SPAWNS.find((s) => s.id === id) ?? SPAWNS[0];
}
