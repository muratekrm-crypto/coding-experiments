// Airfield assembly (pure JS, no THREE — unit-tested in Node): everything the renderer, the physics
// providers and other systems need about SFO and OAK, derived from the generated data modules and
// RUNWAYS: pavement surfaces, parked stands, windsocks, the control tower, ALS piers, light layout
// and the obstacle set.
import { SFO } from './data/sfo.js';
import { OAK } from './data/oak.js';
import { RUNWAYS } from './runways.js';
import { createAirportSurface } from './surfaces.js';
import { buildStands, airlinerBoxes } from './stands.js';
import { createObstacleSet } from './obstacles.js';
import { buildLightLayout, approachLightLayout, APPROACH_LIGHTS, pierLength, rwPoint, runwayPairs } from './layout.js';
import { itbHallRect, itbRoofShape, itbRoofCells, towerCylinders, ITB_ARM_ROOF } from './shapes.js';

/** Generated airfield data modules by airport id. */
export const AIRPORT_DATA = Object.freeze({ SFO, OAK });

/** Stand left empty for the `sfo-gate` spawn (the player has just pushed back from it). */
export const SPAWN_GATE = Object.freeze({ SFO: SFO.spawnGate?.ref ?? null });

/** Modelled heights (m above the pavement) of the buildings the airport renders itself. */
export const TERMINAL_STYLE = Object.freeze({
  itb: { wall: 19, label: 'SFO International Terminal' },
  'itb-a': { wall: 17, label: 'SFO International Terminal, Boarding Area A' },
  'itb-g': { wall: 17, label: 'SFO International Terminal, Boarding Area G' },
  t1: { wall: 16, label: 'SFO Harvey Milk Terminal 1' },
  t2: { wall: 17, label: 'SFO Terminal 2' },
  t3: { wall: 16, label: 'SFO Terminal 3' },
});

/** SFO air traffic control tower (2016): cab floor / roof heights above the pavement (FAA: 221 ft). */
export const TOWER = Object.freeze({ radius: 7.5, cabFloor: 57.5, cabTop: 63.6, roofTop: 67.4, eye: 59.2 });

/** Rooftop plant boxes on the flat terminal roofs rise up to this much above the wall top (m). */
export const ROOF_PLANT = 2.0;

/**
 * Jet bridge dimensions (m) shared by the renderer (structures.js) and the obstacle set: rotunda
 * radius / floor height at the facade, tunnel half size, cab half length (along the tunnel) / half
 * width / half height and its centre offset back from the door point.
 */
export const JET_BRIDGE = Object.freeze({ rotunda: 2.3, terminalFloor: 5.0, tunnelHalf: 1.45, cabHalfLen: 1.7, cabHalfWidth: 1.9, cabHalfHeight: 1.55, cabBack: 0.4 });

/** Apron flood-light mast head (lamp frame) half size (m) and orientation (structures.js). */
export const MAST_HEAD = Object.freeze({ half: 1.3, halfHeight: 0.35, dx: 1, dz: 0.2 });

const runwaysOf = (id) => RUNWAYS.filter((r) => r.airport === id);

/** Pier deck height (m MSL) of the approach-light piers in the Bay and their light-stand height. */
export const PIER = Object.freeze({ deck: 3.2, halfWidth: 1.1, stand: 1.4 });

/**
 * Approach-light piers: Overture pier centrelines extended (if needed) so every ALS station beyond
 * the pavement stands on structure. Returns segments + per-station cross arms.
 */
export function buildPiers(id, data, runways) {
  const out = { segments: [], arms: [] };
  for (const rw of runways) {
    const kind = APPROACH_LIGHTS[id]?.[rw.id];
    if (!kind) continue;
    const layout = approachLightLayout(kind);
    const pads = padsBefore(data, rw);
    const paved = rw.displacedM + pads;
    const pier = pierLength(rw, data.piers);
    const far = Math.max(pier, layout.lengthM + 6);
    if (far <= paved + 1) continue;
    // centre deck from the end of the pavement to the farthest station / real pier end
    const a = rwPoint(rw, -paved + 2);
    const b = rwPoint(rw, -far);
    out.segments.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, runway: rw.id, hw: PIER.halfWidth });
    // cross arms under stations wider than the deck
    const seen = new Set();
    for (const s of layout.stations) {
      const dist = -s.along;
      if (dist <= paved) continue;
      const w = Math.max(...s.lat.map(Math.abs));
      const key = Math.round(dist);
      if (w < PIER.halfWidth + 0.5 || seen.has(key)) continue;
      seen.add(key);
      const p = rwPoint(rw, s.along);
      out.arms.push({ x: p.x, z: p.z, dx: -rw.dir.z, dz: rw.dir.x, hl: w + 0.8, runway: rw.id });
    }
  }
  return out;
}

/** Blast-pad length (m) before the physical start of a runway end. */
export function padsBefore(data, rw) {
  const s = data.stopways ?? {};
  if (s[`${rw.id}/${rw.opposite}`]) return s[`${rw.id}/${rw.opposite}`][0];
  if (s[`${rw.opposite}/${rw.id}`]) return s[`${rw.opposite}/${rw.id}`][1];
  return 0;
}

/**
 * Windsocks: one beside each runway end's touchdown zone, on the left, clear of any pavement.
 * @param {ReturnType<typeof createAirportSurface>} surface
 */
export function placeWindsocks(runways, surface) {
  const out = [];
  const wanted = new Set(['SFO 28R', 'SFO 28L', 'SFO 10L', 'SFO 01R', 'SFO 19L', 'SFO 19R', 'OAK 30', 'OAK 12', 'OAK 28R', 'OAK 10R']);
  const clear = (x, z) => {
    for (let a = 0; a < 6.3; a += 0.785) if (surface.sample(x + Math.cos(a) * 9, z + Math.sin(a) * 9)) return false;
    return !surface.sample(x, z);
  };
  for (const rw of runways) {
    if (!wanted.has(`${rw.airport} ${rw.id}`)) continue;
    let placed = null;
    for (const along of [260, 330, 190, 420]) {
      for (let off = 50; off <= 140 && !placed; off += 10) {
        for (const side of [-1, 1]) {
          const p = rwPoint(rw, along, side * (rw.widthM / 2 + off));
          if (clear(p.x, p.z)) {
            placed = { x: p.x, z: p.z, y: rw.elevation, runway: rw.id, airport: rw.airport };
            break;
          }
        }
      }
      if (placed) break;
    }
    if (placed) out.push(placed);
  }
  return out;
}

/**
 * Builds one airfield's derived model.
 * @param {'SFO'|'OAK'} id
 */
export function buildAirfield(id) {
  const data = AIRPORT_DATA[id];
  const runways = runwaysOf(id);
  const surface = createAirportSurface(data, runways);
  const stands = buildStands(data, { spawnGate: SPAWN_GATE[id] ?? null });
  const windsocks = placeWindsocks(runways, surface);
  const piers = buildPiers(id, data, runways);
  const tower = id === 'SFO' && data.tower ? { x: data.tower.x, z: data.tower.z, y: data.elevation, ...TOWER, roofTop: Math.max(TOWER.roofTop, data.tower.h) } : null;
  const beacon = id === 'SFO' && tower
    ? { x: tower.x, y: data.elevation + tower.roofTop + 2.2, z: tower.z }
    : data.tower ? { x: data.tower.x, y: data.elevation + (data.tower.h || 40) + 3, z: data.tower.z } : null;
  return { id, data, elevation: data.elevation, runways, surface, stands, windsocks, piers, tower, beacon };
}

/** Light layout of every airfield (one packed list). */
export function buildAllLights(fields) {
  const airports = {};
  for (const f of fields) airports[f.id] = f.data;
  const runways = fields.flatMap((f) => f.runways);
  const beacons = fields.map((f) => f.beacon).filter(Boolean);
  const obstacleLights = [];
  for (const f of fields) {
    if (f.tower) {
      obstacleLights.push({ x: f.tower.x + 3, y: f.elevation + f.tower.roofTop + 4.5, z: f.tower.z, flash: true, phase: 0.1 });
      obstacleLights.push({ x: f.tower.x - 3, y: f.elevation + f.tower.roofTop + 3.5, z: f.tower.z, flash: true, phase: 0.6 });
    }
  }
  return buildLightLayout({ runways, airports, beacons, obstacleLights });
}

/**
 * Collision volumes of one jet bridge (structures.js renders it from the same JET_BRIDGE numbers):
 * the rotunda at the facade as a cylinder, the sloping tunnel as three segments whose tops follow
 * the slope, and the cab at the door. Heights in metres above the pavement.
 * @param {{ax:number, az:number, bx:number, bz:number, floor:number}} br stand.bridge
 * @returns {({x,z,r,y0,y1}|{ax,az,bx,bz,hw,y0,y1})[]}
 */
export function jetBridgeVolumes(br) {
  const J = JET_BRIDGE;
  const out = [{ x: br.ax, z: br.az, r: J.rotunda + 0.25, y0: 0, y1: J.terminalFloor + 3.1 + 0.25 }];
  const dx = br.bx - br.ax;
  const dz = br.bz - br.az;
  const len = Math.hypot(dx, dz);
  if (len < 3) return out;
  const ux = dx / len;
  const uz = dz / len;
  // tunnel: from the rotunda to the cab, its floor sloping from the terminal floor to the door sill
  const s0 = J.rotunda * 0.8;
  const s1 = len - 1.6;
  const top = (s) => J.terminalFloor + (br.floor - J.terminalFloor) * ((s - s0) / Math.max(s1 - s0, 1e-6)) + 2 * J.tunnelHalf;
  const parts = 3;
  for (let k = 0; k < parts; k++) {
    const a = s0 + ((s1 - s0) * k) / parts - 0.4;
    const b = s0 + ((s1 - s0) * (k + 1)) / parts + 0.4;
    out.push({ ax: br.ax + ux * a, az: br.az + uz * a, bx: br.ax + ux * b, bz: br.az + uz * b, hw: J.tunnelHalf + 0.2, y0: 0.5, y1: Math.max(top(a), top(b)) + 0.25 });
  }
  // cab: centred cabBack before the door point, wider than the tunnel
  const c0 = len - J.cabBack - J.cabHalfLen - 0.15;
  const c1 = len - J.cabBack + J.cabHalfLen + 0.15;
  out.push({ ax: br.ax + ux * c0, az: br.az + uz * c0, bx: br.ax + ux * c1, bz: br.az + uz * c1, hw: J.cabHalfWidth + 0.15, y0: 0.5, y1: br.floor + 1.5 + J.cabHalfHeight + 0.2 });
  return out;
}

/**
 * Obstacles of one airfield for ctx.world.addObstacle(): terminals, the tower, parked airliners,
 * jet bridges, light masts, windsocks and the approach-light piers.
 */
export function buildAirfieldObstacles(field) {
  const set = createObstacleSet(`${field.id} airport`);
  const e = field.elevation;
  for (const t of field.data.terminals ?? []) {
    const style = TERMINAL_STYLE[t.role];
    const hit = { name: 'airport-terminal', label: style?.label ?? t.name };
    if (t.role === 'itb') {
      // the footprint up to the connector-arm roofs, plus the wing roof (overhangs and gull-wing
      // ends included) as a grid of boxes derived from the very shape structures.js renders
      for (const poly of t.poly) set.addPolygon(poly[0], e - 1, e + ITB_ARM_ROOF + 1, hit);
      for (const c of itbRoofCells(itbRoofShape(itbHallRect(t), e), e)) set.addBox(c.cx, c.cz, c.dx, c.dz, c.hl, c.hw, c.y0, c.y1, hit);
      continue;
    }
    // flat roof + the rooftop plant standing on it
    const top = e + (style?.wall ?? t.h ?? 18) + ROOF_PLANT + 0.2;
    for (const poly of t.poly) set.addPolygon(poly[0], e - 1, top, hit);
    for (const p of t.parts ?? []) {
      if (p.poly && e + p.h > top) set.addPolygon(p.poly[0], e - 1, e + p.h + 0.2, hit);
    }
  }
  if (field.tower) {
    // stacked cylinders following the rendered profile (podium, shaft, cab, roof overhang, antennas)
    const t = field.tower;
    const towerHit = { name: 'airport-tower', label: 'SFO control tower' };
    for (const c of towerCylinders(t)) set.addCylinder(t.x, t.z, c.r, e + c.y0, e + c.y1, towerHit);
  }
  const parkedHit = { name: 'parked-aircraft', label: 'Parked airliner' };
  const bridgeHit = { name: 'jet-bridge', label: 'Jet bridge' };
  for (const s of field.stands) {
    if (s.parked) for (const b of airlinerBoxes(s)) set.addBox(b.cx, b.cz, b.dx, b.dz, b.hl, b.hw, e + b.y0, e + b.y1, parkedHit);
    for (const c of jetBridgeVolumes(s.bridge)) {
      if (c.r) set.addCylinder(c.x, c.z, c.r, e + c.y0, e + c.y1, bridgeHit);
      else set.addSegment(c.ax, c.az, c.bx, c.bz, c.hw, e + c.y0, e + c.y1, bridgeHit);
    }
  }
  const mastHit = { name: 'light-mast', label: 'Apron light mast' };
  for (const m of field.data.masts ?? []) {
    set.addCylinder(m.x, m.z, 0.6, e - 1, e + m.h + 1, mastHit);
    // the flood mast's lamp frame is much wider than the pole
    if (m.kind === 'flood') set.addBox(m.x, m.z, MAST_HEAD.dx, MAST_HEAD.dz, MAST_HEAD.half + 0.15, MAST_HEAD.half + 0.15, e + m.h - 0.1 - MAST_HEAD.halfHeight - 0.15, e + m.h - 0.1 + MAST_HEAD.halfHeight + 0.15, mastHit);
  }
  const sockHit = { name: 'windsock', label: 'Windsock' };
  for (const w of field.windsocks) set.addCylinder(w.x, w.z, 0.4, e - 1, e + 6.5, sockHit);
  const pierHit = { name: 'als-pier', label: 'Approach light pier' };
  for (const s of field.piers.segments) set.addSegment(s.ax, s.az, s.bx, s.bz, s.hw + 0.4, -3, PIER.deck + PIER.stand + 0.6, pierHit);
  for (const a of field.piers.arms) set.addBox(a.x, a.z, a.dx, a.dz, a.hl, 0.6, -3, PIER.deck + PIER.stand + 0.6, pierHit);
  return set.build();
}

/** Every physical runway of the airfields (for renderers): [{ a, b, key }]. */
export function physicalRunways(fields) {
  return runwayPairs(fields.flatMap((f) => f.runways));
}
