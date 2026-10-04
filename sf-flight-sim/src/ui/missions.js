// Missions (Görevler): course definitions, obstacle-aware course building and scoring.
// Pure module — the runtime (rings, HUD, results) lives in mission-runner.js.
//
// A built course: { spawn, rings:[{x,y,z,heading,radius}], landing?:{runway}, par (s) }.
// Rings are vertical; `heading` (deg true) is the direction of travel through the ring.
import { FT, KT, NM, latLonToLocal, dirFromHeading, headingFromDir } from '../core/geo.js';
import { runwayFrame } from './approach.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Golden Gate fly-under fallback (CONTRACTS.md): deck centreline at z = −22042 is x ≈ −8791, deck axis ≈ 352°. */
export const GOLDEN_GATE_FALLBACK = Object.freeze({ x: -8791, z: -22042, clearance: 67, axisDeg: 352 });
/** Bay Bridge west span (SF ↔ Yerba Buena Island) main-span centres, from the real geometry. */
export const BAY_BRIDGE_FALLBACK = Object.freeze({
  spans: [latLonToLocal(37.79145, -122.38262), latLonToLocal(37.80155, -122.37220)],
  clearance: 58,
  axisDeg: 40,
});

const LL = (lat, lon) => latLonToLocal(lat, lon);
/** Fallback landmark positions (real coordinates) when ctx.landmarks is missing. */
export const FALLBACK_POINTS = Object.freeze({
  alcatraz: LL(37.8267, -122.4230),
  salesforce: LL(37.78975, -122.39693),
  transamerica: LL(37.79519, -122.40279),
  coit: LL(37.80239, -122.40583),
});

/** The aircraft's comfortable mission speed (m/s) from its V-speeds. */
export function missionSpeed(config) {
  const vref = config?.vSpeeds?.vref ?? 70;
  const kt = clamp(vref * 1.55, 95, 250);
  return kt * KT;
}

/** Ring radius that suits the aircraft (m). */
export function ringRadius(config, base = 30) {
  const span = config?.wingspan ?? 12;
  return Math.max(base, span * 1.4);
}

// --- environment helpers ---------------------------------------------------------------------

/** Finds a landmark by id/name fragment in ctx.landmarks.list. */
export function findLandmark(landmarks, ...needles) {
  const list = landmarks?.list ?? (Array.isArray(landmarks) ? landmarks : []);
  for (const n of needles) {
    const re = new RegExp(n, 'i');
    const hit = list.find((l) => re.test(l?.id ?? '') || re.test(l?.name?.en ?? (typeof l?.name === 'string' ? l.name : '')));
    if (hit && Number.isFinite(hit.x) && Number.isFinite(hit.z)) return hit;
  }
  return null;
}

/**
 * Normalizes a fly-under gate published by the landmarks system. Accepts several shapes:
 * { x, z, clearance|clearanceM|deckY|underside|y, axisDeg|deckHeading|axis|heading|passageHeading,
 *   center|centre {x,z}, a/b deck end points }.
 */
export function normalizeGate(g, fallback) {
  if (!g || typeof g !== 'object') return null;
  const c = g.center ?? g.centre ?? g.position ?? g;
  const x = Number(c.x);
  const z = Number(c.z);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const clearance = Number(g.clearance ?? g.clearanceM ?? g.underside ?? g.deckBottom ?? g.deckY ?? c.y ?? fallback?.clearance);
  let passage = Number(g.passageHeading ?? g.passageDeg ?? NaN);
  if (!Number.isFinite(passage)) {
    let axis = Number(g.axisDeg ?? g.deckHeading ?? g.deckAxisDeg ?? g.axis ?? g.heading ?? NaN);
    const a = g.a ?? g.start ?? g.from;
    const b = g.b ?? g.end ?? g.to;
    if (!Number.isFinite(axis) && a && b && Number.isFinite(a.x) && Number.isFinite(b.x)) axis = headingFromDir(b.x - a.x, b.z - a.z);
    if (!Number.isFinite(axis)) axis = fallback?.axisDeg ?? 0;
    passage = (axis + 90) % 360;
  }
  const width = Number(g.width ?? g.spanWidth ?? (g.halfWidth != null ? g.halfWidth * 2 : NaN));
  return { x, z, clearance: Number.isFinite(clearance) && clearance > 15 ? clearance : fallback?.clearance ?? 60, passage, width: Number.isFinite(width) ? width : null };
}

/**
 * Golden Gate mid-span gate from the landmarks refData export (GG_REF: real tower positions from
 * Overture): centre between the towers, deck axis from GG_REF.heading, published 67 m clearance.
 */
export function gateFromGGRef(ref) {
  const S = ref?.southTower;
  const N = ref?.northTower;
  if (!S || !N || !Number.isFinite(S.x) || !Number.isFinite(N.x)) return null;
  const axisDeg = Number.isFinite(ref.heading) ? ref.heading : headingFromDir(N.x - S.x, N.z - S.z);
  return { x: (S.x + N.x) / 2, z: (S.z + N.z) / 2, clearance: GOLDEN_GATE_FALLBACK.clearance, axisDeg, width: Math.hypot(N.x - S.x, N.z - S.z) };
}

/** Golden Gate gate from the landmarks system (flyUnder gate / refData) or the contract fallback. */
export function resolveGoldenGate(env) {
  const L = env?.landmarks;
  const fb = GOLDEN_GATE_FALLBACK;
  const candidates = [];
  const fu = L?.flyUnder ?? L?.gates;
  if (Array.isArray(fu)) candidates.push(...fu.filter((g) => /golden/i.test(g?.id ?? g?.name?.en ?? g?.name ?? '')));
  else if (fu && typeof fu === 'object') candidates.push(fu.goldenGate, fu['golden-gate']);
  const lm = findLandmark(L, 'golden.?gate');
  if (lm) {
    for (const g of [lm.flyUnder, lm.gate]) {
      if (Array.isArray(g)) candidates.push(...g);
      else candidates.push(g);
    }
  }
  candidates.push(env?.refData?.goldenGate?.flyUnder, env?.refData?.goldenGate, gateFromGGRef(env?.refData?.GG_REF));
  for (const c of candidates) {
    const g = normalizeGate(c, { ...fb, passage: (fb.axisDeg + 90) % 360 });
    // sanity: must be near the real strait (guards against a different reference point)
    if (g && Math.hypot(g.x - fb.x, g.z - fb.z) < 1500) return g;
  }
  return { x: fb.x, z: fb.z, clearance: fb.clearance, passage: (fb.axisDeg + 90) % 360, width: null };
}

/**
 * Measures the free gap under a bridge deck at (x,z) with world.collide: returns the lowest blocked
 * height (deck underside) or null when nothing is registered there.
 */
export function probeClearance(world, x, z, { r = 6, top = 110, step = 3 } = {}) {
  if (!world?.collide) return null;
  for (let y = 4; y <= top; y += step) {
    // the probe sphere first touches the deck when y + r reaches the underside: return a
    // conservative estimate of the underside height (within one step below it)
    if (world.collide(x, y, z, r)) return y + r - step;
  }
  return null;
}

/** Is the straight segment a→b (sampled) clear of obstacles and terrain by `r` metres? */
export function segmentClear(world, a, b, r = 40, step = 30) {
  if (!world) return true;
  const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const n = Math.max(1, Math.ceil(len / step));
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const z = a.z + (b.z - a.z) * f;
    if (world.collide?.(x, y, z, r)) return false;
    const g = world.heightAt ? world.heightAt(x, z) : 0;
    if (y - r * 0.5 < Math.max(g, 0)) return false;
  }
  return true;
}

/** Orients each ring along the path (average of in/out legs) unless it has a fixed heading. */
export function orientRings(spawn, rings) {
  const pts = [spawn, ...rings];
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (Number.isFinite(r.heading) && r.fixed) continue;
    const p = pts[i];
    const n = rings[i + 1];
    const h1 = headingFromDir(r.x - p.x, r.z - p.z);
    if (!n) {
      r.heading = h1;
      continue;
    }
    const h2 = headingFromDir(n.x - r.x, n.z - r.z);
    const d = (((h2 - h1) % 360) + 540) % 360 - 180;
    r.heading = (h1 + d / 2 + 360) % 360;
  }
  return rings;
}

/** Path length spawn → rings (m). */
export function courseLength(spawn, rings) {
  let len = 0;
  let p = spawn;
  for (const r of rings) {
    len += Math.hypot(r.x - p.x, (r.y ?? 0) - (p.y ?? p.alt ?? 0), r.z - p.z);
    p = r;
  }
  return len;
}

/**
 * Raises rings until every leg (and the ring itself) is clear of obstacles by `margin` — the downtown
 * slalom must stay at safe distances from the towers. Returns the number of adjustments.
 */
export function makeCourseSafe(world, spawn, rings, { margin = 45, maxRaise = 240, step = 20 } = {}) {
  if (!world?.collide) return 0;
  let adjust = 0;
  let prev = { x: spawn.x, y: spawn.alt ?? spawn.y ?? 0, z: spawn.z };
  for (const r of rings) {
    const ok = () => segmentClear(world, prev, r, margin) && !world.collide(r.x, r.y, r.z, r.radius + margin * 0.5);
    let raised = 0;
    while (raised < maxRaise && !ok()) {
      r.y += step;
      raised += step;
      adjust++;
    }
    prev = r;
  }
  return adjust;
}

/**
 * Raises individual rings (not the legs) until they clear obstacles/terrain by `margin`; rings with
 * label 'gate' (fly-under rings) are left alone. Used where a leg legitimately passes under a deck.
 */
export function makeRingsSafe(world, rings, { margin = 40, maxRaise = 200, step = 15 } = {}) {
  if (!world) return 0;
  let adjust = 0;
  for (const r of rings) {
    if (r.label === 'gate') continue;
    const blocked = () => world.collide?.(r.x, r.y, r.z, r.radius + margin) || r.y - r.radius < Math.max(world.heightAt?.(r.x, r.z) ?? 0, 0) + margin * 0.5;
    let raised = 0;
    while (raised < maxRaise && blocked()) {
      r.y += step;
      raised += step;
      adjust++;
    }
  }
  return adjust;
}

/** Points along a polyline [{x,y,z}…]: nearest point to p, with the local direction. */
export function nearestOnPolyline(line, p) {
  let best = null;
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const L2 = dx * dx + dz * dz || 1;
    const f = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / L2, 0, 1);
    const x = a.x + dx * f;
    const z = a.z + dz * f;
    const d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { x, z, y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * f, d, axisDeg: headingFromDir(dx, dz) };
  }
  return best;
}

/**
 * Finds the best fly-under point near p along a bridge axis: probes the free height under the deck
 * every 15 m within ±search and keeps the highest gap (mid-span), away from towers.
 * Returns { x, z, clearance } or null when no deck is registered there.
 */
export function findSpanGap(world, p, axisDeg, search = 300) {
  if (!world?.collide) return null;
  const d = dirFromHeading(axisDeg);
  let best = null;
  for (let off = -search; off <= search; off += 15) {
    const x = p.x + d.x * off;
    const z = p.z + d.z * off;
    const c = probeClearance(world, x, z);
    if (c == null) continue;
    const score = c - Math.abs(off) * 0.01;
    if (!best || score > best.score) best = { x, z, clearance: c, score };
  }
  return best && best.clearance > 20 ? best : null;
}

const makeSpawn = (id, x, z, alt, heading, speed, extra = {}) => ({
  id: `mission-${id}`,
  name: { tr: 'Görev', en: 'Mission' },
  x,
  z,
  alt,
  heading,
  onGround: false,
  speed,
  flaps: 0,
  gearDown: false,
  throttle: 0.7,
  ...extra,
});

const along = (p, hdg, d, y) => {
  const v = dirFromHeading(hdg);
  return { x: p.x + v.x * d, z: p.z + v.z * d, y };
};

// --- missions ------------------------------------------------------------------------------------

export const MISSIONS = [
  {
    id: 'golden-gate',
    icon: 'bridge',
    ringCount: 5,
    name: { tr: "Golden Gate'in altından", en: 'Under the Golden Gate' },
    desc: {
      tr: 'Boğazdan içeri süzül ve köprünün güvertesinin altından geç. Halka merkezi suyun ~30 m üstünde.',
      en: 'Thread the strait and pass under the bridge deck. The ring centre is ~30 m above the water.',
    },
    build(env) {
      const g = resolveGoldenGate(env);
      const measured = probeClearance(env.world, g.x, g.z);
      if (measured && measured > 40 && measured < 95) g.clearance = Math.min(g.clearance, measured);
      const cfg = env.config;
      const speed = missionSpeed(cfg);
      const gapR = clamp(g.clearance * 0.47 - 7, 14, 26);
      const under = { x: g.x, z: g.z, y: Math.round(g.clearance * 0.47), radius: Math.min(gapR, Math.max(16, (cfg?.wingspan ?? 11) * 0.75)), heading: g.passage, fixed: true, label: 'gate' };
      const rings = [
        { ...along(g, g.passage - 7, -2600, 130), radius: ringRadius(cfg, 40) },
        { ...along(g, g.passage - 2, -1200, 70), radius: ringRadius(cfg, 32) },
        under,
        { ...along(g, g.passage + 8, 1300, 75), radius: ringRadius(cfg, 32) },
        { ...along(g, g.passage + 13, 2800, 130), radius: ringRadius(cfg, 40) },
      ];
      const sp = along(g, g.passage - 7, -5200, 0);
      const spawn = makeSpawn('golden-gate', sp.x, sp.z, 200, headingFromDir(rings[0].x - sp.x, rings[0].z - sp.z), speed);
      makeRingsSafe(env.world, rings, { margin: 40 });
      orientRings(spawn, rings);
      return { spawn, rings, gate: g };
    },
  },
  {
    id: 'alcatraz',
    icon: 'island',
    ringCount: 9,
    name: { tr: 'Alcatraz turu', en: 'Alcatraz circuit' },
    desc: {
      tr: 'Adanın etrafında saat yönünün tersine sekiz halkalık bir tur. Ada hep solunda kalsın.',
      en: 'An eight-ring counter-clockwise lap around the island — keep the Rock on your left.',
    },
    build(env) {
      const lm = findLandmark(env.landmarks, 'alcatraz');
      const A = lm ? { x: lm.x, z: lm.z } : FALLBACK_POINTS.alcatraz;
      const cfg = env.config;
      const speed = missionSpeed(cfg);
      // circuit radius grows with speed so a 737 can fly it at ~30° bank
      const R = clamp((speed * speed) / (9.81 * Math.tan((28 * Math.PI) / 180)), 700, 1500);
      const alts = [150, 125, 150, 180, 150, 125, 150, 175];
      const rings = [];
      for (let k = 0; k < 8; k++) {
        const b = 180 - 45 * k; // bearing from the island, decreasing = counter-clockwise on a north-up map
        const d = dirFromHeading(b);
        rings.push({ x: A.x + d.x * R, z: A.z + d.z * R, y: alts[k], radius: ringRadius(cfg, 36), heading: (b - 90 + 360) % 360, fixed: true });
      }
      // finish back at the south ring's position
      const d0 = dirFromHeading(180);
      rings.push({ x: A.x + d0.x * R, z: A.z + d0.z * R, y: 150, radius: ringRadius(cfg, 40), heading: 90, fixed: true });
      const sp = { x: A.x + dirFromHeading(232).x * (R + 2000), z: A.z + dirFromHeading(232).z * (R + 2000) };
      const spawn = makeSpawn('alcatraz', sp.x, sp.z, 170, headingFromDir(rings[0].x - sp.x, rings[0].z - sp.z), speed);
      makeCourseSafe(env.world, spawn, rings, { margin: 40 });
      return { spawn, rings, center: A };
    },
  },
  {
    id: 'bay-bridge',
    icon: 'bridge2',
    ringCount: 8,
    name: { tr: 'Bay Bridge batı açıklığı', en: 'Bay Bridge west span' },
    desc: {
      tr: 'İki asma açıklığın altından S çizerek geç: önce San Francisco tarafı, sonra Yerba Buena tarafı.',
      en: 'Fly an S through both suspension spans: the San Francisco side first, then back through the Yerba Buena side.',
    },
    build(env) {
      const cfg = env.config;
      const speed = missionSpeed(cfg);
      const fb = BAY_BRIDGE_FALLBACK;
      let [A0, B0] = fb.spans;
      let axis = fb.axisDeg;
      // snap onto the modelled deck when the landmarks system publishes it
      const lanes = env.landmarks?.bridgePaths?.bayBridgeWest?.lanes;
      const line = Array.isArray(lanes?.[0]) && lanes[0].length > 1 ? lanes[0] : null;
      const deckY = {};
      if (line) {
        const a = nearestOnPolyline(line, A0);
        const b = nearestOnPolyline(line, B0);
        if (a && a.d < 250 && b && b.d < 250) {
          A0 = { x: a.x, z: a.z };
          B0 = { x: b.x, z: b.z };
          deckY.a = a.y;
          deckY.b = b.y;
          axis = headingFromDir(B0.x - A0.x, B0.z - A0.z);
        }
      }
      // the landmarks system publishes the SF-side main span as a fly-under gate
      const lmGate = findLandmark(env.landmarks, 'bay.?bridge.?west', 'bay.?bridge');
      for (const cand of [lmGate?.flyUnder].flat()) {
        const g = normalizeGate(cand, { clearance: fb.clearance, axisDeg: axis });
        if (g && Math.hypot(g.x - A0.x, g.z - A0.z) < 450) {
          A0 = { x: g.x, z: g.z };
          axis = (g.passage + 270) % 360;
          if (g.clearance) deckY.a = g.clearance + 8;
          break;
        }
      }
      const ga0 = findSpanGap(env.world, A0, axis);
      const gb0 = findSpanGap(env.world, B0, axis);
      if (ga0) A0 = ga0;
      if (gb0) B0 = gb0;
      // The SF-side span sits only ~450 m off the Embarcadero: pass it obliquely (25° off the
      // perpendicular, heading ~SSE) so every leg stays over open water, then loop back north-west
      // through the Yerba Buena span.
      const hA = (axis + 115) % 360; // ≈155°
      const hB = (hA + 180) % 360; // ≈335°
      const gapAt = (g, dy) => {
        let clr = g?.clearance ?? (Number.isFinite(dy) && dy > 35 ? dy - 8 : fb.clearance);
        clr = clamp(clr, 30, 80);
        return { y: Math.round(clr * 0.46), radius: clamp(clr * 0.46 - 7, 13, 24) };
      };
      const ga = gapAt(ga0, deckY.a);
      const gb = gapAt(gb0, deckY.b);
      const gateR = (gp) => Math.min(gp.radius, Math.max(15, (cfg?.wingspan ?? 11) * 0.75));
      const mid = { x: (A0.x + B0.x) / 2, z: (A0.z + B0.z) / 2 };
      const R = clamp((speed * speed) / (9.81 * Math.tan((32 * Math.PI) / 180)), 500, 1400);
      const rings = [
        { ...along(A0, hA, -1500, 110), radius: ringRadius(cfg, 40) },
        { ...along(A0, hA, -650, 70), radius: ringRadius(cfg, 34) },
        { x: A0.x, z: A0.z, y: ga.y, radius: gateR(ga), heading: hA, fixed: true, label: 'gate' },
        { ...along(A0, hA, 800, 85), radius: ringRadius(cfg, 34) },
        { ...along(mid, (axis + 90) % 360, 900 + R * 0.8, 140), radius: ringRadius(cfg, 42) },
        { ...along(B0, hB, -800, 80), radius: ringRadius(cfg, 34) },
        { x: B0.x, z: B0.z, y: gb.y, radius: gateR(gb), heading: hB, fixed: true, label: 'gate' },
        { ...along(B0, hB, 1100, 120), radius: ringRadius(cfg, 40) },
      ];
      const sp = along(A0, hA, -3800, 0);
      const spawn = makeSpawn('bay-bridge', sp.x, sp.z, 200, headingFromDir(rings[0].x - sp.x, rings[0].z - sp.z), speed);
      makeRingsSafe(env.world, rings, { margin: 40 });
      orientRings(spawn, rings);
      return { spawn, rings };
    },
  },
  {
    id: 'downtown',
    icon: 'city',
    ringCount: 6,
    name: { tr: 'Şehir merkezi slalomu', en: 'Downtown slalom' },
    desc: {
      tr: "Salesforce Tower ve Transamerica Piramidi'nin çevresinden güvenli mesafede slalom.",
      en: 'Slalom around Salesforce Tower and the Transamerica Pyramid — at safe distances.',
    },
    build(env) {
      const cfg = env.config;
      const speed = missionSpeed(cfg);
      const S = findLandmark(env.landmarks, 'salesforce') ?? FALLBACK_POINTS.salesforce;
      const T = findLandmark(env.landmarks, 'transamerica') ?? FALLBACK_POINTS.transamerica;
      const C = findLandmark(env.landmarks, 'coit') ?? FALLBACK_POINTS.coit;
      const r = ringRadius(cfg, 36);
      const sTop = Math.max(326, findLandmark(env.landmarks, 'salesforce')?.height ?? 0);
      const rings = [
        { x: S.x - 200, z: S.z + 1350, y: 260, radius: r },
        { x: S.x + 360, z: S.z - 220, y: 270, radius: r }, // east of Salesforce Tower (≥ 400 m)
        { x: T.x - 420, z: T.z + 170, y: 270, radius: r }, // west of the Pyramid
        { x: T.x + 380, z: T.z - 520, y: 250, radius: r }, // over the Embarcadero
        { x: C.x + 480, z: C.z - 330, y: 210, radius: r }, // past Telegraph Hill / Coit Tower
        { x: C.x + 560, z: C.z - 1300, y: 170, radius: ringRadius(cfg, 42) }, // out over the Bay
      ];
      const spawn = makeSpawn('downtown', S.x + 250, S.z + 3100, Math.max(280, sTop * 0.85), 350, speed);
      makeCourseSafe(env.world, spawn, rings, { margin: 45 });
      orientRings(spawn, rings);
      spawn.heading = headingFromDir(rings[0].x - spawn.x, rings[0].z - spawn.z);
      return { spawn, rings };
    },
  },
  {
    id: 'landing-28l',
    icon: 'landing',
    ringCount: 0,
    name: { tr: "SFO 28L'ye puanlı iniş", en: 'Scored landing, SFO 28L' },
    desc: {
      tr: 'ILS ile yaklaş ve 28L’ye in: süzülüş oranı, merkez hattı, nişan noktası ve hız puanlanır.',
      en: 'Fly the ILS and land on 28L: sink rate, centreline, aiming point and speed are scored.',
    },
    build(env) {
      const cfg = env.config;
      const rwy = env.runway?.('28L', 'SFO') ?? FALLBACK_28L;
      const f = runwayFrame(rwy);
      const vref = cfg?.vSpeeds?.vref ?? 65;
      const speed = (vref + 8) * KT;
      const dist = clamp(speed * 110, 4200, 9500);
      const gs = ((rwy.ils?.glideslopeDeg ?? 3) * Math.PI) / 180;
      const tch = rwy.ils?.tchM ?? 15;
      const elev = rwy.elevation ?? 4;
      const x = rwy.threshold.x - f.ux * dist;
      const z = rwy.threshold.z - f.uz * dist;
      const alt = elev + tch + Math.tan(gs) * dist + (cfg?.gearHeight ?? 1.5);
      const spawn = makeSpawn('landing', x, z, alt, f.course, speed, { flaps: 3, gearDown: true, throttle: 0.45 });
      return { spawn, rings: [], landing: { runway: rwy, key: `${rwy.airport ?? 'SFO'}:${rwy.id}` } };
    },
  },
];

/** SFO 28L fallback (real threshold/end, 11,381 ft × 200 ft) — used only if RUNWAYS is unavailable. */
export const FALLBACK_28L = (() => {
  const t = latLonToLocal(37.6117, -122.3583);
  const e = latLonToLocal(37.6253, -122.3934);
  return Object.freeze({
    airport: 'SFO',
    id: '28L',
    threshold: { x: t.x, z: t.z },
    end: { x: e.x, z: e.z },
    headingTrue: headingFromDir(e.x - t.x, e.z - t.z),
    lengthM: Math.hypot(e.x - t.x, e.z - t.z),
    widthM: 61,
    elevation: 4,
    displacedM: 0,
    ils: { freqMHz: 109.55, ident: 'ISFO', glideslopeDeg: 3, tchM: 16 },
  });
})();

export const getMission = (id) => MISSIONS.find((m) => m.id === id) ?? null;

// --- ring crossing -------------------------------------------------------------------------------

/**
 * Did the segment p0→p1 cross the ring's plane in the travel direction? Returns null if not, else
 * { hit: boolean, radial: number } (radial = distance from the ring centre in the plane).
 */
export function ringCrossing(ring, p0, p1, tolerance = 0) {
  const d = dirFromHeading(ring.heading);
  const s0 = (p0.x - ring.x) * d.x + (p0.z - ring.z) * d.z;
  const s1 = (p1.x - ring.x) * d.x + (p1.z - ring.z) * d.z;
  if (!(s0 < 0 && s1 >= 0)) return null;
  const f = s0 / (s0 - s1);
  const x = p0.x + (p1.x - p0.x) * f;
  const y = p0.y + (p1.y - p0.y) * f;
  const z = p0.z + (p1.z - p0.z) * f;
  const radial = Math.hypot(x - ring.x, y - ring.y, z - ring.z);
  return { hit: radial <= ring.radius + tolerance, radial };
}

// --- scoring -------------------------------------------------------------------------------------

/** Par time (s) for a ring course at the aircraft's mission speed. */
export function parTime(spawn, rings, speed) {
  return Math.round((courseLength({ x: spawn.x, y: spawn.alt, z: spawn.z }, rings) / Math.max(speed, 20)) * 1.15 + 8);
}

/**
 * Ring course score: 700 for the rings + up to 300 time bonus (full at/below par, zero at 2× par),
 * scaled by completeness. Stars: 3 = all rings at par, 2 = ≤ 1 miss within 1.5× par, 1 = finished.
 */
export function scoreRings({ hit, total, time, par }) {
  const frac = total > 0 ? hit / total : 0;
  const timeF = clamp((2 * par - time) / par, 0, 1);
  const score = Math.round(700 * frac + 300 * timeF * frac);
  let stars = 1;
  if (hit === total && time <= par * 1.05) stars = 3;
  else if (hit >= total - 1 && time <= par * 1.5) stars = 2;
  if (hit === 0) stars = 0;
  return { score, stars };
}

/**
 * Landing score (0..1000): four 250-point parts.
 *  rate    — touchdown sink rate (ideal 60–240 fpm)
 *  centre  — distance from the centreline (ideal ≤ 2 m)
 *  aim     — distance from the aiming point (300 m / 1000 ft past the threshold)
 *  speed   — IAS at touchdown vs Vref (ideal ±5 kt)
 * Off the runway or crashed → 0 stars.
 */
export function scoreLanding({ fpm, centrelineM, aimErrorM, iasKt, vrefKt, onRunway = true, crashed = false }) {
  const lin = (v, good, zero) => (v <= good ? 1 : v >= zero ? 0 : 1 - (v - good) / (zero - good));
  const sink = Math.abs(fpm);
  let rate = 0;
  if (sink < 60) rate = 0.9;
  else if (sink <= 240) rate = 1;
  else rate = lin(sink, 240, 720);
  const parts = {
    rate: Math.round(250 * rate),
    centre: Math.round(250 * lin(Math.abs(centrelineM), 2, 24)),
    aim: Math.round(250 * lin(Math.abs(aimErrorM), 60, 650)),
    speed: Math.round(250 * lin(Math.abs(iasKt - vrefKt), 5, 30)),
  };
  if (!onRunway || crashed) return { score: 0, stars: 0, parts };
  const score = parts.rate + parts.centre + parts.aim + parts.speed;
  const stars = score >= 850 ? 3 : score >= 650 ? 2 : 1;
  return { score, stars, parts };
}

/** Touchdown grade for toasts (fpm, positive = sinking). */
export function touchdownGrade(fpm) {
  const s = Math.abs(fpm);
  if (s < 90) return 'butter';
  if (s < 200) return 'smooth';
  if (s < 360) return 'firm';
  if (s < 600) return 'hard';
  return 'veryHard';
}

/** Landing metrics at touchdown from the aircraft position and runway. */
export function landingMetrics(rwy, x, z, { aimPointM = 305 } = {}) {
  const f = runwayFrame(rwy);
  const rx = x - rwy.threshold.x;
  const rz = z - rwy.threshold.z;
  const past = rx * f.ux + rz * f.uz; // metres past the threshold
  const cross = rx * -f.uz + rz * f.ux;
  const halfW = (rwy.widthM ?? 45) / 2;
  const onRunway = past >= -(rwy.displacedM ?? 0) - 5 && past <= f.len && Math.abs(cross) <= halfW + 2;
  return { past, centrelineM: cross, aimErrorM: past - aimPointM, onRunway };
}

export { FT, NM };
