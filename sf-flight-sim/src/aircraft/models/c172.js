// Cessna 172 Skyhawk-style trainer (fictional registration N172SF). Real dimensions:
// span 11.0 m, length 8.28 m, height 2.72 m, prop Ø 1.9 m. Authored in ground coordinates
// (see kit.js), CG at z = 2.45 m aft of the spinner, 1.2 m above the ground.
import * as THREE from 'three';
import { Atlas, gauge, attitude, roundRect } from '../atlas.js';
import { ModelBuilder, setRot, setOffset, setVisible, hinge } from '../builder.js';
import * as G from '../geometry.js';
import { BodyPainter, glassStyle, planarUV } from '../livery.js';
import { kit, panelPlane, place, blade } from './kit.js';
import { finalize, propDisc, D2R, smoothstep, pl, clamp } from './common.js';

const CGY = 1.2;
const CGZ = 2.45;

const FUSE = [
  { z: 0.4, y: 1.18, w: 0.3, ht: 0.27, hb: 0.33, nt: 2.4, nb: 2.8 },
  { z: 0.75, y: 1.16, w: 0.45, ht: 0.33, hb: 0.41, nt: 2.6, nb: 3.2 },
  { z: 1.35, y: 1.13, w: 0.52, ht: 0.38, hb: 0.41, nt: 2.8, nb: 3.6 },
  { z: 1.95, y: 1.38, w: 0.56, ht: 0.64, hb: 0.62, nt: 3.2, nb: 4.0 },
  { z: 2.6, y: 1.4, w: 0.56, ht: 0.62, hb: 0.6, nt: 3.2, nb: 4.0 },
  { z: 3.3, y: 1.42, w: 0.54, ht: 0.6, hb: 0.58, nt: 3.0, nb: 3.8 },
  { z: 3.95, y: 1.43, w: 0.45, ht: 0.42, hb: 0.49, nt: 2.8, nb: 3.2 },
  { z: 4.8, y: 1.42, w: 0.33, ht: 0.27, hb: 0.37, nt: 2.6, nb: 3.0 },
  { z: 6.1, y: 1.4, w: 0.21, ht: 0.18, hb: 0.25, nt: 2.4, nb: 2.6 },
  { z: 7.4, y: 1.39, w: 0.12, ht: 0.13, hb: 0.14, nt: 2.2, nb: 2.2 },
  { z: 8.22, y: 1.41, w: 0.03, ht: 0.05, hb: 0.04, nt: 2, nb: 2 },
];

const WHITE = '#f2f2ee';
const BLUE = '#1d3a70';
const RED = '#c21f2a';

// wing planform (right side, ground coords)
function wingAt(x) {
  const y = 2.1 + x * Math.tan(1.73 * D2R);
  let le = 1.95;
  let chord = 1.63;
  if (x > 2.55) {
    const k = (x - 2.55) / (5.45 - 2.55);
    le = 1.95 + 0.48 * k;
    chord = 1.63 - 0.48 * k;
  }
  return { le: new THREE.Vector3(x, y, le), chord, t: 0.15 - 0.03 * (x / 5.45) };
}
const hingePt = (fn, x, f) => {
  const s = fn(x);
  const [a, b] = G.airfoil(f, s.t, 0.02);
  const up = s.upDir || new THREE.Vector3(0, 1, 0);
  const cd = s.chordDir || new THREE.Vector3(0, 0, 1);
  return s.le.clone().addScaledVector(cd, f * s.chord).addScaledVector(up, ((a + b) / 2) * s.chord);
};
const htAt = (x) => {
  const k = (x - 0.1) / 1.62;
  return { le: new THREE.Vector3(x, 1.36, 6.85 + 0.3 * k), chord: 1.25 - 0.45 * k, t: 0.09 };
};
const vtAt = (y) => {
  const k = (y - 1.5) / (2.72 - 1.5);
  return { le: new THREE.Vector3(0, y, 6.35 + 1.05 * k), chord: 1.82 - 1.07 * k, t: 0.1, upDir: new THREE.Vector3(1, 0, 0) };
};

export function buildC172(renderer) {
  const atlas = new Atlas(2048, 1024);
  const prof = G.profileFns(FUSE);
  paintLivery(atlas, prof);
  paintPanel(atlas);

  const B = new ModelBuilder(atlas);
  const { V, P, add, addSym, bone } = kit(B, CGY, CGZ);

  // ---------------------------------------------------------------- bones
  bone('prop', 0, 1.2, 0.3);
  bone('blades', 0, 1.2, 0.3, 'prop');
  const flapAx = hinge(hingePt(wingAt, 0.6, 0.72).toArray(), hingePt(wingAt, 2.53, 0.72).toArray());
  const ailAx = hinge(hingePt(wingAt, 2.77, 0.74).toArray(), hingePt(wingAt, 5.18, 0.74).toArray());
  const elevAx = hinge(hingePt(htAt, 0.12, 0.56).toArray(), hingePt(htAt, 1.7, 0.56).toArray());
  const rudAx = hinge(hingePt(vtAt, 1.52, 0.6).toArray(), hingePt(vtAt, 2.68, 0.6).toArray(), 'y');
  const mirror = (v) => new THREE.Vector3(-v.x, v.y, v.z);
  const mirAx = (a) => new THREE.Vector3(a.x, -a.y, -a.z); // mirrored axis, re-oriented to +X
  const hp = (fn, x, f) => hingePt(fn, x, f);
  let h = hp(wingAt, 0.6, 0.72);
  bone('flapR', h.x, h.y, h.z);
  bone('flapL', -h.x, h.y, h.z);
  h = hp(wingAt, 2.77, 0.74);
  bone('ailR', h.x, h.y, h.z);
  bone('ailL', -h.x, h.y, h.z);
  h = hp(htAt, 0.12, 0.56);
  bone('elevR', h.x, h.y, h.z);
  bone('elevL', -h.x, h.y, h.z);
  h = hp(vtAt, 1.52, 0.6);
  bone('rudder', 0, h.y, h.z);
  bone('noseSteer', 0, 0.78, 1.24);
  bone('wheelN', 0, 0.18, 1.32, 'noseSteer');
  bone('strutR', 1.27, 0.21, 3.1);
  bone('strutL', -1.27, 0.21, 3.1);
  bone('wheelR', 1.27, 0.21, 3.1, 'strutR');
  bone('wheelL', -1.27, 0.21, 3.1, 'strutL');
  bone('yokeL', -0.3, 1.26, 1.62);
  bone('yokeR', 0.3, 1.26, 1.62);
  bone('throttle', 0, 1.1, 1.62);

  // ---------------------------------------------------------------- fuselage
  add(G.body(FUSE, { stations: 46, radial: 30, capStart: true, capEnd: true }), { region: 'fuselage' });
  // cowl inlets + exhaust + nose details
  for (const s of [-1, 1]) {
    add(G.ellipsoid(V(0.19 * s, 1.2, 0.43), 0.09, 0.07, 0.04, 12, 6), { color: 0x0b0b0b, swatch: 'matte' });
  }
  add(G.cylinderBetween(V(0.22, 0.78, 1.05), V(0.24, 0.72, 1.32), 0.035, 0.03, 8), { color: 0x6b6259, swatch: 'brushed' });
  // spinner (on the prop bone so it spins with it)
  add(G.latheZ([[0.0, 0], [0.06, 0.02], [0.12, 0.08], [0.17, 0.18], [0.195, 0.3], [0.2, 0.42]], { cy: 1.2, radial: 20 }), { bone: 'prop', color: BLUE, swatch: 'gloss' });
  // prop blades (2)
  for (let b = 0; b < 2; b++) {
    const a = b * Math.PI;
    const radial = V(Math.sin(a), Math.cos(a), 0);
    const spinDir = V(Math.cos(a), -Math.sin(a), 0);
    const hub = V(0, 1.2, 0.3);
    const g = blade({ hub, radial, spinDir, axis: V(0, 0, 1), r0: 0.12, r1: 0.95, chord: (r) => 0.07 + 0.09 * Math.sin(Math.min(1, r / 0.95) * Math.PI) * 0.8 + 0.02, pitch: 1.5, t: 0.1, n: 6, steps: 7 });
    const hubM = P(0, 1.2, 0.3);
    add(g, {
      bone: 'blades',
      swatch: 'satin',
      color: (p) => {
        const r = Math.hypot(p.x - hubM.x, p.y - hubM.y);
        if (r > 0.9) return RED;
        if (r > 0.86) return '#f1f1f1';
        if (r > 0.82) return RED;
        return p.z < hubM.z - 0.005 ? '#9a9a9a' : '#161616';
      },
    });
  }

  // ---------------------------------------------------------------- wing (both sides)
  const st = (xs) => xs.map(wingAt);
  const wingParts = [
    [G.wing(st([0, 0.58]), { capRoot: false }), {}],
    [G.wing(st([0.58, 1.2, 1.9, 2.55]), { f1: 0.72 }), {}],
    [G.wing(st([2.55, 2.75])), {}],
    [G.wing(st([2.75, 3.6, 4.4, 5.2]), { f1: 0.74 }), {}],
    [G.wing(st([5.2, 5.42]), { round: 0.1 }), {}],
  ];
  for (const [g] of wingParts) addSym(g, { color: WHITE });
  addSym(G.wing(st([0.6, 2.53]), { f0: 0.72 }), { bone: 'flapR', color: WHITE }, { bone: 'flapL', color: WHITE });
  addSym(G.wing(st([2.77, 5.18]), { f0: 0.74 }), { bone: 'ailR', color: WHITE }, { bone: 'ailL', color: WHITE });
  // wing struts + fairings
  addSym(G.strut(V(0.52, 0.93, 2.3), V(2.6, 2.03, 2.3), 0.13, 0.045, V(1, 0, 0)), { color: WHITE });
  // wingtip lens housings (nav lights)
  add(G.ellipsoid(V(-5.47, 2.27, 2.5), 0.04, 0.035, 0.06, 8, 6), { color: 0xff2020, swatch: 'lampRed' });
  add(G.ellipsoid(V(5.47, 2.27, 2.5), 0.04, 0.035, 0.06, 8, 6), { color: 0x20ff40, swatch: 'lampGreen' });
  // landing light in the left wing leading edge
  add(G.ellipsoid(V(-1.9, 2.12, 1.955), 0.09, 0.05, 0.02, 10, 6), { color: 0xf8f4e0, swatch: 'lamp' });
  // pitot tube under the left wing
  add(G.cylinderBetween(V(-3.2, 2.02, 1.7), V(-3.2, 2.02, 2.25), 0.012, 0.012, 6), { color: 0xb0b0b0, swatch: 'chrome' });

  // ---------------------------------------------------------------- tail
  const hst = (xs) => xs.map(htAt);
  addSym(G.wing(hst([0.1, 1.72]), { f1: 0.56, round: 0.05, camber: 0 }), { color: WHITE });
  addSym(G.wing(hst([0.12, 1.7]), { f0: 0.56, camber: 0 }), { bone: 'elevR', color: WHITE }, { bone: 'elevL', color: WHITE });
  const vst = (ys) => ys.map(vtAt);
  const fin = G.wing(vst([1.45, 2.1, 2.7]), { f1: 0.6, camber: 0, round: 0.03 });
  add(planarUV(fin, 'zy', [6.2, 8.3, 2.8, 1.4]), { region: 'extra1' });
  const rud = G.wing(vst([1.47, 2.1, 2.68]), { f0: 0.6, camber: 0 });
  add(planarUV(rud, 'zy', [6.2, 8.3, 2.8, 1.4]), { region: 'extra1', bone: 'rudder' });
  // dorsal fillet
  const dorsal = G.wing(
    [
      { le: V(0, 1.6, 5.0), chord: 1.5, t: 0.05, upDir: V(1, 0, 0) },
      { le: V(0, 1.72, 5.9), chord: 0.75, t: 0.07, upDir: V(1, 0, 0) },
      { le: V(0, 1.82, 6.45), chord: 0.25, t: 0.09, upDir: V(1, 0, 0) },
    ],
    { camber: 0 }
  );
  add(dorsal, { color: WHITE });
  // beacon on the fin tip + tail light
  add(G.ellipsoid(V(0, 2.745, 7.62), 0.035, 0.05, 0.05, 8, 6), { color: 0xff2a1a, swatch: 'lampRed' });
  add(G.ellipsoid(V(0, 1.41, 8.24), 0.03, 0.03, 0.03, 8, 6), { color: 0xffffff, swatch: 'lamp' });
  // antennas
  add(G.box(V(0, 2.05, 3.75), 0.012, 0.28, 0.06, [0, 0, 0]), { color: 0x222222, swatch: 'plastic' });
  add(G.box(V(0, 0.75, 3.7), 0.01, 0.12, 0.2), { color: 0x222222, swatch: 'plastic' });

  // ---------------------------------------------------------------- landing gear (fixed)
  for (const s of [-1, 1]) {
    const w = s > 0 ? 'wheelR' : 'wheelL';
    add(G.strut(V(0.42 * s, 0.8, 3.05), V(1.2 * s, 0.24, 3.1), 0.08, 0.03, V(0, 1, 0)), { color: WHITE });
    add(G.tire(V(1.27 * s, 0.21, 3.1), 0.21, 0.15, { hub: 0.5, radial: 18 }), { bone: w, color: 0x151515, swatch: 'rubber' });
    add(G.hubDisc(V(1.27 * s, 0.21, 3.1), 0.1, 0.13, 10), { bone: w, color: 0xc0c0c0, swatch: 'metal' });
    // wheel pant
    const pant = G.body(
      [
        { z: 2.7, y: 0.25, w: 0.02, ht: 0.02, hb: 0.02, x: 1.27 * s },
        { z: 2.88, y: 0.26, w: 0.11, ht: 0.17, hb: 0.12, x: 1.27 * s },
        { z: 3.12, y: 0.28, w: 0.13, ht: 0.2, hb: 0.13, x: 1.27 * s },
        { z: 3.45, y: 0.31, w: 0.075, ht: 0.12, hb: 0.08, x: 1.27 * s },
        { z: 3.66, y: 0.34, w: 0.01, ht: 0.02, hb: 0.015, x: 1.27 * s },
      ],
      { stations: 14, radial: 16, cluster: 0.2 }
    );
    add(pant, { bone: s > 0 ? 'strutR' : 'strutL', color: (p) => (p.y + CGY < 0.29 ? BLUE : WHITE) });
    // brake line / step
    add(G.cylinderBetween(V(0.56 * s, 0.9, 2.95), V(0.72 * s, 0.9, 2.95), 0.012, 0.012, 6), { color: 0x9a9a9a, swatch: 'metal' });
  }
  // nose gear
  add(G.cylinderBetween(V(0, 0.76, 1.24), V(0, 0.36, 1.3), 0.04, 0.035, 10), { bone: 'noseSteer', color: 0xd8d8d8, swatch: 'chrome' });
  add(G.box(V(0, 0.3, 1.32), 0.18, 0.05, 0.1), { bone: 'noseSteer', color: WHITE });
  add(G.tire(V(0, 0.18, 1.32), 0.18, 0.12, { hub: 0.5, radial: 18 }), { bone: 'wheelN', color: 0x151515, swatch: 'rubber' });
  add(G.hubDisc(V(0, 0.18, 1.32), 0.085, 0.1, 10), { bone: 'wheelN', color: 0xc0c0c0, swatch: 'metal' });
  const npant = G.body(
    [
      { z: 1.0, y: 0.23, w: 0.02, ht: 0.02, hb: 0.02 },
      { z: 1.15, y: 0.24, w: 0.09, ht: 0.15, hb: 0.1 },
      { z: 1.36, y: 0.25, w: 0.1, ht: 0.16, hb: 0.1 },
      { z: 1.58, y: 0.28, w: 0.06, ht: 0.1, hb: 0.07 },
      { z: 1.72, y: 0.3, w: 0.01, ht: 0.02, hb: 0.015 },
    ],
    { stations: 12, radial: 14, cluster: 0.2 }
  );
  add(npant, { bone: 'noseSteer', color: (p) => (p.y + CGY < 0.26 ? BLUE : WHITE) });

  // ---------------------------------------------------------------- cockpit interior
  buildInterior({ add, V, P });

  // ---------------------------------------------------------------- finalise
  const model = finalize(B, atlas, renderer, { glassColor: 0x0d1822, glassOpacity: 0.4 });
  const disc = propDisc(0.96, { blades: 2 });
  model.bones.prop.add(disc);
  model.extras.push(disc);

  const bn = model.bones;
  const Z = V(0, 0, 1);
  const Y = V(0, 1, 0);
  const noseAx = V(0, 0.4, 0.06).normalize();
  const fowler = V(0, -0.3, 1).normalize();
  const anim = { prop: 0, wheel: 0, ghost: 0, cockpit: false };

  model.id = 'c172';
  model.designGearHeight = CGY;
  model.info = {
    cockpitEye: P(-0.26, 1.71, 2.42),
    cockpitFov: 74,
    cockpitPitch: -0.1,
    chase: { distance: 16, height: 3.4 },
    radius: 6.2,
    span: 11,
    length: 8.28,
    wingtips: [P(-5.45, 2.27, 2.9), P(5.45, 2.27, 2.9)],
    wheels: [P(-1.27, 0, 3.1), P(1.27, 0, 3.1), P(0, 0, 1.32)],
    mainWheels: [P(-1.27, 0, 3.1), P(1.27, 0, 3.1)],
    suspension: { nose: 'noseSteer', left: 'strutL', right: 'strutR' },
    exhausts: [],
    engine: 'piston',
    landingLights: [{ pos: P(-1.9, 2.12, 1.93), dir: V(0, -0.06, -1).normalize() }],
    lights: [
      { kind: 'nav', side: 'left', pos: P(-5.5, 2.27, 2.48), color: 0xff2a1a },
      { kind: 'nav', side: 'right', pos: P(5.5, 2.27, 2.48), color: 0x2aff55 },
      { kind: 'nav', side: 'tail', pos: P(0, 1.41, 8.27), color: 0xffffff },
      { kind: 'strobe', pos: P(-5.5, 2.27, 2.62), color: 0xffffff, phase: 0 },
      { kind: 'strobe', pos: P(5.5, 2.27, 2.62), color: 0xffffff, phase: 0 },
      { kind: 'beacon', pos: P(0, 2.79, 7.62), color: 0xff2a1a, phase: 0 },
      { kind: 'landing', pos: P(-1.9, 2.12, 1.93), color: 0xfff4dd },
    ],
    pilots: [],
    propRadius: 0.96,
  };

  model.animate = (s, dt) => {
    const sf = s.surfaces || {};
    const elev = clamp(sf.elevator ?? 0, -1, 1);
    const ail = clamp(sf.aileron ?? 0, -1, 1);
    const rud = clamp(sf.rudder ?? 0, -1, 1);
    const flapDeg = clamp(s.flapsAngle ?? (s.flaps ?? 0) * 30, 0, 40);
    const flaps = flapDeg / 30;
    setRot(bn.elevR, elevAx, -elev * 25 * D2R);
    setRot(bn.elevL, mirAx(elevAx), -elev * 25 * D2R);
    setRot(bn.ailR, ailAx, -ail * 18 * D2R);
    setRot(bn.ailL, mirAx(ailAx), ail * 18 * D2R);
    setRot(bn.flapR, flapAx, flapDeg * D2R);
    setRot(bn.flapL, mirAx(flapAx), flapDeg * D2R);
    setOffset(bn.flapR, fowler, flaps * 0.14);
    setOffset(bn.flapL, fowler, flaps * 0.14);
    setRot(bn.rudder, rudAx, rud * 22 * D2R);
    const steerMax = s.config?.gear?.steerMaxDeg ?? 30;
    const steer = s.steering ?? (s.onGround ? rud * 0.4 : 0);
    setRot(bn.noseSteer, noseAx, -clamp(steer, -1, 1) * steerMax * D2R);
    if (s.onGround) anim.wheel -= ((s.groundSpeed || 0) * dt) / 0.2;
    setRot(bn.wheelN, V(1, 0, 0), anim.wheel * 1.12);
    setRot(bn.wheelL, V(1, 0, 0), anim.wheel);
    setRot(bn.wheelR, V(1, 0, 0), anim.wheel);
    // prop: engineRpm 0..1 of 2700 rpm (clockwise seen from the cockpit)
    const rpm = clamp(s.engineRpm ?? 0, 0, 1);
    anim.prop -= rpm * 45 * 2 * Math.PI * dt;
    setRot(bn.prop, Z, anim.prop % (Math.PI * 2));
    const blur = smoothstep(0.1, 0.3, rpm);
    setVisible(bn.blades, blur < 0.95);
    // from the pilot's seat a spinning prop is barely visible — keep the disc faint there
    disc.material.opacity = blur * (anim.cockpit ? 0.12 : 0.85);
    disc.visible = blur > 0.01;
    anim.ghost += dt * (0.7 + rpm);
    disc.rotation.z = -anim.prop + anim.ghost; // cancel the real spin, strobe slowly
    // cockpit controls
    setOffset(bn.yokeL, Z, elev * 0.08);
    setOffset(bn.yokeR, Z, elev * 0.08);
    const yq = -ail * 0.7;
    bn.yokeL.quaternion.setFromAxisAngle(Z, yq);
    bn.yokeR.quaternion.setFromAxisAngle(Z, yq);
    setOffset(bn.throttle, Z, -(s.throttle ?? 0) * 0.06);
  };
  model.setCockpitView = (on) => {
    anim.cockpit = !!on;
    if (model.meshes.int) model.meshes.int.visible = on;
  };
  return model;
}

function paintLivery(atlas, prof) {
  const p = new BodyPainter(atlas, 'fuselage', prof);
  const stripeTop = pl([[0.4, 1.3], [1.4, 1.35], [3.6, 1.37], [5.6, 1.4], [8.3, 1.5]]);
  const stripeTh = pl([[0.4, 0.09], [3.6, 0.13], [8.3, 0.075]]);
  const pillar = (z) => 1.47 + ((z - 1.5) * 0.52) / 0.47;
  p.paint((p) => {
    p.fill(WHITE, 0.3, 0);
    // belly
    p.hband(0.4, 8.3, (z) => prof.y(z) - prof.hb(z) * 0.55, (z) => prof.y(z) - prof.hb(z) - 1, '#dcdcd8');
    // stripe: dark blue band + red pinstripe
    p.hband(0.4, 8.3, stripeTop, (z) => stripeTop(z) - stripeTh(z), BLUE);
    p.hband(0.4, 8.3, (z) => stripeTop(z) + 0.065, (z) => stripeTop(z) + 0.03, RED);
    // windshield (wraps over the top)
    const gl = glassStyle(p.c, p.h);
    p.band(1.4, 1.99, () => 0, (z) => p.v(z, clamp(pillar(z), 1.49, 2.1)), gl, { rough: 0.06, metal: 0.2 });
    // cabin side windows
    p.poly([[1.6, 1.49], [2.72, 1.49], [2.72, 1.99], [2.03, 1.99]], gl, { rough: 0.06, metal: 0.2 });
    p.poly([[2.8, 1.49], [3.38, 1.49], [3.66, 1.6], [3.66, 1.83], [3.4, 1.99], [2.8, 1.99]], gl, { rough: 0.06, metal: 0.2 });
    // rear "omni-vision" window on top
    p.band(3.42, 3.98, () => 0, () => 0.055, gl, { rough: 0.06, metal: 0.2 });
    // door outline + panel lines
    p.poly([[1.58, 0.9], [2.76, 0.9], [2.76, 2.0], [1.58, 2.0]], null, { stroke: 'rgba(60,60,60,0.55)', lineWidth: 2 });
    p.hband(1.34, 1.355, 2.2, 0.5, 'rgba(90,90,90,0.5)');
    p.hband(0.95, 0.962, 2.2, 1.3, 'rgba(90,90,90,0.45)');
    // registration
    p.text('N172SF', 4.75, 1.575, 0.17, { style: BLUE, stretch: 1.0, spacing: 0.02 });
    // cowl nose dark ring behind the spinner
    p.hband(0.4, 0.46, 1.4, 1.0, '#e6e6e2');
  });
  // fin art (planar side projection over z 6.2..8.3, y 2.8..1.4)
  atlas.paint('extra1', (c, w, h, { orm }) => {
    c.fillStyle = WHITE;
    c.fillRect(0, 0, w, h);
    const X = (z) => ((z - 6.2) / 2.1) * w;
    const Y = (y) => ((2.8 - y) / 1.4) * h;
    c.fillStyle = BLUE;
    c.beginPath();
    c.moveTo(X(6.2), Y(1.72));
    c.lineTo(X(7.4), Y(2.2));
    c.lineTo(X(8.3), Y(2.34));
    c.lineTo(X(8.3), Y(2.18));
    c.lineTo(X(7.5), Y(2.02));
    c.lineTo(X(6.2), Y(1.55));
    c.fill();
    c.fillStyle = RED;
    c.beginPath();
    c.moveTo(X(6.2), Y(1.79));
    c.lineTo(X(7.4), Y(2.27));
    c.lineTo(X(8.3), Y(2.41));
    c.lineTo(X(8.3), Y(2.37));
    c.lineTo(X(7.4), Y(2.23));
    c.lineTo(X(6.2), Y(1.75));
    c.fill();
  });
}

function paintPanel(atlas) {
  atlas.paint('panel', (c, w, h, { emi }) => {
    // 768 x 384 px region mapped on a 1.04 x 0.52 m plane
    c.fillStyle = '#34373b';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a2c2f';
    c.fillRect(0, h * 0.72, w, h * 0.28);
    const r = h * 0.105;
    const x0 = w * 0.1;
    const y0 = h * 0.2;
    const dx = r * 2.45;
    const dy = r * 2.35;
    gauge(c, x0, y0, r, { label: 'KNOTS', arcs: [[Math.PI * 0.8, Math.PI * 1.9, '#2fb14a'], [Math.PI * 1.9, Math.PI * 2.1, '#e6c229']], needle: -2.2 });
    c.save();
    c.beginPath();
    c.arc(x0 + dx, y0, r * 1.12, 0, Math.PI * 2);
    c.fillStyle = '#44484e';
    c.fill();
    c.restore();
    attitude(c, x0 + dx, y0, r);
    gauge(c, x0 + 2 * dx, y0, r, { label: 'ALT', needle: -1.2 });
    gauge(c, x0, y0 + dy, r, { label: 'TURN', needle: -Math.PI / 2 });
    gauge(c, x0 + dx, y0 + dy, r, { label: 'HDG', needle: -Math.PI / 2 });
    gauge(c, x0 + 2 * dx, y0 + dy, r, { label: 'VSI', needle: Math.PI });
    // radio stack
    const rx = w * 0.56;
    for (let i = 0; i < 4; i++) {
      const y = h * (0.08 + i * 0.13);
      c.fillStyle = '#111214';
      roundRect(c, rx, y, w * 0.2, h * 0.1, 4);
      c.fill();
      c.fillStyle = '#2b2d30';
      c.fillRect(rx + w * 0.02, y + h * 0.025, w * 0.12, h * 0.05);
      const txt = ['118.30  121.80', '110.50  109.90', '1200   ALT', 'GPS  KSFO'][i];
      for (const g of [c, emi]) {
        g.fillStyle = i === 2 ? '#ffb000' : '#5dff7a';
        g.font = `${Math.round(h * 0.04)}px monospace`;
        g.textBaseline = 'middle';
        g.fillText(txt, rx + w * 0.025, y + h * 0.05);
      }
    }
    // engine gauges (right)
    for (let i = 0; i < 4; i++) gauge(c, w * (0.83 + (i % 2) * 0.09), h * (0.14 + Math.floor(i / 2) * 0.2), h * 0.07, { label: ['RPM', 'FUEL', 'OIL', 'EGT'][i], needle: -2 + i });
    // switches row
    for (let i = 0; i < 10; i++) {
      c.fillStyle = '#c9c9c9';
      c.fillRect(w * (0.05 + i * 0.035), h * 0.8, w * 0.012, h * 0.05);
    }
    c.fillStyle = '#b3261e';
    c.fillRect(w * 0.05, h * 0.8, w * 0.02, h * 0.06);
  });
}

function buildInterior({ add, V }) {
  const L = { layer: 'int' };
  const GREY = 0x8d8a84;
  const DARK = 0x1c1d1f;
  // panel face + glareshield
  add(place(panelPlane(1.04, 0.52), V(0, 1.24, 1.62)), { ...L, region: 'panel' });
  add(G.box(V(0, 1.508, 1.64), 1.06, 0.022, 0.1, [0.1, 0, 0]), { ...L, color: DARK, swatch: 'matte' });
  add(G.box(V(0, 1.24, 1.595), 1.1, 0.56, 0.02), { ...L, color: 0x2b2d30, swatch: 'matte' });
  // floor, side walls, roof (headliner under the wing)
  add(G.box(V(0, 0.84, 2.5), 1.08, 0.03, 1.9), { ...L, color: 0x3b3a38, swatch: 'matte' });
  for (const s of [-1, 1]) {
    add(G.box(V(0.55 * s, 1.15, 2.5), 0.03, 0.66, 1.9), { ...L, color: GREY, swatch: 'satin' });
    add(G.box(V(0.53 * s, 1.47, 2.5), 0.06, 0.03, 1.9), { ...L, color: 0x6f6c66, swatch: 'satin' }); // sill
    // A pillar
    add(G.cylinderBetween(V(0.53 * s, 1.49, 1.56), V(0.52 * s, 2.0, 1.99), 0.03, 0.03, 8), { ...L, color: GREY, swatch: 'satin' });
    // B pillar (door frame) + rear pillar
    add(G.box(V(0.54 * s, 1.74, 2.76), 0.04, 0.54, 0.07), { ...L, color: GREY, swatch: 'satin' });
    add(G.box(V(0.53 * s, 1.74, 3.4), 0.04, 0.54, 0.06), { ...L, color: GREY, swatch: 'satin' });
    // seats
    add(G.box(V(0.28 * s, 1.08, 2.62), 0.44, 0.1, 0.5), { ...L, color: 0x4d4a47, swatch: 'matte' });
    add(G.box(V(0.28 * s, 1.42, 2.9), 0.44, 0.62, 0.1, [-0.2, 0, 0]), { ...L, color: 0x4d4a47, swatch: 'matte' });
  }
  add(G.box(V(0, 2.0, 2.7), 1.12, 0.03, 1.5), { ...L, color: 0xb9b5ac, swatch: 'matte' });
  add(G.box(V(0, 2.0, 1.99), 1.1, 0.04, 0.05), { ...L, color: GREY, swatch: 'satin' });
  // rear bulkhead (baggage)
  add(G.box(V(0, 1.2, 3.6), 1.05, 0.75, 0.03), { ...L, color: 0x6f6c66, swatch: 'satin' });
  // compass on the windshield centre
  add(G.box(V(0, 1.955, 1.985), 0.045, 0.035, 0.035), { ...L, color: 0x3a3b3e, swatch: 'plastic' });
  // yokes (bone driven)
  for (const [b, x] of [['yokeL', -0.3], ['yokeR', 0.3]]) {
    add(G.cylinderBetween(V(x, 1.26, 1.6), V(x, 1.26, 1.93), 0.018, 0.018, 8), { ...L, bone: b, color: 0x2a2a2a, swatch: 'metal' });
    add(G.box(V(x, 1.26, 1.94), 0.1, 0.06, 0.04), { ...L, bone: b, color: 0x1a1a1a, swatch: 'plastic' });
    add(G.box(V(x, 1.25, 1.95), 0.34, 0.035, 0.035), { ...L, bone: b, color: 0x1a1a1a, swatch: 'plastic' });
    for (const s of [-1, 1]) add(G.box(V(x + 0.16 * s, 1.3, 1.95), 0.035, 0.12, 0.04), { ...L, bone: b, color: 0x1a1a1a, swatch: 'plastic' });
  }
  // throttle knob
  add(G.cylinderBetween(V(0, 1.1, 1.62), V(0, 1.1, 1.72), 0.006, 0.006, 6), { ...L, bone: 'throttle', color: 0x999999, swatch: 'chrome' });
  add(G.ellipsoid(V(0, 1.1, 1.73), 0.022, 0.022, 0.015, 8, 6), { ...L, bone: 'throttle', color: 0x111111, swatch: 'plastic' });
}
