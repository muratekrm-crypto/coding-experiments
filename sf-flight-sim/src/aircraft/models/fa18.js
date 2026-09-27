// Twin-tail Hornet-style fighter in a Blue Angels-inspired blue/yellow demo-team scheme
// (fictional markings). Real-ish dimensions: length 17.1 m, span 11.4 m (12.3 m with tip rails),
// height 4.66 m, twin canted tails, LEX, all-moving stabilators. Ground coordinates (kit.js).
import * as THREE from 'three';
import { Atlas, display, roundRect } from '../atlas.js';
import { ModelBuilder, setRot, setOffset, setVisible, hinge } from '../builder.js';
import * as G from '../geometry.js';
import { BodyPainter, planarUV } from '../livery.js';
import { kit, panelPlane, place } from './kit.js';
import { finalize, D2R, smoothstep, pl, clamp } from './common.js';

const CGY = 1.85;
const CGZ = 9.3;

const FUSE = [
  { z: 0.0, y: 2.08, w: 0.02, ht: 0.02, hb: 0.02 },
  { z: 0.8, y: 2.1, w: 0.27, ht: 0.27, hb: 0.26 },
  { z: 2.0, y: 2.13, w: 0.46, ht: 0.46, hb: 0.46, nb: 2.2 },
  { z: 3.2, y: 2.17, w: 0.58, ht: 0.58, hb: 0.62, nt: 2.8, nb: 2.4 },
  { z: 4.5, y: 2.18, w: 0.66, ht: 0.62, hb: 0.74, nt: 3.2, nb: 2.6 },
  { z: 6.0, y: 2.14, w: 0.76, ht: 0.62, hb: 0.84, nt: 3.2, nb: 3.0 },
  { z: 8.0, y: 2.05, w: 0.9, ht: 0.52, hb: 0.86, nt: 2.8, nb: 3.2 },
  { z: 11.0, y: 1.95, w: 1.02, ht: 0.46, hb: 0.72, nt: 3.2, nb: 3.4 },
  { z: 14.0, y: 1.72, w: 1.05, ht: 0.42, hb: 0.52, nt: 3.4, nb: 3.4 },
  { z: 16.0, y: 1.55, w: 1.0, ht: 0.38, hb: 0.4, nt: 3.4, nb: 3.4 },
  { z: 16.3, y: 1.55, w: 0.6, ht: 0.2, hb: 0.2, nt: 3, nb: 3 },
];

const BLUE = '#12296b';
const YELLOW = '#f7c21a';
const NOZ = 0x6b6259;

// wing (right), ground coords
function wingAt(x) {
  const le = 8.1 + (x - 1.2) * 0.503;
  const te = 12.55 - (x - 1.2) * 0.1;
  const k = (x - 1.2) / (5.715 - 1.2);
  return { le: new THREE.Vector3(x, 2.2 - (x - 1.2) * 0.052, le), chord: te - le, t: 0.05 - 0.015 * k };
}
function stabAt(x) {
  const k = (x - 0.95) / (3.29 - 0.95);
  return { le: new THREE.Vector3(x, 1.62 - (x - 0.95) * 0.035, 14.1 + 1.5 * k), chord: 2.6 - 1.6 * k, t: 0.045 };
}
const CANT = 20 * D2R;
function tailAt(s) {
  // s = distance along the canted span from the root (right tail)
  const k = s / 2.55;
  return {
    le: new THREE.Vector3(1.0 + s * Math.sin(CANT), 2.12 + s * Math.cos(CANT), 11.25 + s * 0.72),
    chord: 3.3 - 2.1 * k,
    t: 0.045,
    upDir: new THREE.Vector3(Math.cos(CANT), -Math.sin(CANT), 0),
  };
}
function lexAt(x) {
  const le = pl([[0.5, 3.4], [0.9, 5.4], [1.3, 7.0], [1.62, 8.28]])(x);
  const te = 9.6;
  const c = te - le;
  return { le: new THREE.Vector3(x, 2.3 - (x - 0.5) * 0.07, le), chord: c, t: Math.min(0.2, 0.05 / c) };
}
const hingePt = (fn, x, f) => {
  const s = fn(x);
  const [a, b] = G.airfoil(f, s.t, 0);
  const up = s.upDir || new THREE.Vector3(0, 1, 0);
  const cd = s.chordDir || new THREE.Vector3(0, 0, 1);
  return s.le.clone().addScaledVector(cd, f * s.chord).addScaledVector(up, ((a + b) / 2) * s.chord);
};

export function buildFA18(renderer) {
  const atlas = new Atlas(2048, 1024);
  const prof = G.profileFns(FUSE);
  paintLivery(atlas, prof);
  paintPanel(atlas);

  const B = new ModelBuilder(atlas);
  const { V, P, add, addSym, bone } = kit(B, CGY, CGZ);
  const mirAx = (a) => new THREE.Vector3(a.x, -a.y, -a.z);
  const mirY = (a) => new THREE.Vector3(-a.x, a.y, a.z);

  // ---------------------------------------------------------------- bones
  const lefAx = hinge(hingePt(wingAt, 1.6, 0.18).toArray(), hingePt(wingAt, 5.6, 0.18).toArray());
  const tefAx = hinge(hingePt(wingAt, 1.7, 0.72).toArray(), hingePt(wingAt, 3.9, 0.72).toArray());
  const ailAx = hinge(hingePt(wingAt, 3.95, 0.74).toArray(), hingePt(wingAt, 5.5, 0.74).toArray());
  const stabAx = new THREE.Vector3(1, -0.035, 0).normalize();
  const rudAx = hinge(hingePt(tailAt, 0.1, 0.7).toArray(), hingePt(tailAt, 1.5, 0.7).toArray(), 'y');
  const sym = (name, p, parent = null) => {
    bone(name + 'R', p.x, p.y, p.z, parent ? parent + 'R' : 'root');
    bone(name + 'L', -p.x, p.y, p.z, parent ? parent + 'L' : 'root');
  };
  sym('lef', hingePt(wingAt, 1.6, 0.18));
  sym('tef', hingePt(wingAt, 1.7, 0.72));
  sym('ail', hingePt(wingAt, 3.95, 0.74));
  sym('stab', V(1.9, 1.6, 15.25));
  sym('rud', hingePt(tailAt, 0.1, 0.7));
  sym('nozzle', V(0.52, 1.52, 15.75));
  sym('gear', V(1.2, 1.35, 9.55));
  sym('twist', V(1.555, 0.38, 9.92), 'gear');
  sym('wheel', V(1.555, 0.38, 9.92), 'twist');
  bone('noseGear', 0, 1.75, 4.3);
  bone('noseSteer', 0, 1.2, 4.42, 'noseGear');
  bone('noseWheels', 0, 0.28, 4.45, 'noseSteer');
  bone('doorNL', -0.23, 1.46, 4.45);
  bone('doorNR', 0.23, 1.46, 4.45);
  bone('pilot', 0, 2.6, 5.35);
  bone('stick', 0, 2.3, 4.95);
  bone('throttle', -0.36, 2.55, 5.3);

  // ---------------------------------------------------------------- fuselage & body parts
  // fuselage in three parts: the cockpit section is open on top (canopy + tub close it)
  add(G.body(FUSE, { stations: 16, radial: 32, zRange: [0, 3.42] }), { region: 'fuselage' });
  add(G.body(FUSE, { stations: 10, radial: 26, zRange: [3.42, 6.32], arc: [0.108, 0.892], cluster: 0 }), { region: 'fuselage' });
  add(G.body(FUSE, { stations: 34, radial: 32, zRange: [6.32, 16.3], capEnd: true }), { region: 'fuselage' });
  // cockpit tub (exterior layer, so the canopy never shows an empty hole)
  const TUB = 0x2a2d31;
  const tz0 = 3.45;
  const tz1 = 6.3;
  const ty0 = 2.2;
  const ty1 = 2.76;
  const tx = 0.5;
  add(G.quad(V(-tx, ty0, tz1), V(tx, ty0, tz1), V(tx, ty0, tz0), V(-tx, ty0, tz0), V(0, 1, 0)), { color: TUB, swatch: 'matte' });
  add(G.quad(V(-tx, ty0, tz0), V(-tx, ty0, tz1), V(-tx, ty1, tz1), V(-tx, ty1, tz0), V(1, 0, 0)), { color: TUB, swatch: 'matte' });
  add(G.quad(V(tx, ty0, tz1), V(tx, ty0, tz0), V(tx, ty1, tz0), V(tx, ty1, tz1), V(-1, 0, 0)), { color: TUB, swatch: 'matte' });
  add(G.quad(V(tx, ty0, tz0), V(-tx, ty0, tz0), V(-tx, ty1, tz0), V(tx, ty1, tz0), V(0, 0, 1)), { color: TUB, swatch: 'matte' });
  add(G.quad(V(-tx, ty0, tz1), V(tx, ty0, tz1), V(tx, ty1 + 0.1, tz1), V(-tx, ty1 + 0.1, tz1), V(0, 0, -1)), { color: TUB, swatch: 'matte' });
  // glareshield visible from outside
  add(G.box(V(0, 2.72, 4.0), 0.72, 0.06, 0.32), { color: 0x16181b, swatch: 'matte' });
  // intake ducts (D-shaped), lips yellow, openings dark
  for (const s of [1, -1]) {
    const duct = G.body(
      [
        { z: 6.75, y: 1.55, w: 0.32, ht: 0.38, hb: 0.36, nt: 2.4, nb: 3, x: 1.02 * s },
        { z: 8.0, y: 1.55, w: 0.37, ht: 0.44, hb: 0.42, nt: 2.4, nb: 3, x: 1.02 * s },
        { z: 10.5, y: 1.55, w: 0.36, ht: 0.46, hb: 0.42, nt: 2.4, nb: 3, x: 0.93 * s },
        { z: 12.8, y: 1.55, w: 0.3, ht: 0.36, hb: 0.34, x: 0.72 * s },
      ],
      { stations: 16, radial: 20 }
    );
    add(duct, { color: (p) => (p.z + CGZ < 6.95 ? YELLOW : BLUE), swatch: 'paint' });
    add(G.latheZ([[0.3, 7.4], [0.3, 6.76]], { cx: 1.02 * s, cy: 1.55, radial: 16 }), { color: 0x0c0c10, swatch: 'matte' });
    add(G.box(V(1.02 * s, 1.55, 7.2), 0.5, 0.7, 0.05), { color: 0x0c0c10, swatch: 'matte' });
  }
  // dorsal spine behind the canopy
  add(
    G.body(
      [
        { z: 5.9, y: 2.72, w: 0.28, ht: 0.12, hb: 0.1 },
        { z: 7.2, y: 2.6, w: 0.44, ht: 0.2, hb: 0.12 },
        { z: 10.0, y: 2.38, w: 0.48, ht: 0.14, hb: 0.1 },
        { z: 12.8, y: 2.15, w: 0.34, ht: 0.06, hb: 0.08 },
      ],
      { stations: 16, radial: 18 }
    ),
    { color: BLUE }
  );
  // canopy glass + windscreen frame + canopy bow
  const canopyKeys = [
    { z: 3.3, y: 2.7, w: 0.42, ht: 0.03 },
    { z: 3.95, y: 2.72, w: 0.52, ht: 0.43 },
    { z: 4.9, y: 2.72, w: 0.56, ht: 0.6 },
    { z: 6.0, y: 2.7, w: 0.52, ht: 0.47 },
    { z: 7.1, y: 2.68, w: 0.34, ht: 0.12 },
  ];
  add(G.body(canopyKeys, { stations: 18, radial: 24, arc: [-0.25, 0.25], cluster: 0.1 }), { layer: 'glass' });
  const cprof = G.profileFns(canopyKeys.map((k) => ({ ...k, hb: 0.3 })));
  const bow = (z, r) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(G.surfacePoint(cprof, z, -0.25 + (0.5 * i) / 10, 1, 1.0));
    return G.polyTube(pts, r, 6);
  };
  add(bow(3.95, 0.035), { color: BLUE });
  add(bow(3.4, 0.03), { color: BLUE });
  for (const s of [-1, 1]) add(G.cylinderBetween(V(0.53 * s, 2.73, 3.5), V(0.5 * s, 2.72, 6.95), 0.03, 0.03, 6), { color: BLUE });
  // pilot (helmet + seat) — hidden in cockpit view
  add(G.ellipsoid(V(0, 3.0, 5.2), 0.14, 0.16, 0.17, 12, 8), { bone: 'pilot', color: 0xe8e8e8, swatch: 'gloss' });
  add(G.ellipsoid(V(0, 2.98, 5.08), 0.12, 0.07, 0.06, 10, 6), { bone: 'pilot', color: 0x16181c, swatch: 'gloss' });
  add(G.box(V(0, 2.62, 5.25), 0.34, 0.45, 0.3), { bone: 'pilot', color: 0x3e4a3a, swatch: 'matte' });
  add(G.box(V(0, 2.86, 5.56), 0.36, 0.55, 0.12), { bone: 'pilot', color: 0x2b2b2b, swatch: 'matte' });
  // nose pitot + probes
  add(G.cylinderBetween(V(0, 2.08, -0.22), V(0, 2.08, 0.1), 0.01, 0.018, 6), { color: 0xb0b0b0, swatch: 'chrome' });

  // ---------------------------------------------------------------- LEX + wings
  const lx = (xs) => xs.map(lexAt);
  addSym(G.wing(lx([0.5, 0.9, 1.3, 1.62]), { f1: 0.06, camber: 0 }), { color: YELLOW });
  addSym(G.wing(lx([0.5, 0.9, 1.3, 1.62]), { f0: 0.06, camber: 0 }), { color: BLUE });
  // LEX fences
  addSym(G.box(V(0.95, 2.34, 7.9), 0.02, 0.14, 0.7), { color: BLUE });
  const st = (xs) => xs.map(wingAt);
  addSym(G.wing(st([0.6, 1.6]), { f0: 0.18, capRoot: false }), { color: BLUE });
  addSym(G.wing(st([0.6, 1.6]), { f1: 0.18, capRoot: false }), { color: YELLOW });
  addSym(G.wing(st([1.6, 1.7]), { f0: 0.18 }), { color: BLUE });
  addSym(G.wing(st([1.7, 2.8, 3.9]), { f0: 0.18, f1: 0.72 }), { color: BLUE });
  addSym(G.wing(st([3.9, 3.95]), { f0: 0.18 }), { color: BLUE });
  addSym(G.wing(st([3.95, 5.5]), { f0: 0.18, f1: 0.74 }), { color: BLUE });
  addSym(G.wing(st([5.5, 5.715]), { f0: 0.18 }), { color: BLUE });
  addSym(G.wing(st([1.6, 3.6, 5.715]), { f1: 0.18 }), { bone: 'lefR', color: YELLOW }, { bone: 'lefL', color: YELLOW });
  addSym(G.wing(st([1.72, 2.8, 3.88]), { f0: 0.72 }), { bone: 'tefR', color: BLUE }, { bone: 'tefL', color: BLUE });
  addSym(G.wing(st([3.97, 5.48]), { f0: 0.74 }), { bone: 'ailR', color: BLUE }, { bone: 'ailL', color: BLUE });
  // wingtip launch rails
  addSym(G.box(V(5.76, 1.96, 11.0), 0.07, 0.12, 2.3), { color: BLUE });
  addSym(G.box(V(5.76, 1.9, 11.0), 0.05, 0.05, 2.0), { color: YELLOW });
  add(G.ellipsoid(V(-5.72, 2.0, 9.95), 0.035, 0.035, 0.06, 8, 6), { color: 0xff2020, swatch: 'lampRed' });
  add(G.ellipsoid(V(5.72, 2.0, 9.95), 0.035, 0.035, 0.06, 8, 6), { color: 0x20ff40, swatch: 'lampGreen' });

  // ---------------------------------------------------------------- tail
  const sb = (xs) => xs.map(stabAt);
  addSym(G.wing(sb([0.95, 3.29]), { f1: 0.1, camber: 0, capTip: true }), { bone: 'stabR', color: YELLOW }, { bone: 'stabL', color: YELLOW });
  addSym(G.wing(sb([0.95, 2.2, 3.29]), { f0: 0.1, camber: 0, round: 0.05 }), { bone: 'stabR', color: BLUE }, { bone: 'stabL', color: BLUE });
  const tb = [10.8, 15.0, 4.8, 2.0];
  const ts = (ss) => ss.map(tailAt);
  const finMain = planarUV(G.wing(ts([-0.15, 1.3, 2.55]), { f1: 0.7, camber: 0, round: 0.06 }), 'zy', tb);
  const finTop = planarUV(G.wing(ts([1.62, 2.55]), { f0: 0.7, camber: 0 }), 'zy', tb);
  const rudder = planarUV(G.wing(ts([0.1, 1.5]), { f0: 0.7, camber: 0 }), 'zy', tb);
  const finGap = planarUV(G.wing(ts([1.5, 1.62]), { f0: 0.7, camber: 0 }), 'zy', tb);
  const fr = (g) => g;
  for (const g of [finMain, finTop, finGap]) addSym(fr(g), { region: 'extra1' });
  addSym(rudder, { region: 'extra1', bone: 'rudR' }, { region: 'extra1', bone: 'rudL' });

  // ---------------------------------------------------------------- engines / nozzles
  for (const s of [1, -1]) {
    const x = 0.52 * s;
    const bn = s > 0 ? 'nozzleR' : 'nozzleL';
    add(G.latheZ([[0.5, 15.6], [0.5, 16.0], [0.46, 16.6], [0.43, 17.07]], { cx: x, cy: 1.52, radial: 20 }), { bone: bn, color: NOZ, swatch: 'brushed' });
    add(G.latheZ([[0.41, 17.07], [0.38, 16.4], [0.3, 16.1]], { cx: x, cy: 1.52, radial: 18 }), { bone: bn, color: 0x2a2522, swatch: 'metal' });
    add(G.latheZ([[0.3, 16.1], [0.02, 16.12]], { cx: x, cy: 1.52, radial: 16 }), { color: 0x3a2a20, swatch: 'matte' });
  }

  // ---------------------------------------------------------------- gear
  for (const s of [1, -1]) {
    const g = s > 0 ? 'gearR' : 'gearL';
    const tw = s > 0 ? 'twistR' : 'twistL';
    const wh = s > 0 ? 'wheelR' : 'wheelL';
    add(G.cylinderBetween(V(1.2 * s, 1.35, 9.55), V(1.5 * s, 0.75, 9.85), 0.09, 0.08, 10), { bone: g, color: 0xd8d8d8, swatch: 'metal' });
    add(G.cylinderBetween(V(1.47 * s, 1.02, 9.82), V(1.555 * s, 0.38, 9.92), 0.06, 0.06, 10), { bone: tw, color: 0xe8e8e8, swatch: 'chrome' });
    add(G.cylinderBetween(V(1.35 * s, 1.05, 9.0), V(1.18 * s, 1.3, 8.5), 0.035, 0.035, 6), { bone: g, color: 0xbbbbbb, swatch: 'metal' });
    add(G.box(V(1.42 * s, 1.0, 9.72), 0.03, 0.55, 0.5, [0, 0, 0.45 * s]), { bone: g, color: BLUE });
    add(G.tire(V(1.555 * s, 0.38, 9.92), 0.38, 0.28, { hub: 0.5, radial: 22 }), { bone: wh, color: 0x161616, swatch: 'rubber' });
    add(G.hubDisc(V(1.555 * s, 0.38, 9.92), 0.18, 0.24, 12), { bone: wh, color: 0xc8c8c8, swatch: 'metal' });
  }
  add(G.cylinderBetween(V(0, 1.75, 4.3), V(0, 0.95, 4.42), 0.07, 0.065, 10), { bone: 'noseGear', color: 0xd8d8d8, swatch: 'metal' });
  add(G.cylinderBetween(V(0, 1.3, 4.41), V(0, 0.28, 4.45), 0.05, 0.05, 10), { bone: 'noseSteer', color: 0xe8e8e8, swatch: 'chrome' });
  add(G.cylinderBetween(V(0, 1.45, 4.35), V(0, 1.2, 3.6), 0.03, 0.03, 6), { bone: 'noseGear', color: 0xbbbbbb, swatch: 'metal' });
  add(G.cylinderBetween(V(0, 0.55, 4.4), V(0, 0.18, 3.6), 0.02, 0.02, 6), { bone: 'noseSteer', color: 0xbbbbbb, swatch: 'metal' }); // launch bar
  add(G.box(V(0, 1.35, 4.55), 0.08, 0.1, 0.08), { bone: 'noseGear', color: 0xf8f4e0, swatch: 'lamp' });
  for (const k of [-1, 1]) {
    add(G.tire(V(0.16 * k, 0.28, 4.45), 0.28, 0.17, { hub: 0.5, radial: 18 }), { bone: 'noseWheels', color: 0x161616, swatch: 'rubber' });
    add(G.hubDisc(V(0.16 * k, 0.28, 4.45), 0.13, 0.15, 10), { bone: 'noseWheels', color: 0xc8c8c8, swatch: 'metal' });
  }
  for (const [n, k] of [['doorNL', -1], ['doorNR', 1]]) add(G.box(V(0.115 * k, 1.455, 4.45), 0.23, 0.025, 1.05), { bone: n, color: BLUE });

  // ---------------------------------------------------------------- cockpit interior
  buildInterior({ add, V, cprof });

  // ---------------------------------------------------------------- finalise
  const model = finalize(B, atlas, renderer, { glassColor: 0x223040, glassOpacity: 0.38 });
  const bn = model.bones;
  const X = V(1, 0, 0);
  const Y = V(0, 1, 0);
  const Z = V(0, 0, 1);
  const anim = { wheel: 0, lef: 0 };

  model.id = 'fa18';
  model.designGearHeight = CGY;
  model.info = {
    cockpitEye: P(0, 2.98, 5.2),
    cockpitFov: 76,
    cockpitPitch: -0.06,
    chase: { distance: 25, height: 5 },
    radius: 10,
    span: 12.3,
    length: 17.1,
    wingtips: [P(-5.78, 1.96, 12.1), P(5.78, 1.96, 12.1)],
    lex: [P(-1.2, 2.3, 7.4), P(1.2, 2.3, 7.4)],
    wheels: [P(-1.555, 0, 9.92), P(1.555, 0, 9.92), P(0, 0, 4.45)],
    mainWheels: [P(-1.555, 0, 9.92), P(1.555, 0, 9.92)],
    suspension: { nose: 'noseSteer', left: 'twistL', right: 'twistR' },
    exhausts: [
      { pos: P(-0.52, 1.52, 17.07), dir: V(0, 0, 1), radius: 0.4, afterburner: true },
      { pos: P(0.52, 1.52, 17.07), dir: V(0, 0, 1), radius: 0.4, afterburner: true },
    ],
    engine: 'jet',
    landingLights: [{ pos: P(0, 1.35, 4.6), dir: V(0, -0.04, -1).normalize(), gear: true }],
    lights: [
      { kind: 'nav', side: 'left', pos: P(-5.78, 2.0, 9.9), color: 0xff2a1a },
      { kind: 'nav', side: 'right', pos: P(5.78, 2.0, 9.9), color: 0x2aff55 },
      { kind: 'nav', side: 'tail', pos: P(-1.9, 4.5, 14.2), color: 0xffffff },
      { kind: 'nav', side: 'tail', pos: P(1.9, 4.5, 14.2), color: 0xffffff },
      { kind: 'strobe', pos: P(-1.92, 4.6, 13.2), color: 0xffffff, phase: 0 },
      { kind: 'strobe', pos: P(1.92, 4.6, 13.2), color: 0xffffff, phase: 0 },
      { kind: 'beacon', pos: P(0, 2.45, 11.0), color: 0xff2a1a, phase: 0 },
      { kind: 'beacon', pos: P(0, 1.14, 10.0), color: 0xff2a1a, phase: 0.5 },
      { kind: 'landing', pos: P(0, 1.35, 4.62), color: 0xfff4dd, gear: true },
    ],
  };

  model.animate = (s, dt) => {
    const sf = s.surfaces || {};
    const elev = clamp(sf.elevator ?? 0, -1, 1);
    const ail = clamp(sf.aileron ?? 0, -1, 1);
    const rud = clamp(sf.rudder ?? 0, -1, 1);
    const flapDeg = clamp(s.flapsAngle ?? (s.flaps ?? 0) * 45, 0, 45);
    const flaps = flapDeg / 45;
    const gear = clamp(s.gearPosition ?? (s.gearDown ? 1 : 0), 0, 1);
    const up = 1 - gear;
    // stabilators (pitch + differential roll)
    setRot(bn.stabR, stabAx, (-elev * 20 - ail * 8) * D2R);
    setRot(bn.stabL, mirAx(stabAx), (-elev * 20 + ail * 8) * D2R);
    // flaps + drooped ailerons
    setRot(bn.tefR, tefAx, flapDeg * D2R);
    setRot(bn.tefL, mirAx(tefAx), flapDeg * D2R);
    setRot(bn.ailR, ailAx, (-ail * 24 + flaps * 20) * D2R);
    setRot(bn.ailL, mirAx(ailAx), (ail * 24 + flaps * 20) * D2R);
    // leading-edge flaps scheduled with AoA
    const lefTarget = clamp((s.aoa ?? 0) * 1.0, 0, 25) + flaps * 10;
    anim.lef += (lefTarget - anim.lef) * Math.min(1, dt * 3);
    setRot(bn.lefR, lefAx, -anim.lef * D2R);
    setRot(bn.lefL, mirAx(lefAx), -anim.lef * D2R);
    // twin rudders
    setRot(bn.rudR, rudAx, rud * 30 * D2R);
    setRot(bn.rudL, mirY(rudAx), rud * 30 * D2R);
    // nozzles open in afterburner
    const thr = clamp(s.throttle ?? 0, 0, 1);
    const ab = s.afterburner ?? smoothstep(0.93, 1.0, thr);
    const open = 1 + ab * 0.12 - smoothstep(0.1, 0.8, thr) * 0.06;
    bn.nozzleR.scale.set(open, open, 1);
    bn.nozzleL.scale.set(open, open, 1);
    // gear: mains swing aft and twist, nose forward
    setRot(bn.gearR, X, -up * 80 * D2R);
    setRot(bn.gearL, X, -up * 80 * D2R);
    setRot(bn.twistR, Y, up * 85 * D2R);
    setRot(bn.twistL, Y, -up * 85 * D2R);
    setRot(bn.noseGear, X, up * 95 * D2R);
    // fully stowed: the legs live inside closed bays
    const stowed = gear < 0.02;
    setVisible(bn.noseGear, !stowed);
    setVisible(bn.gearR, !stowed);
    setVisible(bn.gearL, !stowed);
    const door = smoothstep(0, 0.25, gear);
    setRot(bn.doorNL, Z, -door * 85 * D2R);
    setRot(bn.doorNR, Z, door * 85 * D2R);
    const steerMax = s.config?.gear?.steerMaxDeg ?? 30;
    const steer = s.steering ?? (s.onGround ? rud * 0.5 : 0);
    setRot(bn.noseSteer, Y, -clamp(steer, -1, 1) * steerMax * D2R);
    if (s.onGround) anim.wheel -= ((s.groundSpeed || 0) * dt) / 0.38;
    setRot(bn.wheelR, X, anim.wheel);
    setRot(bn.wheelL, X, anim.wheel);
    setRot(bn.noseWheels, X, (anim.wheel * 0.38) / 0.28);
    // cockpit
    bn.stick.quaternion.setFromEuler(new THREE.Euler(-elev * 0.25, 0, -ail * 0.25));
    bn.throttle.quaternion.setFromAxisAngle(X, -thr * 0.6);
  };
  model.setCockpitView = (on) => {
    if (model.meshes.int) model.meshes.int.visible = on;
    setVisible(bn.pilot, !on);
  };
  return model;
}

function paintLivery(atlas, prof) {
  const p = new BodyPainter(atlas, 'fuselage', prof);
  const stripeTop = pl([[0.6, 2.02], [3.5, 1.9], [6.5, 1.68], [10, 1.52], [16.4, 1.46]]);
  p.paint((p) => {
    p.fill(BLUE, 0.3, 0.1);
    // yellow side stripe + belly outline
    p.hband(0.6, 16.4, stripeTop, (z) => stripeTop(z) - 0.2, YELLOW);
    // radome tip
    p.band(0, 0.55, () => 0, () => 0.5, YELLOW);
    // nose number + name under the canopy rail
    p.text('4', 2.2, 2.3, 0.42, { style: YELLOW, weight: '900' });
    p.text('BAY DEMO TEAM', 4.9, 2.42, 0.13, { style: YELLOW, weight: 'bold', spacing: 0.01 });
    // anti-glare panel in front of the windscreen
    p.band(2.4, 3.35, () => 0, (z) => p.v(z, 2.62), '#0b1a42', { rough: 0.7 });
    // panel lines
    for (const z of [3.2, 6.2, 8.0, 11.0, 14.0]) p.band(z, z + 0.012, () => 0, () => 0.5, 'rgba(0,0,0,0.25)');
  });
  // twin tails: blue with yellow leading-edge band + crest (planar z 10.8..15, y 4.8..2.0)
  atlas.paint('extra1', (c, w, h) => {
    const X = (z) => ((z - 10.8) / 4.2) * w;
    const Y = (y) => ((4.8 - y) / 2.8) * h;
    c.fillStyle = BLUE;
    c.fillRect(0, 0, w, h);
    c.fillStyle = YELLOW;
    // leading-edge band (follows tail LE z = 11.25 + 0.72 s, y = 2.12 + 0.94 s)
    c.beginPath();
    for (let i = 0; i <= 10; i++) {
      const s = -0.2 + (2.8 * i) / 10;
      c.lineTo(X(11.25 + 0.72 * s - 0.05), Y(2.12 + 0.94 * s));
    }
    for (let i = 10; i >= 0; i--) {
      const s = -0.2 + (2.8 * i) / 10;
      c.lineTo(X(11.25 + 0.72 * s + 0.32 - s * 0.05), Y(2.12 + 0.94 * s));
    }
    c.fill();
    // tip band
    c.fillRect(0, 0, w, Y(4.3));
    // crest: yellow ring + star
    const cx = X(13.35);
    const cy = Y(3.25);
    const r = (0.42 / 4.2) * w;
    c.lineWidth = r * 0.22;
    c.strokeStyle = YELLOW;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.3 : r * 0.72;
      c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    c.fill();
  });
}

function paintPanel(atlas) {
  atlas.paint('panel', (c, w, h, { emi }) => {
    // 768 x 384 region on a 0.84 x 0.42 m panel
    c.fillStyle = '#3b3f45';
    c.fillRect(0, 0, w, h);
    display(c, emi, w * 0.05, h * 0.18, w * 0.26, h * 0.5, 'mfd');
    display(c, emi, w * 0.69, h * 0.18, w * 0.26, h * 0.5, 'mfd');
    display(c, emi, w * 0.38, h * 0.52, w * 0.24, h * 0.42, 'nd');
    // UFC
    c.fillStyle = '#1a1c1f';
    c.fillRect(w * 0.38, h * 0.05, w * 0.24, h * 0.4);
    for (const g of [c, emi]) {
      g.fillStyle = '#5dff7a';
      g.font = `${Math.round(h * 0.06)}px monospace`;
      g.fillText('UFC  250', w * 0.41, h * 0.14);
    }
    for (let i = 0; i < 12; i++) {
      c.fillStyle = '#9aa0a6';
      c.fillRect(w * (0.4 + (i % 4) * 0.05), h * (0.2 + Math.floor(i / 4) * 0.07), w * 0.035, h * 0.045);
    }
  });
}

function buildInterior({ add, V, cprof }) {
  const L = { layer: 'int' };
  const GREY = 0x3b3f45;
  add(place(panelPlane(0.84, 0.42), V(0, 2.5, 4.12), [-0.2, 0, 0]), { ...L, region: 'panel' });
  add(G.box(V(0, 2.5, 4.08), 0.95, 0.5, 0.04, [-0.2, 0, 0]), { ...L, color: 0x2a2d31, swatch: 'matte' });
  // glareshield + HUD frame
  add(G.box(V(0, 2.74, 4.02), 0.7, 0.05, 0.3), { ...L, color: 0x16181b, swatch: 'matte' });
  for (const s of [-1, 1]) add(G.box(V(0.1 * s, 2.86, 3.98), 0.02, 0.2, 0.02), { ...L, color: 0x2a2d31, swatch: 'plastic' });
  add(G.box(V(0, 2.96, 3.98), 0.22, 0.02, 0.03), { ...L, color: 0x2a2d31, swatch: 'plastic' });
  add(G.box(V(0, 2.86, 3.99), 0.18, 0.004, 0.004), { ...L, color: 0x2a2d31, swatch: 'plastic' });
  // side consoles + tub walls
  for (const s of [-1, 1]) {
    add(G.box(V(0.4 * s, 2.46, 5.35), 0.16, 0.1, 1.2), { ...L, color: 0x2c3035, swatch: 'matte' });
    add(G.box(V(0.5 * s, 2.45, 5.2), 0.04, 0.55, 1.9), { ...L, color: 0x2e3135, swatch: 'matte' });
    // canopy rail (inside)
    add(G.box(V(0.49 * s, 2.72, 5.2), 0.06, 0.05, 2.4), { ...L, color: 0x2a2d31, swatch: 'satin' });
  }
  add(G.box(V(0, 2.2, 5.0), 0.9, 0.04, 1.6), { ...L, color: 0x25272a, swatch: 'matte' });
  // windscreen frame seen from inside
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(G.surfacePoint(cprof, 3.95, -0.25 + (0.5 * i) / 10, 1, 0.97));
  add(G.polyTube(pts, 0.03, 6), { ...L, color: 0x1a1c20, swatch: 'satin' });
  // ejection seat headbox (visible when looking back)
  add(G.box(V(0, 3.02, 5.62), 0.34, 0.5, 0.12), { ...L, color: 0x2b2b2b, swatch: 'matte' });
  add(G.box(V(0, 3.31, 5.6), 0.22, 0.08, 0.14), { ...L, color: 0xd4b21e, swatch: 'plastic' });
  // stick + throttle
  add(G.cylinderBetween(V(0, 2.3, 4.95), V(0, 2.62, 4.9), 0.02, 0.018, 8), { ...L, bone: 'stick', color: 0x1c1c1c, swatch: 'plastic' });
  add(G.box(V(0, 2.67, 4.9), 0.045, 0.1, 0.05), { ...L, bone: 'stick', color: 0x111111, swatch: 'plastic' });
  add(G.cylinderBetween(V(-0.36, 2.55, 5.3), V(-0.36, 2.7, 5.24), 0.015, 0.015, 6), { ...L, bone: 'throttle', color: 0x333333, swatch: 'metal' });
  add(G.box(V(-0.36, 2.72, 5.23), 0.08, 0.06, 0.07), { ...L, bone: 'throttle', color: 0x111111, swatch: 'plastic' });
}
