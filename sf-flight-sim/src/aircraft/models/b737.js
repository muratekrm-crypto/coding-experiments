// 737-800-class twinjet in a fictional "SF Bay Air" livery. Real-ish dimensions: length 39.5 m,
// span 35.8 m incl. blended winglets, height 12.5 m, fuselage Ø 3.76 x 4.0 m, CFM56-class
// engines, main gear track 5.7 m, wheelbase 15.6 m. Ground coordinates (see kit.js).
import * as THREE from 'three';
import { Atlas, display, roundRect } from '../atlas.js';
import { ModelBuilder, setRot, setOffset, setVisible, hinge } from '../builder.js';
import * as G from '../geometry.js';
import { BodyPainter, glassStyle, planarUV } from '../livery.js';
import { kit, panelPlane, place, blade } from './kit.js';
import { finalize, D2R, smoothstep, pl, clamp } from './common.js';

const CGY = 3.0;
const CGZ = 19.2;

const FUSE = [
  { z: 0.0, y: 2.95, w: 0.03, ht: 0.03, hb: 0.03 },
  { z: 0.35, y: 2.97, w: 0.52, ht: 0.55, hb: 0.5 },
  { z: 1.2, y: 3.03, w: 1.08, ht: 1.1, hb: 1.0 },
  { z: 2.5, y: 3.12, w: 1.52, ht: 1.68, hb: 1.46 },
  { z: 4.0, y: 3.2, w: 1.79, ht: 1.95, hb: 1.8 },
  { z: 6.0, y: 3.25, w: 1.88, ht: 2.0, hb: 1.96, nb: 2.2 },
  { z: 16, y: 3.25, w: 1.88, ht: 2.0, hb: 2.0, nb: 2.3 },
  { z: 27, y: 3.25, w: 1.88, ht: 2.0, hb: 2.0, nb: 2.3 },
  { z: 29.5, y: 3.5, w: 1.8, ht: 1.8, hb: 1.78, nb: 2.2 },
  { z: 32, y: 3.85, w: 1.55, ht: 1.45, hb: 1.35 },
  { z: 34.5, y: 4.2, w: 1.1, ht: 1.0, hb: 0.78 },
  { z: 36.8, y: 4.48, w: 0.62, ht: 0.58, hb: 0.36 },
  { z: 38.6, y: 4.66, w: 0.26, ht: 0.25, hb: 0.16 },
  { z: 39.2, y: 4.7, w: 0.17, ht: 0.17, hb: 0.13 },
];

const WHITE = '#f4f5f2';
const BLUE = '#12366a';
const ORANGE = '#d9481f';
const GOLD = '#f2b233';
const WING_TOP = '#cdd1d5';
const WING_BOT = '#a3aab3';

// right wing planform (ground coords)
function wingAt(x) {
  const le = 13.2 + 0.53 * x;
  let te;
  if (x <= 5.2) te = 21.3;
  else te = 21.3 + ((x - 5.2) / (17.15 - 5.2)) * 2.3;
  const t = pl([[0, 0.14], [5.2, 0.13], [17.15, 0.1]])(x);
  return { le: new THREE.Vector3(x, 1.95 + x * Math.tan(6 * D2R), le), chord: te - le, t };
}
const htAt = (x) => {
  const k = x / 7.17;
  return { le: new THREE.Vector3(x, 4.55 + x * Math.tan(7 * D2R), 33.6 + x * 0.62), chord: 4.2 - 2.9 * k, t: 0.1 };
};
const vtAt = (y) => {
  const k = (y - 5.0) / (12.5 - 5.0);
  return { le: new THREE.Vector3(0, y, 30.3 + 5.8 * k), chord: 6.2 - 4.6 * k, t: 0.11, upDir: new THREE.Vector3(1, 0, 0) };
};
const hingePt = (fn, x, f) => {
  const s = fn(x);
  const [a, b] = G.airfoil(f, s.t, 0.02);
  const up = s.upDir || new THREE.Vector3(0, 1, 0);
  const cd = s.chordDir || new THREE.Vector3(0, 0, 1);
  return s.le.clone().addScaledVector(cd, f * s.chord).addScaledVector(up, ((a + b) / 2) * s.chord);
};
const ENG_X = 4.95;
// cockpit window lines (ground coords): top edge and bottom edge (y) along z
const TOP = pl([[2.2, 5.2], [2.7, 4.76], [2.95, 4.72], [4.35, 4.66]]);
const BOT = pl([[2.15, 4.12], [2.6, 4.2], [2.95, 4.27], [4.4, 4.27]]);
const ENG_Y = 1.55;

export function buildB737(renderer) {
  const atlas = new Atlas(2048, 1024);
  const prof = G.profileFns(FUSE);
  const nacKeys = nacelleKeys(0);
  paintLivery(atlas, prof, G.profileFns(nacKeys));
  paintPanel(atlas);

  const B = new ModelBuilder(atlas);
  const { V, P, add, addSym, bone } = kit(B, CGY, CGZ);
  const mirAx = (a) => new THREE.Vector3(a.x, -a.y, -a.z);

  // ---------------------------------------------------------------- bones
  const flapInAx = hinge(hingePt(wingAt, 1.9, 0.74).toArray(), hingePt(wingAt, 5.2, 0.74).toArray());
  const flapOutAx = hinge(hingePt(wingAt, 5.4, 0.72).toArray(), hingePt(wingAt, 12.6, 0.72).toArray());
  const ailAx = hinge(hingePt(wingAt, 12.8, 0.76).toArray(), hingePt(wingAt, 16.3, 0.76).toArray());
  const slatAx = hinge(hingePt(wingAt, 5.4, 0.14).toArray(), hingePt(wingAt, 16.6, 0.14).toArray());
  const elevAx = hinge(hingePt(htAt, 0.6, 0.7).toArray(), hingePt(htAt, 7.0, 0.7).toArray());
  const rudAx = hinge(hingePt(vtAt, 5.3, 0.68).toArray(), hingePt(vtAt, 12.2, 0.68).toArray(), 'y');
  const sym = (name, p, parent = 'root') => {
    bone(name + 'R', p.x, p.y, p.z, parent === 'root' ? 'root' : parent + 'R');
    bone(name + 'L', -p.x, p.y, p.z, parent === 'root' ? 'root' : parent + 'L');
  };
  sym('flapIn', hingePt(wingAt, 1.9, 0.74));
  sym('flapOut', hingePt(wingAt, 5.4, 0.72));
  sym('ail', hingePt(wingAt, 12.8, 0.76));
  sym('slat', hingePt(wingAt, 5.4, 0.14));
  sym('elev', hingePt(htAt, 0.6, 0.7));
  bone('rudder', 0, hingePt(vtAt, 5.3, 0.68).y, hingePt(vtAt, 5.3, 0.68).z);
  sym('fan', V(ENG_X, ENG_Y, 11.6));
  // gear
  sym('gear', V(2.55, 2.1, 20.9));
  sym('strut', V(2.86, 0.57, 20.9), 'gear');
  sym('wheels', V(2.86, 0.57, 20.9), 'strut');
  bone('noseGear', 0, 1.95, 5.15);
  bone('noseSteer', 0, 1.2, 5.3, 'noseGear');
  bone('noseWheels', 0, 0.34, 5.3, 'noseSteer');
  bone('doorNL', -0.36, 1.3, 5.3);
  bone('doorNR', 0.36, 1.3, 5.3);
  // cockpit
  bone('yokeL', -0.53, 3.4, 3.45);
  bone('yokeWheelL', -0.53, 3.98, 3.36, 'yokeL');
  bone('yokeR', 0.53, 3.4, 3.45);
  bone('yokeWheelR', 0.53, 3.98, 3.36, 'yokeR');
  bone('thrust', 0, 3.72, 3.55);

  // ---------------------------------------------------------------- fuselage
  add(G.body(FUSE, { stations: 64, radial: 36, capEnd: true }), { region: 'fuselage' });
  // APU exhaust
  add(G.latheZ([[0.13, 39.15], [0.11, 39.3]], { cy: 4.7, radial: 12 }), { color: 0x2a2a2a, swatch: 'metal' });
  // wing-body fairing
  add(
    G.body(
      [
        { z: 11.2, y: 1.95, w: 0.4, ht: 0.3, hb: 0.3 },
        { z: 13, y: 1.75, w: 1.95, ht: 0.8, hb: 0.52, nb: 2.6 },
        { z: 18, y: 1.72, w: 2.15, ht: 0.8, hb: 0.56, nb: 2.8 },
        { z: 22.5, y: 1.85, w: 1.9, ht: 0.7, hb: 0.5, nb: 2.6 },
        { z: 25.5, y: 2.3, w: 0.5, ht: 0.3, hb: 0.3 },
      ],
      { stations: 20, radial: 24 }
    ),
    { color: WING_BOT }
  );
  // antennas + beacons + probes
  add(G.box(V(0, 5.33, 14), 0.03, 0.22, 0.35), { color: 0xd8d8d8, swatch: 'paint' });
  add(G.box(V(0, 5.3, 24), 0.03, 0.18, 0.3), { color: 0xd8d8d8, swatch: 'paint' });
  add(G.box(V(0, 1.22, 9.5), 0.03, 0.15, 0.3), { color: 0xd8d8d8, swatch: 'paint' });
  add(G.ellipsoid(V(0, 5.26, 18.5), 0.07, 0.07, 0.1, 8, 6), { color: 0xff2a1a, swatch: 'lampRed' });
  add(G.ellipsoid(V(0, 1.2, 17.5), 0.07, 0.07, 0.1, 8, 6), { color: 0xff2a1a, swatch: 'lampRed' });
  for (const s of [-1, 1]) add(G.cylinderBetween(V(1.1 * s, 3.1, 1.5), V(1.25 * s, 3.1, 1.9), 0.015, 0.015, 6), { color: 0xb8b8b8, swatch: 'chrome' });

  // ---------------------------------------------------------------- wings
  const wcol = (p, n) => (n.y >= -0.05 ? WING_TOP : WING_BOT);
  const st = (xs) => xs.map(wingAt);
  addSym(G.wing(st([0, 1.9]), { capRoot: false }), { color: wcol });
  addSym(G.wing(st([1.9, 3.5, 5.2]), { f1: 0.74 }), { color: wcol });
  addSym(G.wing(st([5.2, 5.4])), { color: wcol });
  addSym(G.wing(st([5.4, 9, 12.6]), { f0: 0.14, f1: 0.72 }), { color: wcol });
  addSym(G.wing(st([12.6, 12.8]), { f0: 0.14 }), { color: wcol });
  addSym(G.wing(st([12.8, 14.5, 16.3]), { f0: 0.14, f1: 0.76 }), { color: wcol });
  addSym(G.wing(st([16.3, 16.6]), { f0: 0.14 }), { color: wcol });
  addSym(G.wing(st([16.6, 17.15]), { capTip: false }), { color: wcol });
  // control surfaces
  addSym(G.wing(st([1.92, 3.5, 5.18]), { f0: 0.74 }), { bone: 'flapInR', color: wcol }, { bone: 'flapInL', color: wcol });
  addSym(G.wing(st([5.42, 9, 12.58]), { f0: 0.72 }), { bone: 'flapOutR', color: wcol }, { bone: 'flapOutL', color: wcol });
  addSym(G.wing(st([12.82, 16.28]), { f0: 0.76 }), { bone: 'ailR', color: wcol }, { bone: 'ailL', color: wcol });
  addSym(G.wing(st([5.4, 11, 16.6]), { f1: 0.14 }), { bone: 'slatR', color: 0xc4c7ca, swatch: 'brushed' }, { bone: 'slatL', color: 0xc4c7ca, swatch: 'brushed' });
  // flap track fairings (canoes)
  for (const x of [3.6, 7.0, 10.2]) {
    const w = wingAt(x);
    const z0 = w.le.z + w.chord * 0.55;
    const y0 = w.le.y - 0.12;
    addSym(
      G.body(
        [
          { z: z0, y: y0, w: 0.05, ht: 0.05, hb: 0.05, x },
          { z: z0 + 0.8, y: y0 - 0.12, w: 0.16, ht: 0.12, hb: 0.2, x },
          { z: z0 + 2.2, y: y0 - 0.12, w: 0.14, ht: 0.1, hb: 0.2, x },
          { z: z0 + 3.2, y: y0 - 0.02, w: 0.03, ht: 0.03, hb: 0.05, x },
        ],
        { stations: 8, radial: 10 }
      ),
      { color: WING_BOT }
    );
  }
  // blended winglets
  const tip = wingAt(17.15);
  const wl = [
    { le: tip.le.clone(), chord: tip.chord, t: 0.1, upDir: V(0, 1, 0) },
    { le: V(17.32, 3.98, 22.62), chord: 1.12, t: 0.1, upDir: V(0.55, 0.83, 0).normalize() },
    { le: V(17.45, 4.45, 23.02), chord: 0.95, t: 0.09, upDir: V(0.97, 0.24, 0).normalize() },
    { le: V(17.62, 6.05, 24.15), chord: 0.52, t: 0.08, upDir: V(0.99, -0.12, 0).normalize() },
  ];
  const winglet = G.wing(wl, { capRoot: false, round: 0.04 });
  addSym(winglet, { color: (p) => (p.y + CGY > 4.2 ? BLUE : WING_TOP) });

  // ---------------------------------------------------------------- engines (x2)
  for (const s of [1, -1]) {
    const x = ENG_X * s;
    const bn = s > 0 ? 'fanR' : 'fanL';
    const nac = G.body(nacelleKeys(x), { stations: 18, radial: 28, cluster: 0.2 });
    add(nac, { region: 'extra2' });
    // inlet lip (bare metal) + inner duct
    add(G.latheZ([[0.78, 11.35], [0.79, 11.1], [0.8, 10.97], [0.84, 10.91], [0.88, 10.93], [0.92, 11.02]], { cx: x, cy: ENG_Y + 0.02, radial: 28 }), { color: 0xd4d6d8, swatch: 'chrome' });
    add(G.latheZ([[0.78, 11.9], [0.78, 11.35]], { cx: x, cy: ENG_Y + 0.02, radial: 24 }), { color: 0x3a3d42, swatch: 'metal' });
    // fan face: spinner + blades (spin)
    add(
      G.latheZ([[0.0, 11.25], [0.07, 11.3], [0.15, 11.42], [0.22, 11.56], [0.26, 11.7], [0.27, 11.8]], { cx: x, cy: ENG_Y + 0.02, radial: 32 }),
      {
        bone: bn,
        swatch: 'metal',
        color: (p) => {
          const c = P(x, ENG_Y + 0.02, 11.25);
          const a = Math.atan2(p.y - c.y, p.x - c.x) / (2 * Math.PI);
          const k = (p.z - c.z) / 0.55;
          return ((a + k * 0.8) % 1 + 1) % 1 < 0.16 && k > 0.12 ? '#f0f0f0' : '#2e3033';
        },
      }
    );
    for (let b = 0; b < 18; b++) {
      const a = (b / 18) * Math.PI * 2;
      const radial = V(Math.sin(a), Math.cos(a), 0);
      const spinDir = V(Math.cos(a), -Math.sin(a), 0);
      add(blade({ hub: V(x, ENG_Y + 0.02, 11.72), radial, spinDir, axis: V(0, 0, 1), r0: 0.24, r1: 0.77, chord: () => 0.26, pitch: 2.6, t: 0.05, n: 3, steps: 2, camber: 0.04 }), { bone: bn, color: 0x4a4e55, swatch: 'metal' });
    }
    add(G.latheZ([[0.3, 11.95], [0.7, 11.95]], { cx: x, cy: ENG_Y + 0.02, radial: 24 }), { color: 0x151618, swatch: 'matte' });
    // core cowl, nozzle, plug
    add(G.latheZ([[0.64, 14.9], [0.6, 15.6], [0.5, 16.3], [0.44, 16.5]], { cx: x, cy: ENG_Y, radial: 24 }), { color: 0x7d8288, swatch: 'brushed' });
    add(G.latheZ([[0.62, 15.3], [0.62, 14.95]], { cx: x, cy: ENG_Y, radial: 24 }), { color: 0x1c1d1f, swatch: 'matte' }); // fan exhaust gap (inside)
    add(G.latheZ([[0.34, 16.3], [0.3, 16.7], [0.18, 17.1], [0.03, 17.35]], { cx: x, cy: ENG_Y, radial: 20 }), { color: 0x5b5f64, swatch: 'metal' });
    add(G.latheZ([[0.42, 16.52], [0.34, 16.5]], { cx: x, cy: ENG_Y, radial: 20 }), { color: 0x141414, swatch: 'matte' });
    // pylon
    add(
      G.body(
        [
          { z: 11.9, y: 2.52, w: 0.02, ht: 0.03, hb: 0.03, x },
          { z: 12.8, y: 2.6, w: 0.17, ht: 0.12, hb: 0.18, x },
          { z: 15.6, y: 2.5, w: 0.2, ht: 0.2, hb: 0.2, x },
          { z: 17.8, y: 2.25, w: 0.14, ht: 0.12, hb: 0.25, x },
          { z: 19.3, y: 2.3, w: 0.02, ht: 0.03, hb: 0.03, x },
        ],
        { stations: 14, radial: 12 }
      ),
      { color: WING_BOT }
    );
  }

  // ---------------------------------------------------------------- tail
  const hst = (xs) => xs.map(htAt);
  addSym(G.wing(hst([0.3, 3.6, 7.17]), { f1: 0.7, round: 0.08, camber: 0 }), { color: wcol });
  addSym(G.wing(hst([0.62, 3.6, 7.0]), { f0: 0.7, camber: 0 }), { bone: 'elevR', color: wcol }, { bone: 'elevL', color: wcol });
  const vst = (ys) => ys.map(vtAt);
  const bounds = [29.5, 38.5, 12.8, 4.8];
  add(planarUV(G.wing(vst([4.9, 8.5, 12.5]), { f1: 0.68, camber: 0, round: 0.1 }), 'zy', bounds), { region: 'extra1' });
  add(planarUV(G.wing(vst([5.3, 8.5, 12.2]), { f0: 0.68, camber: 0 }), 'zy', bounds), { region: 'extra1', bone: 'rudder' });
  const dorsal = G.wing(
    [
      { le: V(0, 5.1, 25.5), chord: 5.3, t: 0.03, upDir: V(1, 0, 0) },
      { le: V(0, 5.55, 28.6), chord: 2.6, t: 0.06, upDir: V(1, 0, 0) },
      { le: V(0, 6.05, 30.85), chord: 0.8, t: 0.1, upDir: V(1, 0, 0) },
    ],
    { camber: 0 }
  );
  add(planarUV(dorsal, 'zy', bounds), { region: 'extra1' });

  // ---------------------------------------------------------------- landing gear
  for (const s of [1, -1]) {
    const g = s > 0 ? 'gearR' : 'gearL';
    const w = s > 0 ? 'wheelsR' : 'wheelsL';
    const st = s > 0 ? 'strutR' : 'strutL';
    const top = V(2.55 * s, 2.1, 20.9);
    const axle = V(2.86 * s, 0.57, 20.9);
    add(G.cylinderBetween(top, V(2.8 * s, 0.95, 20.9), 0.13, 0.12, 12), { bone: g, color: 0xc9cbce, swatch: 'metal' });
    add(G.cylinderBetween(V(2.8 * s, 1.25, 20.9), axle, 0.09, 0.09, 10), { bone: st, color: 0xe8e8e8, swatch: 'chrome' });
    add(G.cylinderBetween(V(2.86 * s - 0.45, 0.57, 20.9), V(2.86 * s + 0.45, 0.57, 20.9), 0.07, 0.07, 8), { bone: st, color: 0x777777, swatch: 'metal' });
    // side brace to the wing
    add(G.cylinderBetween(V(2.72 * s, 1.35, 20.9), V(1.75 * s, 2.05, 21.5), 0.05, 0.05, 8), { bone: g, color: 0xb9bbbe, swatch: 'metal' });
    // strut door (outboard of the leg)
    const door = G.box(V(0, 0, 0), 0.04, 1.3, 0.75);
    door.rotateZ(Math.atan2(0.3, 1.55) * s);
    door.translate(2.86 * s + 0.2 * s, 1.55, 20.95);
    add(door, { bone: g, color: WING_BOT });
    for (const k of [-1, 1]) {
      const c = V(2.86 * s + 0.43 * k, 0.57, 20.9);
      add(G.tire(c, 0.57, 0.4, { hub: 0.55, radial: 24 }), { bone: w, color: 0x161616, swatch: 'rubber' });
      add(G.hubDisc(c, 0.3, 0.36, 14), { bone: w, color: 0xaeb2b6, swatch: 'metal' });
    }
  }
  // nose gear
  add(G.cylinderBetween(V(0, 1.95, 5.15), V(0, 0.9, 5.28), 0.09, 0.085, 10), { bone: 'noseGear', color: 0xc9cbce, swatch: 'metal' });
  add(G.cylinderBetween(V(0, 1.3, 5.27), V(0, 0.34, 5.3), 0.06, 0.06, 10), { bone: 'noseSteer', color: 0xe8e8e8, swatch: 'chrome' });
  add(G.cylinderBetween(V(-0.3, 0.34, 5.3), V(0.3, 0.34, 5.3), 0.045, 0.045, 8), { bone: 'noseSteer', color: 0x777777, swatch: 'metal' });
  add(G.cylinderBetween(V(0, 1.6, 5.2), V(0, 1.1, 4.3), 0.035, 0.035, 6), { bone: 'noseGear', color: 0xa0a0a0, swatch: 'metal' });
  add(G.box(V(0, 1.5, 5.62), 0.05, 0.18, 0.1), { bone: 'noseGear', color: 0xf8f4e0, swatch: 'lamp' });
  for (const k of [-1, 1]) {
    const c = V(0.22 * k, 0.34, 5.3);
    add(G.tire(c, 0.34, 0.2, { hub: 0.55, radial: 20 }), { bone: 'noseWheels', color: 0x161616, swatch: 'rubber' });
    add(G.hubDisc(c, 0.18, 0.18, 12), { bone: 'noseWheels', color: 0xaeb2b6, swatch: 'metal' });
  }
  // nose gear doors (hinged along the well edges)
  for (const [n, k] of [['doorNL', -1], ['doorNR', 1]]) {
    add(G.box(V(0.18 * k + 0.0, 1.28, 5.3), 0.36, 0.035, 1.9), { bone: n, color: BLUE });
  }

  // ---------------------------------------------------------------- cockpit interior
  buildInterior({ add, V, prof });

  // ---------------------------------------------------------------- finalise
  const model = finalize(B, atlas, renderer);
  const bn = model.bones;
  const X = V(1, 0, 0);
  const Z = V(0, 0, 1);
  const anim = { fan: [0, 0], wheel: 0, spool: 0 };
  const slatDir = V(0, -0.4, -1).normalize();
  const flapDir = V(0, -0.35, 1).normalize();

  model.id = 'b737';
  model.designGearHeight = CGY;
  model.info = {
    cockpitEye: P(-0.53, 4.5, 3.95),
    cockpitFov: 72,
    cockpitPitch: -0.15,
    chase: { distance: 62, height: 12 },
    radius: 24,
    span: 35.8,
    length: 39.5,
    wingtips: [P(-17.3, 3.9, 23.3), P(17.3, 3.9, 23.3)],
    wheels: [P(-2.86, 0, 20.9), P(2.86, 0, 20.9), P(0, 0, 5.3)],
    mainWheels: [P(-2.86, 0, 20.9), P(2.86, 0, 20.9)],
    suspension: { nose: 'noseSteer', left: 'strutL', right: 'strutR' },
    exhausts: [
      { pos: P(-ENG_X, ENG_Y, 16.6), dir: V(0, 0, 1), radius: 0.5 },
      { pos: P(ENG_X, ENG_Y, 16.6), dir: V(0, 0, 1), radius: 0.5 },
    ],
    engine: 'jet',
    landingLights: [
      { pos: P(-2.4, 2.18, 14.6), dir: V(0.03, -0.05, -1).normalize() },
      { pos: P(2.4, 2.18, 14.6), dir: V(-0.03, -0.05, -1).normalize() },
    ],
    lights: [
      { kind: 'nav', side: 'left', pos: P(-17.22, 3.86, 22.52), color: 0xff2a1a },
      { kind: 'nav', side: 'right', pos: P(17.22, 3.86, 22.52), color: 0x2aff55 },
      { kind: 'nav', side: 'tail', pos: P(-17.35, 3.95, 23.55), color: 0xffffff },
      { kind: 'nav', side: 'tail', pos: P(17.35, 3.95, 23.55), color: 0xffffff },
      { kind: 'strobe', pos: P(-17.24, 3.88, 22.7), color: 0xffffff, phase: 0 },
      { kind: 'strobe', pos: P(17.24, 3.88, 22.7), color: 0xffffff, phase: 0 },
      { kind: 'strobe', pos: P(0, 4.72, 39.3), color: 0xffffff, phase: 0.5 },
      { kind: 'beacon', pos: P(0, 5.35, 18.5), color: 0xff2a1a, phase: 0 },
      { kind: 'beacon', pos: P(0, 1.1, 17.5), color: 0xff2a1a, phase: 0.5 },
      { kind: 'landing', pos: P(-2.4, 2.18, 14.55), color: 0xfff4dd },
      { kind: 'landing', pos: P(2.4, 2.18, 14.55), color: 0xfff4dd },
    ],
  };

  model.animate = (s, dt) => {
    const sf = s.surfaces || {};
    const elev = clamp(sf.elevator ?? 0, -1, 1);
    const ail = clamp(sf.aileron ?? 0, -1, 1);
    const rud = clamp(sf.rudder ?? 0, -1, 1);
    const flapDeg = clamp(s.flapsAngle ?? (s.flaps ?? 0) * 40, 0, 45);
    const flaps = flapDeg / 40;
    const gear = clamp(s.gearPosition ?? (s.gearDown ? 1 : 0), 0, 1);
    setRot(bn.elevR, elevAx, -elev * 22 * D2R);
    setRot(bn.elevL, mirAx(elevAx), -elev * 22 * D2R);
    setRot(bn.ailR, ailAx, -ail * 18 * D2R);
    setRot(bn.ailL, mirAx(ailAx), ail * 18 * D2R);
    setRot(bn.rudder, rudAx, rud * 22 * D2R);
    const fa = flapDeg * 0.95 * D2R;
    setRot(bn.flapInR, flapInAx, fa);
    setRot(bn.flapInL, mirAx(flapInAx), fa);
    setRot(bn.flapOutR, flapOutAx, fa);
    setRot(bn.flapOutL, mirAx(flapOutAx), fa);
    for (const n of ['flapInR', 'flapInL']) setOffset(bn[n], flapDir, flaps * 0.75);
    for (const n of ['flapOutR', 'flapOutL']) setOffset(bn[n], flapDir, flaps * 0.6);
    const slat = smoothstep(0, 0.2, flaps) * 0.6 + smoothstep(0.5, 0.8, flaps) * 0.4;
    setRot(bn.slatR, slatAx, -slat * 20 * D2R);
    setRot(bn.slatL, mirAx(slatAx), -slat * 20 * D2R);
    setOffset(bn.slatR, slatDir, slat * 0.35);
    setOffset(bn.slatL, slatDir, slat * 0.35);
    // gear: mains retract inboard, nose forward; doors open while moving / down
    const up = 1 - gear;
    setRot(bn.gearR, Z, -up * 88 * D2R);
    setRot(bn.gearL, Z, up * 88 * D2R);
    setRot(bn.noseGear, X, up * 100 * D2R);
    setVisible(bn.noseGear, gear > 0.02);
    const door = smoothstep(0, 0.25, gear);
    setRot(bn.doorNL, Z, -door * 80 * D2R);
    setRot(bn.doorNR, Z, door * 80 * D2R);
    const steerMax = s.config?.gear?.steerMaxDeg ?? 40;
    const steer = s.steering ?? (s.onGround ? rud * 0.3 : 0);
    setRot(bn.noseSteer, V(0, 1, 0), -clamp(steer, -1, 1) * steerMax * D2R);
    if (s.onGround) anim.wheel -= ((s.groundSpeed || 0) * dt) / 0.56;
    setRot(bn.wheelsR, X, anim.wheel);
    setRot(bn.wheelsL, X, anim.wheel);
    setRot(bn.noseWheels, X, (anim.wheel * 0.56) / 0.34);
    // fans: visual spin rate (full N1 would alias anyway)
    const rpm = clamp(s.engineRpm ?? 0, 0, 1);
    anim.fan[0] -= (0.4 + rpm * 5.5) * 2 * Math.PI * dt * (rpm > 0.01 ? 1 : 0.15);
    anim.fan[1] = anim.fan[0] * 1.03;
    setRot(bn.fanR, Z, anim.fan[0] % (Math.PI * 2));
    setRot(bn.fanL, Z, anim.fan[1] % (Math.PI * 2));
    // cockpit
    bn.yokeL.quaternion.setFromAxisAngle(X, -elev * 0.18);
    bn.yokeR.quaternion.copy(bn.yokeL.quaternion);
    const axis = V(0, 0.15, 1).normalize();
    bn.yokeWheelL.quaternion.setFromAxisAngle(axis, -ail * 0.9);
    bn.yokeWheelR.quaternion.copy(bn.yokeWheelL.quaternion);
    bn.thrust.quaternion.setFromAxisAngle(X, -(s.throttle ?? 0) * 0.8);
  };
  model.setCockpitView = (on) => {
    if (model.meshes.int) model.meshes.int.visible = on;
  };
  return model;
}

function nacelleKeys(x) {
  return [
    { z: 10.9, y: ENG_Y + 0.02, w: 0.9, ht: 0.92, hb: 0.84, x },
    { z: 11.35, y: ENG_Y + 0.02, w: 1.0, ht: 1.02, hb: 0.92, nb: 2.5, x },
    { z: 12.6, y: ENG_Y + 0.02, w: 1.03, ht: 1.04, hb: 0.94, nb: 2.6, x },
    { z: 14.1, y: ENG_Y, w: 0.97, ht: 0.98, hb: 0.87, nb: 2.4, x },
    { z: 15.25, y: ENG_Y, w: 0.8, ht: 0.8, hb: 0.72, x },
  ];
}

function paintLivery(atlas, prof, nacProf) {
  const p = new BodyPainter(atlas, 'fuselage', prof);
  const cheat = pl([[0, 2.85], [3, 2.72], [8, 2.62], [27, 2.62], [31.5, 3.3], [35, 4.0], [39.3, 4.62]]);
  p.paint((p) => {
    p.fill(WHITE, 0.28, 0);
    // lower fuselage blue + orange cheatline
    p.hband(0, 39.3, cheat, () => -10, BLUE);
    p.hband(0, 39.3, (z) => cheat(z) + 0.26, (z) => cheat(z) + 0.1, ORANGE);
    // radome grey tip
    p.band(0, 0.9, () => 0, () => 0.5, '#8f959c', { rough: 0.5 });
    // cockpit window "mask" + panes
    const gl = glassStyle(p.c, p.h, '#0a1016', '#3b5068');
    p.band(2.1, 4.4, (z) => p.v(z, TOP(z) + 0.05), (z) => p.v(z, BOT(z) - 0.06), '#101418', { rough: 0.2 });
    p.band(2.18, 2.92, (z) => Math.max(0.005, p.v(z, TOP(z))), (z) => p.v(z, BOT(z)), gl, { rough: 0.05, metal: 0.3 });
    p.poly([[3.0, 4.28], [3.62, 4.28], [3.62, TOP(3.62) - 0.01], [3.0, TOP(3.0) - 0.01]], gl, { rough: 0.05, metal: 0.3 });
    p.poly([[3.72, 4.28], [4.28, 4.28], [4.28, 4.56], [3.72, TOP(3.72) - 0.01]], gl, { rough: 0.05, metal: 0.3 });
    // cabin windows
    const winY = 3.95;
    const exits = [[17.1, 18.35]];
    for (let z = 6.9; z < 30.6; z += 0.508) {
      if (exits.some(([a, b]) => z > a - 0.1 && z < b + 0.1)) continue;
      if (z > 30.7) continue;
      p.window(z, winY, 0.24, 0.34, 0.1, '#1a222b', { rough: 0.1, metal: 0.2 });
    }
    // doors
    const door = (z0, z1, y0, y1, win = true) => {
      p.poly([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], null, { stroke: 'rgba(40,40,45,0.7)', lineWidth: 2 });
      if (win) p.window((z0 + z1) / 2, winY + 0.05, 0.2, 0.26, 0.08, '#1a222b', { rough: 0.1 });
    };
    door(5.05, 5.95, 2.4, 4.4);
    door(31.0, 31.85, 2.6, 4.45);
    door(17.1, 17.65, 3.35, 4.3);
    door(17.8, 18.35, 3.35, 4.3);
    door(8.2, 9.4, 1.55, 2.5, false);
    door(25.0, 26.2, 1.6, 2.5, false);
    // titles
    p.text('SF BAY AIR', 12.2, 4.62, 0.72, { style: BLUE, weight: '900', italic: true, spacing: 0.05 });
    // small bridge mark in front of the title
    const bx = 7.5;
    p.hband(bx - 0.06, bx + 0.06, 5.2, 4.2, ORANGE);
    p.hband(bx + 0.8, bx + 0.92, 5.2, 4.2, ORANGE);
    p.hband(bx - 0.06, bx + 0.92, 4.95, 4.86, ORANGE);
    p.text('N738SF', 33.2, 3.95, 0.24, { style: '#2a2f36', weight: 'bold' });
  });
  // nacelles: blue with an orange ring + white stripe
  const np = new BodyPainter(atlas, 'extra2', nacProf);
  np.paint((p) => {
    p.fill(BLUE, 0.3, 0);
    p.band(11.5, 11.72, () => 0, () => 0.5, ORANGE);
    p.band(11.78, 11.84, () => 0, () => 0.5, WHITE);
    p.band(14.7, 15.3, () => 0, () => 0.5, '#9aa0a6', { rough: 0.45, metal: 0.8 });
  });
  // fin art: blue with an orange bridge tower + gold sun (planar z 29.5..38.5, y 12.8..4.8)
  atlas.paint('extra1', (c, w, h) => {
    const X = (z) => ((z - 29.5) / 9) * w;
    const Y = (y) => ((12.8 - y) / 8) * h;
    c.fillStyle = BLUE;
    c.fillRect(0, 0, w, h);
    // white fillet bottom
    c.fillStyle = WHITE;
    c.beginPath();
    c.moveTo(X(25), Y(5.0));
    c.lineTo(X(40), Y(5.0));
    c.lineTo(X(40), Y(5.9));
    c.lineTo(X(31.5), Y(6.35));
    c.lineTo(X(25), Y(6.2));
    c.fill();
    c.fillStyle = ORANGE;
    c.beginPath();
    c.moveTo(X(25), Y(6.2));
    c.lineTo(X(31.5), Y(6.35));
    c.lineTo(X(40), Y(5.9));
    c.lineTo(X(40), Y(6.15));
    c.lineTo(X(31.5), Y(6.6));
    c.lineTo(X(25), Y(6.45));
    c.fill();
    // sun
    const sx = X(34.6);
    const sy = Y(9.2);
    c.fillStyle = GOLD;
    c.beginPath();
    c.arc(sx, sy, (1.35 / 9) * w, 0, Math.PI * 2);
    c.fill();
    // bridge tower (two legs + portals)
    c.fillStyle = ORANGE;
    const leg = (z) => {
      c.beginPath();
      c.moveTo(X(z - 0.14), Y(6.7));
      c.lineTo(X(z + 0.14), Y(6.7));
      c.lineTo(X(z + 0.1), Y(11.3));
      c.lineTo(X(z - 0.1), Y(11.3));
      c.fill();
    };
    leg(34.0);
    leg(35.2);
    for (const y of [11.0, 10.1, 9.2, 8.2]) c.fillRect(X(33.95), Y(y + 0.13), X(35.25) - X(33.95), Y(y - 0.13) - Y(y + 0.13));
    // cables
    c.strokeStyle = ORANGE;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(X(31.2), Y(7.3));
    c.quadraticCurveTo(X(32.7), Y(7.5), X(34.0), Y(11.2));
    c.moveTo(X(35.2), Y(11.2));
    c.quadraticCurveTo(X(36.5), Y(7.5), X(38.2), Y(7.4));
    c.stroke();
  });
}

function paintPanel(atlas) {
  atlas.paint('panel', (c, w, h, { emi }) => {
    // 768 x 384 region on a 1.9 x 0.62 m panel (drawn with that aspect)
    c.fillStyle = '#3a3e44';
    c.fillRect(0, 0, w, h);
    const dw = w * 0.13;
    const dh = h * 0.5;
    const y = h * 0.14;
    const xs = [0.03, 0.18, 0.435, 0.69, 0.84];
    const kinds = ['pfd', 'nd', 'eicas', 'nd', 'pfd'];
    xs.forEach((x, i) => display(c, emi, w * x, y, dw, dh, kinds[i]));
    display(c, emi, w * 0.435, y + dh + h * 0.08, dw, h * 0.24, 'eicas');
    // standby instruments + gear lever area
    c.fillStyle = '#1b1d20';
    c.fillRect(w * 0.345, h * 0.2, w * 0.07, h * 0.24);
    c.fillRect(w * 0.6, h * 0.2, w * 0.07, h * 0.18);
    c.fillStyle = '#e8e8e8';
    c.fillRect(w * 0.625, h * 0.25, w * 0.02, h * 0.1);
  });
}

function buildInterior({ add, V, prof }) {
  const L = { layer: 'int' };
  const WALL = 0x9aa0a6;
  const DARK = 0x2c2f33;
  // main panel + glareshield (MCP)
  add(place(panelPlane(1.9, 0.62), V(0, 3.86, 3.02), [-0.12, 0, 0]), { ...L, region: 'panel' });
  add(G.box(V(0, 4.18, 2.93), 1.95, 0.08, 0.36), { ...L, color: DARK, swatch: 'matte' });
  add(G.box(V(0, 4.13, 3.12), 1.0, 0.1, 0.04), { ...L, color: 0x44484e, swatch: 'plastic' });
  add(G.box(V(0, 3.86, 2.98), 2.2, 0.8, 0.04), { ...L, color: 0x33363b, swatch: 'matte' });
  // pedestal + thrust levers
  add(G.box(V(0, 3.62, 3.75), 0.5, 0.36, 1.2), { ...L, color: DARK, swatch: 'matte' });
  for (const x of [-0.08, 0.08]) {
    add(G.cylinderBetween(V(x, 3.72, 3.55), V(x, 3.95, 3.45), 0.015, 0.015, 6), { ...L, bone: 'thrust', color: 0xbcbcbc, swatch: 'chrome' });
    add(G.box(V(x, 3.97, 3.44), 0.06, 0.04, 0.05), { ...L, bone: 'thrust', color: 0x111111, swatch: 'plastic' });
  }
  // floor
  add(G.box(V(0, 3.35, 4.2), 3.2, 0.04, 2.8), { ...L, color: 0x3d4045, swatch: 'matte' });
  // liners that follow the fuselage exactly: lower walls (floor -> sill), ceiling (window top -> crown),
  // aft side walls behind the last window
  const zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  for (const side of [-1, 1]) {
    add(G.surfaceStrip(prof, zs(2.6, 5.6, 8), (z) => prof.v(z, BOT(z) - 0.04), (z) => prof.v(z, 3.3), side), { ...L, color: WALL, swatch: 'satin' });
    add(G.surfaceStrip(prof, zs(2.95, 5.6, 8), (z) => (z < 4.36 ? prof.v(z, TOP(z)) : prof.v(z, 4.24)), () => 0, side, { n: 8 }), { ...L, color: 0xb4b8bc, swatch: 'satin' });
  }
  add(G.box(V(0, 4.3, 5.55), 3.8, 2.1, 0.05), { ...L, color: WALL, swatch: 'satin' });
  // overhead panel
  add(G.box(V(0, 4.9, 4.1), 0.9, 0.06, 1.0, [0.2, 0, 0]), { ...L, color: 0x2e3238, swatch: 'matte' });
  // window frames (follow the fuselage surface)
  const sp = (z, y, side) => G.surfacePoint(prof, z, prof.v(z, y), side, 0.985);
  for (const side of [-1, 1]) {
    const frame = (pts, r = 0.045) => add(G.polyTube(pts, r, 6), { ...L, color: 0x3b3f45, swatch: 'satin' });
    const line = (z0, y0, z1, y1, n = 5) => {
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push(sp(z0 + ((z1 - z0) * i) / n, y0 + ((y1 - y0) * i) / n, side));
      return pts;
    };
    const curve = (z0, z1, fy, n = 6) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const z = z0 + ((z1 - z0) * i) / n;
        pts.push(sp(z, fy(z), side));
      }
      return pts;
    };
    frame(curve(2.18, 2.95, BOT));
    frame(curve(2.95, 4.35, BOT));
    frame(curve(2.7, 4.35, TOP), 0.05);
    frame(line(2.95, BOT(2.95), 2.95, TOP(2.95), 4), 0.05);
    frame(line(3.67, BOT(3.67), 3.67, TOP(3.67), 4));
    frame(line(4.33, BOT(4.33), 4.33, TOP(4.33), 4));
    // windshield side post: from the bottom corner up to the crown line
    frame(curve(2.18, 2.7, (z) => Math.min(TOP(z), prof.y(z) + prof.ht(z) * 0.985)));
  }
  // centre post
  const cp = (z) => V(0, prof.y(z) + prof.ht(z) * 0.985, z);
  add(G.polyTube([V(0, BOT(2.2) + 0.03, 2.2), cp(2.4), cp(2.6), cp(2.8), cp(2.98)], 0.04, 6), { ...L, color: 0x3b3f45, swatch: 'satin' });
  // seats
  for (const s of [-1, 1]) {
    add(G.box(V(0.53 * s, 3.62, 4.25), 0.55, 0.12, 0.55), { ...L, color: 0x2a2c30, swatch: 'matte' });
    add(G.box(V(0.53 * s, 4.1, 4.58), 0.55, 0.85, 0.14, [-0.15, 0, 0]), { ...L, color: 0x2a2c30, swatch: 'matte' });
  }
  // yokes: column (pitch bone) + wheel (roll bone)
  for (const [col, wh, x] of [['yokeL', 'yokeWheelL', -0.53], ['yokeR', 'yokeWheelR', 0.53]]) {
    add(G.cylinderBetween(V(x, 3.4, 3.45), V(x, 3.95, 3.37), 0.03, 0.03, 8), { ...L, bone: col, color: 0x2a2a2a, swatch: 'metal' });
    add(G.box(V(x, 3.98, 3.36), 0.34, 0.04, 0.04), { ...L, bone: wh, color: 0x1a1a1a, swatch: 'plastic' });
    for (const k of [-1, 1]) add(G.box(V(x + 0.16 * k, 4.04, 3.36), 0.04, 0.14, 0.045), { ...L, bone: wh, color: 0x1a1a1a, swatch: 'plastic' });
  }
}
