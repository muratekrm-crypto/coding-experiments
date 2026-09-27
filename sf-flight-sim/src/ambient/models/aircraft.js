// Low-poly AI aircraft: narrow-body airliner, T-tail regional jet, high-wing GA single, tour helicopter.
// Body frame: nose → −Z, up → +Y, right wing → +X. ORIGIN = main-gear ground contact (gear down), so
// the kinematic track height is the wheel height and pitching rotates about the main gear (flare,
// rotation, de-rotation look right). Generic liveries: white body, per-instance accent colour (tail,
// engines, cheat line) — no real airline branding.
import { GeoBuilder, PART, rgb } from './geomkit.js';

const WHITE = rgb(0xf4f5f7);
const BELLY = rgb(0xc9ced4);
const GREY = rgb(0x8a9097);
const DARK = rgb(0x1d2228);
const TYRE = rgb(0x151515);
const WINDOW = rgb(0x26303a);
const COCKPIT = rgb(0x0f151c);
const METAL = rgb(0xb8bec6);

/** Cabin window strip on both sides (emissive at night via PART.WINDOW). */
function windowStrip(b, z0, z1, y, x, h) {
  b.set({ part: PART.WINDOW, color: WINDOW, accent: 0, pivot: [0, 0, 0] });
  b.quad([x, y - h / 2, z1], [x, y + h / 2, z1], [x, y + h / 2, z0], [x, y - h / 2, z0]); // right side (+x)
  b.quad([-x, y - h / 2, z0], [-x, y + h / 2, z0], [-x, y + h / 2, z1], [-x, y - h / 2, z1]); // left side
  b.reset();
}

/** Accent cheat-line stripe (per-instance livery colour). */
function cheatLine(b, z0, z1, y, x, h) {
  b.set({ part: PART.BODY, color: WHITE, accent: 1 });
  b.quad([x, y - h / 2, z1], [x, y + h / 2, z1], [x, y + h / 2, z0], [x, y - h / 2, z0]);
  b.quad([-x, y - h / 2, z0], [-x, y + h / 2, z0], [-x, y + h / 2, z1], [-x, y - h / 2, z1]);
  b.reset();
}

function wheelPair(b, x, z, r, w, gap, pivot) {
  b.set({ part: PART.GEAR, pivot, color: TYRE });
  b.cylX(x - gap / 2, r, z, r, w, 8);
  b.cylX(x + gap / 2, r, z, r, w, 8);
}

function strut(b, x, z, y0, y1, t, pivot) {
  b.set({ part: PART.GEAR, pivot, color: METAL });
  b.box(x - t / 2, x + t / 2, y0, y1, z - t / 2, z + t / 2);
}

/** Narrow-body twinjet (~37.5 m long, 34 m span). */
export function buildAirliner() {
  const b = new GeoBuilder();
  const cy = 3.5;
  const rings = [
    { z: -19.5, rx: 0.06, ry: 0.06, cy: 3.22 },
    { z: -19.15, rx: 0.72, ry: 0.66, cy: 3.28 },
    { z: -18.6, rx: 1.18, ry: 1.12, cy: 3.36 },
    { z: -18.0, rx: 1.5, ry: 1.48, cy: 3.42 },
    { z: -17.1, rx: 1.78, ry: 1.8, cy: 3.47 },
    { z: -16.0, rx: 1.95, ry: 1.99, cy: cy },
    { z: -14.5, rx: 2.0, ry: 2.05, cy },
    { z: 8.0, rx: 2.0, ry: 2.05, cy },
    { z: 10.5, rx: 1.84, ry: 1.86, cy: 3.72 },
    { z: 13.0, rx: 1.42, ry: 1.38, cy: 4.12 },
    { z: 15.5, rx: 0.88, ry: 0.82, cy: 4.56 },
    { z: 17.6, rx: 0.34, ry: 0.34, cy: 4.92 },
    { z: 18.25, rx: 0.07, ry: 0.07, cy: 5.02 },
  ];
  b.set({ color: WHITE });
  b.tube(rings, 16, (z, a) => {
    const fromTop = Math.min(a, Math.PI * 2 - a); // 0 top … π bottom
    if (z > -18.4 && z < -17.4 && fromTop > 0.55 && fromTop < 1.45) return COCKPIT; // cockpit windows
    if (fromTop > 2.05) return BELLY;
    return WHITE;
  });
  windowStrip(b, -15.2, 9.4, cy + 0.55, 1.93, 0.3);
  cheatLine(b, -15.8, 10.2, cy - 0.35, 1.985, 0.22);
  // wings (low, swept 27°, dihedral 5°)
  b.set({ color: METAL, part: PART.BODY });
  const wRoot = { x: 1.6, y: 2.25, z: -4.3, c: 6.2, t: 0.7 };
  const wTip = { x: 17.0, y: 2.25 + 15.4 * Math.tan((5 * Math.PI) / 180), z: 3.45, c: 1.5, t: 0.2 };
  b.surface(wRoot, wTip, { colorTop: 0xdfe3e8, colorBottom: 0xb9c0c8 });
  // flaps: inboard trailing-edge strip, hinged at its leading edge (per-vertex pivot follows the sweep)
  for (const sx of [1, -1]) {
    const x0 = 2.1;
    const x1 = 10.2;
    const le = (x) => -4.3 + ((x - 1.6) / 15.4) * (3.45 + 4.3); // wing LE z at span x
    const ch = (x) => 6.2 + ((x - 1.6) / 15.4) * (1.5 - 6.2);
    const yy = (x) => 2.25 + (x - 1.6) * Math.tan((5 * Math.PI) / 180);
    const te0 = le(x0) + ch(x0);
    const te1 = le(x1) + ch(x1);
    const f = 1.25;
    b.set({ part: PART.FLAP, param: 1, color: 0xcfd5dc });
    const A = [sx * x0, yy(x0) - 0.05, te0];
    const B = [sx * x1, yy(x1) - 0.05, te1];
    const C = [sx * x1, yy(x1) - 0.1, te1 + f];
    const D = [sx * x0, yy(x0) - 0.1, te0 + f];
    b.flap(A, B, C, D);
    b.reset();
  }
  // winglets (sharklets), accent
  b.set({ color: WHITE, accent: 1 });
  b.surface({ x: 17.0, y: wTip.y, z: 3.3, c: 1.6, t: 0.16 }, { x: 17.25, y: wTip.y + 2.3, z: 4.6, c: 0.6, t: 0.08 }, { vertical: true, mirror: false });
  b.surface({ x: -17.0, y: wTip.y, z: 3.3, c: 1.6, t: 0.16 }, { x: -17.25, y: wTip.y + 2.3, z: 4.6, c: 0.6, t: 0.08 }, { vertical: true, mirror: false });
  b.reset();
  // engines + pylons
  for (const sx of [1, -1]) {
    const ex = sx * 5.75;
    const ey = 1.62;
    b.set({ color: WHITE, accent: 0.85 });
    b.tube(
      [
        { z: -7.65, rx: 0.88, ry: 0.88, cy: ey, cx: ex },
        { z: -7.4, rx: 1.04, ry: 1.04, cy: ey, cx: ex },
        { z: -5.4, rx: 1.02, ry: 1.02, cy: ey, cx: ex },
        { z: -3.9, rx: 0.74, ry: 0.74, cy: ey, cx: ex },
        { z: -3.2, rx: 0.3, ry: 0.3, cy: ey, cx: ex },
        { z: -2.9, rx: 0.02, ry: 0.02, cy: ey, cx: ex },
      ],
      10,
      (z) => (z < -7.45 ? METAL : z > -3.9 ? GREY : undefined),
    );
    // intake (dark disc)
    b.set({ color: DARK, accent: 0 });
    for (let j = 0; j < 10; j++) {
      const a0 = (j / 10) * Math.PI * 2;
      const a1 = ((j + 1) / 10) * Math.PI * 2;
      b.tri([ex, ey, -7.62], [ex + Math.sin(a1) * 0.86, ey + Math.cos(a1) * 0.86, -7.62], [ex + Math.sin(a0) * 0.86, ey + Math.cos(a0) * 0.86, -7.62]);
    }
    b.set({ color: 0xd8dce1 });
    b.box(ex - 0.18, ex + 0.18, ey + 0.8, 2.25 + (Math.abs(ex) - 1.6) * 0.087 - 0.1, -6.6, -2.2);
  }
  // horizontal stabiliser + fin (accent)
  b.set({ color: 0xe6e9ed, accent: 0 });
  b.surface({ x: 0.6, y: 4.62, z: 12.7, c: 3.7, t: 0.38 }, { x: 6.3, y: 5.2, z: 16.0, c: 1.4, t: 0.12 }, { colorTop: 0xe6e9ed, colorBottom: 0xc8cdd3 });
  b.set({ color: WHITE, accent: 1 });
  b.surface({ x: 0, y: 5.1, z: 10.0, c: 6.2, t: 0.5 }, { x: 0, y: 11.6, z: 14.5, c: 2.35, t: 0.18 }, { vertical: true, mirror: false });
  b.reset();
  // landing gear (collapses into its pivot when retracted)
  const mg = [3.8, 2.35, 0];
  for (const sx of [1, -1]) {
    const pivot = [sx * mg[0], mg[1], 0.2];
    strut(b, sx * 3.8, 0, 0.55, 2.3, 0.26, pivot);
    wheelPair(b, sx * 3.8, 0, 0.58, 0.38, 0.95, pivot);
  }
  const ng = [0, 1.9, -15.3];
  strut(b, 0, -15.3, 0.38, 1.9, 0.18, ng);
  wheelPair(b, 0, -15.3, 0.38, 0.24, 0.5, ng);
  b.reset();
  return b.build();
}

/** T-tail regional jet with rear-mounted engines (~32 m long, 23 m span). */
export function buildRegional() {
  const b = new GeoBuilder();
  const cy = 2.58;
  const rings = [
    { z: -16.5, rx: 0.05, ry: 0.05, cy: 2.4 },
    { z: -16.1, rx: 0.55, ry: 0.5, cy: 2.45 },
    { z: -15.4, rx: 0.95, ry: 0.92, cy: 2.5 },
    { z: -14.4, rx: 1.24, ry: 1.25, cy: 2.55 },
    { z: -13.2, rx: 1.35, ry: 1.38, cy },
    { z: 6.0, rx: 1.35, ry: 1.38, cy },
    { z: 9.5, rx: 1.18, ry: 1.18, cy: 2.8 },
    { z: 12.6, rx: 0.78, ry: 0.78, cy: 3.18 },
    { z: 14.9, rx: 0.33, ry: 0.33, cy: 3.46 },
    { z: 15.5, rx: 0.06, ry: 0.06, cy: 3.52 },
  ];
  b.set({ color: WHITE });
  b.tube(rings, 14, (z, a) => {
    const fromTop = Math.min(a, Math.PI * 2 - a);
    if (z > -15.6 && z < -14.8 && fromTop > 0.5 && fromTop < 1.45) return COCKPIT;
    if (fromTop > 2.1) return BELLY;
    return WHITE;
  });
  windowStrip(b, -13.0, 7.4, cy + 0.35, 1.33, 0.24);
  cheatLine(b, -13.4, 8.6, cy - 0.3, 1.36, 0.18);
  b.set({ color: METAL });
  const wRoot = { x: 1.1, y: 1.58, z: -2.7, c: 4.3, t: 0.52 };
  const wTip = { x: 11.6, y: 1.58 + 10.5 * 0.07, z: 2.4, c: 1.2, t: 0.14 };
  b.surface(wRoot, wTip, { colorTop: 0xdfe3e8, colorBottom: 0xb9c0c8 });
  b.set({ color: WHITE, accent: 1 });
  b.surface({ x: 11.6, y: wTip.y, z: 2.3, c: 1.3, t: 0.12 }, { x: 11.8, y: wTip.y + 1.3, z: 3.2, c: 0.5, t: 0.06 }, { vertical: true, mirror: false });
  b.surface({ x: -11.6, y: wTip.y, z: 2.3, c: 1.3, t: 0.12 }, { x: -11.8, y: wTip.y + 1.3, z: 3.2, c: 0.5, t: 0.06 }, { vertical: true, mirror: false });
  // flaps
  for (const sx of [1, -1]) {
    const le = (x) => -2.7 + ((x - 1.1) / 10.5) * 5.1;
    const ch = (x) => 4.3 + ((x - 1.1) / 10.5) * (1.2 - 4.3);
    const yy = (x) => 1.58 + (x - 1.1) * 0.07;
    const x0 = 1.5;
    const x1 = 6.8;
    const h0 = [sx * x0, yy(x0), le(x0) + ch(x0)];
    const h1 = [sx * x1, yy(x1), le(x1) + ch(x1)];
    b.set({ part: PART.FLAP, param: 1, color: 0xcfd5dc, accent: 0 });
    const A = [h0[0], h0[1] - 0.04, h0[2]];
    const B = [h1[0], h1[1] - 0.04, h1[2]];
    const C = [h1[0], h1[1] - 0.08, h1[2] + 0.9];
    const D = [h0[0], h0[1] - 0.08, h0[2] + 0.9];
    b.flap(A, B, C, D);
    b.reset();
  }
  // rear engines on stub pylons
  for (const sx of [1, -1]) {
    const ex = sx * 2.45;
    const ey = 3.3;
    b.set({ color: WHITE, accent: 0.85 });
    b.tube(
      [
        { z: 5.0, rx: 0.62, ry: 0.62, cy: ey, cx: ex },
        { z: 5.2, rx: 0.74, ry: 0.74, cy: ey, cx: ex },
        { z: 7.9, rx: 0.72, ry: 0.72, cy: ey, cx: ex },
        { z: 9.1, rx: 0.5, ry: 0.5, cy: ey, cx: ex },
        { z: 9.4, rx: 0.02, ry: 0.02, cy: ey, cx: ex },
      ],
      10,
      (z) => (z < 5.15 ? METAL : z > 8.9 ? GREY : undefined),
    );
    b.set({ color: DARK, accent: 0 });
    for (let j = 0; j < 10; j++) {
      const a0 = (j / 10) * Math.PI * 2;
      const a1 = ((j + 1) / 10) * Math.PI * 2;
      b.tri([ex, ey, 5.02], [ex + Math.sin(a1) * 0.6, ey + Math.cos(a1) * 0.6, 5.02], [ex + Math.sin(a0) * 0.6, ey + Math.cos(a0) * 0.6, 5.02]);
    }
    b.set({ color: 0xd8dce1 });
    b.box(Math.min(sx * 1.0, sx * 1.9), Math.max(sx * 1.0, sx * 1.9), ey - 0.15, ey + 0.15, 6.0, 8.2);
  }
  // T-tail
  b.set({ color: WHITE, accent: 1 });
  b.surface({ x: 0, y: 3.7, z: 9.1, c: 5.8, t: 0.42 }, { x: 0, y: 8.3, z: 12.8, c: 2.7, t: 0.2 }, { vertical: true, mirror: false });
  b.set({ color: 0xe6e9ed, accent: 0.6 });
  b.surface({ x: 0.1, y: 8.3, z: 12.6, c: 2.7, t: 0.22 }, { x: 4.2, y: 8.45, z: 14.4, c: 1.25, t: 0.1 });
  b.reset();
  // gear
  for (const sx of [1, -1]) {
    const pivot = [sx * 2.1, 1.65, 0.2];
    strut(b, sx * 2.1, 0, 0.42, 1.6, 0.2, pivot);
    wheelPair(b, sx * 2.1, 0, 0.44, 0.28, 0.6, pivot);
  }
  const ng = [0, 1.5, -13.4];
  strut(b, 0, -13.4, 0.3, 1.5, 0.14, ng);
  wheelPair(b, 0, -13.4, 0.3, 0.18, 0.36, ng);
  b.reset();
  return b.build();
}

/** High-wing single-engine GA aircraft (~8.3 m long, 11 m span), fixed gear. */
export function buildGA() {
  const b = new GeoBuilder();
  const rings = [
    { z: -3.25, rx: 0.02, ry: 0.02, cy: 1.15 },
    { z: -2.95, rx: 0.2, ry: 0.2, cy: 1.15 },
    { z: -2.85, rx: 0.46, ry: 0.47, cy: 1.18 },
    { z: -1.6, rx: 0.55, ry: 0.66, cy: 1.3 },
    { z: -0.7, rx: 0.58, ry: 0.74, cy: 1.46 },
    { z: 0.9, rx: 0.52, ry: 0.66, cy: 1.48 },
    { z: 2.6, rx: 0.3, ry: 0.42, cy: 1.56 },
    { z: 4.8, rx: 0.11, ry: 0.22, cy: 1.7 },
    { z: 5.3, rx: 0.04, ry: 0.08, cy: 1.74 },
  ];
  b.set({ color: WHITE });
  b.tube(rings, 8, (z, a) => {
    const fromTop = Math.min(a, Math.PI * 2 - a);
    if (z > -1.6 && z < -0.7 && fromTop < 1.2) return COCKPIT; // windshield
    if (z > -0.7 && z < 0.9 && fromTop > 0.55 && fromTop < 1.45) return WINDOW; // side windows
    if (z > -2.9 && z < 4.8 && fromTop > 1.5 && fromTop < 1.9) return undefined;
    if (z < -2.9) return METAL; // spinner
    return WHITE;
  });
  cheatLine(b, -2.6, 4.2, 1.18, 0.58, 0.16);
  // propeller disc (dithered blur)
  b.set({ part: PART.DISC, param: 0.28, color: 0x2a2a2a });
  for (let j = 0; j < 12; j++) {
    const a0 = (j / 12) * Math.PI * 2;
    const a1 = ((j + 1) / 12) * Math.PI * 2;
    b.tri2([0, 1.15, -3.0], [Math.sin(a1) * 0.95, 1.15 + Math.cos(a1) * 0.95, -3.0], [Math.sin(a0) * 0.95, 1.15 + Math.cos(a0) * 0.95, -3.0]);
  }
  b.reset();
  // high wing + struts
  b.set({ color: WHITE });
  b.surface({ x: 0.3, y: 2.22, z: -1.45, c: 1.55, t: 0.2 }, { x: 5.5, y: 2.36, z: -1.3, c: 1.15, t: 0.12 }, { colorTop: 0xf1f3f5, colorBottom: 0xd6dbe0 });
  b.set({ color: METAL });
  for (const sx of [1, -1]) {
    const p0 = [sx * 0.55, 0.95, -0.55];
    const p1 = [sx * 2.8, 2.15, -0.95];
    b.box(Math.min(p0[0], p1[0]), Math.max(p0[0], p1[0]), p0[1], p0[1] + 0.06, p0[2] - 0.04, p0[2] + 0.04, {
      top: { x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), z0: p1[2] - 0.04, z1: p1[2] + 0.04 },
    });
  }
  // tail
  b.set({ color: WHITE, accent: 0 });
  b.surface({ x: 0.1, y: 1.72, z: 4.1, c: 1.15, t: 0.1 }, { x: 1.75, y: 1.72, z: 4.4, c: 0.8, t: 0.06 });
  b.set({ color: WHITE, accent: 1 });
  b.surface({ x: 0, y: 1.85, z: 3.85, c: 1.45, t: 0.1 }, { x: 0, y: 3.0, z: 4.75, c: 0.75, t: 0.06 }, { vertical: true, mirror: false });
  b.reset();
  // fixed gear (part BODY: never retracts)
  b.set({ color: TYRE });
  b.cylX(-1.2, 0.2, 0, 0.2, 0.14, 8);
  b.cylX(1.2, 0.2, 0, 0.2, 0.14, 8);
  b.cylX(0, 0.18, -2.1, 0.18, 0.12, 8);
  b.set({ color: METAL });
  b.box(-1.25, -0.4, 0.3, 0.36, -0.05, 0.05);
  b.box(0.4, 1.25, 0.3, 0.36, -0.05, 0.05);
  b.box(-0.04, 0.04, 0.3, 0.72, -2.14, -2.06);
  b.reset();
  return b.build();
}

/** Light single-turbine tour helicopter (~10.5 m body, 10.7 m rotor). */
export function buildHeli() {
  const b = new GeoBuilder();
  b.set({ color: WHITE, accent: 1 });
  b.tube(
    [
      { z: -2.45, rx: 0.1, ry: 0.1, cy: 1.35 },
      { z: -2.15, rx: 0.62, ry: 0.66, cy: 1.4 },
      { z: -1.4, rx: 0.86, ry: 0.92, cy: 1.52 },
      { z: 0.5, rx: 0.86, ry: 0.96, cy: 1.62 },
      { z: 1.8, rx: 0.7, ry: 0.76, cy: 1.76 },
      { z: 2.5, rx: 0.3, ry: 0.32, cy: 1.98 },
      { z: 7.6, rx: 0.13, ry: 0.13, cy: 2.18 },
      { z: 7.9, rx: 0.05, ry: 0.05, cy: 2.2 },
    ],
    10,
    (z, a) => {
      const fromTop = Math.min(a, Math.PI * 2 - a);
      if (z < -0.2 && fromTop < 1.75 && z > -2.3) return COCKPIT; // big canopy
      if (z > -0.2 && z < 1.2 && fromTop > 0.7 && fromTop < 1.45) return WINDOW;
      if (fromTop > 2.3) return rgb(0x2b3036);
      return undefined;
    },
  );
  // engine cowling hump
  b.set({ color: WHITE, accent: 0 });
  b.box(-0.55, 0.55, 2.3, 2.75, -0.7, 1.6, { top: { x0: -0.4, x1: 0.4, z0: -0.4, z1: 1.3 } });
  b.set({ color: GREY });
  b.cylY(0, 0.25, 2.75, 3.12, 0.12, 6);
  // fins
  b.set({ color: WHITE, accent: 1 });
  b.surface({ x: 0, y: 2.1, z: 7.1, c: 0.8, t: 0.08 }, { x: 0, y: 3.2, z: 7.6, c: 0.5, t: 0.05 }, { vertical: true, mirror: false });
  b.surface({ x: 0.1, y: 2.05, z: 6.2, c: 0.55, t: 0.06 }, { x: 1.1, y: 2.05, z: 6.3, c: 0.45, t: 0.05 });
  // skids
  b.set({ color: GREY, accent: 0 });
  for (const sx of [1, -1]) {
    b.box(sx * 1.08 - 0.05, sx * 1.08 + 0.05, 0.0, 0.1, -1.7, 1.9);
    b.box(sx * 0.95 - 0.04, sx * 0.95 + 0.04, 0.1, 0.8, -0.95, -0.85);
    b.box(sx * 0.95 - 0.04, sx * 0.95 + 0.04, 0.1, 0.8, 0.95, 1.05);
  }
  // main rotor: 4 blades + faint blur disc
  const hub = [0, 3.14, 0.25];
  b.set({ part: PART.ROTOR, pivot: hub, param: Math.PI * 2 * 1.3, color: 0x2d3136 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const px = -dz;
    const pz = dx;
    const w = 0.15;
    const r0 = 0.25;
    const r1 = 5.35;
    const p0 = [hub[0] + dx * r0 + px * w, hub[1], hub[2] + dz * r0 + pz * w];
    const p1 = [hub[0] + dx * r1 + px * w, hub[1] - 0.12, hub[2] + dz * r1 + pz * w];
    const p2 = [hub[0] + dx * r1 - px * w, hub[1] - 0.12, hub[2] + dz * r1 - pz * w];
    const p3 = [hub[0] + dx * r0 - px * w, hub[1], hub[2] + dz * r0 - pz * w];
    b.quad2(p0, p1, p2, p3);
  }
  b.set({ part: PART.DISC, param: 0.12, pivot: [0, 0, 0], color: 0x3a3f45 });
  for (let j = 0; j < 16; j++) {
    const a0 = (j / 16) * Math.PI * 2;
    const a1 = ((j + 1) / 16) * Math.PI * 2;
    b.tri2([hub[0], hub[1] - 0.05, hub[2]], [hub[0] + Math.sin(a0) * 5.3, hub[1] - 0.1, hub[2] + Math.cos(a0) * 5.3], [hub[0] + Math.sin(a1) * 5.3, hub[1] - 0.1, hub[2] + Math.cos(a1) * 5.3]);
  }
  // tail rotor (spins about X)
  const tr = [0.22, 2.25, 7.55];
  b.set({ part: PART.TAILROTOR, pivot: tr, param: Math.PI * 2 * 5, color: 0x2d3136 });
  b.quad2([tr[0], tr[1] - 0.08, tr[2] - 0.8], [tr[0], tr[1] + 0.08, tr[2] - 0.8], [tr[0], tr[1] + 0.08, tr[2] + 0.8], [tr[0], tr[1] - 0.08, tr[2] + 0.8]);
  b.reset();
  return b.build();
}

// --- light layouts (body frame) ------------------------------------------------------------------------
// kind: 'navL' | 'navR' | 'tail' | 'strobe' | 'beacon' | 'land' | 'taxi'
// dir: body-frame direction for directional lights (null = omni)
const s55 = Math.sin((55 * Math.PI) / 180);
const c55 = Math.cos((55 * Math.PI) / 180);

export const AIRCRAFT_LIGHTS = {
  airliner: [
    { kind: 'navL', p: [-17.05, 3.6, 4.35], dir: [-s55, 0, -c55] },
    { kind: 'navR', p: [17.05, 3.6, 4.35], dir: [s55, 0, -c55] },
    { kind: 'tail', p: [0, 5.05, 18.35], dir: [0, 0, 1] },
    { kind: 'strobe', p: [-17.1, 3.62, 4.6] },
    { kind: 'strobe', p: [17.1, 3.62, 4.6] },
    { kind: 'strobe', p: [0, 5.05, 18.4], phase: 0.05 },
    { kind: 'beacon', p: [0, 5.62, -3.0] },
    { kind: 'beacon', p: [0, 1.4, 2.0], phase: 0.5 },
    { kind: 'land', p: [-2.9, 2.35, -3.9], dir: [0, -0.06, -1] },
    { kind: 'land', p: [2.9, 2.35, -3.9], dir: [0, -0.06, -1] },
    { kind: 'taxi', p: [0, 1.25, -15.45], dir: [0, -0.1, -1] },
  ],
  regional: [
    { kind: 'navL', p: [-11.7, 2.35, 3.3], dir: [-s55, 0, -c55] },
    { kind: 'navR', p: [11.7, 2.35, 3.3], dir: [s55, 0, -c55] },
    { kind: 'tail', p: [0, 3.55, 15.6], dir: [0, 0, 1] },
    { kind: 'strobe', p: [-11.75, 2.37, 3.5] },
    { kind: 'strobe', p: [11.75, 2.37, 3.5] },
    { kind: 'beacon', p: [0, 3.98, -2.0] },
    { kind: 'beacon', p: [0, 1.15, 1.5], phase: 0.5 },
    { kind: 'land', p: [-2.0, 1.7, -2.6], dir: [0, -0.06, -1] },
    { kind: 'land', p: [2.0, 1.7, -2.6], dir: [0, -0.06, -1] },
    { kind: 'taxi', p: [0, 0.9, -13.5], dir: [0, -0.1, -1] },
  ],
  ga: [
    { kind: 'navL', p: [-5.55, 2.36, -1.2], dir: [-s55, 0, -c55] },
    { kind: 'navR', p: [5.55, 2.36, -1.2], dir: [s55, 0, -c55] },
    { kind: 'tail', p: [0, 1.75, 5.35], dir: [0, 0, 1] },
    { kind: 'strobe', p: [-5.6, 2.38, -1.0] },
    { kind: 'strobe', p: [5.6, 2.38, -1.0] },
    { kind: 'beacon', p: [0, 3.05, 4.7] },
    { kind: 'land', p: [-2.2, 2.12, -1.5], dir: [0, -0.08, -1] },
  ],
  heli: [
    { kind: 'navL', p: [-1.15, 2.05, 6.3], dir: [-s55, 0, -c55] },
    { kind: 'navR', p: [1.15, 2.05, 6.3], dir: [s55, 0, -c55] },
    { kind: 'tail', p: [0, 2.2, 7.95], dir: [0, 0, 1] },
    { kind: 'beacon', p: [0, 3.25, 7.6] },
    { kind: 'strobe', p: [0, 0.65, 0.4] },
    { kind: 'land', p: [0, 0.8, -2.0], dir: [0, -0.3, -1] },
  ],
};
