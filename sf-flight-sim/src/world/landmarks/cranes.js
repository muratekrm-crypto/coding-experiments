// Port of Oakland ship-to-shore container cranes (the "AT-AT walkers" seen from the Bay Bridge).
// Rows placed along the real wharf edges of the OICT, Matson, TraPac and Everport terminals
// (refData.CRANES_REF: [x, z, boomHeading]). Typical super-post-Panamax dimensions: 30.5 m rail
// gauge, portal girders ≈ 42 m above the wharf, 60 m outreach boom (many parked raised at ≈ 80°),
// A-frame apex ≈ 75 m.

import { Mesher } from './mesher.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { CRANES_REF } from './refData.js';

const deg = Math.PI / 180;
export const CRANE = { gauge: 30.5, legZ: 9.2, portalY: 42, apexY: 76, boom: 58, backreach: 28 };

function centroid() {
  let x = 0, z = 0;
  for (const [cx, cz] of CRANES_REF) {
    x += cx;
    z += cz;
  }
  return [x / CRANES_REF.length, z / CRANES_REF.length];
}
const C0 = centroid();

/** Is crane i parked with its boom raised? (deterministic mix) */
export const craneRaised = (i) => i % 3 !== 1;

function crane(m, mid, i, cx, cz, head, g, lights) {
  const h = head * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  m.setFrame([cx - C0[0], 0, cz - C0[1]], [ax, 0, az], [0, 1, 0], [-az, 0, ax]);
  mid.setFrame([cx - C0[0], 0, cz - C0[1]], [ax, 0, az], [0, 1, 0], [-az, 0, ax]);
  const { gauge, legZ, portalY, apexY, boom, backreach } = CRANE;
  const hx = gauge / 2;
  const white = i % 7 === 3 ? 0xd9dde0 : 0xeeeeea;
  const house = i % 4 === 0 ? 0x2f5f8f : 0xb9bfc4;
  m.paint(white, 0.55, 0.3, 0.55).glow(0.02, 0.02, 0.02).thin(0.5);
  // portal legs + sill beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) m.beam([sx * hx, g - 0.5, sz * legZ], [sx * hx * 0.92, g + portalY, sz * legZ], 2.6, 2.6);
    m.beam([sx * hx, g + 3.5, -legZ], [sx * hx, g + 3.5, legZ], 1.6, 2.4); // bogie beam
  }
  for (const sz of [-1, 1]) {
    m.beam([-hx, g + 13, sz * legZ], [hx, g + 13, sz * legZ], 1.3, 1.8);
    // main girders: backreach -> boom hinge
    m.beam([-hx - backreach, g + portalY + 1.4, sz * legZ * 0.7], [hx + 4, g + portalY + 1.4, sz * legZ * 0.7], 2.0, 3.6);
  }
  for (const sx of [-1, 1]) m.beam([sx * hx * 0.92, g + portalY - 0.5, -legZ], [sx * hx * 0.92, g + portalY - 0.5, legZ], 1.6, 2.4);
  // A-frame (apex) and stays
  const apex = [-2, g + apexY, 0];
  for (const sz of [-1, 1]) {
    m.thin(0.4).beam([hx * 0.55, g + portalY + 2, sz * legZ * 0.7], apex, 1.8, 1.8);
    m.beam([-hx * 0.75, g + portalY + 2, sz * legZ * 0.7], apex, 1.8, 1.8);
  }
  // boom
  const hinge = [hx + 4, g + portalY + 1.5, 0];
  const raised = craneRaised(i);
  const ang = raised ? 78 * deg : 0;
  const tip = [hinge[0] + Math.cos(ang) * boom, hinge[1] + Math.sin(ang) * boom, 0];
  for (const sz of [-1, 1]) m.thin(0.5).beam([hinge[0], hinge[1], sz * 2.6], [tip[0], tip[1], sz * 1.8], 1.8, 3.0);
  // boom lattice (mid tier)
  mid.paint(white, 0.55, 0.3, 0.55).glow(0, 0, 0).thin(0.2);
  const n = 8;
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n;
    const p = (t, sz) => [hinge[0] + (tip[0] - hinge[0]) * t, hinge[1] + (tip[1] - hinge[1]) * t, sz * (2.4 - 0.8 * t)];
    mid.beam(p(t0, -1), p(t1, 1), 0.35, 0.35);
    mid.beam(p(t1, -1), p(t1, 1), 0.35, 0.35);
  }
  // forestays apex -> boom tip, backstays apex -> backreach end
  m.thin(0.12).beam(apex, [tip[0], tip[1] + 1, 0], 0.25, 0.25);
  m.beam(apex, [hinge[0] + (tip[0] - hinge[0]) * 0.55, hinge[1] + (tip[1] - hinge[1]) * 0.55 + 1, 0], 0.25, 0.25);
  m.beam(apex, [-hx - backreach + 2, g + portalY + 2.5, 0], 0.3, 0.3);
  m.thin(0);
  // machinery house + operator cab + trolley
  m.paint(house, 0.6, 0.3, 0.4).glow(0.03, 0.03, 0.03, 0.15);
  m.box(-hx - backreach + 1, g + portalY + 3.2, -7, -hx - 4, g + portalY + 11, 7);
  m.paint(0x3b4148, 0.3, 0.5, 0.2).glow(0.5, 0.45, 0.3);
  m.box(hx - 4, g + portalY - 4, -2.6, hx - 0.5, g + portalY - 0.6, 0.2);
  m.paint(0xdedad0, 0.6, 0.3, 0.4).glow(0, 0, 0);
  m.box(4, g + portalY + 2.6, -3.4, 10, g + portalY + 5.6, 3.4);
  // lights (world): apex + boom tip obstruction, floodlights under the girders
  const W = (x, y, z) => [cx + x * ax - z * az, y, cz + x * az + z * ax];
  const a = W(apex[0], apex[1] + 1, 0);
  lights.add(a[0], a[1], a[2], LIGHT_COLORS.red, 2.2, LIGHT.BLINK, 2.0, (i * 0.37) % 1);
  const t = W(tip[0], tip[1] + 1, 0);
  lights.add(t[0], t[1], t[2], LIGHT_COLORS.red, 1.8, LIGHT.OBSTRUCTION);
  for (const x of [-hx, 0, hx]) {
    const f = W(x, g + portalY - 1, 0);
    lights.add(f[0], f[1], f[2], LIGHT_COLORS.sodium, 2.0, LIGHT.STEADY);
  }
}

function* buildCranes(kit) {
  const m = new Mesher();
  const mid = new Mesher();
  const lights = new LightSet();
  for (let i = 0; i < CRANES_REF.length; i++) {
    const [x, z, head] = CRANES_REF[i];
    const g = Math.max(kit.ground(x, z, 4), 2.5);
    crane(m, mid, i, x, z, head, g, lights);
    if (i % 6 === 5) yield;
  }
  yield;
  return { base: m, mid, lights, origin: [C0[0], 0, C0[1]] };
}

function craneObstacles(set, kit) {
  const { gauge, legZ, portalY, apexY, boom, backreach } = CRANE;
  CRANES_REF.forEach(([cx, cz, head], i) => {
    const g = Math.max(kit.ground(cx, cz, 4), 2.5);
    const h = head * deg;
    const ax = Math.sin(h), az = -Math.cos(h);
    const W = (x, z) => [cx + x * ax - z * az, cz + x * az + z * ax];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [x, z] = W(sx * gauge / 2, sz * legZ);
        set.cyl(x, z, 1.2, g - 1, g + portalY);
      }
    }
    const [mx, mz] = W((gauge / 2 + 4 - gauge / 2 - backreach) / 2, 0);
    set.obb(mx, g + portalY + 4, mz, (gauge + backreach + 4) / 2, 5.5, legZ, ax, az);
    const [px, pz] = W(-2, 0);
    set.capsule(px, g + portalY, pz, px, g + apexY, pz, 3);
    const raised = craneRaised(i);
    const hx = gauge / 2 + 4;
    const ang = raised ? 78 * deg : 0;
    const [hx0, hz0] = W(hx, 0);
    const [tx, tz] = W(hx + Math.cos(ang) * boom, 0);
    set.capsule(hx0, g + portalY + 1.5, hz0, tx, g + portalY + 1.5 + Math.sin(ang) * boom, tz, 2.6);
  });
  return set;
}

export const CRANE_DEFS = [
  {
    id: 'port-of-oakland-cranes',
    name: { tr: 'Oakland Limanı Vinçleri', en: 'Port of Oakland Cranes' },
    label: 'Port of Oakland crane',
    kind: 'site',
    x: Math.round(C0[0]),
    z: Math.round(C0[1]),
    y: 3,
    height: 100,
    radius: 1500,
    lod: { near: 1200, mid: 4500, max: 45000 },
    build: buildCranes,
    obstacles: craneObstacles,
  },
];
