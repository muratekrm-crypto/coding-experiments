// Shared shape definitions of the buildings the airport models itself (pure JS, no THREE): the
// renderer (structures.js) builds its meshes from these and the obstacle set (airfield.js) derives its
// collision volumes from the very same numbers, so what you see is what you hit.

/** Minimum-area oriented rectangle of a ring (rotating calipers over the hull edges). */
export function orientedRect(ring) {
  const pts = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    let dx = pts[j][0] - pts[i][0];
    let dz = pts[j][1] - pts[i][1];
    const l = Math.hypot(dx, dz);
    if (l < 1) continue;
    dx /= l;
    dz /= l;
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    for (const [x, z] of pts) {
      const a = x * dx + z * dz;
      const b = -x * dz + z * dx;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) best = { area, dx, dz, a0, a1, b0, b1 };
  }
  // long axis = a
  let { dx, dz, a0, a1, b0, b1 } = best;
  if (b1 - b0 > a1 - a0) {
    [dx, dz] = [-dz, dx];
    [a0, a1, b0, b1] = [b0, b1, -a1, -a0];
  }
  const ca = (a0 + a1) / 2;
  const cb = (b0 + b1) / 2;
  return { cx: ca * dx - cb * dz, cz: ca * dz + cb * dx, ax: dx, az: dz, ha: (a1 - a0) / 2, hb: (b1 - b0) / 2 };
}

/** NACA-style wing section: returns { lower, upper } heights (m) at chord fraction x (0 = LE). */
export function airfoil(x, chord, thick, camber) {
  const t = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * chord;
  const p = 0.4;
  const yc = (x < p ? (camber / (p * p)) * (2 * p * x - x * x) : (camber / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * x - x * x)) * chord;
  return { lower: yc - t, upper: yc + t };
}

/** The International Terminal's main hall: oriented rectangle of its largest building part. */
export function itbHallRect(terminal) {
  let hall = null;
  for (const p of terminal.parts ?? []) {
    const r = orientedRect(p.poly[0]);
    if (!hall || r.ha * r.hb > hall.ha * hall.hb) hall = r;
  }
  return hall ?? orientedRect(terminal.poly[0][0]);
}

/** Flat roof height (m above the pavement) of the International Terminal outside the main hall. */
export const ITB_ARM_ROOF = 17;

/**
 * The International Terminal "wing" roof: an airfoil-section roof spanning the main hall, rising
 * toward both ends like gull wings and overhanging the facades (6 m at the ends, 9 m at the sides).
 * u: −1..1 along the hall, x: 0..1 across (leading edge on the −b side).
 * @param {{cx,cz,ax,az,ha,hb}} rect hall rectangle (itbHallRect)
 * @param {number} e field elevation (m MSL)
 */
export function itbRoofShape(rect, e) {
  const { cx, cz, ax, az, ha, hb } = rect;
  const HA = ha + 6;
  const HB = hb + 9;
  const THICK = 0.042;
  const CAMBER = 0.035;
  const base = (u) => e + 20.0 + 9.0 * Math.abs(u) ** 1.7;
  const chordF = (u) => 1 - 0.3 * Math.abs(u) ** 4;
  /** Roof point at (u, x): world x/z, soffit `lo` and top `hi` (m MSL). */
  const sample = (u, x) => {
    const cf = chordF(u);
    const chord = 2 * HB * cf;
    const af = airfoil(x, chord, THICK, CAMBER);
    const by = -HB * cf + x * chord;
    const a = u * HA;
    return { x: cx + ax * a - az * by, z: cz + az * a + ax * by, lo: base(u) + af.lower, hi: base(u) + af.upper + 0.4 };
  };
  /** Roof at rectangle-local (a along, by across), or null outside the planform. */
  const atLocal = (a, by) => {
    const u = a / HA;
    if (Math.abs(u) > 1) return null;
    const cf = chordF(u);
    const x = (by + HB * cf) / (2 * HB * cf);
    if (x < 0 || x > 1) return null;
    const af = airfoil(x, 2 * HB * cf, THICK, CAMBER);
    return { lo: base(u) + af.lower, hi: base(u) + af.upper + 0.4 };
  };
  /** Soffit height at a world point (clamped onto the planform) — the hall walls end there. */
  const soffit = (x, z) => {
    const px = x - cx;
    const pz = z - cz;
    const a = (px * ax + pz * az) / HA;
    const by = -px * az + pz * ax;
    const u = Math.max(-0.999, Math.min(0.999, a));
    const cf = chordF(u);
    const xx = Math.max(0, Math.min(1, (by + HB * cf) / (2 * HB * cf)));
    return base(u) + airfoil(xx, 2 * HB * cf, THICK, CAMBER).lower;
  };
  return { rect, HA, HB, base, chordF, sample, atLocal, soffit };
}

/**
 * Collision cells of the wing roof: oriented boxes on a grid over its planform, each spanning the
 * lowest soffit to the highest roof point inside the cell. Cells over the hall itself reach down
 * to the arm roofs (the glass walls close the hall up to the soffit).
 * @returns {{cx:number, cz:number, dx:number, dz:number, hl:number, hw:number, y0:number, y1:number}[]}
 */
export function itbRoofCells(shape, e, { bands = 12, across = 6 } = {}) {
  const { rect, HA, HB } = shape;
  const { cx, cz, ax, az, ha, hb } = rect;
  const aEdges = [-HA];
  for (let i = 0; i <= bands; i++) aEdges.push(-ha + (2 * ha * i) / bands);
  aEdges.push(HA);
  // across the chord the cambered section varies by several metres: split it so the box tops
  // follow the roof closely
  const bEdges = [-HB];
  for (let j = 0; j <= across; j++) bEdges.push(-hb + (2 * hb * j) / across);
  bEdges.push(HB);
  const out = [];
  const N = 8;
  for (let i = 0; i + 1 < aEdges.length; i++) {
    const a0 = aEdges[i];
    const a1 = aEdges[i + 1];
    for (let j = 0; j + 1 < bEdges.length; j++) {
      const b0 = bEdges[j];
      const b1 = bEdges[j + 1];
      let lo = Infinity;
      let hi = -Infinity;
      for (let si = 0; si <= N; si++) {
        for (let sj = 0; sj <= N; sj++) {
          const r = shape.atLocal(a0 + ((a1 - a0) * si) / N, b0 + ((b1 - b0) * sj) / N);
          if (!r) continue;
          lo = Math.min(lo, r.lo);
          hi = Math.max(hi, r.hi);
        }
      }
      if (hi === -Infinity) continue;
      const overHall = j >= 1 && j <= across && Math.abs(a0) <= ha + 1e-6 && Math.abs(a1) <= ha + 1e-6;
      const am = (a0 + a1) / 2;
      const bm = (b0 + b1) / 2;
      out.push({
        cx: cx + ax * am - az * bm,
        cz: cz + az * am + ax * bm,
        dx: ax,
        dz: az,
        hl: (a1 - a0) / 2,
        hw: (b1 - b0) / 2,
        y0: overHall ? e + ITB_ARM_ROOF - 2 : lo - 0.3,
        y1: hi + 0.3,
      });
    }
  }
  return out;
}

/**
 * SFO air traffic control tower (2016) profile, metres above the pavement: podium drum, hourglass
 * shaft flaring into the cab floor, slanted 12-sided glass cab, roof deck with a deep overhang and
 * a central drum, antennas. `t` = { cabFloor, cabTop, roofTop } (airfield.js TOWER).
 */
export function towerProfile(t) {
  return {
    podium: { r: 11.5, top: 19 },
    shaft: [
      [7.4, 19],
      [6.4, 26],
      [5.4, 36],
      [5.0, 44],
      [5.6, 50],
      [7.4, 54.5],
      [9.6, t.cabFloor - 0.6],
      [9.9, t.cabFloor],
    ],
    cab: { sides: 12, r0: 8.6, r1: 9.5 },
    roof: [
      [9.4, t.cabTop],
      [11.4, t.cabTop + 0.25],
      [11.6, t.cabTop + 0.9],
      [8.5, t.cabTop + 1.4],
      [5.4, t.cabTop + 1.6],
      [5.2, t.roofTop - 0.2],
      [0.01, t.roofTop],
    ],
    // [dx, dz, half width, half height] boxes standing on the roof (centre height = roofTop + hh)
    antennas: [
      [1.5, 1.0, 0.12, 2.5],
      [-2.0, -0.6, 0.1, 1.8],
      [0, 0, 0.35, 1.1],
    ],
  };
}

/**
 * Collision cylinders of the tower (each covers its section of the profile with a 0.3 m margin):
 * [{ r, y0, y1 }] in metres above the pavement, centred on the tower.
 */
export function towerCylinders(t) {
  const p = towerProfile(t);
  const maxR = (pts, y0, y1) => Math.max(...pts.filter(([, y]) => y >= y0 - 1e-6 && y <= y1 + 1e-6).map(([r]) => r));
  const ant = Math.max(...p.antennas.map(([dx, dz, hw]) => Math.hypot(dx, dz) + hw * Math.SQRT2));
  const antTop = Math.max(...p.antennas.map(([, , , hh]) => 2 * hh));
  return [
    { r: p.podium.r + 0.3, y0: -1, y1: p.podium.top + 0.3 },
    { r: maxR(p.shaft, p.podium.top, 54.5) + 0.3, y0: p.podium.top, y1: 54.5 },
    { r: Math.max(maxR(p.shaft, 54.5, t.cabFloor), p.cab.r1) + 0.3, y0: 54.5, y1: t.cabTop }, // prism radii are vertex radii
    { r: maxR(p.roof, t.cabTop, t.cabTop + 1.4) + 0.3, y0: t.cabTop - 0.3, y1: t.cabTop + 1.7 },
    { r: maxR(p.roof, t.cabTop + 1.4, t.roofTop) + 0.3, y0: t.cabTop + 1.4, y1: t.roofTop + 0.3 },
    { r: ant + 0.3, y0: t.roofTop, y1: t.roofTop + antTop + 0.3 },
  ];
}
