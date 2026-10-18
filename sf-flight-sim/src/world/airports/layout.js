// Airfield lighting layout (pure JS, unit-tested): every light of SFO and OAK as one packed
// Float32Array consumed by the instanced light shader (lights.js).
//
// FAA geometry (AC 150/5340-30): HIRL edge lights every 200 ft (yellow in the last 2000 ft, red
// toward the approach in a displaced area), centreline lights every 50 ft (alternating red/white
// from 3000 ft to go, red in the last 1000 ft), TDZ barrettes 100–3000 ft, green threshold / red end
// bars, ALSF-2 (barrettes every 100 ft to 2400 ft, red side rows, 500/1000 ft crossbars, sequenced
// flashers 1000–2400 ft) or MALSF/MALSR, PAPI, taxiway green centreline / blue edge lights,
// runway-guard wig-wags, apron floods, rotating beacon, obstacle lights.
import { papiFor } from './papi.js';

const FT = 0.3048;

/** Light behaviours (the shader switches on these). */
export const LIGHT = Object.freeze({ STEADY: 0, RABBIT: 1, PAPI: 2, BEACON: 3, FLASH: 4, FLOOD: 5, TAXI: 6 });
/** floats per instance: pos.xyz size | rgb intensity | dir.xz cosIn cosOut | type extra dayScale minPx */
export const STRIDE = 16;

// linear-light colours (pre tone-mapping; intensity scales them further)
export const COLORS = Object.freeze({
  white: [1.0, 0.86, 0.66],
  led: [1.0, 0.96, 0.9],
  yellow: [1.0, 0.62, 0.12],
  red: [1.0, 0.07, 0.03],
  green: [0.18, 1.0, 0.42],
  blue: [0.03, 0.06, 1.0],
  strobe: [0.85, 0.92, 1.0],
  flood: [1.0, 0.82, 0.58],
  amber: [1.0, 0.45, 0.05],
});

/** Approach lighting per runway end. */
export const APPROACH_LIGHTS = Object.freeze({
  SFO: { '28R': 'ALSF2', '28L': 'ALSF2', '19L': 'MALSF' },
  OAK: { '30': 'MALSR', '12': 'MALSR' },
});
/** Runway ends with touchdown-zone lights. */
export const TDZ_LIGHTS = Object.freeze({ SFO: ['28R', '28L', '19L'], OAK: ['30'] });
/** Runways without centreline lights (narrow / GA). */
const NO_CENTERLINE = new Set(['OAK 10L', 'OAK 28R', 'OAK 10R', 'OAK 28L', 'OAK 15', 'OAK 33']);
const NO_EDGE_LIGHTS = new Set();

export class LightList {
  constructor() {
    this.values = [];
    this.count = 0;
  }

  /**
   * @param {number} x @param {number} y @param {number} z
   * @param {number[]} color linear rgb
   * @param {object} [o] size (m), intensity, dir {x,z} (towards the observers; omit = omni),
   *   beamDeg (half angle of full intensity), edgeDeg (half angle where it fades out), type, extra,
   *   dayScale (fraction of the night brightness shown in daylight), minPx (minimum sprite size)
   */
  add(x, y, z, color, o = {}) {
    const beam = o.beamDeg ?? 60;
    const edge = o.edgeDeg ?? beam + 30;
    const d = o.dir;
    this.values.push(
      x, y, z, o.size ?? 0.3,
      color[0], color[1], color[2], o.intensity ?? 1,
      d ? d.x : 0, d ? d.z : 0, Math.cos((beam * Math.PI) / 180), Math.cos((Math.min(edge, 179) * Math.PI) / 180),
      o.type ?? LIGHT.STEADY, o.extra ?? 0, o.dayScale ?? 0.12, o.minPx ?? 1.4,
    );
    this.count++;
  }

  toArray() {
    return new Float32Array(this.values);
  }
}

/** Unique physical runways: [{ lo, hi }] pairs of RUNWAYS ends. */
export function runwayPairs(runways) {
  const pairs = [];
  const seen = new Set();
  for (const rw of runways) {
    const key = `${rw.airport} ${[rw.id, rw.opposite].sort().join('/')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const other = runways.find((r) => r.airport === rw.airport && r.id === rw.opposite);
    pairs.push({ a: rw, b: other, key });
  }
  return pairs;
}

/** World point at `along` past the threshold of rw (negative = approach side), `cross` right of the centreline. */
export function rwPoint(rw, along, cross = 0) {
  return {
    x: rw.threshold.x + rw.dir.x * along - rw.dir.z * cross,
    z: rw.threshold.z + rw.dir.z * along + rw.dir.x * cross,
  };
}

/**
 * Length (m from the landing threshold) of the real ALS pier extending the centreline of rw over
 * the water, from the Overture approach-lighting piers (0 = none).
 */
export function pierLength(rw, piers) {
  let best = 0;
  for (const p of piers ?? []) {
    let hits = 0;
    let far = 0;
    for (let i = 0; i < p.length; i += 2) {
      const dx = p[i] - rw.threshold.x;
      const dz = p[i + 1] - rw.threshold.z;
      const along = -(dx * rw.dir.x + dz * rw.dir.z);
      const cross = Math.abs(-dx * rw.dir.z + dz * rw.dir.x);
      if (along > 0 && cross < 20) {
        hits++;
        far = Math.max(far, along);
      }
    }
    if (hits >= 2) best = Math.max(best, far);
  }
  return best;
}

/**
 * Approach light stations of one runway end.
 * @returns {{ kind:string, lengthM:number, stations: {along:number, kind:string, lat:number[], color:string, seq?:number}[] }}
 *   along < 0 (metres before the threshold); `lat` = lateral offsets of the lights of the station.
 */
export function approachLightLayout(kind) {
  const st = [];
  const barrette = [-1.6, -0.8, 0, 0.8, 1.6]; // 5-light 14 ft barrette (approx.)
  if (kind === 'ALSF2') {
    for (let f = 100; f <= 2400; f += 100) {
      st.push({ along: -f * FT, kind: 'center', lat: barrette, color: 'white' });
      if (f <= 900) st.push({ along: -f * FT, kind: 'side', lat: [-14.5, -13.0, -11.4, 11.4, 13.0, 14.5], color: 'red' });
      if (f === 500) st.push({ along: -f * FT, kind: 'bar500', lat: [-8.5, -7.0, -5.5, -4.0, 4.0, 5.5, 7.0, 8.5], color: 'white' });
      if (f === 1000) st.push({ along: -f * FT, kind: 'bar1000', lat: [-15.2, -13.7, -12.2, -10.7, -9.1, -7.6, -6.1, -4.6, 4.6, 6.1, 7.6, 9.1, 10.7, 12.2, 13.7, 15.2], color: 'white' });
    }
    for (let f = 1000, i = 0; f <= 2400; f += 100, i++) st.push({ along: -f * FT, kind: 'flasher', lat: [0], color: 'strobe', seq: i });
    return { kind, lengthM: 2400 * FT, stations: st, flashers: 15 };
  }
  // MALSR / MALSF: 1400 ft of barrettes every 200 ft, 1000 ft crossbar, flashers
  for (let f = 200; f <= 1400; f += 200) {
    st.push({ along: -f * FT, kind: 'center', lat: barrette, color: 'white' });
    if (f === 1000) st.push({ along: -f * FT, kind: 'bar1000', lat: [-7.6, -6.1, -4.6, -3.0, 3.0, 4.6, 6.1, 7.6], color: 'white' });
  }
  if (kind === 'MALSR') {
    for (let f = 1600, i = 0; f <= 2400; f += 200, i++) st.push({ along: -f * FT, kind: 'flasher', lat: [0], color: 'strobe', seq: i });
    return { kind, lengthM: 2400 * FT, stations: st, flashers: 5 };
  }
  for (let f = 1000, i = 0; f <= 1400; f += 200, i++) st.push({ along: -f * FT, kind: 'flasher', lat: [0], color: 'strobe', seq: i });
  return { kind, lengthM: 1400 * FT, stations: st, flashers: 3 };
}

/**
 * Builds every airfield light.
 * @param {{ runways: object[], airports: Record<string, object>, beacons?: {x:number,y:number,z:number}[] }} p
 *   airports: generated data modules keyed by id (SFO, OAK) — holds, taxi lights, masts, piers, stopways
 * @returns {{ list: LightList, papis: object[], als: object[], stats: Record<string, number> }}
 */
export function buildLightLayout({ runways, airports, beacons = [], obstacleLights = [] }) {
  const L = new LightList();
  const stats = {};
  const tally = (k, n0) => (stats[k] = (stats[k] ?? 0) + (L.count - n0));
  const papis = [];
  const als = [];

  for (const { a, b, key } of runwayPairs(runways)) {
    const ap = a.airport;
    const elev = a.elevation;
    const len = a.lengthM;
    const halfW = a.widthM / 2;
    // --- edge lights (bidirectional): positions measured from a.start ---
    let n0 = L.count;
    if (!NO_EDGE_LIGHTS.has(key)) {
      const n = Math.max(2, Math.round(len / (200 * FT)));
      for (let i = 0; i <= n; i++) {
        const s = (i / n) * len; // from a.start
        for (const side of [-1, 1]) {
          const along = s - a.displacedM; // relative to a.threshold
          const p = rwPoint(a, along, side * (halfW + 1.0));
          for (const [end, sEnd] of [[a, s], [b, len - s]]) {
            // sEnd = distance from end.start; remaining = len - sEnd
            const remaining = len - sEnd;
            let col = COLORS.white;
            if (sEnd < end.displacedM - 1) col = COLORS.red; // displaced area seen from the approach
            else if (remaining < 2000 * FT && len > 1500) col = COLORS.yellow; // caution zone
            L.add(p.x, elev + 0.35, p.z, col, { size: 0.28, intensity: 1.0, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 70, edgeDeg: 95, dayScale: 0.1 });
          }
        }
      }
    }
    tally('edge', n0);

    // --- centreline lights every 50 ft, 2 ft left of the centreline (seen from a) ---
    n0 = L.count;
    if (!NO_CENTERLINE.has(`${ap} ${a.id}`)) {
      const step = 50 * FT;
      const n = Math.floor((len - 2 * step) / step);
      for (let i = 0; i <= n; i++) {
        const s = step + i * step;
        const p = rwPoint(a, s - a.displacedM, -0.6);
        for (const [end, sEnd, idx] of [[a, s, i], [b, len - s, n - i]]) {
          const remaining = len - sEnd;
          let col = COLORS.led;
          if (remaining < 1000 * FT) col = COLORS.red;
          else if (remaining < 3000 * FT && idx % 2 === 1) col = COLORS.red;
          L.add(p.x, elev + 0.06, p.z, col, { size: 0.2, intensity: 0.8, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 25, edgeDeg: 60, dayScale: 0.08, minPx: 1.2 });
        }
      }
    }
    tally('centerline', n0);

    // --- threshold (green) / end (red) bars + per-end features ---
    for (const end of [a, b]) {
      const opp = end === a ? b : a;
      n0 = L.count;
      const nT = Math.round(a.widthM / (10 * FT));
      for (let i = 0; i <= nT; i++) {
        const lat = -halfW + (i / nT) * a.widthM;
        const p = rwPoint(end, 0, lat);
        L.add(p.x, elev + 0.12, p.z, COLORS.green, { size: 0.3, intensity: 1.2, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 35, edgeDeg: 80, dayScale: 0.15 });
      }
      if (end.displacedM > 0 || APPROACH_LIGHTS[ap]?.[end.id]) {
        // wing bars outside the edges
        for (const side of [-1, 1]) {
          for (let k = 0; k < 5; k++) {
            const p = rwPoint(end, 0, side * (halfW + 3 + k * 3));
            L.add(p.x, elev + 0.35, p.z, COLORS.green, { size: 0.3, intensity: 1.2, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 35, edgeDeg: 80, dayScale: 0.15 });
          }
        }
      }
      // runway end lights (red) at the far end of `end`, facing aircraft rolling toward it
      for (let i = 0; i <= nT; i++) {
        const lat = -halfW + (i / nT) * a.widthM;
        const p = rwPoint(end, end.ldaM - 0.5, lat);
        L.add(p.x, elev + 0.12, p.z, COLORS.red, { size: 0.3, intensity: 1.0, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 40, edgeDeg: 85, dayScale: 0.1 });
      }
      tally('threshold/end', n0);

      // touchdown zone
      n0 = L.count;
      if (TDZ_LIGHTS[ap]?.includes(end.id)) {
        for (let f = 100; f <= 3000; f += 100) {
          for (const lat of [-14.5, -13.0, -11.4, 11.4, 13.0, 14.5]) {
            const p = rwPoint(end, f * FT, lat);
            L.add(p.x, elev + 0.06, p.z, COLORS.led, { size: 0.2, intensity: 0.75, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 20, edgeDeg: 55, dayScale: 0.08, minPx: 1.2 });
          }
        }
      }
      tally('tdz', n0);

      // approach lights
      n0 = L.count;
      const kind = APPROACH_LIGHTS[ap]?.[end.id];
      if (kind) {
        const layout = approachLightLayout(kind);
        const pads = airports[ap]?.stopways?.[`${end.id}/${opp.id}`]?.[0] ?? airports[ap]?.stopways?.[`${opp.id}/${end.id}`]?.[1] ?? 0;
        const paved = end.displacedM + pads; // metres before the threshold still on pavement
        const pier = pierLength(end, airports[ap]?.piers);
        const info = { runway: end.id, airport: ap, kind, lengthM: layout.lengthM, pierM: pier, pavedM: paved, stations: [] };
        for (const s of layout.stations) {
          const dist = -s.along;
          const y = dist <= paved ? elev + 0.15 : elev + 0.75;
          info.stations.push({ along: s.along, kind: s.kind, onPavement: dist <= paved, lat: s.lat });
          for (const lat of s.lat) {
            const p = rwPoint(end, s.along, lat);
            if (s.kind === 'flasher') {
              // sequence runs from the outermost flasher (phase 0) toward the threshold
              const phase = (layout.flashers - 1 - s.seq) / layout.flashers;
              L.add(p.x, y + 0.25, p.z, COLORS.strobe, { size: 0.35, intensity: 3.0, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 30, edgeDeg: 75, type: LIGHT.RABBIT, extra: phase, dayScale: 0.45, minPx: 1.8 });
            } else {
              const col = COLORS[s.color];
              L.add(p.x, y, p.z, col, { size: 0.3, intensity: s.color === 'red' ? 0.9 : 1.0, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 25, edgeDeg: 65, dayScale: 0.18 });
            }
          }
        }
        als.push(info);
      }
      tally('approach', n0);

      // PAPI (every SFO end, the long OAK runways)
      n0 = L.count;
      if (ap === 'SFO' || end.lengthM > 1500) {
        const papi = papiFor(end);
        papis.push(papi);
        papi.units.forEach((u) => {
          // each unit = 2 lamps side by side
          for (const o of [-0.45, 0.45]) {
            // lamps on the housing's front face (toward the approach)
            const x = u.x + end.dir.z * o - end.dir.x * 0.62;
            const z = u.z - end.dir.x * o - end.dir.z * 0.62;
            L.add(x, u.y, z, COLORS.white, { size: 0.32, intensity: 3.2, dir: { x: -end.dir.x, z: -end.dir.z }, beamDeg: 10, edgeDeg: 25, type: LIGHT.PAPI, extra: u.angleDeg, dayScale: 1.0, minPx: 2.4 });
          }
        });
      }
      tally('papi', n0);
    }
  }

  for (const [id, ap] of Object.entries(airports)) {
    const elev = ap.elevation;
    // taxiway centreline (green, inset) and edge (blue, elevated)
    let n0 = L.count;
    const cl = ap.taxiCenterLights ?? [];
    // TAXI: low-intensity fixtures that fade into dim points with distance (lights.js), so from
    // final the thousands of taxi lights never wash into one cyan glow over the runway outline
    for (let i = 0; i < cl.length; i += 2) L.add(cl[i], elev + 0.05, cl[i + 1], COLORS.green, { size: 0.16, intensity: 0.45, type: LIGHT.TAXI, dayScale: 0.0, minPx: 1.1 });
    tally('taxi-centerline', n0);
    n0 = L.count;
    const el = ap.taxiEdgeLights ?? [];
    for (let i = 0; i < el.length; i += 2) L.add(el[i], elev + 0.3, el[i + 1], COLORS.blue, { size: 0.18, intensity: 0.5, type: LIGHT.TAXI, dayScale: 0.0, minPx: 1.1 });
    tally('taxi-edge', n0);
    // runway guard lights (wig-wags) at the hold positions
    n0 = L.count;
    for (const h of ap.holds ?? []) {
      for (const side of [-1, 1]) {
        const lx = -h.dz * side;
        const lz = h.dx * side;
        const off = h.w / 2 + 3;
        L.add(h.x + lx * off, elev + 0.8, h.z + lz * off, COLORS.amber, { size: 0.22, intensity: 1.6, dir: { x: -h.dx, z: -h.dz }, beamDeg: 30, edgeDeg: 70, type: LIGHT.FLASH, extra: side > 0 ? 0 : 0.5, dayScale: 0.25 });
      }
    }
    tally('wigwag', n0);
    // apron floods: 4 lamps on top of each lighting mast
    n0 = L.count;
    for (const m of ap.masts ?? []) {
      if (m.kind !== 'flood') continue;
      for (const [ox, oz] of [[-0.9, 0], [0.9, 0]]) {
        L.add(m.x + ox, elev + m.h - 0.3, m.z + oz, COLORS.flood, { size: 0.35, intensity: 0.9, type: LIGHT.FLOOD, dayScale: 0.0, minPx: 1.4 });
      }
    }
    tally('flood', n0);
    n0 = L.count;
    for (const m of ap.masts ?? []) {
      if (m.kind === 'flood') continue;
      L.add(m.x, elev + m.h + 0.4, m.z, COLORS.red, { size: 0.3, intensity: 1.5, type: LIGHT.FLASH, extra: (m.x * 0.013) % 1, dayScale: 0.3 });
    }
    tally('obstacle', n0);
    void id;
  }

  let n0 = L.count;
  for (const o of obstacleLights) L.add(o.x, o.y, o.z, COLORS.red, { size: 0.35, intensity: 1.6, type: o.flash ? LIGHT.FLASH : LIGHT.STEADY, extra: o.phase ?? 0, dayScale: 0.3 });
  tally('obstacle', n0);
  n0 = L.count;
  for (const bcn of beacons) {
    // alternating white / green beams 180° apart (two co-located lamps)
    L.add(bcn.x, bcn.y, bcn.z, COLORS.led, { size: 0.6, intensity: 6, type: LIGHT.BEACON, extra: 0, dayScale: 0.0, minPx: 1.8 });
    L.add(bcn.x, bcn.y, bcn.z, COLORS.green, { size: 0.6, intensity: 6, type: LIGHT.BEACON, extra: 0.5, dayScale: 0.0, minPx: 1.8 });
  }
  tally('beacon', n0);
  return { list: L, papis, als, stats };
}
