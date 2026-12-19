// Assembles an aircraft from its spec: lofted fuselage with a painted livery, airfoil wings / tail with ailerons,
// flaps, elevators and rudder on real hinge lines, turbofan / turboprop / piston nacelles with spinning fans and
// propellers (motion-blurred discs at speed), retractable gear with tyres and oleos, glass canopies, and nav / beacon /
// strobe lights. Model origin = centre of gravity, nose towards -z, y up, right wing +x. All sizes in metres.
import * as THREE from 'three';
import { reg } from '../core/materials.js';
import { MAX_ANISO } from '../core/engine.js';
import { makeLightPoints } from '../render/lights.js';
import { MB, liftingSurface, fuselage, fuselageSection, lathe, wheelGeometry, mirrorX, orientOutward } from './geometry.js';
import { paintLivery, paintFin } from './livery.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

/* shared materials */
const M = {};
function mats() {
  if (M.metal) return M;
  const phys = (o, key) => reg(new THREE.MeshPhysicalMaterial(o), null, key);
  M.metal = phys({ color: 0xc2c6cb, metalness: 1, roughness: 0.28 }, 'ac-metal');
  M.darkMetal = phys({ color: 0x3a3d42, metalness: 0.9, roughness: 0.45 }, 'ac-dmetal');
  M.tyre = phys({ color: 0x151517, roughness: 0.85, metalness: 0 }, 'ac-tyre');
  M.strut = phys({ color: 0xd9dcdf, metalness: 0.85, roughness: 0.25 }, 'ac-strut');
  M.gearBay = phys({ color: 0x8b9096, metalness: 0.3, roughness: 0.6 }, 'ac-bay');
  M.black = phys({ color: 0x0c0d0f, roughness: 0.5, metalness: 0.2 }, 'ac-black');
  M.glass = reg(new THREE.MeshPhysicalMaterial({ color: 0x1b2833, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.02 }), null, 'ac-glass');
  M.pilot = phys({ color: 0x2a2d31, roughness: 0.7 }, 'ac-pilot');
  const fan = document.createElement('canvas'); fan.width = fan.height = 256; { const g = fan.getContext('2d'); g.fillStyle = '#1b1d20'; g.fillRect(0, 0, 256, 256);
    g.translate(128, 128); for (let i = 0; i < 22; i++) { g.rotate(Math.PI * 2 / 22); g.fillStyle = '#5b6068'; g.beginPath(); g.moveTo(10, -2); g.quadraticCurveTo(70, -16, 126, -8); g.lineTo(126, 6); g.quadraticCurveTo(70, 0, 10, 6); g.fill(); } }
  const ft = new THREE.CanvasTexture(fan); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = MAX_ANISO;
  M.fan = phys({ map: ft, metalness: 0.8, roughness: 0.35 }, 'ac-fan');
  const blur = document.createElement('canvas'); blur.width = blur.height = 256; { const g = blur.getContext('2d'), gr = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    gr.addColorStop(0, 'rgba(120,120,120,0.0)'); gr.addColorStop(0.14, 'rgba(110,112,115,0.22)'); gr.addColorStop(0.8, 'rgba(140,142,145,0.1)'); gr.addColorStop(0.96, 'rgba(235,235,235,0.22)'); gr.addColorStop(1, 'rgba(235,235,235,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  const bt = new THREE.CanvasTexture(blur); bt.colorSpace = THREE.SRGBColorSpace;
  M.disc = new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 });
  M.flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, 0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  return M;
}
const paint = (color, rough = 0.32, metal = false) => reg(new THREE.MeshPhysicalMaterial({ color, roughness: metal ? 0.3 : rough, metalness: metal ? 0.85 : 0.05, clearcoat: metal ? 0 : 0.5, clearcoatRoughness: 0.12 }), null, 'ac-paint');

/** a pivot for a control surface along a hinge (a → b); geometry is re-expressed in the pivot's frame. sign: +1 = +angle is trailing edge down */
function hinged(geo, a, b, mat, sign = 1) {
  const axis = b.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), axis);
  const inv = q.clone().invert(), p = geo.attributes.position, t = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { t.set(p.getX(i), p.getY(i), p.getZ(i)).sub(a).applyQuaternion(inv); p.setXYZ(i, t.x, t.y, t.z); }
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  const pivot = new THREE.Object3D(); pivot.position.copy(a); pivot.quaternion.copy(q); pivot.add(new THREE.Mesh(geo, mat));
  const q0 = q.clone(), qx = new THREE.Quaternion(), X = V(1, 0, 0);
  pivot.userData.deflect = ang => { pivot.quaternion.copy(q0).multiply(qx.setFromAxisAngle(X, ang * sign)); };
  return pivot;
}

/** planform → defining sections of a right-hand lifting surface */
function planform(w) {
  const t = Math.tan((w.sweep || 0) * DEG), d = Math.tan((w.dihedral || 0) * DEG), secs = [];
  const at = (x, c, tw) => V(x, w.y0 + (x - w.x0) * d, w.z0 + (x - w.x0) * t);
  secs.push({ P: at(w.x0), c: w.c0, tw: w.twist ? w.twist[0] : 0 });
  if (w.kink) { const P = at(w.kink.x); P.z += (w.c0 - w.kink.c) * 0 ; secs.push({ P, c: w.kink.c, tw: w.twist ? (w.twist[0] + w.twist[1]) / 2 : 0 }); }
  const tip = at(w.span); secs.push({ P: tip, c: w.cTip, tw: w.twist ? w.twist[1] : 0 });
  if (w.winglet) { const k = w.winglet;
    secs.push({ P: tip.clone().add(V(k.blend || 0.25, k.blend ? k.blend * 1.1 : 0.3, (w.cTip - k.c) * 0.5 + 0.25)), c: w.cTip * 0.78, tw: 0 });
    secs.push({ P: tip.clone().add(V((k.blend || 0.25) + k.h * Math.sin((k.cant || 10) * DEG), k.h, (w.cTip - k.c) * 0.5 + k.h * Math.tan((k.sweep || 40) * DEG))), c: k.c, tw: 0 }); }
  return secs;
}
/** convert a spanwise x position to the surface's arc-length fraction */
function arcFrac(secs, x) {
  const L = [0]; for (let k = 1; k < secs.length; k++) L.push(L[k - 1] + secs[k].P.distanceTo(secs[k - 1].P));
  for (let k = 1; k < secs.length; k++) { const a = secs[k - 1].P.x, b = secs[k].P.x; if (x <= b + 1e-6 || k === secs.length - 1) { const t = Math.min(1, Math.max(0, (x - a) / ((b - a) || 1))); return (L[k - 1] + (L[k] - L[k - 1]) * t) / L[L.length - 1]; } }
  return 1;
}

export function buildAircraft(spec, { res = 1, lights = true, parked = false } = {}) {
  mats();
  const F = spec.fuse, L = F.L, root = new THREE.Group(), body = new THREE.Group();
  root.name = spec.id; root.add(body); body.position.set(0, 0, -spec.cg * L);
  const parts = { ailerons: [], elevators: [], rudders: [], flaps: [], spoilers: [], props: [], fans: [], legs: [], burners: [], canards: [] };
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; body.add(m); return m; };
  const Lv = spec.livery;

  /* fuselage with its livery */
  const { map, rmap } = paintLivery(spec, parked ? 0.5 : res);
  const skin = reg(new THREE.MeshPhysicalMaterial({ map, roughnessMap: rmap, roughness: Lv.metal ? 0.9 : 1, metalness: Lv.metal ? 0.85 : 0.05, clearcoat: Lv.metal ? 0 : 0.45, clearcoatRoughness: 0.1 }), null, 'ac-skin');
  add(fuselage(F), skin);
  const wingMat = paint(Lv.wing || '#dfe2e6', 0.38, Lv.metal), accent = paint(Lv.accent || Lv.base, 0.32), nacMat = paint(Lv.nacelle || Lv.base, 0.3), bellyMat = paint(Lv.belly || Lv.base, 0.4);

  /* lifting surfaces */
  const surface = (w, mat, kind) => {
    const secs = planform(w), surfaces = [];
    for (const [name, x0, x1, frac] of w.surfaces || []) surfaces.push({ name, from: arcFrac(secs, x0), to: arcFrac(secs, x1), frac });
    const s = liftingSurface({ sections: secs, tc: w.tc || 0.12, camber: w.camber || 0, surfaces });
    const fixedR = s.fixed.geometry();
    const sides = w.single ? [1] : [1, -1];
    for (const side of sides) {
      add(side > 0 ? fixedR : mirrorX(fixedR), mat);
      for (const mv of s.moving) {
        let g = mv.mb.geometry(), a = mv.hinge0.clone(), b = mv.hinge1.clone();
        if (side < 0) { g = mirrorX(g); a.x = -a.x; b.x = -b.x; }
        const pv = hinged(g, a, b, mat, side);
        pv.children[0].castShadow = true; body.add(pv);
        const list = mv.name === 'aileron' ? parts.ailerons : mv.name === 'flap' ? parts.flaps : mv.name === 'elevator' ? parts.elevators : mv.name === 'rudder' ? parts.rudders : parts.spoilers;
        list.push({ pivot: pv, side });
      }
    }
    return secs;
  };
  const wingSecs = surface(spec.wing, wingMat, 'wing');
  if (spec.htail) surface(spec.htail, spec.htail.mat === 'accent' ? accent : wingMat, 'htail');
  if (spec.canard) { const secs = surface(spec.canard, wingMat, 'canard'); void secs; }
  /* fin: single surface in the symmetry plane, painted with the tail artwork by planar projection */
  if (spec.vtail) {
    const v = spec.vtail, t = Math.tan(v.sweep * DEG), secs = [{ P: V(0, v.y0, v.z0), c: v.c0 }, { P: V(0, v.y0 + v.h, v.z0 + v.h * t), c: v.cTip }];
    if (v.dorsal) secs.unshift({ P: V(0, v.y0 - 0.05, v.z0 - v.dorsal), c: v.c0 + v.dorsal });
    const surfaces = v.rudder ? [{ name: 'rudder', from: v.dorsal ? 0.08 : 0.02, to: 0.96, frac: v.rudder }] : [];
    const s = liftingSurface({ sections: secs, tc: v.tc || 0.1, surfaces });
    const z0 = v.z0, zl = v.c0 + v.h * t, y0 = v.y0;
    const finMat = reg(new THREE.MeshPhysicalMaterial({ map: paintFin(spec), roughness: 0.3, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.1 }), sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
vMapUv = vec2((position.z - (${z0.toFixed(3)})) / ${zl.toFixed(3)}, (position.y - (${y0.toFixed(3)})) / ${v.h.toFixed(3)});`);
    }, 'ac-fin-' + spec.id);
    add(s.fixed.geometry(), finMat);
    for (const mv of s.moving) { const pv = hinged(mv.mb.geometry(), mv.hinge0, mv.hinge1, finMat, 1); body.add(pv); parts.rudders.push({ pivot: pv, side: 1 }); }
    if (v.twin) { /* twin fins are handled by vtail2 */ }
  }
  if (spec.vtail2) for (const sx of [-1, 1]) {   // twin canted fins (fighter style)
    const v = spec.vtail2, t = Math.tan(v.sweep * DEG), cant = v.cant * DEG;
    const secs = [{ P: V(sx * v.x0, v.y0, v.z0), c: v.c0 }, { P: V(sx * (v.x0 + v.h * Math.sin(cant)), v.y0 + v.h * Math.cos(cant), v.z0 + v.h * t), c: v.cTip }];
    const s = liftingSurface({ sections: secs, tc: 0.06, surfaces: [{ name: 'rudder', from: 0.05, to: 0.9, frac: 0.72 }] });
    add(s.fixed.geometry(), accent);
    for (const mv of s.moving) { const pv = hinged(mv.mb.geometry(), mv.hinge0, mv.hinge1, accent, 1); body.add(pv); parts.rudders.push({ pivot: pv, side: 1 }); }
  }

  /* engines */
  for (const e of spec.engines || []) for (const sx of e.x === 0 ? [0] : [1, -1]) {
    const x = e.x * (sx || 1), g = new THREE.Group(); g.position.set(x, e.y, e.z); body.add(g);
    if (e.type === 'fan') {
      const R = e.R, Ln = e.len;
      const outer = lathe([[0.9 * R, -0.005 * Ln], [0.97 * R, 0.04 * Ln], [R, 0.2 * Ln], [0.99 * R, 0.45 * Ln], [0.93 * R, 0.75 * Ln], [0.84 * R, Ln]], 40);
      const lip = lathe([[0.8 * R, 0.2 * Ln], [0.83 * R, 0.06 * Ln], [0.86 * R, 0.005 * Ln], [0.9 * R, -0.005 * Ln]], 40);
      const core = lathe([[0.84 * R, Ln], [0.66 * R, Ln], [0.6 * R, 1.08 * Ln], [0.5 * R, 1.22 * Ln], [0.42 * R, 1.3 * Ln]], 32);
      const plug = lathe([[0.4 * R, 1.3 * Ln], [0.3 * R, 1.36 * Ln], [0.02, 1.52 * Ln]], 24);
      for (const [geo, mat] of [[outer, nacMat], [lip, M.metal], [core, M.darkMetal], [plug, M.darkMetal]]) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; mat.side = THREE.DoubleSide; g.add(m); }
      const fanDisc = new THREE.Mesh(new THREE.CircleGeometry(0.8 * R, 40).rotateY(Math.PI), M.fan); fanDisc.position.z = 0.2 * Ln; g.add(fanDisc);
      const spin = new THREE.Mesh(lathe([[0.02, 0.05 * Ln], [0.14 * R, 0.1 * Ln], [0.26 * R, 0.2 * Ln]], 24), M.metal); g.add(spin);
      parts.fans.push(fanDisc);
      if (e.pylon) { const pg = new THREE.BoxGeometry(0.22 * R, e.pylon.h, Ln * 0.9); pg.translate(0, R + e.pylon.h / 2 - 0.1, Ln * 0.55); const pm = new THREE.Mesh(pg, wingMat); pm.castShadow = true; g.add(pm); }
      if (e.side) { const pg = new THREE.BoxGeometry(e.side, 0.25 * R, Ln * 0.6); pg.translate(-Math.sign(x) * e.side / 2, 0, Ln * 0.5); const pm = new THREE.Mesh(pg, nacMat); g.add(pm); }
    } else if (e.type === 'jet') {        // fighter engine: nozzle only (the rest is inside the fuselage)
      const R = e.R, noz = lathe([[R, 0], [R * 0.98, 0.5], [R * 0.86, 1.1]], 28), m = new THREE.Mesh(noz, M.darkMetal); M.darkMetal.side = THREE.DoubleSide; g.add(m);
      const petals = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R * 0.8, 0.02, 24, 1, true).rotateX(Math.PI / 2), M.black); petals.position.z = 1.0; g.add(petals);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(R * 0.75, e.flame || 5, 20, 1, true).rotateX(-Math.PI / 2), M.flame); fl.position.z = 1.1 + (e.flame || 5) / 2; g.add(fl); parts.burners.push(fl);
    } else if (e.type === 'prop' || e.type === 'turboprop') {
      if (e.nacelle) { const n = e.nacelle; const geo = lathe(n.profile, 28); const m = new THREE.Mesh(geo, nacMat); nacMat.side = THREE.DoubleSide; m.castShadow = true; g.add(m); }
      const spin = new THREE.Group(); spin.position.z = e.propZ || 0; g.add(spin);
      const sp = e.spinner || [0.18, 0.5]; spin.add(new THREE.Mesh(lathe([[0.001, -sp[1]], [sp[0] * 0.55, -sp[1] * 0.7], [sp[0] * 0.9, -sp[1] * 0.3], [sp[0], 0], [sp[0] * 0.95, 0.12]], 24), e.spinnerMat === 'accent' ? accent : M.metal));
      const blades = new MB(); const Rp = e.R, nb = e.blades;
      const bl = liftingSurface({ sections: [{ P: V(0, sp[0] * 0.6, -0.05), c: Rp * 0.14, tw: -48 }, { P: V(0, Rp * 0.55, -0.02), c: Rp * 0.16, tw: -28 }, { P: V(0, Rp, 0), c: Rp * 0.08, tw: -14 }], tc: 0.1, C: V(1, 0, 0), K: 6 });
      const bg = bl.fixed.geometry();
      const all = []; for (let i = 0; i < nb; i++) all.push(bg.clone().rotateZ(i / nb * Math.PI * 2 + (e.phase || 0)));
      void blades;
      const merged = mergeGeos(all), bm = new THREE.Mesh(merged, M.black); bm.castShadow = true; spin.add(bm);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(Rp, 48), M.disc.clone()); disc.position.z = -0.02; spin.add(disc);
      parts.props.push({ spin, blades: bm, disc, dir: e.dir || 1 });
    }
  }

  /* struts (high-wing light aircraft) */
  for (const s of spec.struts || []) for (const sx of [1, -1]) {
    const a = V(sx * s.a[0], s.a[1], s.a[2]), b = V(sx * s.b[0], s.b[1], s.b[2]), len = a.distanceTo(b);
    const geo = new THREE.CylinderGeometry(s.r, s.r, len, 10).scale(1, 1, 2.4); const m = new THREE.Mesh(geo, wingMat); m.castShadow = true;
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); body.add(m);
  }
  /* extra bodies: belly fairings, radial cowl faces, intakes, float pods */
  for (const x of spec.extras || []) {
    let m;
    if (x.type === 'ellipsoid') { m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16).scale(x.s[0], x.s[1], x.s[2]), x.mat === 'wing' ? wingMat : x.mat === 'belly' ? bellyMat : x.mat === 'dark' ? M.black : x.mat === 'metal' ? M.metal : accent); }
    else if (x.type === 'disc') { m = new THREE.Mesh(new THREE.CircleGeometry(x.r, 32).rotateY(Math.PI), x.mat === 'dark' ? M.black : M.darkMetal); }
    else if (x.type === 'box') { m = new THREE.Mesh(new THREE.BoxGeometry(x.s[0], x.s[1], x.s[2]), x.mat === 'dark' ? M.black : x.mat === 'wing' ? wingMat : accent); }
    else if (x.type === 'lathe') { m = new THREE.Mesh(lathe(x.profile, 28), x.mat === 'dark' ? M.black : x.mat === 'metal' ? M.metal : accent); }
    m.position.set(...x.p); if (x.rot) m.rotation.set(...x.rot); m.castShadow = true; m.receiveShadow = true; body.add(m);
    if (x.mirror) { const m2 = m.clone(); m2.position.x = -m2.position.x; if (x.rot) m2.rotation.set(x.rot[0], -x.rot[1], -x.rot[2]); body.add(m2); }
  }

  /* canopy glass and pilot */
  if (spec.canopy) {
    const c = spec.canopy, geo = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(c.w / 2, c.h, (c.z1 - c.z0) / 2);
    const glass = new THREE.Mesh(geo, M.glass); glass.position.set(0, c.y, (c.z0 + c.z1) / 2); glass.renderOrder = 2; body.add(glass);
    for (const pz of c.pilots || [(c.z0 + c.z1) / 2]) { const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M.pilot); head.position.set(0, c.y + 0.12, pz); body.add(head);
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.35, 4, 10), M.pilot); torso.position.set(0, c.y - 0.25, pz + 0.05); body.add(torso); }
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035 / Math.max(c.w / 2, 0.3), 6, 32, Math.PI).scale(c.w / 2, c.h, 1), M.black); frame.position.set(0, c.y, c.z0 + (c.z1 - c.z0) * (c.frameAt || 0.3)); body.add(frame);
  }
  /* windscreen for cabin aircraft: a glass panel following the fuselage top */
  if (spec.windscreen) {
    const w = spec.windscreen, geo = new THREE.SphereGeometry(1, 32, 12, -Math.PI / 2, Math.PI, 0, Math.PI / 2).scale(w.w / 2, w.h, w.d);
    const m = new THREE.Mesh(geo, M.glass); m.position.set(0, w.y, w.z); m.rotation.y = Math.PI; m.renderOrder = 2; body.add(m);
  }

  /* landing gear */
  const gearPoints = [];
  // tricycle gear: size the nose leg so the aircraft sits level (0.6° nose-up) on its wheels
  { const main = spec.gear.legs.find(l => !l.steer && !l.tail), nose = spec.gear.legs.find(l => l.steer && !l.tail);
    if (main && nose && !nose._fitted) { const gm = main.y - main.len - main.r, dz = main.z - nose.z; nose.len = Math.max(0.05, nose.y - nose.r - (gm + dz * Math.tan(0.6 * DEG))); nose._fitted = true; } }
  for (const leg of spec.gear.legs) for (const sx of leg.x === 0 ? [0] : [1, -1]) {
    const x = leg.x * (sx || 1), pivot = new THREE.Group(); pivot.position.set(x, leg.y, leg.z); body.add(pivot);
    const axleY = -leg.len, r = leg.r, w = leg.w, n = leg.n || 1;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(leg.sr || r * 0.16, leg.sr || r * 0.16, leg.len, 10).translate(0, -leg.len / 2, 0), M.strut); strut.castShadow = true; pivot.add(strut);
    const oleo = new THREE.Mesh(new THREE.CylinderGeometry((leg.sr || r * 0.16) * 1.45, (leg.sr || r * 0.16) * 1.45, leg.len * 0.45, 10).translate(0, -leg.len * 0.22, 0), M.gearBay); pivot.add(oleo);
    const { tyre, hub } = wheelGeometry(r, w);
    const wheelsAt = n === 1 ? [[0, 0]] : n === 2 ? [[-(w / 2 + 0.06), 0], [w / 2 + 0.06, 0]] : [[-(w / 2 + 0.06), -r * 1.15], [w / 2 + 0.06, -r * 1.15], [-(w / 2 + 0.06), r * 1.15], [w / 2 + 0.06, r * 1.15]];
    const wheels = [];
    if (n === 4) { const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, r * 2.6), M.strut); beam.position.y = axleY; pivot.add(beam); }
    if (n >= 2) { const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, w * 2 + 0.2, 8).rotateZ(Math.PI / 2), M.strut); axle.position.y = axleY; pivot.add(axle); }
    for (const [ox, oz] of wheelsAt) { const wg = new THREE.Group(); wg.position.set(ox, axleY, oz);
      const t = new THREE.Mesh(tyre, M.tyre), hb = new THREE.Mesh(hub, M.strut); t.castShadow = true; wg.add(t, hb); pivot.add(wg); wheels.push(wg); }
    if (leg.spat) { const sp = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12).scale(w * 0.9, r * 0.75, r * 1.7), accent); sp.position.set(0, axleY + r * 0.15, -r * 0.1); sp.castShadow = true; pivot.add(sp); }
    parts.legs.push({ pivot, retract: leg.retract || null, steer: !!leg.steer, wheels, r, side: sx, base: pivot.quaternion.clone(), tail: !!leg.tail });
    gearPoints.push({ x, y: leg.y + axleY - r, z: leg.z - spec.cg * L, steer: !!leg.steer, tail: !!leg.tail, r, main: !leg.steer && !leg.tail });
  }

  /* lights */
  if (lights) {
    const tipR = wingSecs[wingSecs.length - 1].P, tip = wingSecs.length > 3 && spec.wing.winglet ? wingSecs[wingSecs.length - 3].P : tipR;
    const pos = [], col = [], size = [], seq = [];
    const put = (p, c, s, q = -1) => { pos.push(p.x, p.y, p.z); col.push(...c); size.push(s); seq.push(q); };
    put(V(tip.x + 0.05, tip.y, tip.z + 0.3), [0.2, 4, 0.8], 0.25);            // green: right
    put(V(-tip.x - 0.05, tip.y, tip.z + 0.3), [4, 0.15, 0.1], 0.25);          // red: left
    put(V(tip.x + 0.05, tip.y, tip.z + 0.6), [6, 6, 6.5], 0.3, -3); put(V(-tip.x - 0.05, tip.y, tip.z + 0.6), [6, 6, 6.5], 0.3, -3);
    put(V(0, (spec.tailLightY ?? F.H * 0.1), L + 0.1), [3, 3, 3], 0.2);
    put(V(0, fuselageSection(F, 0.45).top + 0.08, L * 0.45), [5, 0.2, 0.1], 0.25, -2);
    put(V(0, fuselageSection(F, 0.55).bot - 0.08, L * 0.55), [5, 0.2, 0.1], 0.25, -2);
    const pts = makeLightPoints('aircraft-lights', { pos, col, size, seq }, { day: 0.55, maxPx: 22, minPx: 1.5, parent: body, fade: 8e-5 });
    parts.lights = pts;
  }
  root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; } });
  return { root, body, parts, gearPoints, spec, materials: { skin, wingMat, accent, nacMat } };
}

function mergeGeos(list) {
  const P = [], N = [], U = [], I = []; let off = 0;
  for (const g of list) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
    for (const k of g.index.array) I.push(k + off); off += p.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  g.computeBoundingSphere(); return g;
}

/** per-frame animation: control surfaces, props / fans, gear, burners */
export function animateAircraft(ac, s, dt) {
  const p = ac.parts;
  for (const a of p.ailerons) a.pivot.userData.deflect(-s.roll * 0.35 * a.side);
  for (const e of p.elevators) e.pivot.userData.deflect(-s.pitch * 0.4);
  for (const r of p.rudders) r.pivot.userData.deflect(s.yaw * 0.45);
  for (const f of p.flaps) f.pivot.userData.deflect(s.flaps * 0.6);
  for (const pr of p.props) {
    // a running engine turns the propeller fast even at idle (≈ 700 rpm): show the blur disc, not static blades
    const rpm = s.rpm ?? s.throttle, on = !!s.engineOn;
    pr.spin.rotation.z += dt * pr.dir * (on ? 70 + rpm * 150 : 0.6);
    const blur = on ? 1 : 0;
    pr.disc.material.opacity = blur * (s.cockpit ? 0.22 : 0.6 + 0.4 * rpm); pr.blades.visible = !on;
  }
  for (const f of p.fans) f.rotation.z += dt * (6 + (s.rpm ?? s.throttle) * 60);
  for (const b of p.burners) { const on = Math.max(0, (s.throttle - 0.92) / 0.08); b.material.opacity = on * (0.75 + 0.25 * Math.random()); b.scale.set(1, 1, 0.6 + 0.5 * on); }
  // gear: 0 = down, 1 = up
  for (const l of p.legs) {
    if (!l.retract) continue;
    const t = s.gearT, ang = t * Math.PI / 2 * 0.98;
    const q = new THREE.Quaternion();
    if (l.retract === 'in') q.setFromAxisAngle(V(0, 0, 1), -ang * (l.side || 1));
    else if (l.retract === 'fwd') q.setFromAxisAngle(V(1, 0, 0), -ang);
    else q.setFromAxisAngle(V(1, 0, 0), ang);
    l.pivot.quaternion.copy(l.base).multiply(q); l.pivot.visible = t < 0.995;
  }
  for (const l of p.legs) if (l.steer) l.pivot.rotation.y = s.steer * 0.5 * (1 - s.gearT);
  for (const l of p.legs) for (const w of l.wheels) w.rotation.x += dt * (s.groundSpeed || 0) / l.r;
}
export const _unused = [orientOutward];
