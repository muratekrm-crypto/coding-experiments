// Low-poly AI aircraft models (body frame: nose → −Z, up → +Y, right wing → +X; origin at the
// main-wheel / skid contact point so templates can place the wheels exactly on the pavement and
// rotation pivots about the main gear like the real thing).
//
// Paint zones (aPaint) resolved per instance in the airframe shader:
//   0 plain vertex colour · 1 livery primary (tail) · 2 livery secondary (engines/winglets)
//   3 fuselage (procedural windows / cheatline / belly by livery style; aZone = yc, r, zWin0, zWin1)
//   4 cockpit glass · 5 rotor/prop disc (dithered) · 6 dark metal (blades, gear) · 7 cabin glass (GA/heli)
// Animation (aAnim.x): 1 landing gear (y: lift m, z: x-scale when stowed) · 2 rotor about Y (pivot x=a.y, z=a.w)
//   3 rotor about X (pivot y=a.z, z=a.w) · 4 prop about Z (pivot x=a.y, y=a.z)
import { MeshBuilder } from './meshBuilder.js';

const WHITE = 0xf2f4f6;
const GREY = 0xb9bfc6;
const WING = 0xc4c9cf;
const DARK = 0x2b2e33;
const TYRE = 0x1a1a1c;
const BELLY = 0xd9dde2;

function gear(mb, { x, z, wheelR, strutTop, lift, stow, pair = true, width = 0.32 }) {
  mb.set({ color: DARK, paint: 6, anim: [1, lift, stow, 0] });
  mb.strut([x, wheelR, z], [x, strutTop, z], 0.22);
  mb.set({ color: TYRE });
  const off = pair ? width : 0;
  for (const dx of pair ? [-off, off] : [0]) mb.cylinder('x', x + dx - 0.14, x + dx + 0.14, wheelR, z, wheelR, wheelR, 8);
  mb.set({ anim: [0, 0, 0, 0] });
}

/** Narrow-body twin jet (~A320/737 class, 37.6 m). Heavies use it scaled ×1.45. */
export function buildAirliner() {
  const mb = new MeshBuilder();
  const yc = 3.3;
  const r = 1.98;
  // fuselage
  mb.set({ color: WHITE, paint: 3, zone: [yc, r, -14.6, 12.6] });
  const S = (z, k, dy = 0, ky = k) => ({ z, rx: r * k, ry: r * ky, yc: yc + dy });
  mb.lathe(
    [
      S(-18.8, 0.02, -0.35), S(-18.55, 0.3, -0.3), S(-18.1, 0.55, -0.24), S(-17.4, 0.75, -0.17), S(-16.4, 0.9, -0.09),
      S(-15.0, 0.98, -0.03), S(-13.3, 1, 0), S(11.0, 1, 0), S(13.4, 0.9, 0.16, 0.88), S(15.6, 0.66, 0.5, 0.62),
      S(17.6, 0.36, 0.86, 0.33), S(18.8, 0.12, 1.08, 0.1),
    ],
    16,
    { capEnd: true },
  );
  // wings (low, swept 25°, dihedral 5°), winglets
  mb.mirrorX((m) => {
    m.set({ color: WING, paint: 0, zone: [0, 0, 0, 0] });
    m.surface({ p: [1.2, yc - 1.25, -3.7], chord: 6.8, thick: 0.75 }, { p: [6.2, yc - 0.82, -0.9], chord: 4.1, thick: 0.45 });
    m.surface({ p: [6.2, yc - 0.82, -0.9], chord: 4.1, thick: 0.45 }, { p: [16.9, yc + 0.12, 3.9], chord: 1.55, thick: 0.18 }, { capTip: false });
    m.set({ color: 0xffffff, paint: 2 });
    m.surface({ p: [16.9, yc + 0.12, 3.9], chord: 1.55, thick: 0.18 }, { p: [17.25, yc + 2.25, 5.3], chord: 0.75, thick: 0.1 }, { up: [1, 0, 0] });
    // flap-track fairings
    m.set({ color: GREY, paint: 0 });
    for (const [x, z] of [[8.8, 1.9], [12.2, 3.1]]) m.box(x, yc - 0.85 + (x - 6) * 0.08, z + 1.5, 0.28, 0.35, 2.2);
    // horizontal stabiliser
    m.set({ color: WING });
    m.surface({ p: [0.6, yc + 0.55, 12.6], chord: 3.9, thick: 0.38 }, { p: [6.4, yc + 1.15, 16.2], chord: 1.45, thick: 0.12 });
    // engine: nacelle + pylon
    m.set({ color: 0xffffff, paint: 2 });
    const ex = 5.75;
    const ey = 1.62;
    m.lathe(
      [
        { z: -6.4, rx: 0.92, ry: 0.92, yc: ey, xc: ex }, { z: -6.1, rx: 1.06, ry: 1.06, yc: ey, xc: ex }, { z: -4.6, rx: 1.08, ry: 1.08, yc: ey, xc: ex },
        { z: -2.6, rx: 0.92, ry: 0.92, yc: ey, xc: ex }, { z: -1.9, rx: 0.68, ry: 0.68, yc: ey, xc: ex },
      ],
      12,
    );
    m.set({ color: 0x9da3a9, paint: 0 });
    m.lathe([{ z: -1.9, rx: 0.6, ry: 0.6, yc: ey, xc: ex }, { z: -0.9, rx: 0.12, ry: 0.12, yc: ey, xc: ex }], 10, { capEnd: true });
    m.set({ color: 0x15171a, paint: 6 });
    m.lathe([{ z: -6.35, rx: 0.86, ry: 0.86, yc: ey, xc: ex }, { z: -6.0, rx: 0.86, ry: 0.86, yc: ey, xc: ex }], 12, { capEnd: true });
    m.set({ color: WING, paint: 0 });
    m.box(ex, 2.55, -3.4, 0.36, 0.9, 4.2, { top: [1, 0.8] });
  });
  // vertical fin (livery)
  mb.set({ color: 0xffffff, paint: 1, zone: [yc, r, 11.4, 18.6] });
  mb.surface({ p: [0, yc + 1.5, 11.4], chord: 6.2, thick: 0.42 }, { p: [0, yc + 7.6, 16.5], chord: 2.5, thick: 0.18 }, { up: [1, 0, 0] });
  mb.set({ color: 0xffffff, paint: 1 });
  mb.box(0, yc + 1.55, 13.3, 0.5, 0.5, 5.2); // dorsal fillet
  // wing-body fairing
  mb.set({ color: BELLY, paint: 0, zone: [0, 0, 0, 0] });
  mb.box(0, yc - 1.45, -0.4, 3.5, 1.1, 10.5, { top: [1.05, 1.0] });
  // landing gear
  gear(mb, { x: 3.0, z: 0.9, wheelR: 0.58, strutTop: yc - 1.0, lift: 2.5, stow: 0.35, width: 0.36 });
  gear(mb, { x: -3.0, z: 0.9, wheelR: 0.58, strutTop: yc - 1.0, lift: 2.5, stow: 0.35, width: 0.36 });
  gear(mb, { x: 0, z: -14.6, wheelR: 0.38, strutTop: yc - 1.4, lift: 1.7, stow: 1, width: 0.25 });
  return { geometry: mb.build(), lights: airlinerLights(yc, 1) };
}

function airlinerLights(yc, s) {
  return [
    { kind: 'navL', p: [-17.0 * s, (yc + 0.2) * s, 4.4 * s] },
    { kind: 'navR', p: [17.0 * s, (yc + 0.2) * s, 4.4 * s] },
    { kind: 'strobeL', p: [-17.1 * s, (yc + 0.25) * s, 4.8 * s] },
    { kind: 'strobeR', p: [17.1 * s, (yc + 0.25) * s, 4.8 * s] },
    { kind: 'tail', p: [0, (yc + 1.1) * s, 18.9 * s] },
    { kind: 'strobeT', p: [0, (yc + 1.2) * s, 18.95 * s] },
    { kind: 'beaconT', p: [0, (yc + 2.05) * s, -2 * s] },
    { kind: 'beaconB', p: [0, (yc - 2.05) * s, 3 * s] },
    { kind: 'landL', p: [-2.2 * s, (yc - 1.5) * s, -3.4 * s] },
    { kind: 'landR', p: [2.2 * s, (yc - 1.5) * s, -3.4 * s] },
    { kind: 'taxi', p: [0, 1.4 * s, -14.8 * s] },
    { kind: 'logo', p: [0, (yc + 5.5) * s, 15.4 * s] },
  ];
}

/** Regional jet: slender fuselage, T-tail, rear-mounted engines (~CRJ900 class, 36 m). */
export function buildRegional() {
  const mb = new MeshBuilder();
  const yc = 2.5;
  const r = 1.36;
  mb.set({ color: WHITE, paint: 3, zone: [yc, r, -12.5, 8.5] });
  const S = (z, k, dy = 0, ky = k) => ({ z, rx: r * k, ry: r * ky, yc: yc + dy });
  mb.lathe(
    [
      S(-18.0, 0.02, -0.25), S(-17.7, 0.32, -0.22), S(-17.1, 0.6, -0.16), S(-16.2, 0.82, -0.08), S(-14.8, 0.97, -0.02),
      S(-13.2, 1, 0), S(9.5, 1, 0), S(12.5, 0.92, 0.12), S(15.5, 0.62, 0.4), S(17.4, 0.3, 0.65), S(18.0, 0.1, 0.72),
    ],
    14,
    { capEnd: true },
  );
  mb.mirrorX((m) => {
    m.set({ color: WING, paint: 0, zone: [0, 0, 0, 0] });
    m.surface({ p: [0.9, yc - 0.95, -3.0], chord: 5.0, thick: 0.55 }, { p: [12.2, yc - 0.1, 2.9], chord: 1.3, thick: 0.15 });
    m.set({ color: 0xffffff, paint: 2 });
    m.surface({ p: [12.2, yc - 0.1, 2.9], chord: 1.3, thick: 0.15 }, { p: [12.45, yc + 1.4, 4.0], chord: 0.6, thick: 0.08 }, { up: [1, 0, 0] });
    // rear engines on pylons
    const ex = 2.55;
    const ey = yc + 0.75;
    m.set({ color: 0xffffff, paint: 2 });
    m.lathe(
      [
        { z: 8.6, rx: 0.62, ry: 0.62, yc: ey, xc: ex }, { z: 8.85, rx: 0.72, ry: 0.72, yc: ey, xc: ex }, { z: 10.4, rx: 0.74, ry: 0.74, yc: ey, xc: ex },
        { z: 12.1, rx: 0.6, ry: 0.6, yc: ey, xc: ex }, { z: 12.6, rx: 0.42, ry: 0.42, yc: ey, xc: ex },
      ],
      10,
      { capEnd: true },
    );
    m.set({ color: 0x15171a, paint: 6 });
    m.lathe([{ z: 8.62, rx: 0.58, ry: 0.58, yc: ey, xc: ex }, { z: 8.9, rx: 0.58, ry: 0.58, yc: ey, xc: ex }], 10, { capEnd: true });
    m.set({ color: WING, paint: 0 });
    m.box(1.75, ey, 10.6, 1.4, 0.3, 1.8);
    // T-tail stabiliser
    m.surface({ p: [0, yc + 5.65, 14.6], chord: 2.7, thick: 0.25 }, { p: [4.3, yc + 5.95, 16.3], chord: 1.25, thick: 0.1 });
  });
  mb.set({ color: 0xffffff, paint: 1, zone: [yc, r, 9.5, 18.5] });
  mb.surface({ p: [0, yc + 1.0, 10.6], chord: 5.2, thick: 0.38 }, { p: [0, yc + 5.8, 14.4], chord: 3.0, thick: 0.25 }, { up: [1, 0, 0] });
  mb.set({ color: BELLY, paint: 0, zone: [0, 0, 0, 0] });
  mb.box(0, yc - 1.05, -0.5, 2.4, 0.8, 7.5);
  gear(mb, { x: 2.15, z: 1.2, wheelR: 0.47, strutTop: yc - 0.7, lift: 1.9, stow: 0.3, width: 0.3 });
  gear(mb, { x: -2.15, z: 1.2, wheelR: 0.47, strutTop: yc - 0.7, lift: 1.9, stow: 0.3, width: 0.3 });
  gear(mb, { x: 0, z: -13.6, wheelR: 0.32, strutTop: yc - 1.0, lift: 1.3, stow: 1, width: 0.2 });
  const lights = [
    { kind: 'navL', p: [-12.4, yc - 0.05, 3.4] },
    { kind: 'navR', p: [12.4, yc - 0.05, 3.4] },
    { kind: 'strobeL', p: [-12.5, yc, 3.7] },
    { kind: 'strobeR', p: [12.5, yc, 3.7] },
    { kind: 'tail', p: [0, yc + 0.8, 18.1] },
    { kind: 'strobeT', p: [0, yc + 6.0, 17.0] },
    { kind: 'beaconT', p: [0, yc + 1.4, -2] },
    { kind: 'beaconB', p: [0, yc - 1.45, 2] },
    { kind: 'landL', p: [-1.6, yc - 1.0, -2.8] },
    { kind: 'landR', p: [1.6, yc - 1.0, -2.8] },
    { kind: 'taxi', p: [0, 1.1, -13.8] },
    { kind: 'logo', p: [0, yc + 4.5, 13.6] },
  ];
  return { geometry: mb.build(), lights };
}

/** High-wing single-engine trainer (~C172, 8.3 m). */
export function buildCessna() {
  const mb = new MeshBuilder();
  const yc = 1.2;
  mb.set({ color: WHITE, paint: 3, zone: [yc, 0.62, -9, -8] }); // no airliner windows
  mb.lathe(
    [
      { z: -4.05, rx: 0.22, ry: 0.22, yc: yc - 0.05 }, { z: -3.85, rx: 0.42, ry: 0.42, yc: yc - 0.05 }, { z: -3.2, rx: 0.52, ry: 0.55, yc },
      { z: -2.0, rx: 0.56, ry: 0.68, yc: yc + 0.08 }, { z: -0.6, rx: 0.56, ry: 0.72, yc: yc + 0.1 }, { z: 0.6, rx: 0.5, ry: 0.62, yc: yc + 0.1 },
      { z: 2.0, rx: 0.3, ry: 0.42, yc: yc + 0.2 }, { z: 3.6, rx: 0.14, ry: 0.22, yc: yc + 0.32 }, { z: 4.25, rx: 0.06, ry: 0.1, yc: yc + 0.36 },
    ],
    10,
    { capEnd: true },
  );
  // cabin glass band
  mb.set({ color: 0x1c2733, paint: 7, zone: [0, 0, 0, 0] });
  mb.lathe(
    [
      { z: -2.05, rx: 0.575, ry: 0.69, yc: yc + 0.08 }, { z: -0.6, rx: 0.575, ry: 0.735, yc: yc + 0.1 }, { z: 0.55, rx: 0.515, ry: 0.635, yc: yc + 0.1 },
    ],
    10,
    { arc: [0.2, Math.PI - 0.2] },
  );
  mb.mirrorX((m) => {
    m.set({ color: WHITE, paint: 0 });
    m.surface({ p: [0.4, yc + 0.78, -1.3], chord: 1.62, thick: 0.2 }, { p: [5.5, yc + 0.86, -1.1], chord: 1.15, thick: 0.14 });
    m.set({ color: 0xffffff, paint: 1 });
    m.box(5.45, yc + 0.86, -0.55, 0.12, 0.16, 1.15);
    m.set({ color: GREY, paint: 0 });
    m.strut([0.55, yc - 0.42, -0.6], [2.7, yc + 0.76, -0.75], 0.07);
    m.set({ color: WHITE, paint: 0 });
    m.surface({ p: [0.1, yc + 0.32, 3.1], chord: 1.05, thick: 0.1 }, { p: [1.75, yc + 0.32, 3.4], chord: 0.75, thick: 0.06 });
    // fixed main gear
    m.set({ color: GREY, paint: 0 });
    m.strut([0.45, yc - 0.45, 0.05], [1.15, 0.3, 0.05], 0.07);
    m.set({ color: TYRE, paint: 6 });
    m.cylinder('x', 1.08, 1.26, 0.3, 0.05, 0.3, 0.3, 8);
    m.set({ color: WHITE, paint: 0 });
    m.box(1.17, 0.36, 0.05, 0.24, 0.32, 0.7, { top: [0.7, 0.8] }); // wheel pant
  });
  mb.set({ color: 0xffffff, paint: 1 });
  mb.surface({ p: [0, yc + 0.35, 2.75], chord: 1.55, thick: 0.1 }, { p: [0, yc + 1.55, 3.75], chord: 0.8, thick: 0.06 }, { up: [1, 0, 0] });
  mb.set({ color: GREY, paint: 0 });
  mb.strut([0, yc - 0.45, -3.1], [0, 0.25, -3.15], 0.08);
  mb.set({ color: TYRE, paint: 6 });
  mb.cylinder('x', -0.08, 0.08, 0.25, -3.15, 0.25, 0.25, 8);
  // spinner + prop (blades + dithered disc)
  mb.set({ color: 0xd8dadd, paint: 0 });
  mb.lathe([{ z: -4.45, rx: 0.02, ry: 0.02, yc: yc - 0.05 }, { z: -4.2, rx: 0.16, ry: 0.16, yc: yc - 0.05 }, { z: -4.05, rx: 0.2, ry: 0.2, yc: yc - 0.05 }], 8);
  mb.set({ color: 0x222326, paint: 6, anim: [4, 0, yc - 0.05, 0] });
  mb.box(0, yc - 0.05 + 0.5, -4.15, 0.12, 0.95, 0.04);
  mb.box(0, yc - 0.05 - 0.5, -4.15, 0.12, 0.95, 0.04);
  mb.set({ color: 0x55585e, paint: 5, anim: [0, 0, 0, 0] });
  discZ(mb, 0, yc - 0.05, -4.17, 0.98);
  const lights = [
    { kind: 'navL', p: [-5.5, yc + 0.86, -0.9] },
    { kind: 'navR', p: [5.5, yc + 0.86, -0.9] },
    { kind: 'strobeL', p: [-5.52, yc + 0.88, -0.7] },
    { kind: 'strobeR', p: [5.52, yc + 0.88, -0.7] },
    { kind: 'tail', p: [0, yc + 0.5, 4.3] },
    { kind: 'beaconT', p: [0, yc + 1.6, 3.8] },
    { kind: 'landL', p: [-2.0, yc + 0.78, -1.32] },
  ];
  return { geometry: mb.build(), lights };
}

function discZ(mb, x, y, z, r, segs = 16) {
  for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2;
    const b = ((j + 1) / segs) * Math.PI * 2;
    mb.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z]);
  }
}
function discY(mb, x, y, z, r, segs = 20) {
  for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2;
    const b = ((j + 1) / segs) * Math.PI * 2;
    mb.tri([x, y, z], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
}
function discX(mb, x, y, z, r, segs = 12) {
  for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2;
    const b = ((j + 1) / segs) * Math.PI * 2;
    mb.tri([x, y, z], [x, y + Math.cos(a) * r, z + Math.sin(a) * r], [x, y + Math.cos(b) * r, z + Math.sin(b) * r]);
  }
}

/** Light tour helicopter (~EC130 class). */
export function buildHelicopter() {
  const mb = new MeshBuilder();
  const yc = 1.45;
  mb.set({ color: WHITE, paint: 3, zone: [yc, 0.9, -9, -8] });
  mb.lathe(
    [
      { z: -2.55, rx: 0.15, ry: 0.15, yc: yc - 0.1 }, { z: -2.35, rx: 0.6, ry: 0.62, yc: yc - 0.05 }, { z: -1.9, rx: 0.85, ry: 0.86, yc },
      { z: -0.9, rx: 0.95, ry: 0.98, yc: yc + 0.05 }, { z: 0.6, rx: 0.9, ry: 1.0, yc: yc + 0.1 }, { z: 1.6, rx: 0.62, ry: 0.78, yc: yc + 0.2 },
      { z: 2.1, rx: 0.32, ry: 0.42, yc: yc + 0.35 },
    ],
    12,
  );
  mb.set({ color: 0x1c2733, paint: 7, zone: [0, 0, 0, 0] });
  mb.lathe(
    [
      { z: -2.57, rx: 0.17, ry: 0.17, yc: yc - 0.1 }, { z: -2.37, rx: 0.62, ry: 0.64, yc: yc - 0.05 }, { z: -1.92, rx: 0.87, ry: 0.88, yc },
      { z: -0.92, rx: 0.97, ry: 1.0, yc: yc + 0.05 },
    ],
    12,
    { arc: [-0.35, Math.PI + 0.35] },
  );
  // tail boom + fin + stabiliser
  mb.set({ color: WHITE, paint: 3, zone: [yc, 0.9, -9, -8] });
  mb.lathe([{ z: 2.0, rx: 0.32, ry: 0.36, yc: yc + 0.35 }, { z: 6.6, rx: 0.16, ry: 0.2, yc: yc + 0.55 }], 8, { capEnd: true });
  mb.set({ color: 0xffffff, paint: 1 });
  mb.surface({ p: [0, yc + 0.45, 6.0], chord: 1.1, thick: 0.1 }, { p: [0, yc + 1.75, 6.75], chord: 0.6, thick: 0.06 }, { up: [1, 0, 0] });
  mb.surface({ p: [0, yc + 0.5, 5.9], chord: 0.9, thick: 0.1 }, { p: [0, yc - 0.3, 6.3], chord: 0.55, thick: 0.06 }, { up: [1, 0, 0] });
  mb.mirrorX((m) => {
    m.set({ color: 0xffffff, paint: 1 });
    m.surface({ p: [0.1, yc + 0.5, 4.9], chord: 0.6, thick: 0.08 }, { p: [1.15, yc + 0.5, 5.05], chord: 0.45, thick: 0.05 });
    // skids
    m.set({ color: GREY, paint: 0 });
    m.cylinder('z', -1.9, 1.7, 1.0, 0.07, 0.07, 0.07, 6);
    m.strut([1.0, 0.07, -1.1], [0.6, yc - 0.8, -1.0], 0.08);
    m.strut([1.0, 0.07, 0.9], [0.6, yc - 0.8, 0.9], 0.08);
  });
  // engine housing + mast
  mb.set({ color: 0xffffff, paint: 1 });
  mb.box(0, yc + 1.12, 0.4, 1.0, 0.5, 2.2, { top: [0.75, 0.85] });
  mb.set({ color: DARK, paint: 6 });
  mb.cylinder('y', yc + 1.3, yc + 1.75, 0, -0.1, 0.12, 0.1, 8);
  // main rotor: 3 blades + disc
  const my = yc + 1.75;
  mb.set({ color: 0x2a2c30, paint: 6, anim: [2, 0, 0, -0.1] });
  for (let b = 0; b < 3; b++) {
    const start = mb.vertexCount;
    mb.box(2.7, my, -0.1, 5.3, 0.06, 0.32);
    const a = (b * Math.PI * 2) / 3;
    rotateYSince(mb, start, a, 0, -0.1);
  }
  mb.set({ color: 0x404348, paint: 5, anim: [0, 0, 0, 0] });
  discY(mb, 0, my + 0.01, -0.1, 5.35);
  // tail rotor (left side, about X)
  mb.set({ color: 0x2a2c30, paint: 6, anim: [3, 0, yc + 0.6, 6.55] });
  mb.box(-0.26, yc + 0.6, 6.55, 0.04, 1.3, 0.12);
  mb.box(-0.26, yc + 0.6, 6.55, 0.04, 0.12, 1.3);
  mb.set({ color: 0x404348, paint: 5, anim: [0, 0, 0, 0] });
  discX(mb, -0.28, yc + 0.6, 6.55, 0.68);
  const lights = [
    { kind: 'navL', p: [-1.15, yc + 0.5, 5.05] },
    { kind: 'navR', p: [1.15, yc + 0.5, 5.05] },
    { kind: 'tail', p: [0, yc + 1.75, 6.9] },
    { kind: 'beaconT', p: [0, yc + 1.4, 1.4] },
    { kind: 'strobeT', p: [0, yc + 1.8, 6.8] },
    { kind: 'landL', p: [0, yc - 0.9, -1.6] },
  ];
  return { geometry: mb.build(), lights };
}

function rotateYSince(mb, start, a, px, pz) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let i = start; i < mb.vertexCount; i++) {
    const x = mb.pos[i * 3] - px;
    const z = mb.pos[i * 3 + 2] - pz;
    mb.pos[i * 3] = px + x * c + z * s;
    mb.pos[i * 3 + 2] = pz - x * s + z * c;
    const nx = mb.nrm[i * 3];
    const nz = mb.nrm[i * 3 + 2];
    mb.nrm[i * 3] = nx * c + nz * s;
    mb.nrm[i * 3 + 2] = -nx * s + nz * c;
  }
}

/** All AI aircraft models keyed by type. 'heavy' shares the airliner mesh at scale 1.45. */
export function buildAircraftModels() {
  const airliner = buildAirliner();
  return {
    airliner: { ...airliner, scale: 1 },
    regional: { ...buildRegional(), scale: 1 },
    ga: { ...buildCessna(), scale: 1 },
    heli: { ...buildHelicopter(), scale: 1 },
  };
}
