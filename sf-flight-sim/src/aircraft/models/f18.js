// F/A-18E Super Hornet, Blue Angels — exterior model + animation (livery in f18-livery.js).
// Chined forward fuselage, LEX, caret intakes, bubble canopy, twin canted fins, all-moving
// stabilators, LEF/TEF/ailerons, variable nozzles + afterburner, carrier-style gear.

import * as THREE from 'three';
import { DEG, loft, stations, sectionFromLines, sectionPoint, lathe, tube, ellipsoid, cylinder, wheel, mergeGeoms, setUV, roundedBox, smoothstep } from './core/geom.js';
import { Surface, sectionLoop, patch, patchFrames, tipFrames, hinge, loY } from './core/wing.js';
import { ModelBuilder, setRot, setOffset, teSign } from './core/builder.js';
import { canvasTex, heightToNormal, paintMaterial, glassMaterial, commonMaterials, maxAniso } from './core/materials.js';
import { LightRig } from './core/lights.js';
import { makeAfterburner } from './core/effects.js';
import { GEAR_CFG, wheelLift, interpDetents, num } from './common.js';
import { makeF18Atlas, paintF18 } from './f18-livery.js';

const LINES = {
  top: [[-9.6, -0.02], [-9.35, 0.13], [-8.9, 0.28], [-8.2, 0.42], [-7.4, 0.55], [-6.8, 0.66], [-6.6, 0.72], [-3.45, 0.74], [-3.2, 0.88],
    [-2.0, 0.95], [0.5, 0.94], [3.0, 0.86], [5.0, 0.74], [6.8, 0.6], [8.0, 0.48], [8.6, 0.42]],
  bot: [[-9.6, -0.02], [-9.35, -0.17], [-8.9, -0.3], [-8.0, -0.44], [-7.0, -0.57], [-6.0, -0.67], [-5.0, -0.74], [-3.5, -0.82], [-2.0, -0.9],
    [0.0, -0.93], [3.0, -0.88], [5.0, -0.78], [6.5, -0.62], [7.8, -0.46], [8.6, -0.4]],
  half: [[-9.6, 0.0], [-9.35, 0.16], [-8.9, 0.3], [-8.0, 0.43], [-7.3, 0.5], [-6.5, 0.56], [-5.5, 0.6], [-4.5, 0.64], [-3.5, 0.7], [-2.5, 0.86],
    [-1.5, 1.0], [0.0, 1.08], [2.0, 1.12], [4.0, 1.16], [5.5, 1.17], [6.5, 1.14], [7.5, 1.1], [8.2, 1.08], [8.6, 1.05]],
  mid: [[-9.6, 0.5], [-8.0, 0.52], [-6.0, 0.54], [-3.5, 0.55], [0, 0.52], [8.6, 0.5]],
  nt: [[-9.6, 2.0], [-8.6, 1.9], [-7.6, 1.55], [-4.0, 1.6], [-2.5, 2.2], [2.0, 2.6], [8.6, 2.8]],
  nb: [[-9.6, 2.0], [-8.6, 1.95], [-7.6, 1.7], [-4.0, 1.8], [-2.5, 2.3], [2.0, 2.6], [8.6, 2.6]],
};
const CANOPY = {
  top: [[-6.72, 0.74], [-6.45, 0.98], [-6.1, 1.18], [-5.6, 1.31], [-5.0, 1.36], [-4.4, 1.32], [-3.9, 1.2], [-3.5, 1.06], [-3.28, 0.96]],
  bot: 0.73, half: [[-6.72, 0.3], [-6.45, 0.38], [-6.0, 0.43], [-5.2, 0.46], [-4.4, 0.45], [-3.8, 0.4], [-3.28, 0.3]], mid: 0, nt: 2.3, nb: 2,
};

export function buildF18(def, engine) {
  const G = def.geometry;
  const A = makeF18Atlas();
  const B = new ModelBuilder();
  const sw = (n, c, o = {}) => { const uv = A.swatch(n, c); Object.assign(A._sw.map[n], o); return uv; };
  const blue = sw('blue', def.livery.base), gold = sw('gold', def.livery.accent);
  const black = sw('black', '#0c0d0f'), steel = sw('steel', '#8d9298', { metal: true, rough: 120 }), white = sw('white', '#f1f2f2');
  const sec = sectionFromLines(LINES);
  const U = new THREE.Vector3(0, 1, 0);

  // ------------------------------------------------------------------ fuselage, canopy, intakes
  const zs = stations([{ a: -9.6, b: -8.8, n: 12, cluster: 'a' }, { a: -8.8, b: -3.2, n: 34 }, { a: -3.2, b: 8.6, n: 44 }]);
  B.add('paint', loft({ zs, section: sec, seg: 16, uv: A.loftUV('fusL', 'fusR'), capEnd: true }));
  const csec = sectionFromLines(CANOPY);
  B.add('glass', loft({ zs: stations([{ a: -6.72, b: -3.28, n: 30, cluster: 'ab' }]), section: csec, seg: 14 }));
  B.add('tub', loft({ zs: stations([{ a: -6.7, b: -3.35, n: 24 }]), seg: 16, uv: A.loftUV('fusL', 'fusR'),
    section: (z) => { const q = sec(z); return { ...q, w: q.w - 0.03, yt: q.yt - 0.03, yb: q.yb + 0.03 }; }, capStart: true, capEnd: true }));
  // canopy frame: windscreen base + bow arches + sill rails
  const arch = (z, r) => { const s = csec(z), pts = []; for (let i = 0; i <= 16; i++) { const p = sectionPoint(s, -Math.PI / 2 + (i / 16) * Math.PI); pts.push([p.x * 1.01, p.y + 0.004, z]); } for (let i = 15; i >= 0; i--) { const p = sectionPoint(s, -Math.PI / 2 + (i / 16) * Math.PI); pts.push([-p.x * 1.01, p.y + 0.004, z]); } return tube(pts.filter((p, i, a) => i === 0 || Math.abs(p[0] - a[i - 1][0]) + Math.abs(p[1] - a[i - 1][1]) > 1e-4), r, { segs: 8 }); };
  B.add('black', mergeGeoms([arch(-6.66, 0.018), arch(-6.22, 0.022)]));
  for (const s of [-1, 1]) {
    const rail = []; for (let z = -6.7; z <= -3.3; z += 0.1) rail.push([s * (csec(z).w + 0.01), 0.742, z]);
    B.add('black', tube(rail, 0.022, { segs: 8 }));
  }
  // caret intakes under the LEX
  for (const s of [-1, 1]) {
    const iz = stations([{ a: -2.95, b: 1.2, n: 16, cluster: 'b' }]);
    const intake = loft({
      zs: iz, seg: 6, uv: A.loftUV('fusL', 'fusR'),
      section: (z) => { const f = Math.min(1, Math.max(0, (z + 2.95) / 4.15)); const sh = 1 - 0.55 * f * f; return { w: 0.34 * sh, yt: -0.02, yb: -0.8 + 0.25 * f, ym: -0.41 + 0.12 * f, nt: 3.2, nb: 3.2 }; },
    });
    intake.translate(s * (0.9 - 0.15 * 0), 0, 0);
    B.add('paint', intake);
    const face = new THREE.PlaneGeometry(0.62, 0.72); face.rotateY(Math.PI); face.translate(s * 0.9, -0.41, -2.9);
    B.add('black', face);
  }

  // ------------------------------------------------------------------ LEX + wings
  const wings = {};
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const lex = new Surface([[0.25, -7.15, 7.6], [0.56, -6.85, 7.3], [0.78, -6.0, 6.5], [1.0, -5.0, 5.5], [1.3, -4.0, 4.5], [1.62, -3.0, 3.5], [1.92, -2.0, 2.5], [2.12, -1.3, 1.8], [2.18, -1.05, 1.5]]
      .map(([x, z, c]) => ({ le: [s * x, 0.1, z], chord: c, t: 0.028 })), { side: s });
    B.add('paint', patch(lex, 0, lex.n - 1, (fr) => sectionLoop(fr, 16), { uv: (P, tag) => A.uv(tag < 0 ? 'lexB' : 'lexT', Math.abs(P.x), -P.z) }));
    const wy = (x) => -(x - 1.3) * Math.tan(3 * DEG);
    const S = new Surface([[1.1, -1.27, 4.97], [6.45, 0.675, 1.6]].map(([x, z, c]) => ({ le: [s * x, wy(x), z], chord: c, t: x < 2 ? 0.055 : 0.05, m: 0.004, p: 0.4 })), { side: s });
    wings[nm] = S;
    const uvW = (P, tag) => A.uv(tag < 0 ? 'wB' + nm : 'wT' + nm, Math.abs(P.x), -P.z);
    const u = (x) => S.uAt(x);
    const LEF = [1.9, 6.3], TEF = [1.4, 4.6], AIL = [4.6, 6.2], LC = 0.17, FC = 0.28, AC = 0.25;
    const bp = [1.1, 1.4, 1.9, 4.6, 6.2, 6.3, 6.45];
    for (let i = 0; i < bp.length - 1; i++) {
      const xm = (bp[i] + bp[i + 1]) / 2;
      const lef = xm > LEF[0] && xm < LEF[1], tef = xm > TEF[0] && xm < TEF[1], ail = xm > AIL[0] && xm < AIL[1];
      const b = tef ? 1 - FC - 0.012 : ail ? 1 - AC - 0.012 : 1;
      B.add('paint', patch(S, u(bp[i]), u(bp[i + 1]), (fr) => sectionLoop(fr, 18, { a: lef ? LC : 0, b }), { uv: uvW, capA: true, capB: true }));
    }
    // LEF (droops about its lower trailing corner)
    {
      const fa = S.frame(u(LEF[0]) + 0.004), fb = S.frame(u(LEF[1]) - 0.004);
      const pa = S.point(fa, LC - 0.005, loY(fa, LC)), pb = S.point(fb, LC - 0.005, loY(fb, LC));
      const axis = pb.clone().sub(pa).normalize(); if (axis.x < 0) axis.negate();
      const piv = pa.clone().lerp(pb, 0.5);
      B.addBone('lef' + nm, { pivot: piv, axis, up: U });
      B.add('paint', patch(S, u(LEF[0]) + 0.004, u(LEF[1]) - 0.004, (fr) => sectionLoop(fr, 10, { b: LC - 0.006 }), { uv: uvW, capA: true, capB: true }), 'lef' + nm);
      const fm = S.frame(u((LEF[0] + LEF[1]) / 2));
      wings[nm].lefSign = teSign(piv, axis, S.point(fm, 0, 0), new THREE.Vector3(0, -1, 0));
    }
    for (const [nmB, span, cc, dir] of [['tef', TEF, FC, -1], ['ail', AIL, AC, -1]]) {
      const h = hinge(S, u(span[0]), u(span[1]), () => 1 - cc, 0);
      B.addBone(nmB + nm, { pivot: h.pivot, axis: h.axis, up: h.up });
      B.add('paint', patch(S, u(span[0]) + 0.004, u(span[1]) - 0.004, (fr) => sectionLoop(fr, 12, { a: 1 - cc }), { uv: uvW, capA: true, capB: true }), nmB + nm);
      const fm = S.frame(u((span[0] + span[1]) / 2));
      wings[nm][nmB + 'Sign'] = teSign(h.pivot, h.axis, S.point(fm, 1, 0), new THREE.Vector3(0, dir, 0));
    }
    // wingtip launcher rail
    const rail = roundedBox([s * 6.52, wy(6.52) - 0.02, 0.9], [0.1, 0.13, 2.7], 5, 4);
    B.add('paint', setUV(rail, blue));
    B.add('paint', setUV(ellipsoid([s * 6.52, wy(6.52) - 0.02, -0.45], [0.05, 0.06, 0.12], 10, 6), gold));
    B.add('lens', ellipsoid([s * 6.52, wy(6.52) - 0.02, -0.52], [0.035, 0.035, 0.05], 8, 6));
  }

  // ------------------------------------------------------------------ stabilators & fins
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const S = new Surface([[0.9, 5.55, 2.75], [3.45, 7.69, 1.0]].map(([x, z, c]) => ({ le: [s * x, 0.05 - (x - 0.9) * Math.tan(2 * DEG), z], chord: c, t: 0.045 })), { side: s });
    B.addBone('stab' + nm, { pivot: [s * 1.1, 0.05, 6.55], axis: [1, 0, 0] });
    B.add('paint', patch(S, 0, 1, (fr) => sectionLoop(fr, 16), { uv: (P, tag) => A.uv(tag < 0 ? 'stB' : 'stT', Math.abs(P.x), -P.z) }), 'stab' + nm);
    const cant = 20 * DEG;
    const E = new THREE.Vector3(s * Math.sin(cant), Math.cos(cant), 0);
    const r0 = new THREE.Vector3(s * 1.02, 0.36, 4.5);
    const fin = new Surface([
      { le: r0.toArray(), chord: 3.15, t: 0.05 },
      { le: r0.clone().addScaledVector(E, 2.4).add(new THREE.Vector3(0, 0, 2.4 * Math.tan(35 * DEG))).toArray(), chord: 1.2, t: 0.045 },
    ], { side: 1 });
    const faceOf = (tag) => (s > 0 ? (tag >= 0 ? 'finRi' : 'finRo') : (tag >= 0 ? 'finLo' : 'finLi'));
    const uvF = (P, tag) => A.uv(faceOf(tag), P.z, P.y);
    const rc = 0.3, ru = [0.1, 0.62];
    B.add('paint', patch(fin, 0, ru[0], (fr) => sectionLoop(fr, 16), { uv: uvF, capB: true }));
    B.add('paint', patch(fin, ru[0], ru[1], (fr) => sectionLoop(fr, 16, { b: 1 - rc - 0.012 }), { uv: uvF, capA: true, capB: true }));
    B.add('paint', patch(fin, ru[1], 1, (fr) => sectionLoop(fr, 16), { uv: uvF, capA: true }));
    B.add('paint', patchFrames([fin.frame(1), ...tipFrames(fin.frame(1), { k: 3, r: 0.04, trimLE: 0.05, trimTE: 0 })], (fr) => sectionLoop(fr, 16), { uv: uvF }));
    const h = hinge(fin, ru[0], ru[1], () => 1 - rc, 0);
    B.addBone('rud' + nm, { pivot: h.pivot, axis: h.axis, up: h.up });
    B.add('paint', patch(fin, ru[0] + 0.005, ru[1] - 0.005, (fr) => sectionLoop(fr, 12, { a: 1 - rc }), { uv: uvF, capA: true, capB: true }), 'rud' + nm);
    const fm = fin.frame((ru[0] + ru[1]) / 2);
    wings[nm].rudSign = teSign(h.pivot, h.axis, fin.point(fm, 1, 0), new THREE.Vector3(1, 0, 0));
    wings[nm].finTip = fin.point(fin.frame(1), 1, 0);
  }

  // ------------------------------------------------------------------ nozzles
  for (const e of G.engines) {
    const [ex, ey] = e.position, nm = ex > 0 ? 'R' : 'L';
    B.addBone('noz' + nm, { pivot: [ex, ey, 8.65], axis: [0, 0, 1] });
    const M = new THREE.Matrix4().makeTranslation(ex, ey, 0);
    const outer = lathe([[0.57, 7.75], [0.565, 8.05], [0.54, 8.32], [0.5, 8.66, true], [0.465, 8.66], [0.45, 8.4]], { segs: 36, matrix: M, uv: () => steel });
    B.addSplit('paint', outer, (x, y, z) => (z > 8.25 ? 'noz' + nm : 'root'));
    B.add('dark', lathe([[0.45, 8.4], [0.42, 8.1], [0.4, 7.95]], { segs: 32, matrix: M }));
    B.add('black', lathe([[0.4, 7.96], [0.02, 7.96]], { segs: 32, matrix: M }));
  }
  // arresting hook fairing between the nozzles
  B.add('paint', setUV(roundedBox([0, -0.35, 7.9], [0.28, 0.22, 1.5], 4, 4), blue));

  // ------------------------------------------------------------------ landing gear (white)
  const cfg = GEAR_CFG.f18;
  {
    const c = G.gear.nose.contact, r = G.gear.nose.tireRadius;
    const axle = new THREE.Vector3(c[0], c[1] + r, c[2]), piv = new THREE.Vector3(0, -0.5, -5.62);
    const up = piv.clone().sub(axle).normalize();
    B.addBone('nleg', { pivot: piv, axis: [1, 0, 0] });
    B.addBone('nsteer', { parent: 'nleg', pivot: piv, axis: up, up: [0, 0, -1] });
    B.addBone('noleo', { parent: 'nsteer', pivot: piv, axis: up, up: [0, 0, -1] });
    B.addBone('nwheel', { parent: 'noleo', pivot: axle, axis: [1, 0, 0] });
    const at = (f) => piv.clone().lerp(axle, f).toArray();
    B.add('gear', cylinder(at(0), at(0.62), 0.075, 0.075, 12), 'nleg');
    B.add('chrome', cylinder(at(0.55), at(0.86), 0.052, 0.052, 12), 'noleo');
    B.add('gear', mergeGeoms([cylinder([-0.26, axle.y, axle.z], [0.26, axle.y, axle.z], 0.04, 0.04, 8), roundedBox(at(0.88), [0.16, 0.18, 0.18], 3, 3),
      tube([at(0.75), [0, axle.y - 0.05, axle.z - 0.55], [0, axle.y - 0.12, axle.z - 0.75]], 0.03, { segs: 6, caps: true }),
      roundedBox([0, axle.y + 0.62, axle.z - 0.14], [0.14, 0.1, 0.1], 3, 3)]), 'noleo');
    for (const dx of [-0.19, 0.19]) { const wh = wheel([dx, axle.y, axle.z], r, 0.17, { rim: 0.17 }); B.add('rubber', wh.tire, 'nwheel'); B.add('hub', wh.hub, 'nwheel'); }
  }
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'R' : 'L';
    const c = s > 0 ? G.gear.mainR.contact : G.gear.mainL.contact, r = G.gear.mainR.tireRadius;
    const axle = new THREE.Vector3(c[0], c[1] + r, c[2]), piv = new THREE.Vector3(s * 1.02, -0.52, 0.12);
    const up = piv.clone().sub(axle).normalize();
    B.addBone('mleg' + nm, { pivot: piv, axis: [1, 0, 0] });
    B.addBone('moleo' + nm, { parent: 'mleg' + nm, pivot: piv, axis: up, up: [0, 0, -1] });
    B.addBone('mwheel' + nm, { parent: 'moleo' + nm, pivot: axle, axis: [1, 0, 0] });
    const at = (f) => piv.clone().lerp(axle, f).toArray();
    B.add('gear', mergeGeoms([cylinder(at(0), at(0.62), 0.085, 0.085, 12), cylinder(at(0.3), [s * 0.95, -0.75, 0.9], 0.04, 0.04, 8)]), 'mleg' + nm);
    B.add('chrome', cylinder(at(0.55), at(0.88), 0.06, 0.06, 12), 'moleo' + nm);
    B.add('gear', mergeGeoms([cylinder([axle.x - s * 0.02, axle.y, axle.z], [axle.x - s * 0.2, axle.y, axle.z], 0.05, 0.05, 8), roundedBox(at(0.9), [0.16, 0.16, 0.2], 3, 3)]), 'moleo' + nm);
    const wh = wheel([axle.x, axle.y, axle.z], r, 0.22, { rim: 0.23 });
    B.add('rubber', wh.tire, 'mwheel' + nm); B.add('hub', wh.hub, 'mwheel' + nm);
  }

  // ------------------------------------------------------------------ materials & build
  const aniso = maxAniso(engine);
  const tex = paintF18(A, def);
  tex.tubAlpha = canvasTex(tex.tub, { srgb: false, aniso });
  const map = canvasTex(tex.col, { aniso });
  const normalMap = heightToNormal(tex.hgt, 1.3, aniso);
  const ormTex = canvasTex(tex.orm, { srgb: false, aniso });
  const cm = commonMaterials({ gear: 0xf0f1f2, hub: 0xc8ccd0 });
  const mats = {
    paint: paintMaterial({ map, normalMap, orm: ormTex, alphaTest: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, env: 0.6, normalScale: 0.55 }),  // gloss, not a mirror: stays Blue-Angels blue in backlight
    glass: glassMaterial({ color: 0x2c2a1c, opacity: 0.16, env: 1.5 }),
    tub: new THREE.MeshStandardMaterial({ color: 0x2b2f34, roughness: 0.8, side: THREE.BackSide, alphaMap: tex.tubAlpha, alphaTest: 0.5 }),
    ...cm,
  };
  const built = B.build(mats, { radius: 12, shadow: { glass: false, lens: false, tub: false } });
  const bones = built.bones;
  const ab = makeAfterburner(G.engines.map((e) => ({ x: e.position[0], y: e.position[1], z: 8.66, r: 0.46 })));
  built.group.add(ab.group);

  // ------------------------------------------------------------------ lights
  const tipL = wings.L.finTip, tipR = wings.R.finTip;
  const lights = new LightRig(engine, [
    { kind: 'nav', pos: [-6.52, -0.3, -0.52], color: 'red', size: 0.1, intensity: 16, dir: [-0.82, 0, -0.57], cos: 0.5 },
    { kind: 'nav', pos: [6.52, -0.3, -0.52], color: 'green', size: 0.1, intensity: 16, dir: [0.82, 0, -0.57], cos: 0.5 },
    { kind: 'nav', pos: [tipL.x, tipL.y - 0.05, tipL.z + 0.02], color: 'white', size: 0.09, intensity: 10, dir: [0, 0, 1], cos: 0.35 },
    { kind: 'nav', pos: [tipR.x, tipR.y - 0.05, tipR.z + 0.02], color: 'white', size: 0.09, intensity: 10, dir: [0, 0, 1], cos: 0.35 },
    { kind: 'strobe', pos: [-6.55, -0.25, 1.4], color: 'strobe', size: 0.22, intensity: 45, pattern: { period: 1.2, pulses: [[0, 0.04]] } },
    { kind: 'strobe', pos: [6.55, -0.25, 1.4], color: 'strobe', size: 0.22, intensity: 45, pattern: { period: 1.2, pulses: [[0, 0.04]], phase: 0.6 } },
    { kind: 'landing', pos: [0, -1.25, -5.36], color: 'landing', size: 0.3, intensity: 60, dir: [0, -0.06, -1], cos: 0.8, gearLight: true },
  ], {
    radius: 12,
    spots: [
      { kind: 'landing', pos: [0, -1.25, -5.36], dir: [0, -0.08, -1], intensity: 60000, angle: 13, penumbra: 0.5, gearLight: true, bone: bones.noleo },
      { kind: 'taxi', pos: [0, -1.25, -5.36], dir: [0, -0.18, -1], intensity: 20000, angle: 26, penumbra: 0.6, gearLight: true, bone: bones.noleo },
    ],
  });
  lights.attach(built.group);
  lights.bindToBone(6, bones.noleo);

  // ------------------------------------------------------------------ animation
  const wheelAng = { nose: 0, mainL: 0, mainR: 0 };
  let nozS = 1;
  return {
    group: built.group, bones, meshes: built.meshes, lights, materials: mats,
    animate(state, dt, t) {
      const sf = state.surfaces || {}, c = state.controls || {};
      const ail = num(sf.aileron), elev = num(sf.elevator), rud = num(sf.rudder);
      const f = Math.min(1, Math.max(0, num(sf.flaps, num(c.flapsPos))));
      const tef = interpDetents(f, def.flaps.detents, def.flaps.anglesDeg) * DEG;
      const aoa = num(state.aoa);
      const lefA = Math.min(34, Math.max(0, (aoa - 2) * 1.6) + f * 12) * DEG;
      for (const nm of ['R', 'L']) {
        const w = wings[nm], sgnR = nm === 'R' ? 1 : -1;
        setRot(bones['ail' + nm], -w.ailSign * sgnR * ail);          // + aileron: right TE up, left TE down
        setRot(bones['tef' + nm], w.tefSign * tef);
        setRot(bones['lef' + nm], w.lefSign * lefA);
        setRot(bones['rud' + nm], w.rudSign * rud);
        setRot(bones['stab' + nm], -elev - sgnR * 0.45 * ail);       // rolling tail (TE up = negative about +X)
      }
      // engines: nozzle area & afterburner
      const pw = num(state.engine?.power), abv = num(state.engine?.afterburner);
      const target = abv > 0.01 ? 1.12 + 0.08 * abv : pw < 0.5 ? 1.05 - pw * 0.4 : 0.85 + (pw - 0.5) * 0.2;
      nozS += (target - nozS) * Math.min(1, dt * 3);
      for (const b of [bones.nozR, bones.nozL]) b.scale.set(1, nozS, nozS);
      ab.update(abv, pw, t);
      // gear
      const gp = Math.min(1, Math.max(0, num(c.gearPos, 1)));
      const k = 1 - smoothstep(0.1, 0.9, gp);
      setRot(bones.nleg, k * 96 * DEG); setOffset(bones.nleg, 0, 0.45 * k, 0);
      setRot(bones.mlegR, -k * 88 * DEG, 0, -k * 22 * DEG); setOffset(bones.mlegR, 0, 0.25 * k, 0);
      setRot(bones.mlegL, -k * 88 * DEG, 0, k * 22 * DEG); setOffset(bones.mlegL, 0, 0.25 * k, 0);
      const W = state.wheels || [];
      for (const w of W) if (w) wheelAng[w.name] = (wheelAng[w.name] - num(w.spin) * dt) % (Math.PI * 2);
      const wn = W.find((w) => w?.name === 'nose'), wl = W.find((w) => w?.name === 'mainL'), wr = W.find((w) => w?.name === 'mainR');
      const air = gp < 0.999;
      setOffset(bones.noleo, air ? 0 : wheelLift(cfg.nose, wn), 0, 0);
      setOffset(bones.moleoR, air ? 0 : wheelLift(cfg.main, wr), 0, 0);
      setOffset(bones.moleoL, air ? 0 : wheelLift(cfg.main, wl), 0, 0);
      setRot(bones.nsteer, -num(sf.steer));
      setRot(bones.nwheel, wheelAng.nose); setRot(bones.mwheelR, wheelAng.mainR); setRot(bones.mwheelL, wheelAng.mainL);
      lights.update(state, t, built.group);
    },
    setView() { },
    dispose() {
      ab.dispose(); lights.dispose();
      for (const m of Object.values(built.meshes)) m.geometry.dispose();
      for (const m of Object.values(mats)) m.dispose();
      for (const t of [map, normalMap, ormTex, tex.tubAlpha]) t.dispose();
      built.skeleton.dispose();
    },
  };
}
