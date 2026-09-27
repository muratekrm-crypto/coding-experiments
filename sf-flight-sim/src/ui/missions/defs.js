// Mission catalogue. Ring courses are built at mission start from the live world (landmark bridge
// paths when available, else surveyed fallbacks) and validated against ctx.world so no ring ever
// sits inside a bridge deck, tower or hillside.
import { latLonToLocal, localToLatLon, headingFromDir, KT } from '../../core/geo.js';
import { runwayGeometry } from '../hud/ils.js';
import { FALLBACK_RUNWAYS } from './fallback-runways.js';

// ---- helpers -------------------------------------------------------------------------------------

/** Ring record with a unit normal. */
export function ring(x, y, z, nx, nz, radius, ny = 0) {
  const L = Math.hypot(nx, ny, nz) || 1;
  return { x, y, z, nx: nx / L, ny: ny / L, nz: nz / L, radius };
}

/** Airborne spawn object in the SPAWNS format. */
export function airStart(x, z, altM, heading, speedMs, extra = {}) {
  const ll = localToLatLon(x, z);
  return {
    id: 'mission-start',
    name: { tr: 'Görev başlangıcı', en: 'Mission start' },
    lat: ll.lat,
    lon: ll.lon,
    x,
    z,
    alt: altM,
    heading,
    onGround: false,
    speed: speedMs,
    flaps: 0,
    gearDown: false,
    throttle: 0.7,
    ...extra,
  };
}

/** Typical course speed for the aircraft (m/s): 1.45 × Vref, 90…220 kt. */
export function courseSpeed(info) {
  const vref = info?.vSpeeds?.vref ?? 65;
  return Math.min(220, Math.max(90, vref * 1.45)) * KT;
}

/** Sum of straight segment lengths start -> rings. */
export function pathLength(start, rings) {
  let L = 0;
  let px = start.x;
  let py = start.alt ?? start.y ?? 0;
  let pz = start.z;
  for (const r of rings) {
    L += Math.hypot(r.x - px, r.y - py, r.z - pz);
    px = r.x;
    py = r.y;
    pz = r.z;
  }
  return L;
}

/**
 * Bridge geometry from ctx.landmarks.bridgePaths[key] (lanes of {x,y,z}), else the fallback.
 * @returns {{a:{x,z}, b:{x,z}, deckAt:(f:number)=>number}} a/b = ends, deckAt(f) = road height at fraction f
 */
function bridgeGeometry(ctx, key, fallback) {
  const lanes = ctx?.landmarks?.bridgePaths?.[key]?.lanes;
  const lane = Array.isArray(lanes) && lanes.find((l) => Array.isArray(l) && l.length >= 2);
  if (lane) {
    const a = lane[0];
    const b = lane[lane.length - 1];
    const total = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const ux = (b.x - a.x) / total;
    const uz = (b.z - a.z) / total;
    return {
      a,
      b,
      deckAt(f) {
        // road height at the lane point whose projection is nearest to fraction f
        let best = lane[0];
        let bestD = Infinity;
        for (const p of lane) {
          const d = Math.abs(((p.x - a.x) * ux + (p.z - a.z) * uz) / total - f);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        return Number.isFinite(best.y) ? best.y : fallback.deck;
      },
    };
  }
  return { a: fallback.a, b: fallback.b, deckAt: () => fallback.deck };
}

// Golden Gate: tower bases (south/north) — road ≈ 75 m, clearance ≈ 67 m at mid-span.
const GG_FALLBACK = { a: latLonToLocal(37.8107, -122.4777), b: latLonToLocal(37.8276, -122.479), deck: 75 };
// Bay Bridge west span: SF anchorage (Rincon Hill) -> Yerba Buena Island; road ≈ 60 m over the main spans.
const BB_FALLBACK = { a: latLonToLocal(37.7879, -122.3889), b: latLonToLocal(37.804, -122.37), deck: 60 };
const ALCATRAZ = latLonToLocal(37.8267, -122.423);

/**
 * Moves rings out of obstacles / terrain (bridge decks, towers, hills). Rings flagged `under` prefer
 * to go down (keep the pass under the bridge), others go up.
 */
export function validateRings(world, rings) {
  if (!world) return rings;
  const g = { height: 0, type: 'water' };
  const blocked = (r) => {
    const gnd = world.groundAt ? world.groundAt(r.x, r.z, g).height : 0;
    if (r.y - r.radius < Math.max(gnd, 0) + 4) return true;
    if (!world.collide) return false;
    if (world.collide(r.x, r.y, r.z, 2)) return true;
    // 12 rim points in the ring plane: u = horizontal ⟂ normal, v = up
    const ux = -r.nz;
    const uz = r.nx;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const c = Math.cos(a) * r.radius;
      const s = Math.sin(a) * r.radius;
      if (world.collide(r.x + ux * c, r.y + s, r.z + uz * c, 2.5)) return true;
    }
    return false;
  };
  for (const r of rings) {
    if (!blocked(r)) continue;
    const y0 = r.y;
    const r0 = r.radius;
    let fixed = false;
    if (r.under) {
      for (let k = 0; k < 12 && !fixed; k++) {
        r.radius = Math.max(10, r.radius * 0.9);
        r.y = Math.max(r.radius + 5, r.y - 3);
        fixed = !blocked(r);
      }
    }
    if (!fixed) {
      r.y = y0;
      r.radius = r0;
      for (let k = 0; k < 30 && !fixed; k++) {
        r.y += 10;
        fixed = !blocked(r);
      }
    }
  }
  return rings;
}

// ---- missions ------------------------------------------------------------------------------------

/**
 * Each mission: { id, name{tr,en}, description{tr,en}, difficulty, kind 'rings'|'landing', spawnIds[],
 *   build(env) -> { start: spawn | null, rings: ring[], parS?, runway? } }
 * env = { ctx, info (aircraft display info), runways, world }
 */
export const MISSIONS = [
  {
    id: 'gg-under',
    name: { tr: 'Golden Gate’in altından geç', en: 'Under the Golden Gate' },
    description: {
      tr: 'Pasifik’ten alçal, köprünün ortasından 35 m’de geç, Körfez’e tırman.',
      en: 'Descend from the Pacific, pass mid-span at 35 m, climb out over the Bay.',
    },
    difficulty: 'medium',
    kind: 'rings',
    spawnIds: ['golden-gate'],
    build({ ctx, info, world }) {
      const br = bridgeGeometry(ctx, 'goldenGate', GG_FALLBACK);
      const ax = br.b.x - br.a.x;
      const az = br.b.z - br.a.z;
      const L = Math.hypot(ax, az) || 1;
      // path perpendicular to the bridge, eastbound (Pacific -> Bay)
      let px = -az / L;
      let pz = ax / L;
      if (px < 0) {
        px = -px;
        pz = -pz;
      }
      const mid = { x: (br.a.x + br.b.x) / 2, z: (br.a.z + br.b.z) / 2 };
      const clearance = br.deckAt(0.5) - 8; // underside of the deck
      const underY = Math.min(35, Math.max(18, clearance - 32));
      const at = (d, y, r, extra = {}) => ({ ...ring(mid.x + px * d, y, mid.z + pz * d, px, pz, r), ...extra });
      const rings = [
        at(-3300, 170, 46),
        at(-2100, 110, 40),
        at(-1050, 58, 32),
        at(0, underY, Math.min(22, clearance - underY - 8), { under: true }),
        at(950, 60, 32),
        at(2300, 140, 42),
      ];
      validateRings(world, rings);
      const v = courseSpeed(info);
      const s0 = at(-5200, 0, 0);
      const start = airStart(s0.x, s0.z, 240, headingFromDir(px, pz), v);
      return { start, rings, parS: (pathLength(start, rings) / v) * 1.12 };
    },
  },
  {
    id: 'alcatraz',
    name: { tr: 'Alcatraz turu', en: 'Alcatraz circuit' },
    description: {
      tr: 'Adanın çevresinde sekiz halkalı bir tur. Alçak ve yüksek halkalar sırayla gelir.',
      en: 'An eight-ring lap around the Rock, alternating low and high gates.',
    },
    difficulty: 'easy',
    kind: 'rings',
    spawnIds: ['bay-tour', 'golden-gate'],
    build({ info, world }) {
      const R = 700;
      const rings = [];
      // counter-clockwise on a north-up map, starting at the south point heading east
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2; // 0 = south point
        const x = ALCATRAZ.x + Math.sin(a) * R;
        const z = ALCATRAZ.z + Math.cos(a) * R;
        const tx = Math.cos(a); // tangent (east at the south point, north at the east point …)
        const tz = -Math.sin(a);
        rings.push(ring(x, i % 2 ? 140 : 95, z, tx, tz, 38));
      }
      validateRings(world, rings);
      const v = courseSpeed(info);
      // lead-in from the south-west, lined up with the first gate
      const sx = rings[0].x - 2600;
      const sz = rings[0].z + 700;
      const start = airStart(sx, sz, 150, headingFromDir(rings[0].x - sx, rings[0].z - sz), v);
      return { start, rings, parS: (pathLength(start, rings) / v) * 1.22 };
    },
  },
  {
    id: 'bay-bridge',
    name: { tr: 'Bay Bridge’in altından', en: 'Under the Bay Bridge' },
    description: {
      tr: 'Batı açıklığının iki ana açıklığının altından geç — arada keskin bir U dönüşü var.',
      en: 'Thread both main spans of the western span — with a tight U-turn in between.',
    },
    difficulty: 'hard',
    kind: 'rings',
    spawnIds: ['bay-tour', 'downtown'],
    build({ ctx, info, world }) {
      const br = bridgeGeometry(ctx, 'bayBridgeWest', BB_FALLBACK);
      const ax = br.b.x - br.a.x;
      const az = br.b.z - br.a.z;
      const L = Math.hypot(ax, az) || 1;
      const ux = ax / L;
      const uz = az / L;
      // perpendicular pointing south-east (open water side)
      let sx = -uz;
      let sz = ux;
      if (sz < 0) {
        sx = -sx;
        sz = -sz;
      }
      const m1 = { x: br.a.x + ax * 0.25, z: br.a.z + az * 0.25 };
      const m2 = { x: br.a.x + ax * 0.75, z: br.a.z + az * 0.75 };
      const under = (f) => {
        const clearance = br.deckAt(f) - 10;
        const y = Math.min(30, Math.max(16, clearance - 28));
        return { y, r: Math.max(12, Math.min(17, clearance - y - 8)) };
      };
      const u1 = under(0.25);
      const u2 = under(0.75);
      const P = (m, d, y, r, nx, nz, extra = {}) => ({ ...ring(m.x + sx * d, y, m.z + sz * d, nx, nz, r), ...extra });
      // U-turn between the spans: a right-hand semicircle north-west of the bridge (over the water
      // between the Ferry Building piers and Yerba Buena Island); apex ring faces along the bridge.
      const half = L * 0.25;
      const apex = { x: m1.x - sx * 1150 + ux * half, z: m1.z - sz * 1150 + uz * half };
      const rings = [
        P(m1, 1300, 110, 36, -sx, -sz),
        P(m1, 550, 55, 26, -sx, -sz),
        P(m1, 0, u1.y, u1.r, -sx, -sz, { under: true }),
        ring(apex.x, 90, apex.z, ux, uz, 40),
        P(m2, -560, 55, 28, sx, sz),
        P(m2, 0, u2.y, u2.r, sx, sz, { under: true }),
        P(m2, 950, 120, 38, sx, sz),
      ];
      validateRings(world, rings);
      const v = courseSpeed(info) * 0.92;
      const s0 = { x: m1.x + sx * 3000, z: m1.z + sz * 3000 };
      const start = airStart(s0.x, s0.z, 160, headingFromDir(-sx, -sz), v);
      return { start, rings, parS: (pathLength(start, rings) / v) * 1.3 };
    },
  },
  {
    id: 'downtown',
    name: { tr: 'Şehir merkezi slalomu', en: 'Downtown slalom' },
    description: {
      tr: 'Salesforce Kulesi’ni sağından, Transamerica’yı solundan dolaş, Coit Kulesi’ni geçip rıhtıma in.',
      en: 'Pass Salesforce Tower on the right, Transamerica on the left, round Coit Tower, finish over the piers.',
    },
    difficulty: 'hard',
    kind: 'rings',
    spawnIds: ['downtown'],
    build({ ctx, info, world }) {
      const find = (re, fb) => {
        const l = ctx?.landmarks?.list?.find?.((m) => re.test(`${m.id} ${m.name?.en ?? m.name}`));
        return l && Number.isFinite(l.x) ? { x: l.x, z: l.z } : fb;
      };
      const S = find(/salesforce/i, latLonToLocal(37.7897, -122.3972));
      const T = find(/transamerica/i, latLonToLocal(37.7952, -122.4028));
      const C = find(/coit/i, latLonToLocal(37.8024, -122.4058));
      const d = Math.hypot(T.x - S.x, T.z - S.z) || 1;
      const u = { x: (T.x - S.x) / d, z: (T.z - S.z) / d }; // Salesforce -> Transamerica (≈ NW)
      const p = { x: -u.z, z: u.x }; // right of that track (≈ NE)
      const pts = [
        [S.x - u.x * 500 + p.x * 120, 250, S.z - u.z * 500 + p.z * 120, 40],
        [S.x + p.x * 215, 205, S.z + p.z * 215, 36],
        [(S.x + T.x) / 2, 195, (S.z + T.z) / 2, 36],
        [T.x - p.x * 215, 185, T.z - p.z * 215, 36],
        [T.x + u.x * 450 + p.x * 60, 190, T.z + u.z * 450 + p.z * 60, 38],
        [C.x + 260, 175, C.z, 38],
        [C.x + 520, 115, C.z - 620, 42],
      ];
      const rings = pts.map(([x, y, z, r], i) => {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(pts.length - 1, i + 1)];
        return ring(x, y, z, b[0] - a[0], b[2] - a[2], r);
      });
      validateRings(world, rings);
      const v = courseSpeed(info) * 0.9;
      const s0 = { x: S.x - u.x * 2300 + p.x * 100, z: S.z - u.z * 2300 + p.z * 100 };
      const start = airStart(s0.x, s0.z, 330, headingFromDir(rings[0].x - s0.x, rings[0].z - s0.z), v);
      return { start, rings, parS: (pathLength(start, rings) / v) * 1.3 };
    },
  },
  {
    id: 'sfo-28l',
    name: { tr: 'SFO 28L’ye iniş', en: 'Land on SFO 28L' },
    description: {
      tr: '4 nm son yaklaşmadan 28L’ye in. Dikey hız, eksen, nişan noktası ve hız puanlanır.',
      en: 'Fly the 4 nm final and land on 28L. Sink rate, centreline, aiming point and speed are scored.',
    },
    difficulty: 'medium',
    kind: 'landing',
    spawnIds: ['final-28l'],
    build({ info, runways }) {
      const rwy =
        runways?.find((r) => r.airport === 'SFO' && r.id === '28L') ??
        runways?.find((r) => r.id === '28L') ??
        FALLBACK_RUNWAYS[0];
      const g = runwayGeometry(rwy);
      const dist = 4 * 1852;
      const vref = info?.vSpeeds?.vref ?? 65;
      const x = g.gsX - g.dx * dist;
      const z = g.gsZ - g.dz * dist;
      const alt = g.elevation + Math.tan((g.gsDeg * Math.PI) / 180) * dist;
      const start = airStart(x, z, alt, g.heading, (vref + 10) * KT, { flaps: 2, gearDown: true, throttle: 0.45 });
      return { start, rings: [], runway: rwy };
    },
  },
];

export function getMission(id) {
  return MISSIONS.find((m) => m.id === id) ?? null;
}

