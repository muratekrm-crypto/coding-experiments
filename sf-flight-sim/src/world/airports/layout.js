// Airport layout: decodes the baked geometry and derives everything the renderers, the surface
// sampler and the obstacle tests need (runway rectangles + frames, pavement polygons, marking lines,
// holding positions, stands…). Pure JS (no three.js) so it can be unit-tested.
import { AIRPORT_DATA } from './airport-data.js';
import { AIRPORT_GEOMETRY } from './airport-geometry.js';
import { RUNWAYS } from './runways.js';
import { decodeCoords, decodePolygons } from './decode.js';

/** Runway priority at intersections: the primary runway's pavement/markings win. */
const PRIMARY = { SFO: ['10L/28R', '10R/28L', '1R/19L', '1L/19R'], OAK: ['12/30', '10R/28L', '10L/28R', '15/33'] };

/**
 * @typedef {{
 *   index: number, id: string, airport: string, a: object, b: object,   // a/b = RUNWAYS entries (ends)
 *   sx: number, sz: number,        // pavement start of end A (u = 0)
 *   dx: number, dz: number,        // unit direction A -> B
 *   rx: number, rz: number,        // unit "right" of A's landing direction
 *   length: number, width: number, padA: number, padB: number, priority: number,
 *   cx: number, cz: number,        // pavement centre
 * }} RunwayRect
 */

const cache = new Map();

/** Layout of one airport ('SFO' | 'OAK'), memoised. */
export function getLayout(code) {
  if (cache.has(code)) return cache.get(code);
  const core = AIRPORT_DATA[code];
  const geom = AIRPORT_GEOMETRY[code];
  const center = geom.center;
  const elevation = core.pavement;

  const runways = core.runways.map((rw) => {
    const [ea, eb] = rw.ends;
    const a = RUNWAYS.find((r) => r.airport === code && r.id === ea.id);
    const b = RUNWAYS.find((r) => r.airport === code && r.id === eb.id);
    const dx = a.dir.x;
    const dz = a.dir.z;
    return {
      id: rw.id,
      airport: code,
      a,
      b,
      sx: a.start.x,
      sz: a.start.z,
      dx,
      dz,
      rx: -dz,
      rz: dx,
      length: rw.lengthM,
      width: rw.widthM,
      padA: ea.blastPadM,
      padB: eb.blastPadM,
      priority: PRIMARY[code].indexOf(rw.id),
      cx: a.start.x + (dx * rw.lengthM) / 2,
      cz: a.start.z + (dz * rw.lengthM) / 2,
    };
  });
  runways.sort((p, q) => p.priority - q.priority);
  runways.forEach((r, i) => (r.index = i));

  const layout = {
    code,
    elevation,
    center,
    runways,
    taxiways: decodePolygons(geom.taxiways, center),
    aprons: decodePolygons(geom.aprons, center),
    centerlines: geom.centerlines.map((c) => ({ ref: c.ref, lane: c.lane, pts: decodeCoords(c.pts, center) })),
    edges: geom.edges.map((e) => decodeCoords(e, center)),
    apronEdges: geom.apronEdges.map((e) => decodeCoords(e, center)),
    leadins: (geom.leadins ?? []).map((e) => decodeCoords(e, center)),
    holds: geom.holds,
    masts: geom.masts,
    piers: geom.piers,
    stands: core.stands ?? [],
    tower: core.tower ?? null,
    terminals: core.terminals ?? null,
    flatten: core.flatten,
  };
  cache.set(code, layout);
  return layout;
}

/** Runway-local coordinates of (x, z): u along A->B from A's pavement start, v to the right. */
export function runwayUV(r, x, z, out = {}) {
  const px = x - r.sx;
  const pz = z - r.sz;
  out.u = px * r.dx + pz * r.dz;
  out.v = px * r.rx + pz * r.rz;
  return out;
}

/** World (x, z) of runway-local (u, v). */
export function runwayXZ(r, u, v, out = {}) {
  out.x = r.sx + r.dx * u + r.rx * v;
  out.z = r.sz + r.dz * u + r.rz * v;
  return out;
}

/** True if (x, z) lies on the pavement (incl. `margin`) of a runway with higher priority than `r`. */
export function inHigherPriorityRunway(layout, r, x, z, margin = 0) {
  const t = {};
  for (const o of layout.runways) {
    if (o.priority >= r.priority) continue;
    runwayUV(o, x, z, t);
    if (t.u >= -margin && t.u <= o.length + margin && Math.abs(t.v) <= o.width / 2 + margin) return true;
  }
  return false;
}

/** Runway polygons (pavement + blast pads) as flat rings, for the surface sampler. */
export function runwayPolygons(layout) {
  const polys = [];
  const p = {};
  const ring = (u0, u1, hw, r) => {
    const out = new Float64Array(8);
    [
      [u0, -hw],
      [u1, -hw],
      [u1, hw],
      [u0, hw],
    ].forEach(([u, v], i) => {
      runwayXZ(r, u, v, p);
      out[2 * i] = p.x;
      out[2 * i + 1] = p.z;
    });
    return [out];
  };
  for (const r of layout.runways) {
    polys.push(ring(-r.padA, r.length + r.padB, r.width / 2, r));
  }
  return polys;
}

/** Every airport code with data. */
export const AIRPORT_CODES = Object.freeze(Object.keys(AIRPORT_DATA));
