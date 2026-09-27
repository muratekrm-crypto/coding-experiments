// Boats on the Bay: ferries on their real routes (Ferry Building ↔ Sausalito / Larkspur / Oakland–Alameda /
// Tiburon, Pier 41 ↔ Angel Island, Pier 33 ↔ Alcatraz, Richmond), sailboats tacking against the westerly
// around Alcatraz / Crissy Field / Sausalito / South Beach / Berkeley, container ships sailing in through
// the Golden Gate and under the Bay Bridge to the Port of Oakland, and harbour tugs.
//
// Like the aircraft, every boat follows a looping Track; position = f((T + phase) mod period), so the
// whole fleet is deterministic. Ferries dock nose-in, dwell, back out while turning, then sail on.
import { latLonToLocal, KT } from '../core/geo.js';
import { Track, filletPath, filletLoop, wrap180 } from './track.js';
import { hash01, strHash } from './rng.js';
import { DOCKS, FERRY_PATHS, SHIP_ROUTE, TUG_ROUTES } from './routes.generated.js';

const DEG = Math.PI / 180;
const ll = (lat, lon) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, p.z];
};
const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Boat classes: hull length/beam (m) for wakes & obstacles, bob amplitudes. */
export const BOAT_TYPES = {
  ferry: { length: 40, beam: 11, heave: 0.25, roll: 1.2, pitch: 0.7 },
  smallferry: { length: 30, beam: 9, heave: 0.3, roll: 1.6, pitch: 0.9 },
  sailboat: { length: 10, beam: 3.4, heave: 0.3, roll: 2.5, pitch: 1.8 },
  container: { length: 300, beam: 45, heave: 0.08, roll: 0.25, pitch: 0.12 },
  tug: { length: 30, beam: 10, heave: 0.3, roll: 1.8, pitch: 1.2 },
};

// Dock HINTS (approximate lat/lon of each terminal). tools/plan-boat-routes.mjs snaps them to navigable
// water with the bow facing the pier and plans every route on the real water mask → routes.generated.js.
export const DOCK_HINTS = {
  fbB: [37.79685, -122.39205],
  fbC: [37.79745, -122.39215],
  fbE: [37.79505, -122.39185],
  fbF: [37.79435, -122.39165],
  fbG: [37.79365, -122.39145],
  pier41: [37.80995, -122.41255],
  pier33: [37.80745, -122.40405],
  sausalito: [37.85545, -122.47785],
  larkspur: [37.9428, -122.5053],
  jls: [37.7946, -122.2800],
  alameda: [37.7907, -122.2941],
  tiburon: [37.87325, -122.45545],
  angel: [37.8677, -122.4359],
  alcatraz: [37.82655, -122.42215],
  richmond: [37.91165, -122.35685],
};

/** Ferry routes: dock A → via hints → dock B (and back along the same line). */
export const FERRY_ROUTES = [
  { id: 'sausalito', name: 'Sausalito Ferry', type: 'ferry', a: 'fbC', b: 'sausalito', boats: 2, kt: 20, dwell: 150, livery: 0,
    via: [[37.8132, -122.3985], [37.8205, -122.4232], [37.8335, -122.4492]] },
  { id: 'larkspur', name: 'Larkspur Ferry', type: 'ferry', a: 'fbB', b: 'larkspur', boats: 2, kt: 26, dwell: 150, livery: 0,
    via: [[37.8255, -122.3955], [37.8505, -122.4058], [37.8805, -122.4185], [37.9125, -122.4468], [37.9352, -122.4755]] },
  { id: 'oakland', name: 'Oakland & Alameda Ferry', type: 'ferry', a: 'fbF', b: 'jls', boats: 2, kt: 22, dwell: 120, livery: 1,
    via: [[37.8008, -122.3705], [37.8002, -122.3495], [37.7985, -122.3345]] },
  { id: 'alameda', name: 'Alameda Ferry', type: 'ferry', a: 'fbG', b: 'alameda', boats: 1, kt: 20, dwell: 120, livery: 1,
    via: [[37.7998, -122.3700], [37.7990, -122.3490], [37.7975, -122.3340]] },
  { id: 'tiburon', name: 'Tiburon Ferry', type: 'ferry', a: 'pier41', b: 'tiburon', boats: 1, kt: 18, dwell: 150, livery: 2,
    via: [[37.8345, -122.4335]] },
  { id: 'angel', name: 'Angel Island Ferry', type: 'smallferry', a: 'pier41', b: 'angel', boats: 1, kt: 14, dwell: 180, livery: 2,
    via: [[37.8385, -122.4318], [37.8600, -122.4470]] },
  { id: 'alcatraz', name: 'Alcatraz Ferry', type: 'smallferry', a: 'pier33', b: 'alcatraz', boats: 2, kt: 11, dwell: 180, livery: 3,
    via: [] },
  { id: 'richmond', name: 'Richmond Ferry', type: 'ferry', a: 'fbE', b: 'richmond', boats: 1, kt: 24, dwell: 150, livery: 1,
    via: [[37.8045, -122.3830], [37.8605, -122.3705], [37.8905, -122.3685]] },
];

/** Sailing areas: marks (lat/lon), boats per course. */
export const SAIL_COURSES = [
  { id: 'alcatraz', boats: 4, marks: [[37.8185, -122.4225], [37.8262, -122.4385], [37.8352, -122.4262], [37.8285, -122.4085]] },
  { id: 'crissy', boats: 4, marks: [[37.8095, -122.4585], [37.8138, -122.4692], [37.8178, -122.4545], [37.8120, -122.4430]] },
  { id: 'sausalito', boats: 3, marks: [[37.8505, -122.4665], [37.8605, -122.4598], [37.8555, -122.4478], [37.8452, -122.4555]] },
  { id: 'southbeach', boats: 2, marks: [[37.7795, -122.3812], [37.7858, -122.3735], [37.7765, -122.3690]] },
  { id: 'berkeley', boats: 3, marks: [[37.8585, -122.3385], [37.8705, -122.3305], [37.8625, -122.3195], [37.8515, -122.3265]] },
];

/** Container-ship hints: open sea start, Port of Oakland berth, via points in and out. */
export const SHIP_HINT = {
  sea: [37.7560, -122.6450],
  berth: [37.8098, -122.3222],
  viaIn: [[37.8205, -122.4783], [37.8165, -122.4250], [37.8024, -122.3750]],
  viaOut: [[37.7990, -122.3765], [37.8130, -122.4250], [37.8170, -122.4783]],
};

export const TUG_HINTS = [
  { id: 'tug-bay', kt: 9, livery: 0, pts: [[37.7975, -122.3855], [37.8040, -122.3560], [37.8045, -122.3380], [37.7985, -122.3420], [37.7925, -122.3700]] },
  { id: 'tug-south', kt: 8, livery: 1, pts: [[37.7735, -122.3835], [37.7815, -122.3710], [37.7905, -122.3760], [37.7840, -122.3850]] },
];

const CHANNELS = ['heel', 'sail', 'fade'];

// --- track builders ----------------------------------------------------------------------------------

/** Accelerate from 0 at s0, cruise, decelerate to 0 at s1 (optionally crawling the last `slowNear1` m). */
function speedRamp(s, s0, s1, cruise, accel, decel, slowNear1 = 0, slowV = 3) {
  let v = Math.min(cruise, Math.sqrt(2 * accel * Math.max(0, s - s0)));
  v = Math.min(v, Math.sqrt(2 * decel * Math.max(0, s1 - s)));
  if (slowNear1 > 0 && s1 - s < slowNear1) v = Math.min(v, slowV * Math.sqrt(Math.max(0, (s1 - s) / slowNear1)) + 0.02);
  return v;
}

/**
 * Appends a path to parallel arrays; `rev` marks the appended segments as reversing.
 * The first point of `path` must equal the current last point (it is skipped).
 */
function appendPath(acc, path, rev, skipFirst = true) {
  for (let i = skipFirst ? 1 : 0; i < path.x.length; i++) {
    acc.x.push(path.x[i]);
    acc.z.push(path.z[i]);
    acc.rev.push(rev);
    acc.stop.push(0);
  }
}

/**
 * Ferry shuttle A → B → A. Docked nose-in at each end, backs out on an arc, then sails the route.
 * @returns {Track} with `meta.period` = duration
 */
/** [lat, lon, bow heading] of a dock: planned (routes.generated.js) or the raw hint. */
function dockOf(id) {
  const g = DOCKS[id];
  if (g) return g;
  const h = DOCK_HINTS[id];
  return [h[0], h[1], 270];
}

export function buildFerryTrack(route) {
  const planned = FERRY_PATHS[route.id];
  const A = planned?.a ?? dockOf(route.a);
  const B = planned?.b ?? dockOf(route.b);
  const via = (planned?.via ?? route.via).map(([la, lo]) => ll(la, lo));
  const cruise = route.kt * KT;
  const acc = { x: [], z: [], rev: [], stop: [] };
  const [ax, az] = ll(A[0], A[1]);
  acc.x.push(ax);
  acc.z.push(az);
  acc.rev.push(1);
  acc.stop.push(1);
  const legs = [
    [A, via, B],
    [B, via.slice().reverse(), A],
  ];
  for (const [from, pts, to] of legs) {
    const [fx, fz] = ll(from[0], from[1]);
    const [tx, tz] = ll(to[0], to[1]);
    // --- back out of the slip on a 90° arc, towards the side of the first waypoint
    const h = from[2] * DEG;
    const ux = Math.sin(h);
    const uz = -Math.cos(h);
    const nx = -uz;
    const nz = ux;
    const first = pts[0] ?? [tx, tz];
    const sigma = (first[0] - fx) * nx + (first[1] - fz) * nz > 0 ? -1 : 1;
    // straight back `back` m (clear of the slip), then a 90° arc of radius r ending at the cusp
    const back = 110;
    const r = 38;
    const corner = [fx - ux * (back + r), fz - uz * (back + r)];
    const cusp = [corner[0] + sigma * nx * r, corner[1] + sigma * nz * r];
    const revPath = filletPath([[fx, fz], corner, cusp], [0, r, 0], 8);
    appendPath(acc, revPath, 1);
    acc.stop[acc.stop.length - 1] = 1; // cusp: momentarily stopped
    // --- forward: from the cusp (bow pointing −sigma·n) along the route into the next slip
    const bowX = -sigma * nx;
    const bowZ = -sigma * nz;
    const th = to[2] * DEG;
    const tux = Math.sin(th);
    const tuz = -Math.cos(th);
    // planned paths already end on the approach line ~170 m off the next slip
    const approach = planned ? [] : [[tx - tux * 160, tz - tuz * 160]];
    const fwdPts = [cusp, [cusp[0] + bowX * 70, cusp[1] + bowZ * 70], ...pts, ...approach, [tx, tz]];
    const radii = fwdPts.map((_, i) => (i === 1 ? 60 : i === fwdPts.length - 2 ? 80 : planned ? 150 : 260));
    const fwd = filletPath(fwdPts, radii, 15);
    appendPath(acc, fwd, 0);
    acc.stop[acc.stop.length - 1] = 1; // docked at `to`
  }
  const tr = Track.fromPath({ x: acc.x, z: acc.z }, CHANNELS);
  tr.rev = new Uint8Array(tr.n);
  for (let i = 0; i < tr.n; i++) tr.rev[i] = acc.rev[i + 1] ?? 0; // segment i uses the flag of point i+1
  // speed: 0 at every stop; accelerate/decelerate between stops; reversing is slow
  const stops = [];
  for (let i = 0; i < tr.n; i++) if (acc.stop[i]) stops.push(i);
  for (let k = 0; k < stops.length - 1; k++) {
    const i0 = stops[k];
    const i1 = stops[k + 1];
    const s0 = tr.s[i0];
    const s1 = tr.s[i1];
    const reversing = tr.rev[i0] === 1;
    for (let i = i0; i <= i1; i++) {
      const s = tr.s[i];
      tr.v[i] = reversing ? speedRamp(s, s0, s1, 1.8, 0.25, 0.3) : speedRamp(s, s0, s1, cruise, 0.22, 0.16, 140, 2.2);
    }
    tr.v[i0] = 0;
    tr.v[i1] = 0;
  }
  // dwell at the two docks (the start / end sample is dock A, the middle docked stop is B)
  const dockB = stops[2];
  tr.hold[0] = route.dwell / 2;
  tr.hold[tr.n - 1] = route.dwell / 2;
  tr.hold[dockB] = route.dwell;
  tr.fill('fade', () => 1);
  tr.finalize();
  tr.meta = { kind: 'ferry', period: tr.duration, cruise };
  return tr;
}

/** Sailboat course: closed loop through marks, beating upwind in tacks and gybing downwind. */
export function buildSailTrack(course, windFrom = 280, seed = 1) {
  const marks = course.marks.map(([la, lo]) => ll(la, lo));
  const pts = [];
  const tackDir = (hdg) => [Math.sin(hdg * DEG), -Math.cos(hdg * DEG)];
  const n = marks.length;
  for (let m = 0; m < n; m++) {
    const [px, pz] = marks[m];
    const [qx, qz] = marks[(m + 1) % n];
    pts.push([px, pz]);
    const dx = qx - px;
    const dz = qz - pz;
    const bearing = (Math.atan2(dx, -dz) / DEG + 360) % 360;
    const off = Math.abs(wrap180(bearing - windFrom));
    let h1 = null;
    let h2 = null;
    if (off < 50) {
      h1 = windFrom + 44;
      h2 = windFrom - 44;
    } else if (off > 150) {
      h1 = windFrom + 180 + 32;
      h2 = windFrom + 180 - 32;
    }
    if (h1 === null) continue;
    // decompose the leg into the two board directions: d = a·t1 + b·t2
    const [t1x, t1z] = tackDir(h1);
    const [t2x, t2z] = tackDir(h2);
    const det = t1x * t2z - t1z * t2x;
    const a = (dx * t2z - dz * t2x) / det;
    const b = (t1x * dz - t1z * dx) / det;
    const boards = 2 + (hash01(seed, strHash(course.id), m) < 0.5 ? 1 : 0);
    let cx = px;
    let cz = pz;
    for (let k = 0; k < boards; k++) {
      cx += (t1x * a) / boards;
      cz += (t1z * a) / boards;
      pts.push([cx, cz]);
      if (k < boards - 1) {
        cx += (t2x * b) / boards;
        cz += (t2z * b) / boards;
        pts.push([cx, cz]);
      }
    }
  }
  const tr = Track.fromPath(filletLoop(pts, 14, 6), CHANNELS);
  // polar: speed, heel and boom by angle off the wind
  const hdgs = new Float64Array(tr.n);
  for (let i = 0; i < tr.n; i++) {
    const j = Math.min(tr.n - 1, i + 1);
    const k = j === i ? i - 1 : i;
    hdgs[i] = (Math.atan2(tr.x[j] - tr.x[k], -(tr.z[j] - tr.z[k])) / DEG + 360) % 360;
  }
  for (let i = 0; i < tr.n; i++) {
    const rel = wrap180(windFrom - hdgs[i]); // + = wind from starboard
    const off = Math.abs(rel);
    const side = rel >= 0 ? 1 : -1;
    const v = off < 30 ? 2.2 : off < 45 ? 2.2 + ((off - 30) / 15) * 3.3 : off < 95 ? 5.5 + ((off - 45) / 50) * 1.6 : 7.1 - ((off - 95) / 85) * 1.8;
    tr.v[i] = Math.max(2.2, v) * KT;
    const heelMag = off < 30 ? (off / 30) * 16 : off < 60 ? 18 : off < 110 ? 18 - ((off - 60) / 50) * 8 : 10 - ((off - 110) / 70) * 7;
    tr.ch.heel[i] = -side * heelMag; // heel to leeward (+roll = starboard down)
    const boom = off < 45 ? 6 + (off / 45) * 6 : off < 180 ? 12 + ((off - 45) / 135) * 68 : 80;
    tr.ch.sail[i] = -side * boom; // boom out to leeward (+ = starboard)
    tr.ch.fade[i] = 1;
  }
  tr.finalize();
  tr.meta = { kind: 'sail', period: tr.duration };
  return tr;
}

/**
 * Container ship: inbound from the sea through the Golden Gate and under the Bay Bridge, berth at the
 * Port of Oakland (dwell), back out to the turning spot, tug-assisted U-turn, outbound, U-turn at sea.
 */
export function buildShipTrack() {
  const acc = { x: [], z: [], rev: [], stop: [] };
  const planned = SHIP_ROUTE.inbound && SHIP_ROUTE.outbound && SHIP_ROUTE.berth;
  const inPts = (planned ? SHIP_ROUTE.inbound : [SHIP_HINT.sea, ...SHIP_HINT.viaIn]).map(([a, b]) => ll(a, b));
  const outPts = (planned ? SHIP_ROUTE.outbound : [...SHIP_HINT.viaOut, SHIP_HINT.sea]).map(([a, b]) => ll(a, b));
  const berth = ll(...(planned ? SHIP_ROUTE.berth : SHIP_HINT.berth));
  const turnPt = inPts[planned ? SHIP_ROUTE.turnIndex ?? inPts.length - 1 : inPts.length - 1];
  const inbound = filletPath([...inPts, berth], inPts.map(() => 250).concat([0]), 40);
  appendPath(acc, inbound, 0, false);
  acc.stop[0] = 0;
  acc.stop[acc.stop.length - 1] = 1; // berthed
  // back out along the inbound line to the turning spot (reverse)
  const nIn = inbound.x.length;
  let backTo = 1;
  let bestD = Infinity;
  for (let i = 1; i < nIn - 1; i++) {
    const d = Math.hypot(inbound.x[i] - turnPt[0], inbound.z[i] - turnPt[1]);
    if (d < bestD) {
      bestD = d;
      backTo = i;
    }
  }
  const backPath = { x: [], z: [] };
  for (let i = nIn - 1; i >= backTo; i--) {
    backPath.x.push(inbound.x[i]);
    backPath.z.push(inbound.z[i]);
  }
  appendPath(acc, backPath, 1);
  acc.stop[acc.stop.length - 1] = 1;
  // tug-assisted U-turn (radius ~R) on the side the planner found room, then the outbound lane
  const cx = backPath.x[backPath.x.length - 1];
  const cz = backPath.z[backPath.z.length - 1];
  let bx = inbound.x[backTo + 1] - inbound.x[backTo];
  let bz = inbound.z[backTo + 1] - inbound.z[backTo];
  const bl = Math.hypot(bx, bz);
  bx /= bl;
  bz /= bl;
  const side = planned ? SHIP_ROUTE.turnSide ?? 1 : 1;
  const R = planned ? SHIP_ROUTE.turnRadius ?? 180 : 300;
  const mx = -bz * side;
  const mz = bx * side;
  const u1 = [cx + bx * R, cz + bz * R];
  const u2 = [u1[0] + mx * 2 * R, u1[1] + mz * 2 * R];
  const u3 = [u2[0] - bx * (R + 250), u2[1] - bz * (R + 250)];
  const outStart = planned ? outPts.slice(1) : outPts;
  const out = filletPath([[cx, cz], u1, u2, u3, ...outStart], [0, R, R * 0.999, 250, ...outStart.map(() => 250)], 40);
  appendPath(acc, out, 0);
  // U-turn at sea back to the start of the inbound track (far off the map)
  const s0 = [acc.x[0], acc.z[0]];
  const last = [acc.x[acc.x.length - 1], acc.z[acc.z.length - 1]];
  const sea = filletPath([last, [last[0] - 5500, last[1] + 2500], [s0[0] - 5500, s0[1] + 2500], [s0[0] - 2500, s0[1] + 1200], s0], 1500, 60);
  appendPath(acc, sea, 0);
  const tr = Track.fromPath({ x: acc.x, z: acc.z }, CHANNELS);
  tr.rev = new Uint8Array(tr.n);
  for (let i = 0; i < tr.n; i++) tr.rev[i] = acc.rev[i + 1] ?? 0;
  const stops = [0];
  for (let i = 1; i < tr.n; i++) if (acc.stop[i]) stops.push(i);
  stops.push(tr.n - 1);
  const cruise = 11 * KT;
  for (let k = 0; k < stops.length - 1; k++) {
    const i0 = stops[k];
    const i1 = stops[k + 1];
    const s0v = tr.s[i0];
    const s1v = tr.s[i1];
    const reversing = tr.rev[i0] === 1;
    const startsStopped = k > 0;
    const endsStopped = k < stops.length - 2;
    for (let i = i0; i <= i1; i++) {
      const s = tr.s[i];
      let v = reversing ? 1.6 : cruise;
      if (startsStopped) v = Math.min(v, 0.05 + Math.sqrt(2 * 0.02 * (s - s0v)));
      if (endsStopped) v = Math.min(v, 0.05 + Math.sqrt(2 * 0.015 * (s1v - s)));
      // slow, tug-assisted turn right after backing out
      if (k === 2 && s - s0v < Math.PI * R + 2 * R) v = Math.min(v, 2.2);
      tr.v[i] = v;
    }
  }
  tr.v[stops[1]] = 0;
  tr.v[stops[2]] = 0;
  tr.hold[stops[1]] = 900;
  tr.hold[stops[2]] = 20;
  tr.fill('fade', () => 1);
  tr.finalize();
  tr.meta = { kind: 'ship', period: tr.duration };
  return tr;
}

function buildLoop(ptsLatLon, kt, radius) {
  const tr = Track.fromPath(filletLoop(ptsLatLon.map(([a, b]) => ll(a, b)), radius, 12), CHANNELS);
  tr.fill('v', () => kt * KT);
  tr.fill('fade', () => 1);
  tr.finalize();
  tr.meta = { kind: 'loop', period: tr.duration };
  return tr;
}

// --- fleet ---------------------------------------------------------------------------------------------

function makeBoat() {
  return {
    id: 0, type: 'ferry', name: '', x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0,
    sail: 0, fade: 1, livery: 0, length: 40, beam: 10, cruise: 1, track: null, phase: 0, seed: 0,
  };
}

/**
 * Creates the boat fleet.
 * @param {{seed?: number, windFrom?: number}} [opts]
 */
export function createBoatTraffic({ seed = 1, windFrom = 280 } = {}) {
  const members = []; // { track, phase, type, name, livery, seed }
  for (const r of FERRY_ROUTES) {
    const tr = buildFerryTrack(r);
    for (let b = 0; b < r.boats; b++) {
      const phase = (tr.duration * b) / r.boats + hash01(seed, strHash(r.id), b) * 90;
      members.push({ track: tr, phase, type: r.type, name: r.name, livery: r.livery, seed: strHash(r.id) + b, cruise: r.kt * KT });
    }
  }
  const sailTracks = [];
  const buildSails = (wind) => {
    sailTracks.length = 0;
    for (const c of SAIL_COURSES) sailTracks.push(buildSailTrack(c, wind, seed));
  };
  buildSails(windFrom);
  SAIL_COURSES.forEach((c, ci) => {
    for (let b = 0; b < c.boats; b++) {
      members.push({ sail: ci, track: sailTracks[ci], phase: 0, phaseFrac: (b + hash01(seed, ci, b) * 0.6) / c.boats, type: 'sailboat', name: 'Sailboat', livery: (ci + b) % 6, seed: 1000 + ci * 10 + b, cruise: 6 * KT });
    }
  });
  const ship = buildShipTrack();
  for (let b = 0; b < 2; b++) {
    members.push({ track: ship, phase: ship.duration * (b === 0 ? 0.08 : 0.58), type: 'container', name: 'Container ship', livery: b, seed: 2000 + b, cruise: 11 * KT });
  }
  for (const t of TUG_HINTS) {
    const tr = buildLoop(TUG_ROUTES[t.id] ?? t.pts, t.kt, TUG_ROUTES[t.id] ? 90 : 120);
    members.push({ track: tr, phase: hash01(seed, strHash(t.id)) * tr.duration, type: 'tug', name: 'Tug', livery: t.livery, seed: strHash(t.id), cruise: t.kt * KT });
  }
  for (const m of members) if (m.phaseFrac !== undefined) m.phase = m.phaseFrac * m.track.duration;

  const pool = members.map(() => makeBoat());
  const smp = {};

  const api = {
    boats: pool,
    count: 0,
    members,
    /** Rebuilds the sailing courses for a new wind direction (sailboats jump to their new course). */
    setWind(from) {
      buildSails(from);
      for (const m of members) if (m.sail !== undefined) m.track = sailTracks[m.sail];
      for (const m of members) if (m.phaseFrac !== undefined) m.phase = m.phaseFrac * m.track.duration;
    },
    /** Position of member i at absolute time T (for wakes: past positions). Writes x, z, heading, speed. */
    sampleMember(i, T, out) {
      const m = members[i];
      const d = m.track.duration;
      let tau = (T + m.phase) % d;
      if (tau < 0) tau += d;
      return m.track.sample(tau, out);
    },
    update(T) {
      let n = 0;
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        api.sampleMember(i, T, smp);
        const b = pool[n++];
        const bt = BOAT_TYPES[m.type];
        const w = m.seed * 0.618;
        b.id = 500000 + i;
        b.type = m.type;
        b.name = m.name;
        b.livery = m.livery;
        b.length = bt.length;
        b.beam = bt.beam;
        b.cruise = m.cruise;
        b.track = m.track;
        b.phase = m.phase;
        b.seed = m.seed;
        b.x = smp.x;
        b.z = smp.z;
        b.heading = smp.heading;
        b.speed = smp.speed;
        b.sail = smp.sail;
        b.fade = smp.fade;
        // waves: deterministic bob (heave / pitch / roll), plus the sailboat's heel
        const sp = Math.min(1, smp.speed / Math.max(1, m.cruise));
        b.y = bt.heave * Math.sin(T * 1.13 + w * 7.1) + bt.heave * 0.5 * Math.sin(T * 1.91 + w * 3.3);
        b.pitch = bt.pitch * Math.sin(T * 0.93 + w * 5.3) + (m.type === 'container' ? 0 : 1.2 * sp * smooth01(sp));
        b.roll = bt.roll * Math.sin(T * 0.71 + w * 2.9) + smp.heel;
        b.y += m.type === 'container' ? 0 : 0.15 * sp; // planing rise for fast boats
      }
      api.count = n;
      return n;
    },
  };
  return api;
}
