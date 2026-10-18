// Cessna 172S Skyhawk — procedural model at real dimensions (length 8.28 m, span 11.0 m).
// Design frame: x right, y up with the ground at y = 0 (static), z aft from the spinner tip.
import * as THREE from 'three';
import { Atlas } from '../atlas.js';
import { buildC172Cockpit } from '../cockpit/c172.js';
import { PartBuilder, loftGeometry, loftMapper, stationTable, lathe, strut, ellipsoid, box, wheel, swatchUV, mirrorX, wingGeometry, lerp } from '../geom.js';
import { planform, hingeAxis, bodyMaterial, fitToConfig, toBodyFrame, propDisc, rot, offset, show, DEG, V3 } from './common.js';

const TAU = Math.PI * 2;
const NO_SURFACES = Object.freeze({ elevator: 0, aileron: 0, rudder: 0 });

export const DESIGN = {
  id: 'c172',
  length: 8.28,
  wingspan: 11.0,
  gearHeight: 1.05,
  cgZ: 2.47,
  mainZ: 2.92,
  wheels: [
    { x: 0, y: 0, z: 1.28, role: 'nose' },
    { x: -1.27, y: 0, z: 2.92, role: 'mainL' },
    { x: 1.27, y: 0, z: 2.92, role: 'mainR' },
  ],
  wheelR: { nose: 0.175, main: 0.19 },
  eye: [-0.27, 1.74, 2.48],
  propAxis: [0, 1.25, 0.24],
  propR: 0.965,
};

const NAVY = '#1c2d57';
const RED = '#b5262c';
const WHITE = '#f3f4f1';

// Fuselage stations (meters)
const FUSE = stationTable({
  // the cowl top stays low (~0.2 m under the pilot's eye) so the nose is seen over the panel
  top: [[0.35, 1.47], [0.45, 1.5], [0.8, 1.52], [1.2, 1.535], [1.45, 1.55], [1.62, 1.63], [1.85, 1.8], [2.05, 1.92], [2.25, 2.0], [2.5, 2.03], [3.2, 2.03], [3.45, 2.0], [3.8, 1.88], [4.3, 1.705], [5.0, 1.575], [6.0, 1.465], [7.0, 1.39], [7.75, 1.345]],
  bot: [[0.35, 0.99], [0.45, 0.93], [0.8, 0.88], [1.2, 0.84], [1.45, 0.81], [2.0, 0.755], [2.6, 0.735], [3.4, 0.745], [4.0, 0.8], [5.0, 0.92], [6.0, 1.04], [7.0, 1.14], [7.75, 1.21]],
  w: [[0.35, 0.3], [0.45, 0.405], [0.8, 0.47], [1.2, 0.51], [1.45, 0.535], [2.0, 0.56], [3.2, 0.56], [3.8, 0.52], [4.5, 0.42], [5.5, 0.29], [6.5, 0.19], [7.3, 0.125], [7.75, 0.09]],
  wTop: [[0.35, 0.22], [1.45, 0.4], [2.2, 0.47], [3.2, 0.48], [4.0, 0.36], [5.5, 0.2], [7.75, 0.06]],
  n: [[0.35, 2.4], [1.45, 2.8], [2.2, 3.4], [3.4, 3.4], [4.5, 2.8], [7.75, 2.4]],
  nBot: [[0.35, 2.4], [1.45, 3.0], [2.4, 3.6], [3.6, 3.4], [5.0, 2.8], [7.75, 2.4]],
});
function fuseSection(z, o) {
  const s = FUSE(z, o);
  o.cy = (s.top + s.bot) / 2;
  o.hTop = s.top - o.cy;
  o.hBot = o.cy - s.bot;
  return o;
}

/**
 * Builds the C172.
 * @param {{config?:object, quality?:string, renderer?:THREE.WebGLRenderer}} opts
 */
export function build({ config, quality = 'high', renderer, fogUniforms = null } = {}) {
  const tBuild = performance.now();
  const fit = fitToConfig(DESIGN, config);
  const atlas = new Atlas(2048, quality === 'low' ? 1024 : 2048 /* height */);
  // When low quality, the canvas is 2048x1024: same layout, the lower half simply unused.
  const R = {
    fuse: atlas.rect(0, 0, 2048, 512),
    wing: atlas.rect(0, 512, 1024, 512),
    stab: atlas.rect(1024, 512, 512, 224),
    fin: atlas.rect(1024, 736, 512, 288),
    fillet: atlas.rect(1536, 512, 256, 96),
    pant: atlas.rect(1536, 608, 512, 160),
    blade: atlas.rect(1792, 512, 256, 96),
    strut: atlas.rect(1536, 768, 256, 64),
  };
  atlas.swatchArea(1536, 832, 512, 192, 16);
  const S = {
    white: atlas.swatch('white', WHITE, 0.35, 0),
    navy: atlas.swatch('navy', NAVY, 0.35, 0),
    red: atlas.swatch('red', RED, 0.35, 0),
    tyre: atlas.swatch('tyre', '#1b1b1c', 0.85, 0),
    hub: atlas.swatch('hub', '#c9ccd0', 0.35, 0.6),
    steel: atlas.swatch('steel', '#8d9196', 0.3, 0.85),
    dark: atlas.swatch('dark', '#2a2c2f', 0.6, 0.1),
    black: atlas.swatch('black', '#0d0e10', 0.7, 0),
    exhaust: atlas.swatch('exhaust', '#5b4a3e', 0.6, 0.5),
    inlet: atlas.swatch('inlet', '#141517', 0.8, 0),
    lightR: atlas.swatch('lightR', '#ff2a1a', 0.2, 0),
    lightG: atlas.swatch('lightG', '#18ff5a', 0.2, 0),
    lens: atlas.swatch('lens', '#e9f2ff', 0.05, 0.2),
    antenna: atlas.swatch('antenna', '#2b2d30', 0.5, 0),
    glassDark: atlas.swatch('glassDark', '#121a22', 0.05, 0),
  };
  const pb = new PartBuilder();
  const lightsDef = [];
  const anchors = {};

  // ---------------------------------------------------------------- fuselage
  const zs = [];
  for (let z = 0.35; z < 0.6; z += 0.025) zs.push(z);
  for (let z = 0.6; z < 2.6; z += 0.07) zs.push(z);
  for (let z = 2.6; z < 7.75; z += 0.14) zs.push(z);
  zs.push(7.75);
  const fuse = loftGeometry({ zs, section: fuseSection, radial: 64, uv: R.fuse, capStart: S.inlet, capEnd: S.white });
  pb.add(fuse);
  const FM = loftMapper(zs, fuseSection);

  // nose bowl air inlets (dark ellipses beside the spinner) + carb intake under the nose
  for (const sx of [-1, 1]) pb.add(ellipsoid([sx * 0.2, 1.255, 0.352], [0.1, 0.075, 0.012], { sw: S.inlet }));
  pb.add(roundedScoop([0, 0.9, 0.5], S.inlet));
  // exhaust stub (right, under the cowl)
  pb.add(strut([0.16, 0.86, 1.05], [0.19, 0.74, 1.22], 0.028, { sw: S.exhaust, segments: 8 }));

  // ---------------------------------------------------------------- wing
  const dihedral = Math.tan(1.73 * DEG);
  const wingY = 2.085;
  const W = planform([
    { s: 0, le: [0, wingY, 2.12], chord: 1.63, t: 0.13, twist: 1.5 * DEG },
    { s: 2.55, le: [2.55, wingY + 2.55 * dihedral, 2.12], chord: 1.63, t: 0.125, twist: 1.0 * DEG },
    { s: 5.35, le: [5.35, wingY + 5.35 * dihedral, 2.63], chord: 1.12, t: 0.12, twist: -1.5 * DEG },
    { s: 5.5, le: [5.5, wingY + 5.5 * dihedral - 0.02, 2.69], chord: 1.04, t: 0.07, twist: -1.5 * DEG },
  ]);
  const WT = { m: 0.02, p: 0.4, nChord: 16, uv: R.wing };
  const flapZ = 3.33;
  const ailZ = 3.4;
  const hinge = (z) => (st) => (z - st.le[2]) / st.chord;
  const piece = (sa, sb, opts) => {
    const st = W.stations(sa, sb, opts.n ?? 4);
    for (const s of st) {
      if (opts.z1 !== undefined) s.c1 = hinge(opts.z1)(s);
      if (opts.z0 !== undefined) s.c0 = hinge(opts.z0)(s);
    }
    return wingGeometry({ stations: st, ...WT, ...opts });
  };
  const axisFlap = hingeAxis(W, 0.6, 2.7, 0.5);
  axisFlap.set(1, dihedral, 0).normalize();
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const sfx = side > 0 ? 'R' : 'L';
    pb.add(M(piece(0, 0.56, { capRoot: false, capTip: false, n: 2 })));
    pb.add(M(piece(0.56, 2.72, { z1: flapZ - 0.005, capRoot: false, capTip: false, n: 3 })));
    pb.add(M(piece(2.72, 5.1, { z1: ailZ - 0.005, capRoot: false, capTip: false, n: 4 })));
    pb.add(M(piece(5.1, 5.5, { capRoot: false, capTip: true, n: 3 })));
    // flap (single slotted, moves aft and down)
    const fy = wingY + 1.6 * dihedral - 0.01;
    pb.bone('flap' + sfx, 'root', [side * 1.6, fy, flapZ]);
    pb.add(M(piece(0.57, 2.71, { z0: flapZ + 0.005, capRoot: true, capTip: true, n: 3 })), 'flap' + sfx);
    // aileron
    const ay = wingY + 3.9 * dihedral;
    pb.bone('aileron' + sfx, 'root', [side * 3.9, ay, ailZ]);
    pb.add(M(piece(2.73, 5.09, { z0: ailZ + 0.005, capRoot: true, capTip: true, n: 4 })), 'aileron' + sfx);
    // strut (streamlined) + fairings
    const top = [side * 3.15, 2.155, 2.6];
    const bot = [side * 0.55, 0.92, 2.74];
    pb.add(strut(bot, top, [0.022, 0.06], { sw: S.white, chordDir: [0, 0, 1], segments: 12 }));
    pb.add(ellipsoid([side * 0.57, 0.93, 2.75], [0.05, 0.06, 0.11], { sw: S.white, w: 10, h: 6 }));
    pb.add(ellipsoid([side * 3.15, 2.15, 2.6], [0.05, 0.03, 0.09], { sw: S.white, w: 10, h: 6 }));
    // wingtip lights
    const tip = [side * 5.52, wingY + 5.5 * dihedral - 0.02, 2.78];
    pb.add(ellipsoid(tip, [0.025, 0.03, 0.05], { sw: side > 0 ? S.lightG : S.lightR, w: 8, h: 6 }));
    lightsDef.push({ type: 'nav', color: side > 0 ? 0x2bff6a : 0xff3322, pos: [tip[0] + side * 0.03, tip[1], tip[2]], dir: [side, 0, 0] });
    lightsDef.push({ type: 'strobe', color: 0xffffff, pos: [tip[0] + side * 0.03, tip[1] + 0.02, tip[2] + 0.05] });
  }
  // fuel caps, stall warning, pitot: small details
  for (const side of [1, -1]) pb.add(ellipsoid([side * 1.55, wingY + 0.17, 2.55], [0.045, 0.012, 0.045], { sw: S.hub, w: 10, h: 4 }));
  pb.add(strut([-3.4, 2.13, 2.25], [-3.4, 2.13, 2.0], 0.008, { sw: S.steel, segments: 6 }));
  pb.add(strut([-3.4, 2.13, 2.25], [-3.4, 2.04, 2.25], 0.01, { sw: S.steel, segments: 6 }));
  // landing/taxi light in the left wing leading edge
  pb.add(ellipsoid([-1.9, wingY + 1.9 * dihedral + 0.01, 2.125], [0.12, 0.04, 0.02], { sw: S.lens, w: 12, h: 6 }));
  lightsDef.push({ type: 'landing', color: 0xfff4dd, pos: [-1.9, wingY + 0.06, 2.1], dir: [0, -0.06, -1] });

  // ---------------------------------------------------------------- empennage
  const stabY = 1.29;
  const ST = planform([
    { s: 0, le: [0, stabY, 6.76], chord: 1.27, t: 0.1, twist: -1 * DEG },
    { s: 1.725, le: [1.725, stabY + 0.02, 7.18], chord: 0.8, t: 0.08, twist: -1 * DEG },
  ]);
  const elevZ = 7.55;
  const stabPiece = (sa, sb, opts) => {
    const st = ST.stations(sa, sb, 3);
    for (const s of st) {
      if (opts.z1 !== undefined) s.c1 = (opts.z1 - s.le[2]) / s.chord;
      if (opts.z0 !== undefined) s.c0 = (opts.z0 - s.le[2]) / s.chord;
    }
    return wingGeometry({ stations: st, m: 0, nChord: 10, uv: R.stab, ...opts });
  };
  pb.bone('elevator', 'root', [0, stabY + 0.01, elevZ]);
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    pb.add(M(stabPiece(0, 1.725, { z1: elevZ - 0.004, capRoot: false })));
    pb.add(M(stabPiece(0.12, 1.725, { z0: elevZ + 0.004 })), 'elevator');
  }
  // fin + rudder (span along +Y, thickness along X)
  const finY0 = 1.33;
  const FIN = planform([
    { s: finY0, le: [0, finY0, 6.42], chord: 1.72, t: 0.11, up: [1, 0, 0], dir: [0, 0, 1] },
    { s: 2.74, le: [0, 2.74, 7.5], chord: 0.82, t: 0.09, up: [1, 0, 0], dir: [0, 0, 1] },
  ]);
  const rudZ = 7.79;
  const finPiece = (sa, sb, opts) => {
    const st = FIN.stations(sa, sb, 4);
    for (const s of st) {
      if (opts.z1 !== undefined) s.c1 = (opts.z1 - s.le[2]) / s.chord;
      if (opts.z0 !== undefined) s.c0 = (opts.z0 - s.le[2]) / s.chord;
    }
    return wingGeometry({ stations: st, m: 0, nChord: 12, uv: R.fin, ...opts });
  };
  pb.add(finPiece(finY0, 2.74, { z1: rudZ - 0.004, capRoot: false }));
  pb.bone('rudder', 'root', [0, 2.0, rudZ]);
  pb.add(finPiece(finY0 + 0.02, 2.74, { z0: rudZ + 0.004 }), 'rudder');
  // dorsal fillet
  const FIL = planform([
    { s: 1.36, le: [0, 1.36, 5.35], chord: 1.4, t: 0.075, up: [1, 0, 0], dir: [0, 0, 1] },
    { s: 1.62, le: [0, 1.62, 6.2], chord: 0.75, t: 0.09, up: [1, 0, 0], dir: [0, 0, 1] },
    { s: 1.8, le: [0, 1.8, 6.62], chord: 0.4, t: 0.12, up: [1, 0, 0], dir: [0, 0, 1] },
  ]);
  pb.add(wingGeometry({ stations: FIL.stations(1.3, 1.8, 5), m: 0, nChord: 8, uv: R.fillet, capRoot: false }));
  // beacon + VOR antenna + tail nav light
  pb.add(ellipsoid([0, 2.77, 7.62], [0.03, 0.045, 0.05], { sw: S.lightR, w: 8, h: 6 }));
  lightsDef.push({ type: 'beacon', color: 0xff2200, pos: [0, 2.82, 7.62] });
  lightsDef.push({ type: 'nav', color: 0xffffff, pos: [0, 1.3, 7.8], dir: [0, 0, 1] });
  for (const sx of [-1, 1]) pb.add(strut([0, 2.5, 7.62], [sx * 0.42, 2.52, 7.9], 0.006, { sw: S.dark, segments: 5 }));
  // com antennas on the cabin top (behind the wing) + belly antenna
  pb.add(antennaBlade([0, 1.93, 3.9], 0.24, S.antenna));
  pb.add(antennaBlade([0, 1.6, 4.9], 0.2, S.antenna));
  pb.add(strut([0, 0.86, 4.2], [0, 0.66, 4.32], 0.006, { sw: S.dark, segments: 5 }));
  anchors.tail = [0, 1.22, 7.75];
  anchors.exhausts = [[0.19, 0.74, 1.22]];
  anchors.belly = [0, 0.74, 3.0];
  anchors.nose = [0, 1.25, 0];

  // ---------------------------------------------------------------- landing gear
  const wheels = fit.wheels;
  const gear = { wheels: [], strokes: [] };
  for (let i = 0; i < wheels.length; i++) {
    const w = wheels[i];
    if (w.role === 'nose') {
      const r = DESIGN.wheelR.nose;
      const axle = [w.x, w.y + r, w.z];
      const top = [0, 0.86, axle[2] - 0.07];
      pb.bone('noseStrut', 'root', top);
      pb.bone('noseSteer', 'noseStrut', top);
      pb.bone('noseWheel', 'noseSteer', axle);
      // upper oleo (fixed) and lower strut (moves)
      pb.add(strut([0, 0.92, top[2] + 0.02], [0, 0.55, top[2] + 0.02], 0.045, { sw: S.white, segments: 12 }));
      pb.add(strut([0, 0.62, top[2] + 0.02], [0, axle[1] + 0.12, top[2] + 0.02], 0.03, { sw: S.steel, segments: 10 }), 'noseSteer');
      // fork
      for (const sx of [-1, 1]) pb.add(strut([sx * 0.065, axle[1] + 0.16, top[2] + 0.02], [sx * 0.065, axle[1], axle[2]], 0.016, { sw: S.white, segments: 6 }), 'noseSteer');
      pb.add(box([0, axle[1] + 0.165, top[2] + 0.02], [0.16, 0.035, 0.06], { sw: S.white }), 'noseSteer');
      // torque link
      pb.add(strut([0, 0.56, top[2] + 0.08], [0, axle[1] + 0.2, top[2] + 0.1], 0.012, { sw: S.steel, segments: 5 }), 'noseSteer');
      // nose wheel pant
      pb.add(wheelPant(axle, 0.66, 0.11, r, R.pant), 'noseSteer');
      pb.add(wheel(axle, r, 0.13, { tyreSw: S.tyre, hubSw: S.hub, rHub: r * 0.5 }), 'noseWheel');
      gear.wheels.push({ i, role: 'nose', bone: 'noseWheel', strut: 'noseStrut', r, rest: w.rest ?? 0 });
    } else {
      const side = Math.sign(w.x);
      const sfx = side > 0 ? 'R' : 'L';
      const r = DESIGN.wheelR.main;
      const axle = [w.x, w.y + r, w.z];
      const attach = [side * 0.36, 0.77, axle[2] - 0.05];
      pb.bone('leg' + sfx, 'root', attach);
      pb.bone('wheel' + sfx, 'leg' + sfx, axle);
      // spring-steel leg (tapered flat bar)
      pb.add(strut(attach, [axle[0] - side * 0.11, axle[1] + 0.02, axle[2]], [0.03, 0.055], { sw: S.white, chordDir: [0, 0, 1], segments: 10, r1: 0.02 }), 'leg' + sfx);
      pb.add(box([axle[0] - side * 0.09, axle[1], axle[2]], [0.06, 0.08, 0.1], { sw: S.steel }), 'leg' + sfx);
      // step on the left/right leg
      pb.add(box([side * 0.62, 0.62, axle[2] - 0.12], [0.12, 0.012, 0.08], { sw: S.steel }), 'leg' + sfx);
      pb.add(wheelPant(axle, 0.94, 0.14, r, R.pant), 'leg' + sfx);
      pb.add(wheel(axle, r, 0.15, { tyreSw: S.tyre, hubSw: S.hub, rHub: r * 0.52 }), 'wheel' + sfx);
      gear.wheels.push({ i, role: w.role, bone: 'wheel' + sfx, leg: 'leg' + sfx, r, lever: Math.abs(axle[0] - attach[0]), side, rest: w.rest ?? 0 });
    }
  }

  // ---------------------------------------------------------------- propeller
  const PA = DESIGN.propAxis;
  pb.bone('prop', 'root', PA);
  pb.bone('blades', 'prop', PA);
  const spin = lathe(
    [
      [0.0, 0.0],
      [0.06, 0.03],
      [0.115, 0.09],
      [0.16, 0.17],
      [0.19, 0.25],
      [0.205, 0.32],
      [0.205, 0.345],
      [0.0, 0.345],
    ]
      .map(([r, z]) => [r, -z])
      .reverse(),
    28,
  );
  // lathe profile runs along -y (base first, so faces point outward); rotateX(-90°) maps it to +z
  spin.rotateX(-Math.PI / 2);
  spin.translate(PA[0], PA[1], 0);
  swatchUV(spin, S.navy);
  pb.add(fixSpinner(spin), 'prop');
  for (const k of [0, 1]) {
    const blade = propBlade(DESIGN.propR, R.blade);
    blade.rotateZ(k * Math.PI);
    blade.translate(PA[0], PA[1], PA[2]);
    pb.add(blade, 'blades');
  }

  // ---------------------------------------------------------------- build + paint
  const tPaint = performance.now();
  paint(atlas, R, FM, W, ST, FIN);
  const tPainted = performance.now();
  const tex = atlas.textures(renderer);
  const tTex = performance.now();
  const material = bodyMaterial(tex, { bumpScale: 0.5 });
  const { mesh, bones } = pb.build(material, { name: 'c172-body' });
  const tSkin = performance.now();
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'c172';
  group.add(mesh);
  group.position.set(0, -fit.gearHeight, -fit.cgZ);

  // motion-blurred propeller disc (just in front of the blades)
  const disc = propDisc(DESIGN.propR, 0.2, { blades: 2, fogUniforms });
  disc.mesh.position.set(PA[0], PA[1], PA[2] - 0.012);
  group.add(disc.mesh);
  let discScale = 1;

  const axes = {
    flapR: axisFlap.clone(),
    flapL: axisFlap.clone().set(-axisFlap.x, axisFlap.y, axisFlap.z).negate(),
    ailR: new THREE.Vector3(1, dihedral, 0).normalize(),
    ailL: new THREE.Vector3(-1, dihedral, 0).normalize().negate(),
    x: V3(1, 0, 0),
    y: V3(0, 1, 0),
    z: V3(0, 0, 1),
    flapSlide: V3(0, -0.35, 1).normalize(),
  };
  let propAngle = 0;
  const wheelSpin = new Float32Array(wheels.length);
  const wheelOmega = new Float32Array(wheels.length);
  anchors.wingtipL = [-5.5, wingY + 5.5 * dihedral - 0.02, 3.1];
  anchors.wingtipR = [5.5, wingY + 5.5 * dihedral - 0.02, 3.1];
  const body = toBodyFrame(fit, { lights: lightsDef, anchors });

  const model = {
    timings: { geometry: Math.round(tPaint - tBuild), paint: Math.round(tPainted - tPaint), textures: Math.round(tTex - tPainted), skin: Math.round(tSkin - tTex) },
    id: 'c172',
    group,
    body: mesh,
    bones,
    atlas,
    textures: tex,
    material,
    fit,
    design: DESIGN,
    lights: body.lights,
    anchors: body.anchors,
    wheelContacts: body.wheelContacts,
    debrisColors: [WHITE, WHITE, NAVY, RED, '#9aa0a6', '#2a2c2f'],
    gear,
    prop: { axis: PA, radius: DESIGN.propR, blades: 2, z: PA[2] },
    info: {
      cockpitEye: fit.toBody(DESIGN.eye),
      cockpitFov: 64,
      cockpitPitch: -7 * DEG,
      chase: { distance: 15.5, height: 3.4 },
      radius: 6.2,
      propRadius: DESIGN.propR,
      length: DESIGN.length,
      wingspan: DESIGN.wingspan,
    },
    /** 'cockpit' makes the prop disc very faint (seen from behind, through the windshield). */
    setView(view) {
      discScale = view === 'cockpit' ? 0.12 : 1;
    },
    /** Scene light level for the unlit parts (prop disc): 0 day … 1 night. */
    setNight(night) {
      disc.uniforms.uLight.value = 1 - 0.85 * night;
    },
    /** Drive pivots from the visual state. */
    animate(vs, dt) {
      const s = vs.surfaces ?? NO_SURFACES;
      rot(bones.elevator, axes.x, -(s.elevator ?? 0) * 24 * DEG);
      rot(bones.rudder, axes.y, (s.rudder ?? 0) * 17 * DEG);
      // + aileron = right roll: right aileron up (negative about its hinge), left down
      rot(bones.aileronR, axes.ailR, -(s.aileron ?? 0) * 20 * DEG);
      rot(bones.aileronL, axes.ailL, (s.aileron ?? 0) * 15 * DEG);
      const fa = (vs.flapsAngle ?? 0) * DEG;
      const slide = Math.min(fa / (30 * DEG), 1) * 0.12;
      rot(bones.flapR, axes.flapR, fa);
      offset(bones.flapR, axes.flapSlide, slide);
      rot(bones.flapL, axes.flapL, fa);
      offset(bones.flapL, axes.flapSlide, slide);
      // propeller: real rotation aliases badly, so blades below ~450 rpm, blurred disc above
      const rev = (vs.engineRpm ?? 0) * 2700; // rpm
      propAngle = (propAngle + (rev / 60) * TAU * (dt || 0)) % TAU;
      rot(bones.prop, axes.z, -propAngle);
      const blur = Math.min(Math.max((rev - 250) / 350, 0), 1);
      show(bones.blades, blur < 0.85);
      disc.uniforms.uAngle.value = propAngle * 0.07; // slow apparent ghost drift
      disc.uniforms.uOpacity.value = blur * 0.42 * discScale;
      disc.mesh.visible = blur > 0.01;
      // gear
      for (const gw of gear.wheels) {
        const comp = vs.gearCompression?.[gw.i] ?? gw.rest;
        // positive d = strut compressed beyond its static (modelled) position
        const d = Math.max(-0.3, Math.min(0.4, comp - gw.rest));
        if (gw.role === 'nose') {
          offset(bones.noseStrut, axes.y, d);
          rot(bones.noseSteer, axes.y, -(vs.steering ?? 0) * 30 * DEG);
        } else {
          rot(bones[gw.leg], axes.z, (gw.side * d) / gw.lever);
        }
        // rolling wheels follow the ground speed; airborne wheels spin down
        wheelOmega[gw.i] = comp > 0.002 && vs.onGround ? (vs.groundSpeed ?? 0) / gw.r : wheelOmega[gw.i] * Math.exp(-(dt || 0) * 0.6);
        wheelSpin[gw.i] = (wheelSpin[gw.i] + wheelOmega[gw.i] * (dt || 0)) % TAU;
        rot(bones[gw.bone], axes.x, -wheelSpin[gw.i]);
      }
    },
    cabin: { FM, fuseSection, windows: () => c172Windows(FM) },
    buildCockpit(opts) {
      return buildC172Cockpit(model, opts);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      tex.map?.dispose();
      tex.orm?.dispose();
      mesh.skeleton.dispose();
      disc.mesh.geometry.dispose();
      disc.mesh.material.dispose();
    },
  };
  return model;
}

// ------------------------------------------------------------------------------------------------
function fixSpinner(g) {
  g.computeVertexNormals();
  return g;
}

/** Air scoop under the nose bowl. */
function roundedScoop(c, sw) {
  const g = ellipsoid(c, [0.09, 0.05, 0.12], { sw, w: 12, h: 8 });
  return g;
}

/** Thin swept antenna blade. */
function antennaBlade(base, h, sw) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.09, 0);
  shape.lineTo(0.12, h);
  shape.lineTo(0.09, h);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false });
  g.rotateY(-Math.PI / 2);
  // shape x -> z (aft), y -> up
  g.translate(base[0] + 0.004, base[1], base[2]);
  // shape is drawn forward->aft along -z after rotation; flip so the blade sweeps aft
  g.scale(1, 1, 1);
  swatchUV(g, sw);
  return g;
}

/** Teardrop wheel fairing around an axle point. */
function wheelPant(axle, len, hw, r, uvRect) {
  const z0 = axle[2] - len * 0.42;
  const z1 = axle[2] + len * 0.58;
  const zs = [];
  for (let i = 0; i <= 20; i++) zs.push(lerp(z0, z1, i / 20));
  const prof = (z) => {
    const u = (z - z0) / (z1 - z0);
    // rounded nose, pointed tail
    const front = Math.sqrt(Math.max(0, Math.min(1, u / 0.28)));
    const back = Math.pow(Math.max(0, 1 - Math.max(0, (u - 0.38) / 0.62)), 1.3);
    return Math.min(front, 1) * (u > 0.38 ? back : 1);
  };
  const g = loftGeometry({
    zs,
    radial: 24,
    uv: uvRect,
    section: (z, o) => {
      const f = Math.max(prof(z), 0.001);
      o.cy = axle[1] + 0.05 * f + 0.02;
      o.hTop = (r + 0.04) * f;
      o.hBot = (r * 0.62) * f;
      o.w = hw * f;
      o.cx = axle[0];
      o.n = 2.2;
      return o;
    },
  });
  return g;
}

/** Two-blade prop blade (one), radial along +Y, rotating about Z. */
function propBlade(R, uvRect) {
  const keys = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const r = lerp(0.14, R, i / n);
    const f = r / R;
    const chord = lerp(0.1, 0.16, Math.sin(Math.min(f / 0.55, 1) * Math.PI * 0.5)) * (f > 0.8 ? lerp(1, 0.55, (f - 0.8) / 0.2) : 1);
    const pitch = Math.atan2(1.6, TAU * Math.max(r, 0.25)); // geometric pitch ~1.6 m
    // chord direction in the disc plane, rotated by pitch toward -z (thrust forward)
    const dir = [Math.cos(pitch), 0, -Math.sin(pitch)];
    const up = [Math.sin(pitch), 0, Math.cos(pitch)];
    keys.push({ s: r, le: [-dir[0] * chord * 0.35, r, -dir[2] * chord * 0.35], chord, t: lerp(0.22, 0.08, f), up: up.map((v) => -v), dir });
  }
  const pf = planform(keys);
  const g = wingGeometry({ stations: pf.stations(0.14, R, 9), m: 0.02, nChord: 7, uv: uvRect, capRoot: true, capTip: true });
  return g;
}

/**
 * Window outlines in loft coordinates [z, theta] (shared by the exterior paint and the cockpit
 * shell cut-outs, so they always line up).
 */
export function c172Windows(FM) {
  const pillarY = (z) => lerp(1.43, 1.99, Math.pow((z - 1.5) / (2.22 - 1.5), 0.85));
  const windshield = [];
  for (let i = 0; i <= 16; i++) {
    const z = lerp(1.52, 2.19, i / 16);
    windshield.push([z, FM.thetaAtY(z, pillarY(z) + 0.015, 1)]);
  }
  for (let i = 16; i >= 0; i--) {
    const z = lerp(1.52, 2.19, i / 16);
    windshield.push([z, FM.thetaAtY(z, pillarY(z) + 0.015, -1)]);
  }
  // door window: its front edge runs parallel to the A-pillar (windshield side edge)
  const pillarZ = (y) => 1.5 + 0.72 * Math.pow(Math.min(Math.max((y - 1.43) / 0.56, 0), 1), 1 / 0.85);
  const doorZY = [[pillarZ(1.49) + 0.075, 1.49], [pillarZ(1.62) + 0.075, 1.62], [pillarZ(1.78) + 0.075, 1.78], [pillarZ(1.9) + 0.075, 1.9], [2.27, 1.962], [2.98, 1.965], [3.03, 1.93], [3.03, 1.53], [2.99, 1.48], [2.0, 1.475]];
  const rearZY = [[3.12, 1.52], [3.12, 1.92], [3.17, 1.96], [3.42, 1.955], [3.95, 1.74], [4.0, 1.66], [3.97, 1.58], [3.9, 1.53]];
  const sub = (pts, side) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      for (let k = 0; k < 4; k++) {
        const z = lerp(a[0], b[0], k / 4);
        const y = lerp(a[1], b[1], k / 4);
        out.push([z, FM.thetaAtY(z, y, side)]);
      }
    }
    return out;
  };
  const top = [];
  for (let i = 0; i <= 10; i++) top.push([lerp(3.55, 4.32, i / 10), Math.PI - lerp(0.85, 0.5, i / 10)]);
  for (let i = 10; i >= 0; i--) top.push([lerp(3.55, 4.32, i / 10), Math.PI + lerp(0.85, 0.5, i / 10)]);
  return { windshield, door: { 1: sub(doorZY, 1), [-1]: sub(doorZY, -1) }, rear: { 1: sub(rearZY, 1), [-1]: sub(rearZY, -1) }, top };
}

// ------------------------------------------------------------------------------------------------
// Livery: white with navy/red swoosh, navy tips, registration N415SF (fictional)
function paint(atlas, R, FM, W, ST, FIN) {
  if (!atlas.enabled) return;
  const fz = (z) => FM.a(z);
  const fb = (t) => FM.b(t);
  // map a side-view point (z, y) on side (+1 right / -1 left)
  const sideMap = (side) => ([z, y]) => [fz(z), fb(FM.thetaAtY(z, y, side))];
  // fraction of local height (0 = belly, 1 = top) -> y
  const yFrac = (z, f) => {
    const s = FM.section(z);
    return s.cy - s.hBot + f * (s.hTop + s.hBot);
  };

  // base paint
  atlas.fill(R.fuse, WHITE, 0.32, 0);
  atlas.fill(R.wing, WHITE, 0.34, 0);
  atlas.fill(R.stab, WHITE, 0.34, 0);
  atlas.fill(R.fin, WHITE, 0.34, 0);
  atlas.fill(R.fillet, WHITE, 0.34, 0);
  atlas.fill(R.pant, WHITE, 0.32, 0);
  atlas.fill(R.strut, WHITE, 0.34, 0);
  atlas.fill(R.blade, '#18191b', 0.55, 0.2);
  // blade tips: white/red warning bands (u = radius)
  atlas.paint((c) => c.rect(R.blade.px + R.blade.pw * 0.9, R.blade.py, R.blade.pw * 0.1, R.blade.ph), { color: '#e8e8e2', rough: 0.4, metal: 0 });
  atlas.paint((c) => c.rect(R.blade.px + R.blade.pw * 0.94, R.blade.py, R.blade.pw * 0.03, R.blade.ph), { color: RED, rough: 0.4, metal: 0 });

  // --- fuselage stripes (both sides): navy swoosh + red pinstripe, sweeping down along the tailcone
  const stripe = (fLo, fHi, z0, z1) => {
    const top = [];
    const bot = [];
    for (let i = 0; i <= 30; i++) {
      const z = lerp(z0, z1, i / 30);
      top.push([z, yFrac(z, fHi(z))]);
      bot.push([z, yFrac(z, fLo(z))]);
    }
    return [...top, ...bot.reverse()];
  };
  const sweep = (a, b, z) => lerp(a, b, Math.min(Math.max((z - 3.6) / 3.6, 0), 1));
  const navy = stripe((z) => sweep(0.36, 0.16, z), (z) => sweep(0.46, 0.4, z), 0.36, 7.74);
  const red = stripe((z) => sweep(0.475, 0.425, z), (z) => sweep(0.5, 0.47, z), 0.36, 7.74);
  for (const side of [1, -1]) {
    atlas.poly(R.fuse, navy, sideMap(side), { color: NAVY, rough: 0.3, metal: 0 }, 1);
    atlas.poly(R.fuse, red, sideMap(side), { color: RED, rough: 0.3, metal: 0 }, 1);
  }

  // --- windows
  const glass = (pts, map) => atlas.poly(R.fuse, pts, map, { color: '#16202a', rough: 0.04, metal: 0, bump: 200 }, 4);
  const glassHi = (pts, map) => atlas.poly(R.fuse, pts, map, { color: 'rgba(120,150,175,0.22)' }, 4);
  const WIN = c172Windows(FM);
  glass(WIN.windshield.map(([z, t]) => [fz(z), fb(t)]), (p) => p);
  for (const side of [1, -1]) {
    glass(WIN.door[side].map(([z, t]) => [fz(z), fb(t)]), (p) => p);
    glassHi([[2.45, 1.72], [2.55, 1.94], [2.7, 1.94], [2.58, 1.72]], sideMap(side));
    glass(WIN.rear[side].map(([z, t]) => [fz(z), fb(t)]), (p) => p);
  }
  glass(WIN.top.map(([z, t]) => [fz(z), fb(t)]), (p) => p);

  // --- panel lines (multiply darken + bump groove)
  const lineStyle = { color: 'rgba(40,45,55,0.55)', bumpMul: 0.45, stroke: 1.6 };
  const thin = { color: 'rgba(40,45,55,0.35)', bumpMul: 0.6, stroke: 1.1 };
  const ring = (z, t0 = 0, t1 = TAU, st = lineStyle) => atlas.line(R.fuse, [[z, t0], [z, t1]], ([zz, t]) => [fz(zz), fb(t)], st, 24);
  ring(1.45); // firewall / cowl seam
  ring(0.62, 0, TAU, thin);
  for (const z of [4.55, 5.25, 5.95, 6.65, 7.3]) ring(z, 0, TAU, thin);
  for (const side of [1, -1]) {
    const m = sideMap(side);
    // cowl horizontal split line
    atlas.line(R.fuse, [[0.5, 1.24], [1.45, 1.26]], m, lineStyle, 8);
    // door outline
    atlas.line(R.fuse, [[2.02, 0.86], [2.02, 1.44], [1.6, 1.44], [1.75, 1.66], [1.95, 1.86], [2.2, 1.98], [3.06, 1.99], [3.08, 0.84], [2.02, 0.86]], m, lineStyle, 8);
    // door handle
    atlas.poly(R.fuse, [[2.92, 1.36], [3.02, 1.36], [3.02, 1.38], [2.92, 1.38]], m, { color: '#9aa0a6', rough: 0.3, metal: 0.8 }, 1);
    // tailcone stringer + rivets
    atlas.line(R.fuse, [[4.0, yFrac(4.0, 0.62)], [7.7, yFrac(7.7, 0.62)]], ([z]) => [fz(z), fb(FM.thetaAtY(z, yFrac(z, 0.62), side))], thin, 24);
  }
  // left baggage door
  atlas.line(R.fuse, [[3.95, 0.98], [3.95, 1.38], [4.38, 1.36], [4.38, 1.0], [3.95, 0.98]], sideMap(-1), lineStyle, 4);
  // oil door on top of cowl
  atlas.poly(R.fuse, [[0.95, Math.PI - 0.12], [1.18, Math.PI - 0.12], [1.18, Math.PI + 0.12], [0.95, Math.PI + 0.12]], ([z, t]) => [fz(z), fb(t)], { color: 'rgba(40,45,55,0.5)', bumpMul: 0.5, stroke: 1.4 }, 2);
  // exhaust soot along the belly behind the cowl (right)
  atlas.grime(R.fuse, fz(1.2), fb(0.45), fz(2.6), fb(0.2), 'rgba(60,50,40,0.18)');

  // --- registration (fictional): both sides, reading nose-left / nose-right correctly
  const reg = 'N415SF';
  for (const side of [1, -1]) {
    const z0 = 4.62;
    const z1 = 6.35;
    const yb = (z) => yFrac(z, 0.5);
    const yt = (z) => yFrac(z, 0.82);
    const a0 = fz(side > 0 ? z1 : z0);
    const a1 = fz(side > 0 ? z0 : z1);
    const zMid = (z0 + z1) / 2;
    const b0 = fb(FM.thetaAtY(zMid, yb(zMid), side));
    const b1 = fb(FM.thetaAtY(zMid, yt(zMid), side));
    // the right side: increasing a goes aft, text must run aft->nose; left side the opposite.
    // On the left side theta increases downward -> swap b for upright text.
    if (side > 0) atlas.text(R.fuse, reg, a0, b0, a1, b1, { font: 'bold 120px Arial, Helvetica, sans-serif', color: NAVY });
    else atlas.text(R.fuse, reg, a0, b0, a1, b1, { font: 'bold 120px Arial, Helvetica, sans-serif', color: NAVY });
  }

  // --- wings: navy tips, ribs, fuel caps
  const wingMap = ([s, c, up]) => {
    const st = W.at(s);
    return [st.s, up ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  };
  atlas.poly(R.wing, [[5.12, -0.02, 1], [5.6, -0.02, 1], [5.6, 1.02, 1], [5.12, 1.02, 1]].map(([s, c]) => [s, c, 1]), wingMap, { color: NAVY, rough: 0.3, metal: 0 }, 2);
  atlas.paint((c) => {
    const [x0] = atlas.P(R.wing, W.at(5.12).s, 0);
    c.rect(x0, R.wing.py, R.wing.px + R.wing.pw - x0, R.wing.ph);
  }, { color: NAVY, rough: 0.3, metal: 0 });
  atlas.paint((c) => {
    const [x0] = atlas.P(R.wing, W.at(5.05).s, 0);
    const [x1] = atlas.P(R.wing, W.at(5.1).s, 0);
    c.rect(x0, R.wing.py, x1 - x0, R.wing.ph);
  }, { color: RED, rough: 0.3, metal: 0 });
  for (let s = 0.3; s < 5.1; s += 0.31) {
    atlas.paint((c) => {
      const [x] = atlas.P(R.wing, W.at(s).s, 0);
      c.moveTo(x, R.wing.py);
      c.lineTo(x, R.wing.py + R.wing.ph);
    }, { color: 'rgba(60,65,75,0.16)', bumpMul: 0.75, stroke: 1 });
  }
  for (const c of [0.12, 0.3, 0.68]) {
    for (const up of [0, 1]) {
      atlas.paint((ctx) => {
        const y = atlas.P(R.wing, 0, up ? 0.5 * (1 - c) : 0.5 * (1 + c))[1];
        ctx.moveTo(R.wing.px, y);
        ctx.lineTo(R.wing.px + R.wing.pw, y);
      }, { color: 'rgba(60,65,75,0.2)', bumpMul: 0.7, stroke: 1 });
    }
  }
  // walkway-free white wing root fairing shadow
  atlas.grime(R.wing, 0, 0.5, 0.06, 0.5, 'rgba(0,0,0,0.0)');

  // --- empennage: navy tips + stripe on the fin
  const stMap = ([s, c, up]) => [ST.at(s).s, up ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  for (const up of [0, 1]) atlas.poly(R.stab, [[1.5, -0.05, up], [1.8, -0.05, up], [1.8, 1.05, up], [1.5, 1.05, up]], stMap, { color: NAVY, rough: 0.3, metal: 0 }, 2);
  const finMap = (side) => ([z, y]) => {
    const st = FIN.at(y);
    const c = (z - st.le[2]) / st.chord;
    return [st.s, side > 0 ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  };
  for (const side of [1, -1]) {
    const m = finMap(side);
    atlas.poly(R.fin, [[6.0, 2.3], [9.0, 2.3], [9.0, 3.0], [6.0, 3.0]], m, { color: NAVY, rough: 0.3, metal: 0 }, 4);
    atlas.poly(R.fin, [[6.0, 2.2], [9.0, 2.2], [9.0, 2.27], [6.0, 2.27]], m, { color: RED, rough: 0.3, metal: 0 }, 4);
    atlas.poly(R.fin, [[6.0, 1.2], [9.0, 1.2], [9.0, 1.46], [6.0, 1.62]], m, { color: NAVY, rough: 0.3, metal: 0 }, 4);
    // rudder hinge line + trim tab outline
    atlas.line(R.fin, [[7.79, 1.35], [7.79, 2.74]], m, thin, 4);
  }
  atlas.paint((c) => c.rect(R.fillet.px, R.fillet.py, R.fillet.pw, R.fillet.ph), { color: WHITE, rough: 0.34, metal: 0 });
  atlas.paint((c) => c.rect(R.fillet.px, R.fillet.py + R.fillet.ph * 0.0, R.fillet.pw * 0.28, R.fillet.ph), { color: NAVY, rough: 0.3, metal: 0 });
  // wheel pants: navy band
  // thin navy pinstripe along both sides of the pants (v 0.25 / 0.75 = the pant's flanks)
  atlas.paint((c) => c.rect(R.pant.px, R.pant.py + R.pant.ph * 0.24, R.pant.pw, R.pant.ph * 0.025), { color: NAVY, rough: 0.3, metal: 0 });
  atlas.paint((c) => c.rect(R.pant.px, R.pant.py + R.pant.ph * 0.735, R.pant.pw, R.pant.ph * 0.025), { color: NAVY, rough: 0.3, metal: 0 });

  atlas.noise(R.fuse, 3, 1);
  atlas.noise(R.wing, 3, 2);
}
