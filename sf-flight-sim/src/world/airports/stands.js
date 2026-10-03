// Gate stands: parked generic airliners and jet bridges (pure JS — shared by the renderer and the
// obstacle set, unit-tested). Gates come from Overture (aeroway=gate on the terminal facade); the
// pipeline computes the facade's outward normal and which stands hold a wide/narrow body.

/** Generic airliner, scale 1 = narrow body (≈ 737-800). Body frame: nose at origin, aft = +along. */
export const AIRLINER = Object.freeze({
  length: 39.0,
  span: 36.0,
  fuselageR: 1.95,
  fuselageY: 3.25, // fuselage axis height above ground
  finTop: 12.4,
  wingAlong: [14.8, 22.6], // wing box (root chord) along the fuselage
  wingY: 2.2,
  doorAlong: 5.2,
});
export const AIRCRAFT_SCALE = Object.freeze({ narrow: 1.0, wide: 1.65 });
const STAND_OFF = 9; // nose to facade (m), mirrors the pipeline

/**
 * @param {object} airport generated data module (gates, elevation, id)
 * @param {{ spawnGate?: string }} [opts]
 * @returns {{ ref, airport, facade:{x,z}, normal:{x,z}, nose:{x,z}, heading:{x,z}, left:{x,z},
 *   parked: null|'narrow'|'wide', scale, bridge: {ax,az,bx,bz, floor, cab:{x,z}} }[]}
 */
export function buildStands(airport, { spawnGate = null } = {}) {
  const out = [];
  for (const g of airport.gates ?? []) {
    const n = { x: g.nx, z: g.nz };
    const off = g.standOff ?? STAND_OFF;
    const nose = { x: g.x + n.x * off, z: g.z + n.z * off };
    const heading = { x: -n.x, z: -n.z }; // nose points at the terminal
    const left = { x: heading.z, z: -heading.x }; // left of heading (x east, z south)
    const parked = g.ref === spawnGate ? null : g.parked;
    const scale = parked ? AIRCRAFT_SCALE[parked] : 1;
    // jet bridge: rotunda on the facade, offset to the aircraft's left, tunnel out to door 1L
    const floor = parked === 'wide' ? 4.9 : 3.6;
    const ax = g.x + n.x * 3 + left.x * 9;
    const az = g.z + n.z * 3 + left.z * 9;
    let bx;
    let bz;
    if (parked) {
      const dA = AIRLINER.doorAlong * scale;
      const dL = AIRLINER.fuselageR * scale + 1.3;
      bx = nose.x - heading.x * dA + left.x * dL;
      bz = nose.z - heading.z * dA + left.z * dL;
    } else {
      // stowed: swung toward the facade, clear of the stand
      bx = ax + n.x * 9 + left.x * 9;
      bz = az + n.z * 9 + left.z * 9;
    }
    out.push({
      ref: g.ref,
      airport: airport.id,
      facade: { x: g.x, z: g.z },
      normal: n,
      nose,
      heading,
      left,
      parked,
      scale,
      bridge: { ax, az, bx, bz, floor },
    });
  }
  return out;
}

/** Oriented obstacle boxes of a parked airliner: [{cx, cz, dx, dz, hl, hw, y0, y1}] (y relative to ground). */
export function airlinerBoxes(stand) {
  const s = stand.scale;
  const h = stand.heading;
  const at = (along) => ({ x: stand.nose.x - h.x * along * s, z: stand.nose.z - h.z * along * s });
  const A = AIRLINER;
  const box = (a0, a1, hw, y0, y1) => {
    const c = at((a0 + a1) / 2);
    return { cx: c.x, cz: c.z, dx: h.x, dz: h.z, hl: ((a1 - a0) / 2) * s, hw: hw * s, y0: y0 * s, y1: y1 * s };
  };
  return [
    box(0, A.length, A.fuselageR, A.fuselageY - A.fuselageR - 0.6, A.fuselageY + A.fuselageR), // fuselage
    box(A.wingAlong[0], A.wingAlong[1], A.span / 2, A.wingY - 1.4, A.wingY + 0.8), // wing + engines
    box(A.length * 0.84, A.length, A.span * 0.17, A.fuselageY + 0.4, A.fuselageY + 1.4), // stabiliser
    box(A.length * 0.8, A.length * 0.99, 0.35, A.fuselageY, A.finTop), // fin
  ];
}
