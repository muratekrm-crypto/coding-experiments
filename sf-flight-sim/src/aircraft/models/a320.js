// Airbus A320neo — exterior model + animation ("Golden Gate Air" livery in a320-livery.js).
// Body frame per src/aircraft/defs (nose -Z, origin CG). Moving parts are skeleton bones.

import * as THREE from 'three';
import { DEG, pchip, loft, stations, sectionFromLines, lathe, tube, ellipsoid, cylinder, wheel, mergeGeoms, setUV, roundedBox, smoothstep, box } from './core/geom.js';
import { Surface, sectionLoop, flapLoop, plateLoop, patch, patchFrames, tipFrames, hinge } from './core/wing.js';
import { ModelBuilder, setRot, setOffset } from './core/builder.js';
import { Atlas, makeCanvas, canvasTex, heightToNormal, paintMaterial, glassMaterial, commonMaterials, polyPath, maxAniso } from './core/materials.js';
import { LightRig } from './core/lights.js';
import { GEAR_CFG, wheelLift, interpDetents, num } from './common.js';
import { makeA320Atlas, paintA320, A320_COCKPIT } from './a320-livery.js';

const LINES = {
  top: [[-17.8, -0.3], [-17.74, -0.02], [-17.6, 0.18], [-17.3, 0.34], [-16.9, 0.44], [-16.4, 0.5], [-16.0, 0.58], [-15.6, 0.97], [-15.2, 1.42],
    [-14.8, 1.73], [-14.2, 1.93], [-13.4, 2.03], [-12.2, 2.07], [8, 2.07], [11, 2.03], [13, 1.93], [15, 1.72], [17, 1.42], [18.8, 1.12], [19.5, 0.97], [19.77, 0.9]],
  bot: [[-17.8, -0.3], [-17.74, -0.62], [-17.55, -0.92], [-17.2, -1.25], [-16.7, -1.55], [-16.0, -1.8], [-15.0, -1.95], [-13.5, -2.04], [-12, -2.07],
    [-7.5, -2.07], [-6.0, -2.15], [-4.5, -2.21], [2.5, -2.21], [4.5, -2.15], [6.0, -2.07], [8.5, -2.04], [10.5, -1.88], [12.5, -1.55], [14.5, -1.05],
    [16.5, -0.42], [18.5, 0.3], [19.4, 0.62], [19.77, 0.72]],
  half: [[-17.8, 0.0], [-17.76, 0.35], [-17.64, 0.66], [-17.4, 0.98], [-17.0, 1.28], [-16.5, 1.52], [-15.8, 1.74], [-15.0, 1.87], [-14.0, 1.95],
    [-13.0, 1.975], [11.0, 1.95], [13, 1.78], [15, 1.47], [17, 1.05], [18.5, 0.65], [19.3, 0.36], [19.77, 0.16]],
  mid: [[-17.8, 0.5], [-17.0, 0.42], [-15.0, 0.44], [-13, 0.5], [19.77, 0.5]],
  nt: [[-17.8, 2.0], [-16, 2.1], [-14, 2.0], [19.77, 2.0]],
  nb: [[-17.8, 2.0], [-8.5, 2.0], [-5.5, 2.9], [3.0, 2.9], [6.0, 2.0], [19.77, 2.0]],
};

const SLATS = [[2.6, 5.2], [6.7, 9.3], [9.3, 11.95], [11.95, 14.6], [14.6, 16.9]];
const FLAPS = [[2.2, 6.3], [6.3, 11.6]];
const AIL = [11.8, 16.2];
const SPOILERS = [[4.5, 6.0], [6.5, 7.8], [7.8, 9.1], [9.1, 10.3], [10.3, 11.5]];
const SLAT_C = 0.14, FLAP_L = 0.72, FLAP_U = 0.8, AIL_C = 0.22;

function paintInterior() {
  const A = new Atlas(2048, 512);
  A.panel('fusL', [0, 0, 2048, 256], -17.2, -13.0, -2.4, 2.25, false);
  A.panel('fusR', [0, 256, 2048, 256], -17.2, -13.0, -2.4, 2.25, true);
  const c = makeCanvas(2048, 512), g = c.getContext('2d');
  for (const side of ['fusL', 'fusR']) {
    g.save(); A.begin(g, side);
    const gr = g.createLinearGradient(0, -2.2, 0, 2.2);
    gr.addColorStop(0, '#2d3033'); gr.addColorStop(0.35, '#3b4046'); gr.addColorStop(0.45, '#6d7680'); gr.addColorStop(1, '#8f98a1');
    g.fillStyle = gr; g.fillRect(-18, -2.5, 6, 5);
    for (const k in A320_COCKPIT) { polyPath(g, A320_COCKPIT[k], 0.07); g.lineWidth = 0.1; g.strokeStyle = '#25282c'; g.stroke(); }
    g.globalCompositeOperation = 'destination-out';
    for (const k in A320_COCKPIT) { polyPath(g, A320_COCKPIT[k], 0.07); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.restore();
  }
  return { atlas: A, canvas: c };
}

export function buildA320(def, engine) {
  const G = def.geometry;
  const A = makeA320Atlas();
  const B = new ModelBuilder();
  const sec = sectionFromLines(LINES);
  const sw = (n, c, o = {}) => { const uv = A.swatch(n, c); Object.assign(A._sw.map[n], o); return uv; };
  const white = sw('white', def.livery.base), belly = sw('belly', def.livery.belly), grey = sw('grey', '#c3c8cd');
  const dark = sw('darkgrey', '#3a3f45'), metal = sw('metal', '#b8bcc0', { metal: true }), inlet = sw('inlet', '#9aa0a6', { metal: true, rough: 110 });
  const black = sw('black', '#0e1012'), redL = sw('redLens', '#b0141c', { rough: 30 }), greenL = sw('greenLens', '#15994a', { rough: 30 }), clearL = sw('clearLens', '#e3e8ec', { rough: 20 });
  const navyS = sw('navy', def.livery.accent);

  // ------------------------------------------------------------------ fuselage
  const zs = stations([
    { a: -17.8, b: -17.2, n: 10, cluster: 'a' }, { a: -17.2, b: -13.2, n: 30 }, { a: -13.2, b: -8.5, n: 10 }, { a: -8.5, b: 6.5, n: 26 },
    { a: 6.5, b: 12, n: 12 }, { a: 12, b: 19.77, n: 26 },
  ]);
  B.add('paint', loft({ zs, section: sec, seg: 18, uv: A.loftUV('fusL', 'fusR'), capEnd: true }));
  const inset = (d) => (z) => { const s = sec(z); return { ...s, w: Math.max(0, s.w - d), yt: s.yt - d, yb: s.yb + d }; };
  B.add('glass', loft({ zs: stations([{ a: -16.35, b: -13.95, n: 36 }]), section: inset(0.006), seg: 18 }));
  const IN = paintInterior();
  B.add('interior', loft({ zs: stations([{ a: -17.15, b: -13.1, n: 44 }]), section: inset(0.03), seg: 18, uv: IN.atlas.loftUV('fusL', 'fusR'), capStart: true, capEnd: true }));
  // windshield centre post along the crown
  const crown = pchip(LINES.top);
  const post = [];
  for (let z = -16.25; z <= -15.0; z += 0.05) post.push([0, crown(z) + 0.004, z]);
  B.add('black', tube(post, (f) => [0.07, 0.012], { side: [1, 0, 0], segs: 8 }));
  // APU exhaust, antennas, probes, belly well decals
  B.add('dark', lathe([[0.16, 19.62], [0.15, 19.9, true], [0.1, 19.9], [0.1, 19.7]], { segs: 20, matrix: new THREE.Matrix4().makeTranslation(0, 0.8, 0) }));
  for (const [z, y, s] of [[-9.5, 2.07, 1], [2.5, 2.07, 1], [-6.0, -2.12, -1], [9.5, -2.0, -1]]) {
    const g = roundedBox([0, s * 0.18, 0], [0.03, 0.36, 0.34], 4, 3);
    g.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, 0.6 * s));
    g.translate(0, y, z);
    B.add('paint', setUV(g, black));
  }
  for (const s of [-1, 1]) {
    B.add('metal', tube([[s * 1.35, -0.55, -15.9], [s * 1.47, -0.56, -15.95], [s * 1.47, -0.56, -16.2]], 0.018, { segs: 8, caps: true }));
    B.add('dark', ellipsoid([s * 1.68, -2.08, 1.3], [0.7, 0.03, 0.72], 20, 6));
  }
  B.add('dark', ellipsoid([0, -2.0, -12.95], [0.42, 0.03, 1.35], 16, 6));

  // ------------------------------------------------------------------ wings + sharklets
  const dih = Math.tan(G.wing.dihedralDeg * DEG);
  const wy = (x) => -1.45 + (x - 1.98) * dih;
  const leZ = (x) => -4.1 + (x - 1.98) * 0.4545;
  const teZ = (x) => (x <= 6.3 ? 2.0 : 2.0 + (x - 6.3) / 10.75 * 2.25);
  const tt = pchip([[1.2, 0.15], [6.3, 0.125], [11.6, 0.11], [17.05, 0.105]]);
  const tw = (x) => 2.0 - 3.0 * (x - 1.2) / 15.85;
  const shark = [[17.45, 0.2, 2.95, 1.38], [17.66, 0.5, 3.17, 1.2], [17.76, 0.95, 3.5, 0.98], [17.83, 1.6, 3.98, 0.72], [17.87, 2.32, 4.52, 0.44]];
  const wings = {};
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const st = [1.2, 6.3, 11.6, 17.05].map((x) => ({ le: [s * x, wy(x), leZ(x)], chord: teZ(x) - leZ(x), twist: tw(x), t: tt(x), m: 0.02, p: 0.62 }));
    for (const [x, y, z, c] of shark) st.push({ le: [s * x, wy(17.05) + y - 0.07, z + (leZ(17.05) - 2.75)], chord: c, twist: -1, t: 0.1, m: 0.01, p: 0.5 });
    const S = new Surface(st, { side: s });
    wings[nm] = S;
    const uvW = (P, tag) => (Math.abs(P.x) > 17.1 && P.y > wy(17.05) + 0.05
      ? A.uv(tag >= 0 ? 'sh' + nm + 'i' : 'sh' + nm + 'o', P.z, P.y)
      : A.uv(tag < 0 ? 'wB' : 'wT', Math.abs(P.x), -P.z));
    const u = (x) => S.uAt(x);
    const bp = [...new Set([1.2, 17.05, ...SLATS.flat(), ...FLAPS.flat(), ...AIL])].sort((a, b) => a - b);
    const cfg = (x) => ({ slat: SLATS.some(([a, b]) => x > a && x < b), flap: FLAPS.some(([a, b]) => x > a && x < b), ail: x > AIL[0] && x < AIL[1] });
    let i0 = 0;
    for (let i = 1; i < bp.length; i++) {
      const cA = cfg((bp[i0] + bp[i0 + 1]) / 2), cN = i + 1 < bp.length ? cfg((bp[i] + bp[i + 1]) / 2) : null;
      if (cN && cN.slat === cA.slat && cN.flap === cA.flap && cN.ail === cA.ail) continue;
      const xa = bp[i0], xb = bp[i];
      const loopFn = (fr) => sectionLoop(fr, 24, cA.flap ? { a: cA.slat ? SLAT_C : 0, b: FLAP_U, bL: FLAP_L, close: 'cove' }
        : cA.ail ? { a: cA.slat ? SLAT_C : 0, b: 1 - AIL_C - 0.012 } : { a: cA.slat ? SLAT_C : 0 });
      B.add('paint', patch(S, u(xa), u(xb), loopFn, { uv: uvW, capA: true, capB: true }));
      i0 = i;
    }
    // sharklet (continuous surface) + tip cap
    B.add('paint', patch(S, 3, S.n - 1, (fr) => sectionLoop(fr, 20), { uv: uvW }));
    B.add('paint', patchFrames([S.frame(S.n - 1), ...tipFrames(S.frame(S.n - 1), { k: 4, r: 0.06, trimLE: 0.2, trimTE: 0.05 })], (fr) => sectionLoop(fr, 20), { uv: uvW }));
    // slats
    SLATS.forEach(([a, b], k) => {
      const name = `slat${nm}${k}`;
      const ua = u(a) + 0.002, ub = u(b) - 0.002;
      const fa = S.frame(ua), fb = S.frame(ub);
      const pa = S.point(fa, 0.16, -0.26), pb = S.point(fb, 0.16, -0.26);
      const axis = pb.clone().sub(pa).normalize(); if (axis.x < 0) axis.negate();
      B.addBone(name, { pivot: pa.clone().lerp(pb, 0.5), axis, up: S.frame((ua + ub) / 2).U });
      B.add('paint', patch(S, ua, ub, (fr) => sectionLoop(fr, 12, { b: SLAT_C - 0.005 }), { uv: uvW, capA: true, capB: true }), name);
    });
    // flaps (Fowler)
    FLAPS.forEach(([a, b], k) => {
      const name = `flap${nm}${k}`;
      const h = hinge(S, u(a), u(b), () => FLAP_L + 0.02, 0);
      B.addBone(name, { pivot: h.pivot, axis: h.axis, up: h.up });
      B.add('paint', patch(S, u(a) + 0.002, u(b) - 0.002, (fr) => flapLoop(fr, 16, FLAP_L, FLAP_U, 0.01), { uv: uvW, capA: true, capB: true }), name);
    });
    // aileron
    {
      const h = hinge(S, u(AIL[0]), u(AIL[1]), () => 1 - AIL_C, 0);
      B.addBone('ail' + nm, { pivot: h.pivot, axis: h.axis, up: h.up });
      B.add('paint', patch(S, u(AIL[0]) + 0.003, u(AIL[1]) - 0.003, (fr) => sectionLoop(fr, 14, { a: 1 - AIL_C }), { uv: uvW, capA: true, capB: true }), 'ail' + nm);
    }
    // spoilers (plates on the upper surface)
    SPOILERS.forEach(([a, b], k) => {
      const name = `spl${nm}${k}`;
      const ua = u(a) + 0.003, ub = u(b) - 0.003;
      const fa = S.frame(ua), fb = S.frame(ub);
      const pa = S.point(fa, 0.62, upYat(fa, 0.62)), pb = S.point(fb, 0.62, upYat(fb, 0.62));
      const axis = pb.clone().sub(pa).normalize(); if (axis.x < 0) axis.negate();
      B.addBone(name, { pivot: pa.clone().lerp(pb, 0.5), axis, up: S.frame((ua + ub) / 2).U });
      B.add('paint', patch(S, ua, ub, (fr) => plateLoop(fr, 8, 0.62, FLAP_U - 0.003, 0.0015, 0.008), { uv: uvW, capA: true, capB: true }), name);
    });
    // flap track fairings (canoes)
    for (const x of [4.2, 7.4, 9.6, 11.3]) {
      const fr = S.frame(u(x));
      const p = S.point(fr, 0.78, -0.05);
      const len = Math.max(2.2, fr.chord * 0.75);
      const g = ellipsoid([0, 0, 0], [0.14, 0.26, len / 2], 14, 10);
      g.translate(s * x, p.y - 0.2, p.z + len * 0.18);
      B.add('paint', setUV(g, grey));
    }
    // wing root landing light housing
    B.add('lens', ellipsoid([s * 3.2, -1.97, -3.25], [0.18, 0.06, 0.12], 12, 8));
  }
  function upYat(fr, x) { const ytv = 5 * fr.t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4); const m = fr.m, p = fr.p; const yc = x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x); return yc + ytv; }

  // ------------------------------------------------------------------ tail
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const S = new Surface([
      { le: [0, 0.6, 14.6], chord: 4.0, t: 0.11, m: -0.01, p: 0.4 },
      { le: [s * 6.22, 0.6 + 6.22 * Math.tan(6 * DEG), 14.6 + 6.22 * 0.555], chord: 1.4, t: 0.1, m: -0.01, p: 0.4 },
    ], { side: s });
    const uvS = (P, tag) => A.uv(tag < 0 ? 'stB' : 'stT', Math.abs(P.x), -P.z);
    const eC = 0.3;
    B.add('paint', patch(S, 0, 1, (fr) => sectionLoop(fr, 18, { b: 1 - eC - 0.012 }), { uv: uvS, capB: true }));
    B.add('paint', patchFrames([S.frame(1), ...tipFrames(S.frame(1), { k: 4, r: 0.06, trimLE: 0.15, trimTE: 0.03 })], (fr) => sectionLoop(fr, 18, { b: 1 - eC - 0.012 }), { uv: uvS }));
    const h = hinge(S, 0.2, 1, () => 1 - eC, 0);
    B.addBone('elev' + nm, { pivot: h.pivot, axis: h.axis, up: h.up });
    B.add('paint', patch(S, 0.2, 1, (fr) => sectionLoop(fr, 14, { a: 1 - eC }), { uv: uvS, capA: true, capB: true }), 'elev' + nm);
  }
  const fin = new Surface([
    { le: [0, 1.2, 12.9], chord: 6.4, t: 0.1 }, { le: [0, 1.95, 13.4], chord: 5.8, t: 0.1 }, { le: [0, 7.85, 17.38], chord: 2.0, t: 0.1 },
  ], { side: 1 });
  const uvF = (P, tag) => A.uv(tag >= 0 ? 'finL' : 'finR', P.z, P.y);
  const rC = 0.33;
  B.add('paint', patch(fin, 0, 2, (fr) => sectionLoop(fr, 20, { b: 1 - rC - 0.01 }), { uv: uvF }));
  B.add('paint', patchFrames([fin.frame(2), ...tipFrames(fin.frame(2), { k: 4, r: 0.08, trimLE: 0.1, trimTE: 0.0 })], (fr) => sectionLoop(fr, 20, { b: 1 - rC - 0.01 }), { uv: uvF }));
  const hr = hinge(fin, 1, 2, (fr) => 1 - rC, 0);
  B.addBone('rudder', { pivot: hr.pivot, axis: hr.axis, up: [-1, 0, 0] });
  B.add('paint', patch(fin, 1.02, 2, (fr) => sectionLoop(fr, 14, { a: 1 - rC }), { uv: uvF, capA: true }), 'rudder');
  B.add('paint', patchFrames([fin.frame(2), ...tipFrames(fin.frame(2), { k: 4, r: 0.08, trimLE: 0, trimTE: 0.02 })], (fr) => sectionLoop(fr, 14, { a: 1 - rC }), { uv: uvF }), 'rudder');
  const dorsal = new Surface([{ le: [0, 1.95, 11.2], chord: 2.4, t: 0.06 }, { le: [0, 2.6, 13.6], chord: 0.4, t: 0.1 }], { side: 1 });
  B.add('paint', patch(dorsal, 0, 1, (fr) => sectionLoop(fr, 12), { uv: uvF, capB: true }));

  // ------------------------------------------------------------------ engines, pylons, fans
  const nacUV = (x0) => (x, y, z, a) => A.uv('nac', z, a);
  for (const e of G.engines) {
    const [ex, ey] = e.position;
    const s = Math.sign(ex), nm = s > 0 ? 'R' : 'L';
    const M = new THREE.Matrix4().makeTranslation(ex, ey, 0);
    B.add('paint', lathe([[1.02, -7.49], [1.05, -7.515], [1.09, -7.5], [1.13, -7.42], [1.16, -7.25], [1.175, -6.95], [1.178, -6.3], [1.165, -5.5], [1.13, -4.7], [1.075, -4.05], [1.0, -3.47]],
      { segs: 48, matrix: M, uv: nacUV(ex) }));
    B.add('paint', lathe([[0.972, -6.45], [0.982, -7.05], [0.995, -7.35], [1.02, -7.49]], { segs: 48, matrix: M, uv: () => inlet }));
    B.add('dark', lathe([[1.0, -3.47], [0.975, -3.6], [0.95, -4.3]], { segs: 40, matrix: M }));
    B.add('paint', lathe([[0.83, -3.9], [0.8, -3.4], [0.74, -3.0], [0.64, -2.6], [0.56, -2.32, true], [0.5, -2.32], [0.49, -2.5]], { segs: 40, matrix: M, uv: () => metal }));
    B.add('metal', lathe([[0.44, -2.5], [0.42, -2.25], [0.33, -1.98], [0.18, -1.75], [0.001, -1.62]], { segs: 32, matrix: M }));
    B.add('black', lathe([[0.35, -6.3], [0.975, -6.3]], { segs: 40, matrix: M }));
    // pylon
    const pyl = loft({
      zs: stations([{ a: -6.95, b: 0.9, n: 26, cluster: 'ab' }]), seg: 6,
      section: sectionFromLines({
        top: [[-6.95, -1.06], [-5, -0.96], [-2.5, -0.8], [0.9, -0.95]],
        bot: [[-6.95, -1.08], [-6.5, -1.13], [-4.0, -1.15], [-3.4, -1.27], [-2.6, -1.6], [-1.0, -1.56], [0.5, -1.36], [0.9, -1.2]],
        half: [[-6.95, 0.02], [-6.6, 0.16], [-4.0, 0.2], [-1.5, 0.19], [0.5, 0.1], [0.9, 0.02]], nt: 3, nb: 3,
      }),
    });
    pyl.translate(ex, 0, 0);
    B.add('paint', setUV(pyl, grey));
    // fan + spinner on a bone
    const bn = 'fan' + nm;
    B.addBone(bn, { pivot: [ex, ey, -6.5], axis: [0, 0, -1] });
    B.add('paint', lathe([[0.001, -7.08], [0.1, -7.0], [0.2, -6.86], [0.29, -6.68], [0.36, -6.5], [0.38, -6.38]], { segs: 32, matrix: M, uv: (x, y, z, a, sl) => A.uv('spin', a / (Math.PI * 2), Math.min(1, sl / 0.85)) }), bn);
    const bl = [];
    const bst = [];
    for (const [r, ch, p, t] of [[0.34, 0.3, 58, 0.09], [0.55, 0.4, 46, 0.06], [0.75, 0.44, 36, 0.045], [0.96, 0.42, 29, 0.035]]) {
      const twv = -(90 - p), C = new THREE.Vector3(Math.sin(twv * DEG), 0, Math.cos(twv * DEG));
      bst.push({ le: [-0.45 * ch * C.x, r, -6.5 - 0.45 * ch * C.z], chord: ch, twist: twv, t, m: 0.04, p: 0.4 });
    }
    const blade = patch(new Surface(bst, { side: 1 }), 0, 3, (fr) => sectionLoop(fr, 8), { capA: true, capB: true });
    for (let k = 0; k < 18; k++) bl.push(blade.clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(k / 18 * Math.PI * 2)));
    const fan = mergeGeoms(bl); fan.translate(ex, ey, 0);
    B.add('fan', fan, bn);
  }

  // ------------------------------------------------------------------ landing gear
  const cfg = GEAR_CFG.a320;
  // mains
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const c = s > 0 ? G.gear.mainR.contact : G.gear.mainL.contact, r = G.gear.mainR.tireRadius;
    const axle = new THREE.Vector3(c[0], c[1] + r, c[2]);
    const piv = new THREE.Vector3(s * 3.55, -1.45, 1.25);
    const up = piv.clone().sub(axle).normalize();
    B.addBone('mleg' + nm, { pivot: piv, axis: [0, 0, 1] });
    B.addBone('moleo' + nm, { parent: 'mleg' + nm, pivot: piv, axis: up, up: [0, 0, -1] });
    B.addBone('mwheel' + nm, { parent: 'moleo' + nm, pivot: axle, axis: [1, 0, 0] });
    const at = (f) => piv.clone().lerp(axle, f).toArray();
    B.add('gear', mergeGeoms([cylinder(at(0), at(0.6), 0.15, 0.15, 16), cylinder(at(0.1), [s * 2.5, -1.9, 1.3], 0.05, 0.05, 8)]), 'mleg' + nm);
    B.add('chrome', cylinder(at(0.5), at(0.86), 0.105, 0.105, 14), 'moleo' + nm);
    B.add('gear', mergeGeoms([cylinder([axle.x - 0.52, axle.y, axle.z], [axle.x + 0.52, axle.y, axle.z], 0.075, 0.075, 12),
      roundedBox(at(0.88), [0.26, 0.32, 0.3], 3, 4), box([axle.x, axle.y + 0.35, axle.z + 0.2], [0.05, 0.5, 0.06])]), 'moleo' + nm);
    for (const dx of [-0.465, 0.465]) {
      const wh = wheel([axle.x + dx, axle.y, axle.z], r, 0.4, { rim: 0.29 });
      B.add('rubber', wh.tire, 'mwheel' + nm); B.add('hub', wh.hub, 'mwheel' + nm);
    }
    // leg door (outboard fairing)
    const door = roundedBox([0, 0, 0], [0.05, 1.35, 1.05], 6, 4);
    door.translate(piv.x + s * 0.24, piv.y - 0.72, piv.z + 0.02);
    B.add('paint', setUV(door, belly), 'mleg' + nm);
  }
  // nose
  {
    const c = G.gear.nose.contact, r = G.gear.nose.tireRadius;
    const axle = new THREE.Vector3(c[0], c[1] + r, c[2]);
    const piv = new THREE.Vector3(0, -1.3, -11.85);
    const up = piv.clone().sub(axle).normalize();
    B.addBone('nleg', { pivot: piv, axis: [1, 0, 0] });
    B.addBone('nsteer', { parent: 'nleg', pivot: piv, axis: up, up: [0, 0, -1] });
    B.addBone('noleo', { parent: 'nsteer', pivot: piv, axis: up, up: [0, 0, -1] });
    B.addBone('nwheel', { parent: 'noleo', pivot: axle, axis: [1, 0, 0] });
    const at = (f) => piv.clone().lerp(axle, f).toArray();
    B.add('gear', cylinder(at(0), at(0.62), 0.1, 0.1, 14), 'nleg');
    B.add('chrome', cylinder(at(0.55), at(0.86), 0.07, 0.07, 12), 'noleo');
    B.add('gear', mergeGeoms([cylinder([-0.34, axle.y, axle.z], [0.34, axle.y, axle.z], 0.05, 0.05, 10), roundedBox(at(0.88), [0.18, 0.22, 0.2], 3, 4),
      roundedBox([0, axle.y + 0.62, axle.z - 0.16], [0.16, 0.1, 0.12], 3, 3)]), 'noleo');
    for (const dx of [-0.27, 0.27]) {
      const wh = wheel([dx, axle.y, axle.z], r, 0.22, { rim: 0.2 });
      B.add('rubber', wh.tire, 'nwheel'); B.add('hub', wh.hub, 'nwheel');
    }
    for (const s of [1, -1]) {
      const n = 'ndoor' + (s > 0 ? 'R' : 'L');
      B.addBone(n, { pivot: [s * 0.46, -2.02, -13.0], axis: [0, 0, 1] });
      const d = roundedBox([s * 0.235, -2.035, -13.0], [0.44, 0.03, 2.6], 6, 4);
      B.add('paint', setUV(d, belly), n);
    }
  }

  // ------------------------------------------------------------------ materials
  const aniso = maxAniso(engine);
  const tex = paintA320(A, def);
  const map = canvasTex(tex.col, { aniso });
  const normalMap = heightToNormal(tex.hgt, 1.4, aniso);
  const ormTex = canvasTex(tex.orm, { srgb: false, aniso });
  const emiTex = canvasTex(tex.emi, { aniso });
  const intTex = canvasTex(IN.canvas, { aniso });
  const cm = commonMaterials({ gear: 0xcfd3d6, hub: 0xb3b8bd });
  const mats = {
    paint: paintMaterial({ map, normalMap, orm: ormTex, alphaTest: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.07, normalScale: 0.5, emissiveMap: emiTex }),
    glass: glassMaterial({ color: 0x0d1a1c, opacity: 0.5, env: 1.3 }),
    interior: new THREE.MeshStandardMaterial({ map: intTex, alphaTest: 0.5, side: THREE.BackSide, roughness: 0.8 }),
    fan: new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.32, metalness: 0.75 }),
    ...cm,
  };
  const built = B.build(mats, { radius: 22, shadow: { interior: false, glass: false, lens: false } });
  const bones = built.bones;

  // fan blur discs (N1 dependent)
  const blurMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0, depthWrite: false });
  const blurs = G.engines.map((e) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.37, 0.968, 48), blurMat);
    m.position.set(e.position[0], e.position[1], -6.66);
    m.rotation.y = Math.PI;
    m.renderOrder = 4;
    built.group.add(m);
    return m;
  });

  // ------------------------------------------------------------------ lights
  const lights = new LightRig(engine, [
    { kind: 'nav', pos: [-17.25, 0.12, 2.82], color: 'red', size: 0.12, intensity: 16, dir: [-0.82, 0, -0.57], cos: 0.5 },
    { kind: 'nav', pos: [17.25, 0.12, 2.82], color: 'green', size: 0.12, intensity: 16, dir: [0.82, 0, -0.57], cos: 0.5 },
    { kind: 'nav', pos: [0, 0.98, 19.83], color: 'white', size: 0.12, intensity: 12, dir: [0, 0, 1], cos: 0.35 },
    { kind: 'strobe', pos: [-17.3, 0.16, 3.25], color: 'strobe', size: 0.28, intensity: 50, pattern: { period: 1.0, pulses: [[0, 0.04], [0.13, 0.04]] } },
    { kind: 'strobe', pos: [17.3, 0.16, 3.25], color: 'strobe', size: 0.28, intensity: 50, pattern: { period: 1.0, pulses: [[0, 0.04], [0.13, 0.04]] } },
    { kind: 'strobe', pos: [0, 0.84, 19.86], color: 'strobe', size: 0.25, intensity: 45, pattern: { period: 1.0, pulses: [[0, 0.04], [0.13, 0.04]] } },
    { kind: 'beacon', pos: [0, 2.13, 1.0], color: 'beacon', size: 0.22, intensity: 35, pattern: { period: 1.0, pulses: [[0, 0.09]] } },
    { kind: 'beacon', pos: [0, -2.27, 2.0], color: 'beacon', size: 0.22, intensity: 35, pattern: { period: 1.0, pulses: [[0, 0.09]], phase: 0.5 } },
    { kind: 'landing', pos: [-3.2, -2.0, -3.4], color: 'landing', size: 0.55, intensity: 80, dir: [0, -0.05, -1], cos: 0.8 },
    { kind: 'landing', pos: [3.2, -2.0, -3.4], color: 'landing', size: 0.55, intensity: 80, dir: [0, -0.05, -1], cos: 0.8 },
    { kind: 'taxi', pos: [0, -2.62, -11.62], color: 'landing', size: 0.35, intensity: 55, dir: [0, -0.1, -1], cos: 0.75, gearLight: true },
  ], {
    radius: 22,
    spots: [
      { kind: 'landing', pos: [0, -2.0, -3.4], dir: [0, -0.075, -1], intensity: 90000, angle: 12, penumbra: 0.45 },
      { kind: 'taxi', pos: [0, -2.62, -11.62], dir: [0, -0.16, -1], intensity: 28000, angle: 26, penumbra: 0.6, gearLight: true, bone: bones.noleo },
    ],
  });
  lights.attach(built.group);
  lights.bindToBone(10, bones.noleo);

  // ------------------------------------------------------------------ animation
  let fanAng = 0;
  const wheelAng = { nose: 0, mainL: 0, mainR: 0 };
  return {
    group: built.group, bones, meshes: built.meshes, lights, materials: mats,
    animate(state, dt, t) {
      const sf = state.surfaces || {}, c = state.controls || {};
      const ail = num(sf.aileron), elev = num(sf.elevator), rud = num(sf.rudder);
      setRot(bones.ailR, -ail); setRot(bones.ailL, ail);
      setRot(bones.elevR, -elev); setRot(bones.elevL, -elev);
      setRot(bones.rudder, rud);
      const f = Math.min(1, Math.max(0, num(sf.flaps, num(c.flapsPos))));
      const fa = interpDetents(f, def.flaps.detents, def.flaps.anglesDeg) * DEG;
      const sa = interpDetents(f, def.flaps.detents, def.flaps.slatsDeg) * DEG;
      for (const nm of ['R', 'L']) {
        for (let k = 0; k < 2; k++) {
          const b = bones[`flap${nm}${k}`]; const ch = k ? 1.1 : 1.45;
          setRot(b, fa); setOffset(b, 0, -0.08 * ch * f, ch * 0.75 * smoothstep(0, 0.75, f));
        }
        for (let k = 0; k < 5; k++) setRot(bones[`slat${nm}${k}`], -sa);
        const sp = num(sf.spoilers);
        const roll = nm === 'R' ? Math.max(0, ail) : Math.max(0, -ail);
        for (let k = 0; k < 5; k++) setRot(bones[`spl${nm}${k}`], -Math.max(sp * 45 * DEG, k ? roll * 1.3 : 0));
      }
      // engines
      const n1 = num(state.engine?.n1);
      const fanRpm = n1 / 100 * 3900;
      fanAng = (fanAng + Math.min(fanRpm, 3900) / 60 * 0.045 * Math.PI * 2 * dt) % (Math.PI * 2);
      setRot(bones.fanR, fanAng); setRot(bones.fanL, fanAng + 0.4);
      blurMat.opacity = 0.82 * smoothstep(12, 45, n1);
      for (const m of blurs) m.visible = blurMat.opacity > 0.01;
      // gear
      const gp = Math.min(1, Math.max(0, num(c.gearPos, 1)));
      const legA = (1 - smoothstep(0.12, 0.88, gp)) * 88 * DEG;
      setRot(bones.mlegR, -legA); setRot(bones.mlegL, legA);
      setOffset(bones.mlegR, 0, 0.45 * (legA / (88 * DEG)), 0); setOffset(bones.mlegL, 0, 0.45 * (legA / (88 * DEG)), 0);
      setRot(bones.nleg, (1 - smoothstep(0.15, 0.9, gp)) * 97 * DEG);
      const doors = smoothstep(0.0, 0.12, gp) * (1 - smoothstep(0.9, 0.99, gp));
      setRot(bones.ndoorR, doors * 85 * DEG); setRot(bones.ndoorL, -doors * 85 * DEG);
      const W = state.wheels || [];
      for (const w of W) if (w) wheelAng[w.name] = (wheelAng[w.name] - num(w.spin) * dt) % (Math.PI * 2);
      const wn = W.find((w) => w?.name === 'nose'), wl = W.find((w) => w?.name === 'mainL'), wr = W.find((w) => w?.name === 'mainR');
      const air = gp < 0.999;
      setOffset(bones.noleo, air ? 0 : wheelLift(cfg.nose, wn), 0, 0);
      setOffset(bones.moleoR, air ? 0 : wheelLift(cfg.main, wr), 0, 0);
      setOffset(bones.moleoL, air ? 0 : wheelLift(cfg.main, wl), 0, 0);
      setRot(bones.nsteer, -num(sf.steer));
      setRot(bones.nwheel, wheelAng.nose); setRot(bones.mwheelR, wheelAng.mainR); setRot(bones.mwheelL, wheelAng.mainL);
      // logo lights (emissive fin) at night with nav lights on
      const night = engine?.env?.nightFactor ?? 0;
      mats.paint.emissiveIntensity = state.lights?.nav ? 0.2 * night : 0;
      lights.update(state, t, built.group);
    },
    setView() { },
    dispose() {
      lights.dispose();
      for (const m of blurs) m.geometry.dispose();
      blurMat.dispose();
      for (const m of Object.values(built.meshes)) m.geometry.dispose();
      for (const m of Object.values(mats)) m.dispose();
      for (const t of [map, normalMap, ormTex, emiTex, intTex]) t.dispose();
      built.skeleton.dispose();
    },
  };
}
