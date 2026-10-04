// Spawn points (OWNED BY THE AIRPORT AGENT). Imported statically by src/main.js — keep it light.
//
// Spawn: { id, name {tr,en}, description {tr,en}, lat, lon, x, z, alt (m MSL), heading (deg TRUE),
//          onGround, speed (m/s along heading), flaps (generic notch 0..3), gearDown, throttle,
//          airport?, runway?, speedKind: 'stopped' | 'approach' | 'cruise' }
// Ground spawns sit on real pavement (the flight model drops them onto ctx.world.groundAt()).
// Approach spawns sit exactly on the runway's glide path (ILS / PAPI path through the TCH).
// `speed` is a C172-friendly default; `speedKind` lets the flight model pick a type-appropriate
// speed (e.g. 'approach' -> ~1.3 x stall with flaps for the 737/F-18).
import { latLonToLocal, localToLatLon, headingFromDir, FT, KT } from '../../core/geo.js';
import { getRunway, finalApproachPoint } from './runways.js';
import { RUNWAY_SOURCE } from './data/runway-source.js';

function freeze(def) {
  const ll = localToLatLon(def.x, def.z);
  return Object.freeze({ lat: ll.lat, lon: ll.lon, ...def });
}

/** Lined up on a runway: `inset` metres past the physical start of the pavement. */
function lineUp(id, airport, rwId, inset, name, description) {
  const rw = getRunway(rwId, airport);
  return freeze({
    id, name, description, airport, runway: rw.id,
    x: rw.start.x + rw.dir.x * inset,
    z: rw.start.z + rw.dir.z * inset,
    alt: rw.elevation,
    heading: rw.headingTrue,
    onGround: true, speed: 0, flaps: 1, gearDown: true, throttle: 0, speedKind: 'stopped',
  });
}

/** On final, `nm` NM from the landing threshold, exactly on the glide path. */
function final(id, rwId, nm, name, description) {
  const rw = getRunway(rwId, 'SFO');
  const p = finalApproachPoint(rw, nm);
  return freeze({
    id, name, description, airport: rw.airport, runway: rw.id,
    x: p.x, z: p.z, alt: p.y,
    heading: rw.headingTrue,
    onGround: false, speed: 85 * KT, flaps: 2, gearDown: true, throttle: 0.45, speedKind: 'approach',
  });
}

/** Airborne, flying from (lat, lon) toward a local target point. */
function airborne(id, lat, lon, altFt, target, name, description, extra = {}) {
  const p = latLonToLocal(lat, lon);
  return freeze({
    id, name, description,
    x: p.x, z: p.z, alt: altFt * FT,
    heading: Math.round(headingFromDir(target.x - p.x, target.z - p.z) * 10) / 10,
    onGround: false, speed: 100 * KT, flaps: 0, gearDown: false, throttle: 0.7, speedKind: 'cruise',
    ...extra,
  });
}

// pushed back from an International Terminal gate onto the taxi lane in front of it (pipeline-computed:
// the stand's lead-in line meets the lane centreline; heading along the lane toward the runways)
const gate = RUNWAY_SOURCE.SFO.spawnGate;
const GOLDEN_GATE_MID = { x: -8791, z: -22042 }; // deck centreline mid-span (CONTRACTS.md)
const SALESFORCE_TOWER = { x: -1583, z: -18699 };
const ALCATRAZ = latLonToLocal(37.8267, -122.423);

/** All spawn points; the first one is the default. */
export const SPAWNS = Object.freeze([
  lineUp('sfo-28r', 'SFO', '28R', 45,
    { tr: 'SFO Pist 28R', en: 'SFO Runway 28R' },
    { tr: 'SFO’nun ana kalkış pisti 28R’de kalkışa hazır, burun Körfez’in batısındaki tepelere dönük.', en: 'Lined up on SFO’s main departure runway 28R, ready for take-off toward the hills west of the Bay.' }),
  lineUp('sfo-28l', 'SFO', '28L', 45,
    { tr: 'SFO Pist 28L', en: 'SFO Runway 28L' },
    { tr: 'Güneydeki paralel pist 28L’de kalkışa hazır.', en: 'Lined up on the southern parallel runway 28L.' }),
  lineUp('sfo-01r', 'SFO', '01R', 45,
    { tr: 'SFO Pist 01R', en: 'SFO Runway 01R' },
    { tr: 'Körfez’e doğru kuzeydoğu yönünde kalkış: SFO’nun klasik “offshore” kalkış pisti.', en: 'Classic SFO departure to the northeast, straight out over the Bay.' }),
  freeze({
    id: 'sfo-gate',
    name: { tr: `SFO Uluslararası Terminal, kapı ${gate.ref}`, en: `SFO International Terminal, gate ${gate.ref}` },
    description: {
      tr: `Uluslararası Terminal’in ${gate.ref} kapısından ${gate.lane} taksi yoluna itildin, taksiye hazırsın. Sarı çizgiyi izleyip pistlere taksi yap.`,
      en: `Pushed back from International Terminal gate ${gate.ref} onto taxiway ${gate.lane}, ready to taxi. Follow the yellow line out to the runways.`,
    },
    airport: 'SFO', gate: gate.ref,
    x: gate.x, z: gate.z, alt: RUNWAY_SOURCE.SFO.elevationFt * FT,
    heading: gate.heading,
    onGround: true, speed: 0, flaps: 0, gearDown: true, throttle: 0, speedKind: 'stopped',
  }),
  final('final-28r', '28R', 4,
    { tr: 'Son yaklaşma 28R (4 NM)', en: 'Final 28R (4 NM)' },
    { tr: 'ILS 28R (I-GWQ 111.70) süzülüş yolunda, piste 4 deniz mili. Körfez üzerindeki yaklaşma ışıklarını izle.', en: 'On the ILS 28R glide path (I-GWQ 111.70), 4 NM out over the Bay. Follow the approach lights to the runway.' }),
  final('final-28l', '28L', 6,
    { tr: 'Son yaklaşma 28L (6 NM)', en: 'Final 28L (6 NM)' },
    { tr: 'ILS 28L (I-SFO 109.55, 2,85°) süzülüş yolunda, 6 deniz mili. Paralel 28R trafiğine dikkat.', en: 'On the ILS 28L glide path (I-SFO 109.55, 2.85°), 6 NM out. Watch for traffic on the parallel 28R.' }),
  lineUp('oak-30', 'OAK', '30', 45,
    { tr: 'Oakland Pist 30', en: 'Oakland Runway 30' },
    { tr: 'Oakland’ın ana pisti 30’da kalkışa hazır; kalkıştan sonra San Francisco silueti karşında.', en: 'Lined up on Oakland’s main runway 30; the San Francisco skyline lies ahead after take-off.' }),
  airborne('golden-gate', 37.8065, -122.5626, 1000, GOLDEN_GATE_MID,
    { tr: 'Golden Gate’e giriş', en: 'Golden Gate inbound' },
    { tr: 'Pasifik üzerinde 1000 ft, burun Golden Gate Köprüsü’ne dönük. Köprünün altından geçmeyi dene!', en: '1000 ft over the Pacific, heading for the Golden Gate Bridge. Try flying under the deck!' }),
  airborne('downtown', 37.7472, -122.3722, 2000, SALESFORCE_TOWER,
    { tr: 'Şehir merkezi turu', en: 'Downtown flyover' },
    { tr: '2000 ft’te Körfez kıyısından şehir merkezine doğru: Salesforce Tower ve Bay Bridge önünde.', en: '2000 ft over the Bay shore, heading for downtown: Salesforce Tower and the Bay Bridge ahead.' }),
  airborne('bay-tour', 37.775, -122.33, 1500, ALCATRAZ,
    { tr: 'Körfez turu', en: 'Bay tour' },
    { tr: 'Körfez’in ortasında 1500 ft: Bay Bridge, Hazine Adası, Alcatraz ve ufukta Golden Gate.', en: '1500 ft over the middle of the Bay: Bay Bridge, Treasure Island, Alcatraz and the Golden Gate beyond.' }),
]);

/** Spawn by id; unknown ids fall back to the default (sfo-28r). */
export function getSpawn(id) {
  return SPAWNS.find((s) => s.id === id) ?? SPAWNS[0];
}
