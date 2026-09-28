// Quadrupeds for the films: horses (riding, draught), mules, camels and oxen. Each animal is one
// SDF-sculpted, vertex-coloured, skinned mesh (torso, neck and head sculpted as a single smooth form,
// legs meshed finer, tail) driven by a gait engine: walk, trot, canter, gallop (horses, mules),
// walk / pace (camels) and walk (oxen). Planted hooves come from two-bone IK in the stance phase;
// swing phases interpolate between lift-off and touch-down poses with joint flexion. Everything is
// a pure function of the distance travelled and t, so legs always match the ground speed.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { meshData } from "./sdf.js";
import { cached } from "./figures.js";
import { M } from "./props.js";
import { clamp, lerp, smoothstep, DEG, noise1 } from "./util.js";

// ---------------------------------------------------------------- SDF primitives
function ellF(c, r, rx = 0) {
  const cs = Math.cos(rx * DEG), sn = Math.sin(rx * DEG);
  return (x, y, z) => {
    const py = y - c[1], pz = z - c[2];
    // rotate the point by -rx about X into the ellipsoid frame
    const qy = py * cs + pz * sn, qz = -py * sn + pz * cs;
    const px = (x - c[0]) / r[0], ay = qy / r[1], az = qz / r[2];
    const k0 = Math.sqrt(px * px + ay * ay + az * az);
    const k1 = Math.sqrt((px / r[0]) ** 2 + (ay / r[1]) ** 2 + (az / r[2]) ** 2);
    return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  };
}
function capF(a, b, ra, rb = ra) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], L2 = bax * bax + bay * bay + baz * baz;
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / L2));
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
  };
}
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
// part: { f, bone, k, lo, hi, color?, sub?, cut? }
function E(c, r, bone, k = 0.05, o = {}) { const m = Math.max(r[0], r[1], r[2]); return { f: ellF(c, r, o.rx || 0), bone, k, lo: [c[0] - m, c[1] - m, c[2] - m], hi: [c[0] + m, c[1] + m, c[2] + m], ...o }; }
function C(a, b, ra, rb, bone, k = 0.04, o = {}) { const m = Math.max(ra, rb); return { f: capF(a, b, ra, rb), bone, k, lo: [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m], hi: [Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m], ...o }; }
const mx = (p, s) => [p[0] * s, p[1], p[2]];
function mirrorPart(make) { return [make(1, "L"), make(-1, "R")]; }
function boxDist(p, x, y, z) {
  const dx = Math.max(p.lo[0] - x, 0, x - p.hi[0]), dy = Math.max(p.lo[1] - y, 0, y - p.hi[1]), dz = Math.max(p.lo[2] - z, 0, z - p.hi[2]);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
function unionField(parts) {
  const add = parts.filter((p) => !p.sub), sub = parts.filter((p) => p.sub);
  const kmax = Math.max(...add.map((p) => p.k));
  return (x, y, z) => {
    let d = 1e9;
    for (const p of add) { if (boxDist(p, x, y, z) > d + kmax) continue; let v = p.f(x, y, z); if (p.cut) v = Math.max(v, -y + p.cut); d = smin(d, v, p.k); }
    for (const p of sub) { if (boxDist(p, x, y, z) > 0.05) continue; d = smax(d, -p.f(x, y, z), p.k); }
    return d;
  };
}

// ---------------------------------------------------------------- species
// Joints are [z, y] in the side view; legs at lateral x = ±side.x. Bones: name → [parent, [x, y, z]].
// Units metres, animal faces +Z, hooves on y = 0.
function horseSpec(o = {}) {
  const fx = 0.16, hx = 0.17;
  const head = o.mule ? 1.06 : 1;
  const torso = [
    E([0, 1.22, 0.02], [0.3, 0.33, 0.62], "body", 0.09),
    E([0, 1.24, 0.45], [0.27, 0.34, 0.4], "body", 0.09),
    E([0, 1.16, 0.74], [0.18, 0.2, 0.16], "body", 0.06),
    C([0, 1.48, 0.25], [0, 1.53, 0.62], 0.09, 0.07, "body", 0.08),
    C([0, 1.42, 0.3], [0, 1.43, -0.38], 0.12, 0.12, "body", 0.1),
    E([0, 1.08, -0.28], [0.27, 0.22, 0.34], "body", 0.1),
    E([0, 1.3, -0.62], [0.29, 0.29, 0.36], "croup", 0.09),
    C([0, 1.48, -0.38], [0, 1.47, -0.82], 0.1, 0.09, "croup", 0.08),
    ...mirrorPart((s) => E([0.19 * s, 1.46, -0.48], [0.09, 0.08, 0.12], "croup", 0.06)),
    ...mirrorPart((s) => E([0.1 * s, 1.24, -0.86], [0.12, 0.2, 0.14], "croup", 0.06)),
    ...mirrorPart((s, n) => E([0.19 * s, 1.1, -0.6], [0.12, 0.3, 0.27], "hip" + n, 0.08, { rx: 12 })),
    ...mirrorPart((s, n) => E([0.2 * s, 0.98, -0.47], [0.08, 0.1, 0.09], "hip" + n, 0.05)),
    ...mirrorPart((s, n) => E([0.17 * s, 1.28, 0.6], [0.1, 0.3, 0.16], "sh" + n, 0.07, { rx: -25 })),
    ...mirrorPart((s, n) => E([0.16 * s, 1.02, 0.55], [0.09, 0.14, 0.13], "sh" + n, 0.06)),
    // neck
    E([0, 1.45, 0.78], [0.17, 0.3, 0.23], "neck1", 0.1, { rx: 40 }),
    E([0, 1.68, 0.98], [0.125, 0.22, 0.17], "neck1", 0.08, { rx: 45 }),
    E([0, 1.87, 1.14], [0.1, 0.15, 0.12], "neck2", 0.07, { rx: 40 }),
    C([0, 1.6, 0.58], [0, 1.86, 0.96], 0.075, 0.06, "neck1", 0.06),
    C([0, 1.86, 0.96], [0, 2.02, 1.2], 0.06, 0.05, "neck2", 0.05),
    C([0, 1.3, 0.9], [0, 1.72, 1.18], 0.1, 0.06, "neck1", 0.06),
    // head
    E([0, 1.98, 1.3], [0.095, 0.1, 0.12], "head", 0.05),
    E([0, 1.83, 1.26], [0.1, 0.12, 0.12], "head", 0.05),
    ...mirrorPart((s) => E([0.065 * s, 1.82, 1.26], [0.04, 0.09, 0.09], "head", 0.03)),
    C([0, 1.93, 1.37], [0, 1.55, 1.58 * head - 0.0], 0.075, 0.062, "head", 0.05),
    E([0, 1.48, 1.6 * head], [0.07, 0.075, 0.08], "head", 0.04, { tag: "muzzle" }),
    C([0, 1.74, 1.3], [0, 1.45, 1.54 * head], 0.05, 0.04, "head", 0.04, { tag: "muzzle" }),
    ...mirrorPart((s) => (o.mule ? E([0.07 * s, 2.2, 1.22], [0.035, 0.15, 0.05], "head", 0.02, { rx: -12 }) : E([0.055 * s, 2.12, 1.25], [0.028, 0.08, 0.04], "head", 0.02, { rx: 10 }))),
    ...mirrorPart((s) => E([0.085 * s, 1.93, 1.36], [0.026, 0.022, 0.03], "head", 0.012, { tag: "eye" })),
    ...mirrorPart((s) => E([0.04 * s, 1.49, 1.665 * head], [0.018, 0.022, 0.02], "head", 0.01, { sub: true })),
    // mane (roached military mane), forelock, dock of the tail
    C([-0.02, 1.64, 0.6], [-0.03, 1.87, 0.94], 0.05, 0.048, "neck1", 0.025, { tag: "hair" }),
    C([-0.03, 1.87, 0.94], [-0.025, 2.02, 1.17], 0.048, 0.04, "neck2", 0.025, { tag: "hair" }),
    E([0, 2.06, 1.35], [0.03, 0.05, 0.03], "head", 0.015, { rx: 30, tag: "hair" }),
    C([0, 1.47, -0.92], [0, 1.4, -1.0], 0.06, 0.05, "tail1", 0.04, { tag: "hair" }),
  ];
  const leg = (fore, s, n) => {
    const x = (fore ? fx : hx) * s;
    if (fore) return [
      C([x, 1.02, 0.52], [x, 0.56, 0.54], 0.075, 0.048, "fa" + n, 0.04),
      E([x, 0.88, 0.555], [0.065, 0.14, 0.08], "fa" + n, 0.04),
      E([x, 1.04, 0.5], [0.07, 0.08, 0.08], "sh" + n, 0.04),
      E([x, 0.52, 0.54], [0.052, 0.06, 0.058], "fa" + n, 0.03),
      C([x, 0.5, 0.542], [x, 0.23, 0.545], 0.034, 0.032, "ca" + n, 0.02),
      C([x, 0.48, 0.512], [x, 0.23, 0.522], 0.022, 0.022, "ca" + n, 0.02),
      E([x, 0.2, 0.542], [0.042, 0.05, 0.052], "pa" + n, 0.02),
      C([x, 0.2, 0.548], [x, 0.075, 0.585], 0.036, 0.034, "pa" + n, 0.02),
      C([x, 0.07, 0.588], [x, 0.012, 0.606], 0.046, 0.062, "pa" + n, 0.015, { cut: 0.0, tag: "hoof" }),
    ];
    return [
      C([x, 0.98, -0.5], [x, 0.6, -0.85], 0.085, 0.05, "ga" + n, 0.04),
      E([x, 0.85, -0.63], [0.07, 0.15, 0.1], "ga" + n, 0.04, { rx: 40 }),
      E([x, 1.0, -0.5], [0.08, 0.09, 0.09], "hip" + n, 0.04),
      E([x, 0.57, -0.87], [0.045, 0.07, 0.065], "ga" + n, 0.03),
      C([x, 0.6, -0.88], [x, 0.64, -0.94], 0.03, 0.028, "ga" + n, 0.02),
      C([x, 0.52, -0.872], [x, 0.23, -0.845], 0.036, 0.034, "hc" + n, 0.02),
      C([x, 0.5, -0.9], [x, 0.23, -0.87], 0.022, 0.022, "hc" + n, 0.02),
      E([x, 0.2, -0.845], [0.042, 0.05, 0.052], "hp" + n, 0.02),
      C([x, 0.2, -0.843], [x, 0.075, -0.805], 0.035, 0.033, "hp" + n, 0.02),
      C([x, 0.07, -0.802], [x, 0.012, -0.785], 0.045, 0.06, "hp" + n, 0.015, { cut: 0.0, tag: "hoof" }),
    ];
  };
  const bones = {
    body: ["root", [0, 1.25, 0.05]], croup: ["body", [0, 1.4, -0.3]],
    neck1: ["body", [0, 1.4, 0.7]], neck2: ["neck1", [0, 1.75, 1.0]], head: ["neck2", [0, 1.98, 1.24]],
    tail1: ["croup", [0, 1.47, -0.93]], tail2: ["tail1", [0, 1.1, -1.05]],
  };
  const legs = [];
  for (const [s, n] of [[1, "L"], [-1, "R"]]) {
    bones["sh" + n] = ["body", [fx * s, 1.48, 0.62]]; bones["fa" + n] = ["sh" + n, [fx * s, 1.0, 0.52]]; bones["ca" + n] = ["fa" + n, [fx * s, 0.52, 0.54]]; bones["pa" + n] = ["ca" + n, [fx * s, 0.21, 0.545]];
    bones["hip" + n] = ["croup", [hx * s, 1.3, -0.6]]; bones["ga" + n] = ["hip" + n, [hx * s, 0.98, -0.49]]; bones["hc" + n] = ["ga" + n, [hx * s, 0.56, -0.87]]; bones["hp" + n] = ["hc" + n, [hx * s, 0.21, -0.845]];
    legs.push({ id: n + "F", fore: true, bones: ["sh" + n, "fa" + n, "ca" + n, "pa" + n], J: [[0.62, 1.48], [0.52, 1.0], [0.54, 0.52], [0.545, 0.21], [0.6, 0.0]] });
    legs.push({ id: n + "H", fore: false, bones: ["hip" + n, "ga" + n, "hc" + n, "hp" + n], J: [[-0.6, 1.3], [-0.49, 0.98], [-0.87, 0.56], [-0.845, 0.21], [-0.795, 0.0]] });
  }
  const legParts = [];
  for (const [s, n] of [[1, "L"], [-1, "R"]]) {
    legParts.push({ parts: leg(true, s, n), bounds: [[fx * s - 0.1, 0, 0.4], [fx * s + 0.1, 1.14, 0.7]] });
    legParts.push({ parts: leg(false, s, n), bounds: [[hx * s - 0.12, 0, -1.0], [hx * s + 0.12, 1.12, -0.36]] });
  }
  return {
    torso, torsoBounds: [[-0.4, 0.72, -1.08], [0.4, 2.3, 1.76]], legParts, bones, legs,
    tail: { pts: [[0, 1.46, -0.94], [0, 1.36, -1.04], [0, 1.02, -1.1], [0, 0.66, -1.08]], r: [0.05, 0.07, 0.09, 0.05], split: 1.1 },
    saddle: [0, 1.6, 0.14], withers: 1.6, gaits: HORSE_GAITS,
  };
}
const HORSE_GAITS = {
  // v0 m/s, stride m, sweep: stance travel m, off: leg phase offsets, flex: swing flexion (deg)
  walk: { v0: 1.6, stride: 1.75, sweep: 1.05, off: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 }, bob: 0.014, bobN: 2, pitch: 0.6, nod: 5, nodN: 2, lift: [6, 22, 55, 35], hlift: [8, 16, 45, 30], tail: 0.1 },
  trot: { v0: 3.8, stride: 2.6, sweep: 1.15, off: { LF: 0, RH: 0.02, RF: 0.5, LH: 0.52 }, bob: 0.045, bobN: 2, pitch: 1, nod: 2, nodN: 2, lift: [10, 44, 100, 50], hlift: [14, 30, 70, 46], tail: 0.25 },
  canter: { v0: 6.0, stride: 3.4, sweep: 1.15, off: { LH: 0, RH: 0.28, LF: 0.3, RF: 0.56 }, bob: 0.07, bobN: 1, pitch: 4, nod: 7, nodN: 1, lift: [10, 40, 95, 50], hlift: [14, 30, 72, 48], tail: 0.5 },
  gallop: { v0: 12, stride: 5.8, sweep: 1.55, off: { LH: 0, RH: 0.11, LF: 0.36, RF: 0.47 }, bob: 0.08, bobN: 1, pitch: 6, nod: 9, nodN: 1, lift: [14, 52, 112, 58], hlift: [18, 38, 88, 55], tail: 0.9 },
};

// Dromedary: long legs, deep narrow chest, single hump, long U-shaped neck.
function camelSpec() {
  const fx = 0.15, hx = 0.15;
  const torso = [
    E([0, 1.6, 0.05], [0.33, 0.36, 0.66], "body", 0.12),
    E([0, 1.56, 0.5], [0.27, 0.42, 0.34], "body", 0.12),
    E([0, 1.2, 0.52], [0.12, 0.1, 0.16], "body", 0.08, { tag: "pad" }),
    E([0, 2.02, -0.06], [0.27, 0.36, 0.46], "body", 0.2, { tag: "hump" }),
    E([0, 1.52, -0.22], [0.29, 0.28, 0.42], "body", 0.12),
    E([0, 1.7, -0.55], [0.27, 0.3, 0.3], "croup", 0.1),
    ...mirrorPart((s, n) => E([0.17 * s, 1.42, -0.52], [0.12, 0.36, 0.22], "hip" + n, 0.09, { rx: 5 })),
    ...mirrorPart((s, n) => E([0.18 * s, 1.52, 0.52], [0.11, 0.34, 0.16], "sh" + n, 0.08, { rx: -10 })),
    // neck: deep at the chest, dipping forward and down, then rising to the head
    E([0, 1.64, 0.8], [0.16, 0.27, 0.24], "neck1", 0.12, { rx: -35 }),
    C([0, 1.62, 0.8], [0, 1.44, 1.12], 0.15, 0.12, "neck1", 0.09),
    C([0, 1.44, 1.12], [0, 1.7, 1.45], 0.115, 0.095, "neck2", 0.08),
    C([0, 1.7, 1.45], [0, 2.0, 1.55], 0.095, 0.082, "neck2", 0.06),
    // head
    E([0, 2.08, 1.62], [0.09, 0.1, 0.13], "head", 0.05),
    C([0, 2.06, 1.66], [0, 1.98, 1.95], 0.075, 0.06, "head", 0.05),
    E([0, 1.97, 1.96], [0.065, 0.065, 0.075], "head", 0.04, { tag: "muzzle" }),
    C([0, 1.97, 1.62], [0, 1.9, 1.9], 0.045, 0.04, "head", 0.03, { tag: "muzzle" }),
    ...mirrorPart((s) => E([0.07 * s, 2.18, 1.55], [0.02, 0.045, 0.025], "head", 0.015)),
    ...mirrorPart((s) => E([0.08 * s, 2.12, 1.68], [0.022, 0.02, 0.025], "head", 0.012, { tag: "eye" })),
    C([0, 1.7, -0.8], [0, 1.4, -0.86], 0.045, 0.03, "tail1", 0.03, { tag: "hair" }),
  ];
  const leg = (fore, s, n) => {
    const x = (fore ? fx : hx) * s;
    if (fore) return [
      C([x, 1.32, 0.55], [x, 0.72, 0.56], 0.085, 0.045, "fa" + n, 0.05),
      E([x, 1.18, 0.56], [0.075, 0.18, 0.085], "fa" + n, 0.05),
      E([x, 0.7, 0.565], [0.05, 0.06, 0.06], "fa" + n, 0.03, { tag: "pad" }),
      C([x, 0.68, 0.565], [x, 0.18, 0.57], 0.042, 0.036, "ca" + n, 0.02),
      E([x, 0.16, 0.57], [0.04, 0.045, 0.05], "pa" + n, 0.02),
      C([x, 0.15, 0.575], [x, 0.05, 0.62], 0.035, 0.035, "pa" + n, 0.02),
      E([x, 0.04, 0.63], [0.095, 0.045, 0.12], "pa" + n, 0.025, { cut: 0.0, tag: "foot" }),
    ];
    return [
      C([x, 1.25, -0.5], [x, 0.78, -0.68], 0.09, 0.045, "ga" + n, 0.05),
      E([x, 1.1, -0.56], [0.075, 0.17, 0.095], "ga" + n, 0.05, { rx: 20 }),
      E([x, 0.76, -0.69], [0.045, 0.06, 0.06], "ga" + n, 0.03),
      C([x, 0.74, -0.69], [x, 0.18, -0.66], 0.042, 0.036, "hc" + n, 0.02),
      E([x, 0.16, -0.66], [0.04, 0.045, 0.05], "hp" + n, 0.02),
      C([x, 0.15, -0.655], [x, 0.05, -0.61], 0.034, 0.034, "hp" + n, 0.02),
      E([x, 0.04, -0.6], [0.09, 0.045, 0.11], "hp" + n, 0.025, { cut: 0.0, tag: "foot" }),
    ];
  };
  const bones = {
    body: ["root", [0, 1.6, 0.05]], croup: ["body", [0, 1.65, -0.3]],
    neck1: ["body", [0, 1.7, 0.72]], neck2: ["neck1", [0, 1.52, 1.12]], head: ["neck2", [0, 2.02, 1.52]],
    tail1: ["croup", [0, 1.68, -0.8]], tail2: ["tail1", [0, 1.35, -0.86]],
  };
  const legs = [];
  for (const [s, n] of [[1, "L"], [-1, "R"]]) {
    bones["sh" + n] = ["body", [fx * s, 1.72, 0.56]]; bones["fa" + n] = ["sh" + n, [fx * s, 1.32, 0.55]]; bones["ca" + n] = ["fa" + n, [fx * s, 0.7, 0.565]]; bones["pa" + n] = ["ca" + n, [fx * s, 0.17, 0.57]];
    bones["hip" + n] = ["croup", [hx * s, 1.62, -0.52]]; bones["ga" + n] = ["hip" + n, [hx * s, 1.25, -0.5]]; bones["hc" + n] = ["ga" + n, [hx * s, 0.76, -0.69]]; bones["hp" + n] = ["hc" + n, [hx * s, 0.17, -0.66]];
    legs.push({ id: n + "F", fore: true, bones: ["sh" + n, "fa" + n, "ca" + n, "pa" + n], J: [[0.56, 1.72], [0.55, 1.32], [0.565, 0.7], [0.57, 0.17], [0.63, 0.0]] });
    legs.push({ id: n + "H", fore: false, bones: ["hip" + n, "ga" + n, "hc" + n, "hp" + n], J: [[-0.52, 1.62], [-0.5, 1.25], [-0.69, 0.76], [-0.66, 0.17], [-0.6, 0.0]] });
  }
  const legParts = [];
  for (const [s, n] of [[1, "L"], [-1, "R"]]) {
    legParts.push({ parts: leg(true, s, n), bounds: [[fx * s - 0.12, 0, 0.42], [fx * s + 0.12, 1.42, 0.76]] });
    legParts.push({ parts: leg(false, s, n), bounds: [[hx * s - 0.12, 0, -0.84], [hx * s + 0.12, 1.36, -0.38]] });
  }
  return {
    torso, torsoBounds: [[-0.36, 1.05, -0.95], [0.36, 2.36, 2.04]], legParts, bones, legs,
    tail: { pts: [[0, 1.68, -0.8], [0, 1.5, -0.86], [0, 1.2, -0.87]], r: [0.03, 0.035, 0.05], split: 1.4 },
    saddle: [0, 2.3, -0.02], withers: 1.95, gaits: CAMEL_GAITS, camel: true,
  };
}
const CAMEL_GAITS = {
  walk: { v0: 1.4, stride: 2.0, sweep: 1.05, off: { LH: 0, LF: 0.12, RH: 0.5, RF: 0.62 }, bob: 0.03, bobN: 2, pitch: 1.5, nod: 5, nodN: 2, lift: [4, 16, 45, 30], hlift: [6, 14, 40, 26], tail: 0.1, roll: 2.5 },
  pace: { v0: 4.5, stride: 3.2, sweep: 1.1, off: { LH: 0, LF: 0.05, RH: 0.5, RF: 0.55 }, bob: 0.05, bobN: 2, pitch: 1.5, nod: 6, nodN: 2, lift: [8, 30, 75, 40], hlift: [10, 22, 62, 36], tail: 0.3, roll: 4 },
  gallop: { v0: 9, stride: 4.6, sweep: 1.15, off: { LH: 0, RH: 0.12, LF: 0.38, RF: 0.5 }, bob: 0.08, bobN: 1, pitch: 4, nod: 10, nodN: 1, lift: [10, 38, 90, 48], hlift: [12, 28, 72, 44], tail: 0.6 },
};

// Ox / draught bullock (also water buffalo): low, heavy, deep dewlap, horns.
function oxSpec(o = {}) {
  const fx = 0.2, hx = 0.2;
  const buff = !!o.buffalo;
  const torso = [
    E([0, 1.08, 0.05], [0.36, 0.38, 0.72], "body", 0.1),
    E([0, 1.08, 0.5], [0.34, 0.42, 0.42], "body", 0.1),
    C([0, 1.32, 0.55], [0, 1.36, -0.4], 0.14, 0.14, "body", 0.1),
    E([0, 1.4, 0.52], [0.18, 0.12, 0.22], "body", 0.08),
    E([0, 1.12, -0.62], [0.33, 0.32, 0.36], "croup", 0.1),
    ...mirrorPart((s) => E([0.24 * s, 1.36, -0.6], [0.08, 0.08, 0.1], "croup", 0.05)),
    ...mirrorPart((s, n) => E([0.22 * s, 0.94, -0.62], [0.12, 0.28, 0.26], "hip" + n, 0.08)),
    ...mirrorPart((s, n) => E([0.2 * s, 1.0, 0.62], [0.1, 0.28, 0.16], "sh" + n, 0.07, { rx: -15 })),
    E([0, 0.8, 0.55], [0.1, 0.2, 0.22], "neck1", 0.08, { tag: "dewlap" }),
    // short thick neck carried low, heavy head
    E([0, 1.2, 0.95], [0.2, 0.28, 0.24], "neck1", 0.1, { rx: 10 }),
    E([0, 1.1, 1.2], [0.15, 0.2, 0.18], "neck2", 0.08),
    E([0, 1.12, 1.36], [0.13, 0.13, 0.13], "head", 0.06),
    C([0, 1.1, 1.4], [0, 0.86, 1.56], 0.1, 0.085, "head", 0.05),
    E([0, 0.84, 1.58], [0.1, 0.08, 0.08], "head", 0.04, { tag: "muzzle" }),
    ...mirrorPart((s) => E([0.14 * s, 1.14, 1.34], [0.06, 0.03, 0.04], "head", 0.02, { rx: 10 })),
    ...mirrorPart((s) => E([0.1 * s, 1.08, 1.45], [0.024, 0.022, 0.026], "head", 0.012, { tag: "eye" })),
    ...mirrorPart((s) => (buff
      ? C([0.1 * s, 1.24, 1.36], [0.34 * s, 1.26, 1.18], 0.045, 0.02, "head", 0.02, { tag: "horn" })
      : C([0.1 * s, 1.24, 1.36], [0.3 * s, 1.36, 1.36], 0.04, 0.018, "head", 0.02, { tag: "horn" }))),
    C([0, 1.36, -0.94], [0, 1.24, -1.0], 0.05, 0.04, "tail1", 0.03),
  ];
  const leg = (fore, s, n) => {
    const x = (fore ? fx : hx) * s;
    if (fore) return [
      C([x, 0.86, 0.58], [x, 0.44, 0.6], 0.08, 0.055, "fa" + n, 0.04),
      E([x, 0.42, 0.6], [0.055, 0.06, 0.06], "fa" + n, 0.03),
      C([x, 0.4, 0.6], [x, 0.16, 0.6], 0.042, 0.04, "ca" + n, 0.02),
      E([x, 0.14, 0.6], [0.048, 0.05, 0.055], "pa" + n, 0.02),
      C([x, 0.13, 0.605], [x, 0.03, 0.64], 0.045, 0.05, "pa" + n, 0.02, { cut: 0.0, tag: "hoof" }),
    ];
    return [
      C([x, 0.8, -0.58], [x, 0.48, -0.78], 0.09, 0.055, "ga" + n, 0.04),
      E([x, 0.46, -0.78], [0.05, 0.06, 0.06], "ga" + n, 0.03),
      C([x, 0.44, -0.78], [x, 0.16, -0.76], 0.042, 0.04, "hc" + n, 0.02),
      E([x, 0.14, -0.76], [0.048, 0.05, 0.055], "hp" + n, 0.02),
      C([x, 0.13, -0.755], [x, 0.03, -0.72], 0.045, 0.05, "hp" + n, 0.02, { cut: 0.0, tag: "hoof" }),
    ];
  };
  const bones = {
    body: ["root", [0, 1.1, 0.05]], croup: ["body", [0, 1.2, -0.3]],
    neck1: ["body", [0, 1.15, 0.7]], neck2: ["neck1", [0, 1.12, 1.08]], head: ["neck2", [0, 1.18, 1.3]],
    tail1: ["croup", [0, 1.36, -0.95]], tail2: ["tail1", [0, 0.95, -1.02]],
  };
  const legs = [];
  for (const [s, n] of [[1, "L"], [-1, "R"]]) {
    bones["sh" + n] = ["body", [fx * s, 1.2, 0.62]]; bones["fa" + n] = ["sh" + n, [fx * s, 0.86, 0.58]]; bones["ca" + n] = ["fa" + n, [fx * s, 0.42, 0.6]]; bones["pa" + n] = ["ca" + n, [fx * s, 0.15, 0.6]];
    bones["hip" + n] = ["croup", [hx * s, 1.1, -0.62]]; bones["ga" + n] = ["hip" + n, [hx * s, 0.8, -0.58]]; bones["hc" + n] = ["ga" + n, [hx * s, 0.46, -0.78]]; bones["hp" + n] = ["hc" + n, [hx * s, 0.15, -0.76]];
    legs.push({ id: n + "F", fore: true, bones: ["sh" + n, "fa" + n, "ca" + n, "pa" + n], J: [[0.62, 1.2], [0.58, 0.86], [0.6, 0.42], [0.6, 0.15], [0.63, 0.0]] });
    legs.push({ id: n + "H", fore: false, bones: ["hip" + n, "ga" + n, "hc" + n, "hp" + n], J: [[-0.62, 1.1], [-0.58, 0.8], [-0.78, 0.46], [-0.76, 0.15], [-0.72, 0.0]] });
  }
  const legParts = [];
  for (const [s, n] of [[1, "L"], [-1, "R"]]) {
    legParts.push({ parts: leg(true, s, n), bounds: [[fx * s - 0.12, 0, 0.44], [fx * s + 0.12, 0.96, 0.76]] });
    legParts.push({ parts: leg(false, s, n), bounds: [[hx * s - 0.13, 0, -0.92], [hx * s + 0.13, 0.92, -0.42]] });
  }
  return {
    torso, torsoBounds: [[-0.44, 0.56, -1.1], [0.44, 1.56, 1.72]], legParts, bones, legs,
    tail: { pts: [[0, 1.36, -0.96], [0, 1.1, -1.03], [0, 0.62, -1.04]], r: [0.03, 0.03, 0.05], split: 1.0 },
    saddle: [0, 1.46, 0.1], withers: 1.42, gaits: OX_GAITS, ox: true,
  };
}
const OX_GAITS = {
  walk: { v0: 1.1, stride: 1.4, sweep: 0.85, off: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 }, bob: 0.012, bobN: 2, pitch: 0.6, nod: 4, nodN: 2, lift: [4, 16, 45, 30], hlift: [6, 12, 38, 26], tail: 0.1, roll: 1.5 },
};

// ---------------------------------------------------------------- coats
export const COATS = {
  bay: { body: 0x4c3626, points: 0x1a1512, hair: 0x14110e, muzzle: 0x2a201a, hoof: 0x2a2622 },
  darkbay: { body: 0x3a2618, points: 0x151210, hair: 0x100e0c, muzzle: 0x1e1814, hoof: 0x2a2622 },
  chestnut: { body: 0x5e3a22, points: 0x56341e, hair: 0x4a2a16, muzzle: 0x3e281a, hoof: 0x3a3228 },
  black: { body: 0x1e1c1a, points: 0x161412, hair: 0x100f0e, muzzle: 0x1a1816, hoof: 0x242220 },
  grey: { body: 0x8e8c86, points: 0x5a5854, hair: 0xb0aca4, muzzle: 0x4a4644, hoof: 0x3a3632 },
  dun: { body: 0x9a7e56, points: 0x2a2018, hair: 0x2a2018, muzzle: 0x4a3a2a, hoof: 0x3a3228 },
  mule: { body: 0x4a3c30, points: 0x2a221c, hair: 0x2a221c, muzzle: 0x6a5c4c, hoof: 0x2a2622 },
  camel: { body: 0xa88a62, points: 0x9a7c56, hair: 0x7a5e40, muzzle: 0x8a7050, hoof: 0x6a5a48, pad: 0x6a5642 },
  camelDark: { body: 0x7a5e40, points: 0x6a5036, hair: 0x4a3626, muzzle: 0x5a4430, hoof: 0x4a3c30, pad: 0x3a2e24 },
  ox: { body: 0x8a7a64, points: 0x6a5c4a, hair: 0x3a3028, muzzle: 0x3a322a, hoof: 0x2a2622, horn: 0xc8bca0 },
  oxDark: { body: 0x4a3a2c, points: 0x3a2e24, hair: 0x2a221a, muzzle: 0x2a2420, hoof: 0x1e1c1a, horn: 0xb8ac90 },
  buffalo: { body: 0x2a2826, points: 0x222020, hair: 0x1a1918, muzzle: 0x1e1c1c, hoof: 0x161514, horn: 0x3a3632 },
};

// ---------------------------------------------------------------- geometry: sculpt, skin, colour
function tailGeometry(spec, boneIndex) {
  const T = spec.tail;
  const curve = new THREE.CatmullRomCurve3(T.pts.map((p) => new THREE.Vector3(...p)));
  const seg = 16, rad = 8;
  const pos = [], nor = [], idx = [];
  const frames = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u);
    const r = lerp(T.r[Math.min(T.r.length - 1, Math.floor(u * (T.r.length - 1)))], T.r[Math.min(T.r.length - 1, Math.ceil(u * (T.r.length - 1)))], (u * (T.r.length - 1)) % 1);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      const n = new THREE.Vector3().addScaledVector(N, dx).addScaledVector(B, dy).normalize();
      const p = c.clone().addScaledVector(N, dx * r).addScaledVector(B, dy * r);
      p.x *= 0.7;
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const n = pos.length / 3;
  const si = new Float32Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const y = pos[i * 3 + 1];
    const w2 = smoothstep(T.split + 0.12, T.split - 0.12, y);
    si[i * 4] = boneIndex.tail1; si[i * 4 + 1] = boneIndex.tail2; sw[i * 4] = 1 - w2; sw[i * 4 + 1] = w2;
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), si, sw, tag: "hair" };
}


// ---------------------------------------------------------------- tack (skinned rigidly into the animal's mesh)
const TACK_COL = { leather: 0x4a2c18, brass: 0x9a7a3a, iron: 0x3a3a3a, collar: 0x1e1612, rope: 0x3a3024, wood: 0x5a4028, cloak: 0x4a4a3a, box: 0x4a4030 };
function arcPlate(rx0, ry0, rx1, ry1, a0, a1, cy, len, n = 24) {
  const sh = new THREE.Shape();
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * DEG; const x = Math.cos(a) * rx1, y = cy + Math.sin(a) * ry1; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n) * DEG; sh.lineTo(Math.cos(a) * rx0, cy + Math.sin(a) * ry0); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -len / 2);
  return g;
}
function ringGeo(rx, ry, r, n = 28, arc = Math.PI * 2) { const g = new THREE.TorusGeometry(1, r, 5, n, arc); const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); const rr = Math.hypot(x, y) || 1; const k = (rr - 1); const ux = x / rr, uy = y / rr; pos.setXY(i, ux * (rx + k), uy * (ry + k)); } g.computeVertexNormals(); return g; }
function tackChunks(kind, spec, tack, boneIndex, o = {}) {
  const out = [];
  const bp = Object.fromEntries(Object.entries(spec.bones).map(([n, v]) => [n, v[1]]));
  const rigid = (geo, bone, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.scale(...scl);
    g.rotateX(rot[0] * DEG); g.rotateY(rot[1] * DEG); g.rotateZ(rot[2] * DEG);
    g.translate(...pos);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const si = new Float32Array(n * 4), sw = new Float32Array(n * 4), cols = new Float32Array(n * 3), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { si[i * 4] = boneIndex[bone]; sw[i * 4] = 1; cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
    const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i;
    out.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, idx, si, sw, cols });
  };
  // a strap between two bones: tube whose vertices blend from bone a to bone b along its length
  const strap = (pA, pB, boneA, boneB, r, color, sag = 0) => {
    const seg = 10, rad = 4;
    const pos = [], nor = [], si = [], sw = [], cols = [];
    const A = new THREE.Vector3(...pA), Bv = new THREE.Vector3(...pB), d = Bv.clone().sub(A), up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(d, up).normalize(), nrm = new THREE.Vector3().crossVectors(side, d).normalize();
    const c = new THREE.Color(color);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, P = A.clone().lerp(Bv, u); P.y -= Math.sin(Math.PI * u) * sag;
      const wB = smoothstep(0.15, 0.85, u);
      for (let j = 0; j < rad; j++) {
        const a = (j / rad) * Math.PI * 2, n3 = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(nrm, Math.sin(a));
        pos.push(P.x + n3.x * r, P.y + n3.y * r, P.z + n3.z * r); nor.push(n3.x, n3.y, n3.z);
        si.push(boneIndex[boneA], boneIndex[boneB], 0, 0); sw.push(1 - wB, wB, 0, 0); cols.push(c.r, c.g, c.b);
      }
    }
    const idx = [];
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + ((j + 1) % rad), cc = a + rad, dd = b + rad; idx.push(a, cc, b, b, cc, dd); }
    out.push({ pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), si: new Float32Array(si), sw: new Float32Array(sw), cols: new Float32Array(cols) });
  };
  const L = TACK_COL.leather, BR = TACK_COL.brass, IR = TACK_COL.iron;
  const hs = spec.saddle;
  const horseLike = !spec.camel && !spec.ox;
  const hk = kind === "mule" ? 1.06 : 1;
  if (horseLike && (tack === "riding" || tack === "draught" || tack === "pack")) {
    // bridle: crownpiece behind the ears, browband, noseband, cheek pieces, throatlatch, bit rings
    rigid(ringGeo(0.1, 0.11, 0.011), "head", L, [0, 1.95, 1.3], [60, 0, 0]);
    rigid(ringGeo(0.08, 0.075, 0.011), "head", L, [0, 1.64, 1.49 * hk], [60, 0, 0]);
    for (const sx of [1, -1]) {
      rigid(new THREE.CylinderGeometry(0.009, 0.009, 0.46, 5), "head", L, [sx * 0.086, 1.745, 1.4], [-25, 0, 0]);
      rigid(new THREE.TorusGeometry(0.026, 0.006, 4, 12), "head", BR, [sx * 0.078, 1.53, 1.5 * hk], [0, 90, 0]);
      if (tack === "draught") rigid(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 12), "head", L, [sx * 0.125, 1.93, 1.36], [0, 0, 90]);
    }
    rigid(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 5), "head", L, [0, 2.0, 1.4], [0, 0, 90]);
  }
  if (horseLike && tack === "riding") {
    const bl = o.blanket ?? 0x4a4a3e;
    rigid(arcPlate(0.305, 0.335, 0.322, 0.352, -16, 196, 0, 0.78), "body", bl, [0, 1.21, hs[2] + 0.02]);
    rigid(arcPlate(0.31, 0.34, 0.335, 0.365, 12, 168, 0, 0.56), "body", L, [0, 1.22, hs[2] + 0.02]);
    const seat = new THREE.SphereGeometry(1, 16, 8); seat.scale(0.17, 0.07, 0.27);
    rigid(seat, "body", L, [0, hs[1] - 0.025, hs[2]]);
    rigid(new THREE.TorusGeometry(0.12, 0.034, 6, 14, Math.PI), "body", L, [0, hs[1] - 0.07, hs[2] + 0.25], [0, 0, 0]);
    rigid(new THREE.TorusGeometry(0.14, 0.036, 6, 14, Math.PI), "body", L, [0, hs[1] - 0.05, hs[2] - 0.24], [-12, 0, 0]);
    for (const sx of [1, -1]) {
      rigid(new THREE.BoxGeometry(0.018, 0.34, 0.36), "body", L, [sx * 0.335, hs[1] - 0.3, hs[2] + 0.06], [0, 0, sx * 10]);
      rigid(new THREE.BoxGeometry(0.01, 0.46, 0.028), "body", L, [sx * 0.345, hs[1] - 0.4, hs[2] + 0.12], [0, 0, sx * 6]);
      rigid(ringGeo(0.055, 0.045, 0.008, 14), "body", IR, [sx * 0.37, hs[1] - 0.66, hs[2] + 0.12], [0, 90, 0]);
      const bag = new THREE.SphereGeometry(1, 10, 8); bag.scale(0.06, 0.13, 0.12);
      rigid(bag, "body", L, [sx * 0.31, hs[1] - 0.16, hs[2] - 0.42]);
    }
    rigid(ringGeo(0.315, 0.345, 0.018, 30), "body", L, [0, 1.21, 0.36]);
    const roll = new THREE.CylinderGeometry(0.058, 0.058, 0.64, 10); roll.rotateZ(Math.PI / 2);
    rigid(roll, "body", o.cloak ?? TACK_COL.cloak, [0, hs[1] + 0.0, hs[2] + 0.37]);
    rigid(ringGeo(0.24, 0.16, 0.014, 20, Math.PI), "body", L, [0, 1.22, 0.86], [90, 0, 180]);
    // reins from the bit rings to the pommel
    for (const sx of [1, -1]) strap([sx * 0.078, 1.53, 1.5 * hk], [sx * 0.07, hs[1] + 0.02, hs[2] + 0.34], "head", "body", 0.007, L, 0.06);
  }
  if (horseLike && tack === "draught") {
    rigid(ringGeo(0.17, 0.25, 0.055, 22), "neck1", TACK_COL.collar, [0, 1.43, 0.82], [-42, 0, 0]);
    for (const sx of [1, -1]) rigid(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 5), "neck1", BR, [sx * 0.19, 1.45, 0.82], [48, 0, sx * 6]);
    rigid(new THREE.BoxGeometry(0.5, 0.06, 0.24), "body", L, [0, 1.575, 0.25]);
    for (const sx of [1, -1]) rigid(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 8), "body", BR, [sx * 0.15, 1.63, 0.25]);
    rigid(ringGeo(0.315, 0.345, 0.018, 28), "body", L, [0, 1.21, 0.25]);
    rigid(ringGeo(0.31, 0.24, 0.02, 20, Math.PI), "croup", L, [0, 1.24, -0.72], [-90, 0, 0]);
    // traces: from the hames back along the flanks to the swingle-tree behind the rump
    for (const sx of [1, -1]) strap([sx * 0.21, 1.3, 0.72], [sx * 0.29, 1.12, -1.25], "neck1", "body", 0.014, L, 0.03);
    for (const sx of [1, -1]) strap([sx * 0.2, 1.2, 0.2], [sx * 0.3, 1.2, -0.72], "body", "croup", 0.01, L, 0.02);
  }
  if (horseLike && tack === "pack") {
    rigid(new THREE.BoxGeometry(0.5, 0.12, 0.6), "body", L, [0, 1.6, 0.1]);
    for (const sx of [1, -1]) rigid(new THREE.BoxGeometry(0.2, 0.36, 0.5), "body", TACK_COL.box, [sx * 0.37, 1.4, 0.1]);
    rigid(ringGeo(0.315, 0.345, 0.018, 28), "body", L, [0, 1.21, 0.3]);
  }
  if (spec.camel && (tack === "camel" || tack === "riding" || tack === "pack")) {
    const cl = o.blanket ?? 0x5a2a20;
    rigid(arcPlate(0.27, 0.36, 0.29, 0.38, 20, 160, 0, 0.62), "body", cl, [0, 1.99, -0.06]);
    rigid(arcPlate(0.22, 0.3, 0.245, 0.32, 35, 145, 0, 0.44), "body", 0x3a2a1e, [0, 2.06, -0.06]);
    rigid(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 6), "body", TACK_COL.wood, [0, 2.45, 0.24], [-15, 0, 0]);
    rigid(new THREE.CylinderGeometry(0.025, 0.03, 0.28, 6), "body", TACK_COL.wood, [0, 2.45, -0.28], [15, 0, 0]);
    for (const sx of [1, -1]) {
      const bag = new THREE.SphereGeometry(1, 10, 8); bag.scale(0.11, 0.22, 0.26);
      rigid(bag, "body", o.bags ?? 0x5a3a24, [sx * 0.36, 1.74, -0.32]);
      rigid(new THREE.BoxGeometry(0.02, 0.24, 0.52), "body", 0x2a1a14, [sx * 0.39, 1.5, 0.12], [0, 0, sx * 5]);
    }
    const skin = new THREE.SphereGeometry(1, 10, 8); skin.scale(0.1, 0.16, 0.21);
    rigid(skin, "body", 0x3a2a1c, [0.37, 1.52, 0.36]);
    rigid(ringGeo(0.075, 0.06, 0.01, 14), "head", TACK_COL.rope, [0, 2.0, 1.82], [-70, 0, 0]);
    strap([0.06, 1.98, 1.84], [0.2, 2.2, 0.35], "head", "body", 0.008, TACK_COL.rope, 0.25);
    if (tack === "pack") for (const sx of [1, -1]) rigid(new THREE.BoxGeometry(0.22, 0.4, 0.55), "body", TACK_COL.box, [sx * 0.42, 1.78, -0.05]);
  }
  if (spec.ox && tack === "yoke") {
    // withers yoke with bows (used singly here; carts pair two oxen under one beam)
    rigid(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), "neck1", TACK_COL.wood, [0, 1.42, 0.62], [0, 0, 90]);
    rigid(ringGeo(0.16, 0.26, 0.02, 16, Math.PI), "neck1", TACK_COL.wood, [0, 1.36, 0.66], [0, 90, 180]);
  }
  return out;
}

function buildGeometry(kind, spec, coat, tack = null, tackOpts = {}, lod = 0) {
  const names = ["root", ...Object.keys(spec.bones)];
  const boneIndex = Object.fromEntries(names.map((n, i) => [n, i]));
  const chunks = [];
  const skin = (data, parts, kw) => {
    const n = data.pos.length / 3;
    const si = new Float32Array(n * 4), sw = new Float32Array(n * 4), tags = new Array(n);
    const add = parts.filter((p) => !p.sub);
    for (let i = 0; i < n; i++) {
      const x = data.pos[i * 3], y = data.pos[i * 3 + 1], z = data.pos[i * 3 + 2];
      const ds = [];
      let dmin = 1e9, tag = null;
      for (const p of add) { if (boxDist(p, x, y, z) > 0.25) continue; const d = p.f(x, y, z); ds.push([p.bone, d, p.tag]); if (d < dmin) { dmin = d; tag = p.tag || null; } }
      const acc = new Map();
      for (const [b, d] of ds) { const w = Math.exp(-(d - dmin) / kw); acc.set(b, (acc.get(b) || 0) + w); }
      const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const tot = top.reduce((s, e) => s + e[1], 0) || 1;
      top.forEach(([b, w], k) => { si[i * 4 + k] = boneIndex[b]; sw[i * 4 + k] = w / tot; });
      tags[i] = tag;
    }
    return { ...data, si, sw, tags };
  };
  const torsoF = unionField(spec.torso);
  const ts = lod ? 0.042 : spec.ox ? 0.03 : 0.026, ls = lod ? 0.024 : 0.015;
  chunks.push(skin(meshData(torsoF, spec.torsoBounds, ts), spec.torso, 0.035));
  for (const L of spec.legParts) chunks.push(skin(meshData(unionField(L.parts), L.bounds, ls), L.parts, 0.02));
  const tail = tailGeometry(spec, boneIndex);
  tail.tags = new Array(tail.pos.length / 3).fill("hair");
  chunks.push(tail);
  if (tack) chunks.push(...tackChunks(kind, spec, tack, boneIndex, tackOpts));
  // merge and colour
  let nv = 0, ni = 0;
  for (const c of chunks) { nv += c.pos.length / 3; ni += c.idx.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Float32Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  const C0 = new THREE.Color(), cB = new THREE.Color(coat.body), cP = new THREE.Color(coat.points), cH = new THREE.Color(coat.hair), cM = new THREE.Color(coat.muzzle), cF = new THREE.Color(coat.hoof), cPad = new THREE.Color(coat.pad ?? coat.points), cHorn = new THREE.Color(coat.horn ?? coat.hoof);
  const eye = new THREE.Color(0x0c0a08);
  const kneeY = spec.camel ? 0.66 : spec.ox ? 0.4 : 0.52;
  for (const c of chunks) {
    const n = c.pos.length / 3;
    pos.set(c.pos, ov * 3); nor.set(c.nor, ov * 3); si.set(c.si, ov * 4); sw.set(c.sw, ov * 4);
    for (let i = 0; i < c.idx.length; i++) idx[oi + i] = c.idx[i] + ov;
    if (c.cols) { col.set(c.cols, ov * 3); ov += n; oi += c.idx.length; continue; }
    for (let i = 0; i < n; i++) {
      const x = c.pos[i * 3], y = c.pos[i * 3 + 1], z = c.pos[i * 3 + 2];
      const tag = c.tags[i];
      if (tag === "hair") C0.copy(cH);
      else if (tag === "hoof") C0.copy(cF);
      else if (tag === "eye") C0.copy(eye);
      else if (tag === "horn") C0.copy(cHorn);
      else if (tag === "muzzle") C0.copy(cM);
      else if (tag === "pad" || tag === "foot") C0.copy(cPad);
      else {
        C0.copy(cB).lerp(cP, smoothstep(kneeY + 0.08, kneeY - 0.06, y));
        // subtle darker dorsal line and belly shading baked into the coat
        C0.multiplyScalar(0.92 + 0.08 * smoothstep(0.9, 1.4, y));
      }
      col[(ov + i) * 3] = C0.r; col[(ov + i) * 3 + 1] = C0.g; col[(ov + i) * 3 + 2] = C0.b;
      void x; void z;
    }
    ov += n; oi += c.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(si), 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.userData.cached = true;
  return { geo: g, names };
}

const SPECS = {
  horse: () => horseSpec(),
  draught: () => horseSpec(),
  mule: () => horseSpec({ mule: true }),
  camel: () => camelSpec(),
  ox: () => oxSpec(),
  buffalo: () => oxSpec({ buffalo: true }),
};
const SCALE = { horse: 1, draught: 1.07, mule: 0.88, camel: 1, ox: 1, buffalo: 1.02 };
const DEFAULT_COAT = { horse: "bay", draught: "chestnut", mule: "mule", camel: "camel", ox: "ox", buffalo: "buffalo" };
export function beastSpec(kind) { return cached("beastspec:" + kind, () => (SPECS[kind] || SPECS.horse)()); }
function beastGeometry(kind, coatKey, tack = null, blanket = null, lod = 0) {
  return cached(`beastgeo:${kind}:${coatKey}:${tack}:${blanket}:${lod}`, () => {
    const spec = beastSpec(kind);
    const coat = typeof coatKey === "number" ? { ...COATS[DEFAULT_COAT[kind]], body: coatKey } : COATS[coatKey] || COATS[DEFAULT_COAT[kind]];
    return buildGeometry(kind, spec, coat, tack, { blanket: blanket ?? undefined }, lod);
  });
}
const beastMat = () => M("beastcoat", { color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0.05, hatch: 1.15, rim: 0.9, lineW: 0.85 });

// ---------------------------------------------------------------- 2D helpers (side view: [z, y])
const angDown = (dz, dy) => Math.atan2(dz, -dy); // 0 = straight down, + = forward
function ik2(A, T, a, b, bend) {
  let dz = T[0] - A[0], dy = T[1] - A[1];
  let d = Math.hypot(dz, dy);
  const dmax = a + b - 1e-4, dmin = Math.abs(a - b) + 1e-4;
  if (d > dmax) { dz *= dmax / d; dy *= dmax / d; d = dmax; }
  if (d < dmin) { dz *= dmin / d; dy *= dmin / d; d = dmin; }
  const th = Math.atan2(dy, dz);
  const al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const J = [A[0] + a * Math.cos(th + bend * al), A[1] + a * Math.sin(th + bend * al)];
  return { J, T2: [A[0] + dz, A[1] + dy] };
}
const rotZY = (p, c, ang) => { // rotate [z, y] about centre c by rotation.x = ang
  const z = p[0] - c[0], y = p[1] - c[1], cs = Math.cos(ang), sn = Math.sin(ang);
  return [c[0] + z * cs + y * sn, c[1] - z * sn + y * cs];
};

// ---------------------------------------------------------------- the animal
// new Beast(kind, { coat, scale, seed, head: "up" | "down" | "graze", tack: "riding" | "draught" | "pack" | "camel" | null, lod: 0 | 1 })
// beast.object: Group (root on the ground); beast.saddle: Group at the rider's seat (follows the back);
// beast.update(t, { dist, v, moving, gait? })
export class Beast {
  constructor(kind = "horse", o = {}) {
    this.kind = kind;
    this.spec = beastSpec(kind);
    this.o = o;
    const coatKey = o.coat ?? DEFAULT_COAT[kind];
    const { geo, names } = beastGeometry(kind, coatKey, o.tack || null, o.blanket ?? null, o.lod ? 1 : 0);
    const root = new THREE.Group();
    this.bones = {};
    const boneRoot = new THREE.Bone(); boneRoot.name = "root";
    this.bones.root = boneRoot;
    root.add(boneRoot);
    const world = { root: [0, 0, 0] };
    for (const n of names.slice(1)) {
      const [parent, p] = this.spec.bones[n];
      const b = new THREE.Bone(); b.name = n;
      const pw = world[parent];
      b.position.set(p[0] - pw[0], p[1] - pw[1], p[2] - pw[2]);
      world[n] = p;
      this.bones[parent].add(b);
      this.bones[n] = b;
    }
    this.bindPos = world;
    root.updateMatrixWorld(true);
    const mesh = new THREE.SkinnedMesh(geo, beastMat());
    mesh.frustumCulled = false;
    mesh.castShadow = true; mesh.receiveShadow = true;
    root.add(mesh);
    mesh.bind(new THREE.Skeleton(names.map((n) => this.bones[n])), new THREE.Matrix4());
    this.mesh = mesh;
    // saddle / seat anchor on the body bone
    const sp = this.spec.saddle, bp = world.body;
    this.saddle = new THREE.Group();
    this.saddle.position.set(sp[0] - bp[0], sp[1] - bp[1] - 0.38, sp[2] - bp[2]);
    this.saddleY0 = this.saddle.position.y;
    this.bones.body.add(this.saddle);
    const s = (o.scale ?? 1) * (SCALE[kind] ?? 1);
    this.object = new THREE.Group();
    this.object.add(root);
    root.scale.setScalar(s);
    this.root = root;
    this.size = s;
    this.seed = o.seed ?? 0;
    this.prepLegs();
  }

  prepLegs() {
    this.legs = this.spec.legs.map((L) => {
      const J = L.J;
      const up = [J[0], J[1]], lo = L.fore ? [J[1], J[3]] : [J[1], J[2]];
      return {
        ...L,
        a: Math.hypot(J[1][0] - J[0][0], J[1][1] - J[0][1]),
        b: L.fore ? Math.hypot(J[3][0] - J[1][0], J[3][1] - J[1][1]) : Math.hypot(J[2][0] - J[1][0], J[2][1] - J[1][1]),
        c: Math.hypot(J[3][0] - J[2][0], J[3][1] - J[2][1]),
        p: Math.hypot(J[4][0] - J[3][0], J[4][1] - J[3][1]),
        phiUp: angDown(up[1][0] - up[0][0], up[1][1] - up[0][1]),
        phiLo: angDown(lo[1][0] - lo[0][0], lo[1][1] - lo[0][1]),
        phiFa: angDown(J[2][0] - J[1][0], J[2][1] - J[1][1]),
        phiCa: angDown(J[3][0] - J[2][0], J[3][1] - J[2][1]),
        phiPa: angDown(J[4][0] - J[3][0], J[4][1] - J[3][1]),
        bend: L.fore ? -1 : 1,
        ph: 0,
      };
    });
  }

  // Leg pose (absolute rotations R for the four bones) for a foot target [z, y] in stance.
  stancePose(L, foot, A, cAngExtra, sink) {
    const pAng = L.phiPa + sink;
    const fet = [foot[0] - L.p * Math.sin(pAng), foot[1] + L.p * Math.cos(pAng)];
    if (L.fore) {
      const { J, T2 } = ik2(A, fet, L.a, L.b, L.bend);
      const phiU = angDown(J[0] - A[0], J[1] - A[1]), phiL = angDown(T2[0] - J[0], T2[1] - J[1]);
      const dl = phiL - L.phiLo;
      return [-(phiU - L.phiUp), -dl, -dl, -(pAng - L.phiPa)];
    }
    const cAng = L.phiCa + cAngExtra;
    const hock = [fet[0] - L.c * Math.sin(cAng), fet[1] + L.c * Math.cos(cAng)];
    const { J, T2 } = ik2(A, hock, L.a, L.b, L.bend);
    const phiU = angDown(J[0] - A[0], J[1] - A[1]), phiG = angDown(T2[0] - J[0], T2[1] - J[1]);
    return [-(phiU - L.phiUp), -(phiG - L.phiLo), -(cAng - L.phiCa), -(pAng - L.phiPa)];
  }

  // st: { dist, v, moving, gait?, speed? } ; t seconds
  update(t, st = {}) {
    const B = this.bones, spec = this.spec, G = spec.gaits;
    const sz = this.size;
    const v = (st.v ?? 0) / sz, dist = (st.dist ?? 0) / sz;
    const nominal = (st.speed ?? st.v ?? 0) / sz;
    let gname = st.gait;
    if (!gname || !G[gname]) {
      const keys = Object.keys(G);
      gname = keys[0];
      for (const k of keys) if (nominal >= G[k].v0 * 0.72) gname = k;
    }
    const gait = G[gname];
    const m = clamp(v / Math.max(0.3, gait.v0 * 0.35), 0, 1); // motion amount (0 standing, 1 full gait)
    const ratio = clamp(nominal / gait.v0, 0.5, 1.6);
    const stride = gait.stride * Math.pow(ratio, 0.55);
    const phase = dist / stride + this.seed * 0.137;
    const sweep = gait.sweep * m * Math.min(1, Math.pow(ratio, 0.3));
    const duty = clamp(sweep / stride, 0.12, 0.72);
    const TAU = Math.PI * 2;
    const idle = 1 - m;
    // body: bob, pitch, sway
    const n1 = noise1(t * 0.35 + this.seed * 7.1), n2 = noise1(t * 0.23 + this.seed * 3.7);
    const bob = gait.bob * m * (gait.bobN === 2 ? -Math.cos(TAU * 2 * phase) : Math.sin(TAU * phase + 0.6));
    const pitch = (gait.pitch * DEG * m * Math.sin(TAU * phase + 1.9)) + idle * 0.01 * n1;
    const roll = (gait.roll ?? 0) * DEG * m * Math.sin(TAU * phase + 0.3);
    const bp = this.bindPos;
    B.body.position.set(0, bp.body[1] + bob, bp.body[2] - bp.root[2]);
    B.body.rotation.set(-pitch, idle * 0.02 * n2, roll);
    const Rbody = -pitch;
    const flex = gname === "gallop" || gname === "canter" ? gait.pitch * 0.9 * DEG * m * Math.sin(TAU * phase + 3.4) : 0;
    B.croup.rotation.x = flex;
    const Rcroup = Rbody + flex;
    // body-transformed leg roots
    const bodyC = [bp.body[2], bp.body[1] + bob];
    const croupC = rotZY([bp.croup[2], bp.croup[1] + bob], bodyC, Rbody);
    for (const L of this.legs) {
      const off = gait.off[L.id === "LF" ? "LF" : L.id === "RF" ? "RF" : L.id === "LH" ? "LH" : "RH"] ?? 0;
      const J0 = [L.J[0][0], L.J[0][1] + bob];
      let A = rotZY(J0, bodyC, Rbody);
      if (!L.fore) { const pc = rotZY([bp.croup[2], bp.croup[1] + bob], bodyC, Rbody); A = rotZY(rotZY(J0, bodyC, Rbody), pc, flex); void croupC; }
      const F0 = L.J[4];
      const ph = ((phase + off) % 1 + 1) % 1;
      const reach = L.fore ? sweep * (gname === "gallop" ? 0.18 : 0.1) : -sweep * (gname === "gallop" ? 0.12 : 0.05);
      const lift = L.fore ? gait.lift : gait.hlift;
      let R;
      if (ph < duty) {
        const u = ph / duty;
        const foot = [F0[0] + reach + sweep * (0.5 - u), F0[1]];
        R = this.stancePose(L, foot, A, L.fore ? 0 : lerp(0.18, -0.3, u) * m, Math.sin(Math.PI * u) * 0.12 * m);
      } else {
        const u = (ph - duty) / (1 - duty);
        const Roff = this.stancePose(L, [F0[0] + reach - sweep * 0.5, F0[1]], A, L.fore ? 0 : -0.3 * m, 0);
        const Ron = this.stancePose(L, [F0[0] + reach + sweep * 0.5, F0[1]], A, L.fore ? 0 : 0.18 * m, 0);
        const e = smoothstep(0, 1, u);
        const bmp = Math.sin(Math.PI * Math.min(1, u * 1.08)) * m;
        const early = Math.sin(Math.PI * clamp(u * 1.4, 0, 1)) * m;
        R = Roff.map((r, i) => lerp(r, Ron[i], e));
        if (L.fore) {
          const d21 = R[2] - R[1], d32 = R[3] - R[2];
          R[0] -= lift[0] * DEG * bmp;
          R[1] -= lift[1] * DEG * bmp;
          R[2] = R[1] + d21 + lift[2] * DEG * early;
          R[3] = R[2] + d32 + lift[3] * DEG * early - lift[2] * DEG * early * 0.5;
        } else {
          R[0] -= lift[0] * DEG * bmp;
          R[1] += lift[1] * DEG * early * 0.6 - lift[1] * DEG * bmp * 0.3;
          R[2] -= lift[2] * DEG * bmp * 0.7;
          R[3] += lift[3] * DEG * early;
        }
      }
      // idle: weight shift and a resting hind leg
      if (idle > 0 && !L.fore && L.id === (this.seed % 2 ? "LH" : "RH")) { R[2] -= 0.12 * idle; R[3] += 0.35 * idle; R[1] += 0.05 * idle; }
      const [b0, b1, b2, b3] = L.bones.map((n) => B[n]);
      const Rp = L.fore ? Rbody : Rcroup;
      b0.rotation.x = R[0] - Rp;
      b1.rotation.x = R[1] - R[0];
      b2.rotation.x = R[2] - R[1];
      b3.rotation.x = R[3] - R[2];
    }
    // neck and head
    const nodA = gait.nod * DEG * m * Math.sin(TAU * gait.nodN * phase + 1.2);
    const headPose = this.o.head === "down" || this.o.head === "graze" ? 1 : this.o.head === "up" ? -1 : 0;
    const graze = headPose > 0 ? 1 : 0;
    const look = idle * (noise1(t * 0.3 + this.seed * 5) * 0.12);
    const stretch = gname === "gallop" ? 0.3 * m : gname === "canter" ? 0.14 * m : 0;
    B.neck1.rotation.set(nodA + graze * 0.9 - (headPose < 0 ? 0.2 : 0) + idle * 0.04 * n1 + stretch, look, 0);
    B.neck2.rotation.set(nodA * 0.4 + graze * 0.3 + stretch * 0.3, look * 0.6, 0);
    B.head.rotation.set(-nodA * 0.5 - graze * 0.2 + (headPose < 0 ? -0.1 : 0) - stretch * 0.9, look * 0.4, 0);
    // tail
    const tl = gait.tail * m;
    B.tail1.rotation.set(-tl * 0.9 - 0.05 + Math.sin(TAU * phase) * 0.05 * m, 0, Math.sin(t * 1.3 + this.seed) * 0.12 * (0.4 + idle));
    B.tail2.rotation.set(-tl * 0.5 + Math.sin(TAU * phase + 1) * 0.1 * m, 0, Math.sin(t * 1.3 + this.seed - 0.8) * 0.15 * (0.4 + idle));
    // rider's seat: posting in the trot, flowing in the canter / gallop
    const post = gname === "trot" ? Math.abs(Math.sin(TAU * phase)) * 0.05 * m : 0;
    this.saddle.position.y = this.saddleY0 + post;
    this.gait = gname; this.phase = phase; this.m = m;
  }

}

// Rest height of the rider's seat above the animal's root (for attaching figures without a Beast).
export function seatOf(kind) { const s = beastSpec(kind).saddle; return [s[0], s[1] - 0.38, s[2]]; }
export const BEAST_KINDS = Object.keys(SPECS);
