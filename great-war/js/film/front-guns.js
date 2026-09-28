// Guns of the front: field guns (French 75, British 18-pounder, German 77), heavy howitzers
// (British 6-inch 26 cwt, German 21 cm Mörser), machine guns (Vickers on its tripod, Maxim MG 08
// on its sled) and their emplacements, shell piles and posts. All face +Z (muzzle toward +Z).
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { lathe, cached } from "./figures.js";
import { M, textTexture } from "./props.js";
import { FX } from "./fx.js";
import { rng, clamp, lerp, DEG } from "./util.js";
import { FM, mergeGeos, xf, instances, sandbagGeo, signTexture } from "./front-kit.js";
import { ammoKit, bombBoxKit, phoneKit, signalLampKit, stretcherKit, kitInstances, kitObject, signBoard } from "./front-props.js";

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);
const T = (g, x = 0, y = 0, z = 0) => { g.translate(x, y, z); return g; };
const RX = (g, a) => { g.rotateX(a); return g; };
const RY = (g, a) => { g.rotateY(a); return g; };
const RZ = (g, a) => { g.rotateZ(a); return g; };
// along +Z tube from z0 to z1 with radii r0 -> r1
const tubeZ = (r0, r1, z0, z1, n = 14, y = 0, x = 0) => T(RX(Cy(r1, r0, z1 - z0, n), Math.PI / 2), x, y, (z0 + z1) / 2);

// Paint schemes per army
export const GUN_PAINT = {
  french: 0x7a8690, british: 0x6c6e5a, german: 0x6a6e64, russian: 0x6a705a, ottoman: 0x7a745e, austrian: 0x747a76, italian: 0x747664, american: 0x6a6c56,
};
const gunMat = (c) => M("fg-gun" + c, { color: c, roughness: 0.55, metalness: 0.45, hatch: 1.1, paint: 0.25, lineW: 1.1 });
const woodM = () => M("fg-wood", { color: 0x5a4430, roughness: 0.8, hatch: 1.2, lineW: 1.0 });
const ironM = () => M("fg-iron", { color: 0x2c2c2a, roughness: 0.5, metalness: 0.55, lineW: 1.0 });
const brassM = () => M("fg-brass", { color: 0x9a7a3a, roughness: 0.35, metalness: 0.75 });

// ------------------------------------------------------------------ artillery wheel
// Wooden spoked wheel with steel tyre, diameter D, in the YZ plane (axle along X), centred at origin.
export function wheelGeos(D = 1.36, spokes = 12, plates = false) {
  return cached(`fg-wheel${D}-${spokes}-${plates}`, () => {
    const R = D / 2, wood = [], iron = [];
    // felloe as segments, tyre as a thin torus
    const fel = new THREE.TorusGeometry(R - 0.045, 0.04, 6, 36); fel.scale(1, 1, 1.6); RY(fel, Math.PI / 2); wood.push(fel);
    const tyre = new THREE.TorusGeometry(R - 0.004, 0.018, 4, 40); tyre.scale(1, 1, 3.2); RY(tyre, Math.PI / 2); iron.push(tyre);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const sp = Cy(0.018, 0.027, R - 0.13, 5); T(sp, 0, (R - 0.13) / 2 + 0.09, 0); RX(sp, a); wood.push(sp);
    }
    const nave = RZ(Cy(0.1, 0.11, 0.26, 14), Math.PI / 2); wood.push(nave);
    const cap = RZ(Cy(0.06, 0.075, 0.34, 10), Math.PI / 2); iron.push(cap);
    if (plates) {
      // wheel shoes / Radgürtel: jointed flat plates round the tyre
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const p = B(0.34, 0.03, 0.34); T(p, 0, R + 0.02, 0); RX(p, a); iron.push(p); }
    }
    return { wood: mergeGeos(wood), iron: mergeGeos(iron) };
  });
}

// ------------------------------------------------------------------ field guns
// kind: "75" (French 75 mm mle 1897), "18pdr" (British QF 18-pounder), "77" (German 7.7 cm FK 96 n.A.)
function fieldGunParts(kind) {
  return cached("fg-field:" + kind, () => {
    const body = [], wood = [], iron = [], barrel = [];
    const D = kind === "18pdr" ? 1.42 : 1.36, R = D / 2;
    const ax = R, trY = R + 0.36;                  // axle height, trunnion height
    // axle tree and axle arms
    body.push(T(RZ(Cy(0.05, 0.05, 1.5, 10), Math.PI / 2), 0, ax, 0));
    body.push(T(B(0.56, 0.2, 0.26), 0, ax + 0.08, 0.02));
    // trail: box trail (75) or pole trail
    if (kind === "75") {
      const tr = B(0.3, 0.24, 2.8); T(tr, 0, 0, -1.4); RX(tr, -0.21); T(tr, 0, ax + 0.1, -0.1); body.push(tr);
      const sp = B(0.62, 0.38, 0.05); RX(sp, 0.35); T(sp, 0, 0.16, -2.72); body.push(sp);
    } else {
      const tr = B(0.2, 0.2, 2.9); T(tr, 0, 0, -1.45); RX(tr, -0.2); T(tr, 0, ax + 0.06, -0.1); body.push(tr);
      const sp = B(0.5, 0.34, 0.04); RX(sp, 0.35); T(sp, 0, 0.14, -2.86); body.push(sp);
      iron.push(T(RZ(new THREE.TorusGeometry(0.07, 0.015, 4, 10), 0), 0, 0.34, -2.76));
    }
    // cradle trunnion supports (cheeks)
    for (const sx of [-0.17, 0.17]) { const c = B(0.04, 0.36, 0.6); T(c, sx, trY - 0.18, 0.05); body.push(c); }
    // shield: main plate, lower apron, sight window
    if (kind === "75") {
      const sh = new THREE.Shape(); sh.moveTo(-0.72, 0); sh.lineTo(0.72, 0); sh.lineTo(0.72, 0.82); sh.lineTo(0.28, 0.96); sh.lineTo(-0.28, 0.96); sh.lineTo(-0.72, 0.82); sh.closePath();
      const hole = new THREE.Path(); hole.moveTo(-0.16, 0.28); hole.lineTo(0.16, 0.28); hole.lineTo(0.16, 0.58); hole.lineTo(-0.16, 0.58); hole.closePath(); sh.holes.push(hole);
      const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); T(sg, 0, 0.62, 0); RX(sg, -0.14); T(sg, 0, 0, 0.28); body.push(sg);
      const ap = B(0.98, 0.42, 0.012); RX(ap, 0.2); T(ap, 0, 0.36, 0.26); body.push(ap);
    } else if (kind === "18pdr") {
      const sh = new THREE.Shape(); sh.moveTo(-0.66, 0); sh.lineTo(0.66, 0); sh.lineTo(0.66, 0.9); sh.lineTo(0.55, 1.0); sh.lineTo(-0.55, 1.0); sh.lineTo(-0.66, 0.9); sh.closePath();
      const hole = new THREE.Path(); hole.moveTo(-0.2, 0.3); hole.lineTo(0.2, 0.3); hole.lineTo(0.2, 0.62); hole.lineTo(-0.2, 0.62); hole.closePath(); sh.holes.push(hole);
      const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); T(sg, 0, 0.6, 0); RX(sg, -0.08); T(sg, 0, 0, 0.3); body.push(sg);
      const ap = B(0.9, 0.36, 0.012); T(ap, 0, 0.4, 0.3); body.push(ap);
    } else {
      // 77: vertical lower plate with an upper plate sloping back
      const lo = B(1.3, 0.62, 0.012); T(lo, 0, 0.92, 0.3); body.push(lo);
      const up = new THREE.Shape(); up.moveTo(-0.65, 0); up.lineTo(0.65, 0); up.lineTo(0.5, 0.42); up.lineTo(0.12, 0.42); up.lineTo(0.12, 0.3); up.lineTo(-0.12, 0.3); up.lineTo(-0.12, 0.42); up.lineTo(-0.5, 0.42); up.closePath();
      const ug = new THREE.ExtrudeGeometry(up, { depth: 0.012, bevelEnabled: false }); RX(ug, -0.5); T(ug, 0, 1.23, 0.3); body.push(ug);
      const ap = B(0.8, 0.34, 0.012); T(ap, 0, 0.42, 0.28); body.push(ap);
    }
    // shield rivets and stiffeners
    for (let i = -3; i <= 3; i++) iron.push(T(B(0.03, 0.03, 0.02), i * 0.2, 0.66, 0.29));
    // elevating handwheel and sight on the left (+X)
    iron.push(T(RZ(new THREE.TorusGeometry(0.11, 0.012, 4, 14), Math.PI / 2), 0.26, trY - 0.2, -0.45));
    iron.push(T(B(0.05, 0.16, 0.05), 0.2, trY + 0.14, -0.12));
    iron.push(T(RX(Cy(0.02, 0.02, 0.22, 8), Math.PI / 2), 0.2, trY + 0.24, -0.12));
    // barrel group (in the barrel's own frame: trunnion at the origin, bore along +Z)
    if (kind === "75") {
      barrel.push(tubeZ(0.115, 0.115, -0.95, 1.15, 16, -0.14));                  // long recuperator cradle below
      barrel.push(tubeZ(0.12, 0.12, -0.95, -0.85, 16, -0.14));
      barrel.push(tubeZ(0.085, 0.075, -0.2, 1.1, 14));                           // tube
      barrel.push(tubeZ(0.065, 0.055, 1.1, 1.9, 14));                            // chase to the muzzle
      barrel.push(tubeZ(0.068, 0.068, 1.84, 1.92, 14));
      barrel.push(tubeZ(0.11, 0.11, -0.72, -0.2, 16));                           // breech ring
      barrel.push(tubeZ(0.1, 0.1, -0.8, -0.72, 16));                             // eccentric screw breech
      barrel.push(T(B(0.035, 0.12, 0.05), 0.1, -0.02, -0.76));                  // breech lever
    } else if (kind === "18pdr") {
      barrel.push(tubeZ(0.08, 0.075, -0.15, 1.0, 14));
      barrel.push(tubeZ(0.063, 0.056, 1.0, 1.72, 14));
      barrel.push(tubeZ(0.066, 0.066, 1.66, 1.74, 14));
      barrel.push(tubeZ(0.1, 0.1, -0.72, -0.15, 16));
      barrel.push(tubeZ(0.082, 0.082, -0.76, 1.35, 14, 0.175));                 // recuperator case above
      barrel.push(tubeZ(0.09, 0.09, -0.76, -0.62, 14, 0.175));
      barrel.push(T(B(0.12, 0.12, 1.6), 0, -0.1, 0.1));                          // cradle below
    } else {
      barrel.push(tubeZ(0.075, 0.07, -0.1, 0.95, 14));
      barrel.push(tubeZ(0.058, 0.052, 0.95, 1.5, 14));
      barrel.push(tubeZ(0.061, 0.061, 1.45, 1.52, 14));
      barrel.push(tubeZ(0.1, 0.1, -0.62, -0.1, 16));
      barrel.push(tubeZ(0.07, 0.07, -0.55, 0.8, 14, -0.15));                    // recoil cylinder below
      barrel.push(T(B(0.03, 0.12, 0.06), 0.1, 0.02, -0.6));
    }
    return {
      body: mergeGeos(body), iron: mergeGeos(iron), barrel: mergeGeos(barrel),
      D, R, ax, trY, muzzle: kind === "75" ? 1.95 : kind === "18pdr" ? 1.76 : 1.54, track: kind === "18pdr" ? 0.8 : 0.77,
    };
  });
}

// ------------------------------------------------------------------ heavy howitzers
// kind: "6inch" (British BL 6-inch 26 cwt) | "21cm" (German 21 cm Mörser 10, wheel plates) | "9.2"
function howitzerParts(kind) {
  return cached("fg-how:" + kind, () => {
    const body = [], iron = [], barrel = [];
    const big = kind === "21cm";
    const D = big ? 1.5 : 1.42, R = D / 2, ax = R, trY = R + (big ? 0.55 : 0.45);
    body.push(T(RZ(Cy(0.07, 0.07, 1.7, 10), Math.PI / 2), 0, ax, 0));
    // heavy split box trail (two girders, open between for the breech to recoil at high angle), transom and spade
    for (const sx of [-0.24, 0.24]) { const tr = B(0.13, 0.36, 3.6); T(tr, sx, 0, -1.8); RX(tr, -0.19); T(tr, 0, ax + 0.1, 0.05); body.push(tr); }
    { const tb = B(0.62, 0.14, 0.3); T(tb, 0, 0, -3.1); RX(tb, -0.19); T(tb, 0, ax + 0.1, 0.05); body.push(tb); }
    for (const sx of [-0.3, 0.3]) { const ch = B(0.06, 0.62, 1.2); T(ch, sx, trY - 0.28, -0.05); body.push(ch); }
    const sp = B(0.9, 0.46, 0.06); RX(sp, 0.35); T(sp, 0, 0.2, -3.45); body.push(sp);
    if (big) { const sh = B(1.5, 0.9, 0.014); RX(sh, -0.12); T(sh, 0, trY - 0.05, 0.52); body.push(sh); }
    iron.push(T(RZ(new THREE.TorusGeometry(0.16, 0.016, 4, 14), Math.PI / 2), 0.38, trY - 0.15, -0.5));
    iron.push(T(RZ(new THREE.TorusGeometry(0.16, 0.016, 4, 14), Math.PI / 2), -0.38, trY - 0.15, -0.3));
    // short fat barrel on a cradle with recoil cylinders
    const rb = big ? 0.23 : 0.19, rm = big ? 0.17 : 0.13, L = big ? 2.4 : 2.2;
    barrel.push(tubeZ(rb, rb * 0.92, -0.55, 0.45, 18));
    barrel.push(tubeZ(rb * 0.92, rm, 0.45, L - 0.6, 18));
    barrel.push(tubeZ(rm + 0.02, rm + 0.02, L - 0.72, L - 0.6, 18));
    barrel.push(tubeZ(rb + 0.03, rb + 0.03, -0.72, -0.5, 18));                   // breech ring
    barrel.push(tubeZ(rb * 0.8, rb * 0.8, -0.8, -0.72, 16));                     // breech screw
    for (const sx of [-0.14, 0.14]) barrel.push(tubeZ(0.075, 0.075, -0.5, 1.3, 12, -rb - 0.06, sx));   // recoil cylinders
    barrel.push(T(B(0.46, 0.14, 1.9), 0, -rb - 0.02, 0.35));                     // cradle
    for (const sx of [-0.28, 0.28]) barrel.push(T(RZ(Cy(0.07, 0.07, 0.12, 12), Math.PI / 2), sx, 0, 0));   // trunnions
    return { body: mergeGeos(body), iron: mergeGeos(iron), barrel: mergeGeos(barrel), D, R, ax, trY, muzzle: L - 0.6, track: 0.88, plates: big };
  });
}

// ------------------------------------------------------------------ muzzle flash and smoke
function flashRig(g, muzzleLocal, parentForFlash, o) {
  const flash = new THREE.Group();
  const hot = o.hot ?? 1;
  const core = new THREE.Mesh(cached("fg-flashcore", () => new THREE.SphereGeometry(0.16, 12, 8)), glowMaterial(0xfff4d0, 7 * hot));
  const cone = new THREE.Mesh(cached("fg-flashcone", () => { const c = new THREE.ConeGeometry(0.3, 1.2, 10, 1, true); c.rotateX(Math.PI / 2); c.translate(0, 0, 0.6); return c; }), glowMaterial(0xffb050, 3.2 * hot, { side: THREE.DoubleSide, transparent: true, opacity: 0.85, additive: true, depthWrite: false }));
  const star = new THREE.Mesh(cached("fg-flashstar", () => {
    const parts = [];
    for (let i = 0; i < 7; i++) { const s = new THREE.ConeGeometry(0.06, 0.9 + (i % 2) * 0.5, 4); s.translate(0, (0.9 + (i % 2) * 0.5) / 2, 0); s.rotateZ((i / 7) * Math.PI * 2 + 0.2); parts.push(s); }
    return mergeGeos(parts);
  }), glowMaterial(0xffd890, 4 * hot, { transparent: true, additive: true, depthWrite: false }));
  for (const m of [core, cone, star]) { m.layers.set(1); flash.add(m); }
  flash.position.copy(muzzleLocal);
  flash.visible = false;
  parentForFlash.add(flash);
  const light = new THREE.PointLight(0xffa050, 0, o.range ?? 40, 1.4);
  g.add(light);
  return { flash, light };
}

// Shared factory for anything that fires: returns { update } handling flash, light, recoil, smoke, camera pops.
function firing(g, barrelGroup, muzzleLocal, p, o = {}) {
  const shots = (p.fire || []).slice().sort((a, b) => a - b);
  const { flash, light } = flashRig(g, muzzleLocal, barrelGroup, o);
  const dur = o.flashDur ?? 1;
  const recoil = o.recoil ?? 0.25;
  // one smoke puff system per shot (world-independent: child of the gun)
  const smokes = [];
  if (p.smoke !== false) for (const s of shots) {
    const sm = FX.smoke({ n: 26, life: o.smokeLife ?? 5, rise: 0.8, spread: 1.2, size0: 200, size1: 1300, wind: 0.5, color0: 0x6a655c, color1: 0xa8a49a, opacity: 0.6, loop: false, period: 0.35, t0: s + 0.02, at: [0, 0, 0] });
    sm.object.position.copy(muzzleLocal).applyEuler(new THREE.Euler(barrelGroup.rotation.x, 0, 0));
    sm.object.position.add(barrelGroup.position);
    sm.object.position.z += 0.4;
    g.add(sm.object);
    smokes.push(sm);
  }
  const muzzleWorld = new THREE.Vector3();
  let registered = false;
  return {
    update(t, ctx) {
      let k = 0;
      for (const s of shots) { const u = t - s; if (u >= 0 && u < 0.6) k = Math.max(k, Math.exp(-u * 9 / dur)); }
      flash.visible = k > 0.1;
      flash.scale.setScalar((0.35 + k * 0.9) * (o.flashScale ?? 1.6));
      flash.rotation.z = t * 13;
      barrelGroup.position.z = (o.baseZ ?? 0) - recoil * (k > 0 ? Math.min(1, k * 1.6) : 0);
      muzzleWorld.copy(muzzleLocal); barrelGroup.localToWorld(muzzleWorld); g.worldToLocal(muzzleWorld);
      light.position.copy(muzzleWorld);
      light.intensity = k * (o.lightPower ?? 90);
      for (const sm of smokes) sm.update(t, ctx);
      if (ctx && !registered) { registered = true; for (const s of shots) { ctx.flashes.push({ t: s, d: 0.5, a: o.pop ?? 0.25 }); ctx.impulses.push({ t: s, d: 0.6, a: o.shake ?? 0.6 }); } }
    },
  };
}

// ------------------------------------------------------------------ public builders
// Field gun object: { object, focus, update }. p: kind, army, color, elev, traverse, fire, smoke, camo, pit
export function fieldGun(p) {
  const kind = { "75": "75", french: "75", "18pdr": "18pdr", "18": "18pdr", british: "18pdr", "77": "77", german: "77" }[p.kind || p.army] || "75";
  const parts = fieldGunParts(kind);
  const army = p.army || (kind === "75" ? "french" : kind === "18pdr" ? "british" : "german");
  const g = new THREE.Group();
  const paint = gunMat(p.color ?? GUN_PAINT[army] ?? 0x5c5e54);
  const add = (geo, m, pos = [0, 0, 0]) => { const me = new THREE.Mesh(geo, m); me.position.set(...pos); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  add(parts.body, paint); add(parts.iron, ironM());
  const wheel = wheelGeos(parts.D, 12, false);
  for (const sx of [-parts.track, parts.track]) { add(wheel.wood, woodM(), [sx, parts.ax, 0]); add(wheel.iron, ironM(), [sx, parts.ax, 0]); }
  const barrel = new THREE.Group();
  barrel.position.set(0, parts.trY, 0.05);
  barrel.rotation.x = -(p.elev ?? 8) * DEG;
  const bm = new THREE.Mesh(parts.barrel, paint); bm.castShadow = bm.receiveShadow = true;
  barrel.add(bm);
  g.add(barrel);
  if (p.camo) camoPatches(g, parts, army);
  const fire = firing(g, barrel, new THREE.Vector3(0, 0, parts.muzzle + 0.05), p, { baseZ: 0.05, recoil: 0.32 });
  return { object: g, focus: [0, parts.trY, 0.4], update: fire.update, barrel };
}
function camoPatches(g, parts, army) {
  // 1916-18 disruptive paint: a few flat patches on the shield (French / British style)
  const cols = [0x6a5a3a, 0x4a5638, 0x8a7a54];
  const r = rng(5);
  for (let i = 0; i < 7; i++) {
    const w = 0.2 + r() * 0.35, h = 0.12 + r() * 0.25;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M("fg-camo" + i % 3, { color: cols[i % 3], roughness: 0.8 }));
    m.position.set((r() - 0.5) * 1.1, 0.75 + r() * 0.65, 0.31);
    m.rotation.set(-0.12, 0, (r() - 0.5) * 1.2);
    g.add(m);
  }
}
export function howitzer(p) {
  const kind = p.kind === "21cm" || p.kind === "mortar" || p.army === "german" && p.kind !== "6inch" ? "21cm" : "6inch";
  const parts = howitzerParts(kind);
  const army = p.army || (kind === "21cm" ? "german" : "british");
  const g = new THREE.Group();
  const paint = gunMat(p.color ?? GUN_PAINT[army] ?? 0x5c5e54);
  const add = (geo, m, pos = [0, 0, 0]) => { const me = new THREE.Mesh(geo, m); me.position.set(...pos); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  add(parts.body, paint); add(parts.iron, ironM());
  const wheel = wheelGeos(parts.D, 14, parts.plates);
  for (const sx of [-parts.track, parts.track]) { add(wheel.wood, woodM(), [sx, parts.ax, 0]); add(wheel.iron, ironM(), [sx, parts.ax, 0]); }
  const barrel = new THREE.Group();
  barrel.position.set(0, parts.trY, 0.1);
  barrel.rotation.x = -(p.elev ?? 38) * DEG;
  const bm = new THREE.Mesh(parts.barrel, paint); bm.castShadow = bm.receiveShadow = true;
  barrel.add(bm);
  g.add(barrel);
  if (p.platform !== false) {
    // timber platform under wheels and trail
    const pl = [];
    for (let i = 0; i < 9; i++) { const b = B(3.0, 0.1, 0.24); T(b, 0, 0.05, 0.9 - i * 0.26); pl.push(b); }
    for (const sx of [-1.2, 0, 1.2]) pl.push(T(B(0.2, 0.08, 2.5), sx, 0.0, -0.2));
    const pm = new THREE.Mesh(mergeGeos(pl), FM.plank(0x7a6448)); pm.receiveShadow = true; pm.castShadow = true;
    g.add(pm);
    g.children.forEach((c) => { if (c !== pm) c.position.y += 0.1; });
  }
  const fire = firing(g, barrel, new THREE.Vector3(0, 0, parts.muzzle + 0.05), p, { baseZ: 0.1, recoil: 0.45, lightPower: 160, pop: 0.35, shake: 1.0, flashScale: 2.4, range: 60, smokeLife: 7 });
  return { object: g, focus: [0, parts.trY + 0.3, 0.6], update: fire.update, barrel };
}

// ------------------------------------------------------------------ machine guns
// Vickers .303 on the Mk IV tripod (fluted water jacket), or Maxim MG 08 on its sled.
function mgParts(kind) {
  return cached("fg-mg:" + kind, () => {
    const gun = [], mount = [], brass = [], canvas = [];
    const maxim = kind === "maxim";
    // water jacket: fluted for the Vickers, smooth for the Maxim
    const jr = maxim ? 0.066 : 0.056, jl = maxim ? 0.7 : 0.62;
    const jacket = RX(new THREE.CylinderGeometry(jr, jr, jl, maxim ? 16 : 24, 1), Math.PI / 2);
    if (!maxim) { const pp = jacket.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i); const a = Math.atan2(y, x); const k = 1 + 0.12 * Math.max(0, Math.cos(a * 12)); pp.setX(i, x * k); pp.setY(i, y * k); } jacket.computeVertexNormals(); }
    gun.push(T(jacket, 0, 0, jl / 2 + 0.12));
    gun.push(tubeZ(0.02, 0.014, jl + 0.12, jl + 0.26, 10));                            // muzzle / booster
    gun.push(tubeZ(jr + 0.008, jr + 0.008, 0.1, 0.14, 16));
    gun.push(T(B(0.13, 0.15, 0.36), 0, -0.01, -0.07));                                 // receiver
    gun.push(T(B(0.08, 0.05, 0.12), 0.1, 0.02, 0.02));                                 // feed block
    for (const sx of [-0.05, 0.05]) gun.push(T(B(0.025, 0.1, 0.03), sx, -0.02, -0.29)); // spade grips
    gun.push(T(B(0.04, 0.05, 0.05), 0, 0.09, -0.12));                                   // rear sight
    // belt of brass rounds hanging from the feed on the right (+X), in a canvas belt
    for (let i = 0; i < 16; i++) {
      const y = 0.0 - i * 0.03, x = 0.16 + i * 0.012;
      brass.push(T(RX(Cy(0.006, 0.006, 0.075, 5), Math.PI / 2), x, y, 0.02));
    }
    canvas.push(T(B(0.02, 0.5, 0.09), 0.2, -0.22, 0.02));
    if (!maxim) {
      // Mk IV tripod: crosshead, two front legs splayed, a long rear leg
      mount.push(T(Cy(0.04, 0.05, 0.12, 10), 0, -0.14, 0));
      const leg = (dx, dz, L) => { const l = Cy(0.018, 0.022, L, 6); T(l, 0, -L / 2, 0); const d = new THREE.Vector3(dx, -0.55, dz).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); l.applyQuaternion(q); T(l, 0, -0.18, 0); return l; };
      mount.push(leg(0.45, 0.4, 0.62), leg(-0.45, 0.4, 0.62), leg(0, -0.75, 0.95));
      // condenser hose to a can
      const hose = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.04, -0.04, 0.4), new THREE.Vector3(0.18, -0.3, 0.45), new THREE.Vector3(0.36, -0.48, 0.3)]), 10, 0.012, 5);
      mount.push(hose);
      mount.push(T(B(0.17, 0.24, 0.12), 0.4, -0.52, 0.25));
    } else {
      // Schlitten 08: sled frame with folding legs
      for (const sx of [-0.24, 0.24]) mount.push(T(B(0.04, 0.04, 1.1), sx, -0.36, -0.1));
      mount.push(T(B(0.52, 0.04, 0.04), 0, -0.36, 0.42), T(B(0.52, 0.04, 0.04), 0, -0.36, -0.6));
      for (const [sx, sz] of [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.3], [0.2, -0.3]]) { const l = Cy(0.018, 0.018, 0.36, 6); T(l, sx, -0.2, sz); mount.push(l); }
      mount.push(T(Cy(0.05, 0.06, 0.14, 10), 0, -0.1, 0));
      mount.push(T(B(0.02, 0.4, 0.02), 0, -0.2, -0.45));
    }
    return { gun: mergeGeos(gun), mount: mergeGeos(mount), brass: mergeGeos(brass), canvas: mergeGeos(canvas), muzzle: jl + 0.28 };
  });
}
export function machineGun(p) {
  const kind = p.kind === "maxim" || (!p.kind && (p.army === "german" || p.army === "russian" || p.army === "ottoman")) ? "maxim" : "vickers";
  const parts = mgParts(kind);
  const g = new THREE.Group();
  const paint = M("fg-mg" + kind, { color: kind === "maxim" ? 0x5a5e58 : 0x56564c, roughness: 0.5, metalness: 0.45, lineW: 1.1 });
  const pivot = new THREE.Group();
  const h = kind === "maxim" ? 0.42 : 0.58;
  pivot.position.set(0, h, 0);
  const gunG = new THREE.Group();
  gunG.rotation.x = -(p.elev ?? 2) * DEG;
  gunG.rotation.y = (p.traverse ?? 0) * DEG;
  for (const [geo, m] of [[parts.gun, paint], [parts.brass, brassM()], [parts.canvas, FM.cloth(0x7a6e56)]]) { const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; gunG.add(me); }
  pivot.add(gunG);
  const mm = new THREE.Mesh(parts.mount, paint); mm.castShadow = mm.receiveShadow = true;
  pivot.add(mm);
  g.add(pivot);
  if (kind === "maxim" && p.shield) { const sh = new THREE.Mesh(B(0.5, 0.38, 0.01), paint); sh.position.set(0, h + 0.1, 0.42); g.add(sh); }
  const ammo = kitObject(ammoKit()); ammo.position.set(0.42, 0, 0.05); ammo.rotation.y = 0.3; g.add(ammo);
  // a rapid burst: flashes every 0.1 s while firing [t0, t1] spans
  const bursts = p.burst || [];
  const times = (p.fire || []).slice();
  for (const [a, b] of bursts) for (let t = a; t < b; t += 0.1) times.push(+t.toFixed(3));
  const fire = firing(g, gunG, new THREE.Vector3(0, 0, parts.muzzle), { ...p, fire: times, smoke: false }, { recoil: 0.015, lightPower: 18, pop: 0.04, shake: 0.08, flashScale: 0.4, range: 12, hot: 0.7, flashDur: 0.35 });
  return { object: g, focus: [0, h, 0.2], update: fire.update };
}

// Earth berm (thrown-up spoil) round an emplacement: an arc of a lathe profile, open at the back.
export function berm(R, arc, H = 0.8) {
  const geo = cached(`fg-berm${R}${arc}${H}`, () => {
    const prof = [[R - 0.05, -0.1], [R - 0.02, H * 0.85], [R + 0.25, H], [R + 0.9, H * 0.7], [R + 1.8, H * 0.2], [R + 2.5, -0.1]];
    const pts = prof.map(([x, y]) => new THREE.Vector2(x, y));
    const l = new THREE.LatheGeometry(pts, 36, -arc / 2, arc);
    const pp = l.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i), y = pp.getY(i); const n = Math.sin(x * 2.1 + z * 1.3) * 0.06 + Math.sin(x * 5.3 - z * 4.1) * 0.03; if (y > 0) pp.setY(i, y + n); }
    l.computeVertexNormals();
    return l;
  });
  const m = new THREE.Mesh(geo, M("fg-berm", { color: 0x7a6e5c, roughness: 0.95, pattern: "plaster", patScale: 1.2, hatch: 1.3, paint: 0.3, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
// Horseshoe of sandbags round a gun or machine gun, open at the back (-Z); loophole at the front.
export function bagRing(o = {}) {
  const r = rng(o.seed ?? 33);
  const R = o.r ?? 1.5, courses = o.courses ?? 4, arc = o.arc ?? 250 * DEG, gap = o.loophole ?? 0.5;
  const items = [];
  const cols = o.colors || [0x9a8c70, 0x867a60, 0xa49678, 0x76694f];
  for (let c = 0; c < courses; c++) {
    const header = c % 2 === 1;
    const step = (header ? 0.29 : 0.5) / R;
    for (let a = -arc / 2 + (c % 2) * step * 0.5; a <= arc / 2; a += step) {
      if (c === courses - 1 && Math.abs(a) < gap / R) continue;                 // loophole in the top course
      const x = Math.sin(a) * R, z = Math.cos(a) * R;
      const yaw = a + (header ? 0 : Math.PI / 2);
      items.push({ p: [x, (o.base ?? 0) + 0.07 + c * 0.125, z], r: [yaw + (r() - 0.5) * 0.12, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08], s: [1 + (r() - 0.5) * 0.1, 1, 1], c: new THREE.Color(cols[Math.floor(r() * cols.length)]).multiplyScalar(0.62 + r() * 0.3).getHex() });
    }
  }
  const g = new THREE.Group();
  for (let v = 0; v < 3; v++) { const im = instances(sandbagGeo(0, v), FM.bag(), items.filter((_, i) => i % 3 === v)); if (im) g.add(im); }
  return g;
}

// ------------------------------------------------------------------ ammunition
// Shell piles: kind "field" (fixed rounds in wicker/boxes, stacked), "heavy" (6-inch shells standing), "cases" (empty brass).
export function shellPile(p) {
  const kind = p.kind || "field";
  const r = rng(p.seed ?? 71);
  const g = new THREE.Group();
  if (kind === "heavy") {
    const shell = cached("fg-shell6", () => lathe([[0, 0], [0.076, 0], [0.078, 0.02], [0.076, 0.3], [0.07, 0.38], [0.045, 0.47], [0.018, 0.52], [0, 0.53]], 14));
    const band = cached("fg-shellband", () => T(Cy(0.08, 0.08, 0.03, 14), 0, 0.05, 0));
    const items = [];
    const n = p.n ?? 24, cols = p.cols ?? 6;
    for (let i = 0; i < n; i++) items.push({ p: [(i % cols) * 0.17 - (cols * 0.17) / 2, 0, Math.floor(i / cols) * 0.17 + (r() - 0.5) * 0.01], r: [r() * 6, 0, 0], s: 1 });
    const a = instances(shell, M("fg-shellbody", { color: 0x6a6448, roughness: 0.5, metalness: 0.4, lineW: 0.9 }), items);
    const b = instances(band, brassM(), items);
    g.add(a); g.add(b);
  } else if (kind === "cases") {
    const c = cached("fg-case", () => lathe([[0, 0], [0.045, 0], [0.047, 0.01], [0.044, 0.29], [0.04, 0.3], [0, 0.3]], 10));
    const items = [];
    for (let i = 0; i < (p.n ?? 60); i++) { const a = r() * 6.3, rr = Math.sqrt(r()) * (p.r ?? 0.9); const lying = r() < 0.8; items.push({ p: [Math.cos(a) * rr, lying ? 0.045 + Math.floor(r() * 3) * 0.07 : 0, Math.sin(a) * rr], r: [r() * 6.3, lying ? Math.PI / 2 : 0, 0], s: 1 }); }
    g.add(instances(c, brassM(), items));
  } else {
    // field-gun rounds: brass cartridge + shell, stacked in layers crosswise, some in wicker baskets
    const round = cached("fg-round", () => mergeGeos([lathe([[0, 0], [0.045, 0], [0.047, 0.01], [0.044, 0.29], [0.04, 0.3], [0, 0.3]], 10)]));
    const proj = cached("fg-proj", () => { const l = lathe([[0, 0.3], [0.039, 0.3], [0.039, 0.46], [0.03, 0.53], [0.012, 0.57], [0, 0.575]], 10); return l; });
    const items = [];
    const layers = p.layers ?? 4, perRow = p.perRow ?? 8;
    for (let L = 0; L < layers; L++) for (let i = 0; i < perRow - (L % 2); i++) items.push({ p: [(i - perRow / 2) * 0.095 + (L % 2) * 0.047, 0.047 + L * 0.085, 0], r: [0, Math.PI / 2, 0], s: 1 });
    g.add(instances(round, brassM(), items));
    g.add(instances(proj, M("fg-proj", { color: 0x5a5a48, roughness: 0.5, metalness: 0.4 }), items));
    // a few wicker transport baskets
    const basket = cached("fg-basket", () => T(Cy(0.07, 0.07, 0.62, 10), 0, 0.31, 0));
    const bi = [];
    for (let i = 0; i < (p.baskets ?? 5); i++) bi.push({ p: [0.9 + (i % 3) * 0.16, 0, -0.2 + Math.floor(i / 3) * 0.16], r: [0, 0, 0], s: 1 });
    g.add(instances(basket, M("fg-wicker", { color: 0x8a7650, roughness: 0.9, pattern: "planks", patScale: 12, hatch: 1.2 }), bi));
  }
  return g;
}
export function ammoStack(p) {
  const r = rng(p.seed ?? 5);
  const items = [], bombs = [];
  const n = p.n ?? 10;
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / 4), k = i % 4;
    (r() < (p.bombs ?? 0.3) ? bombs : items).push({ p: [(k % 2) * 0.48 - 0.24 + (r() - 0.5) * 0.03, layer * 0.21, Math.floor(k / 2) * 0.2 - 0.1], r: [(r() - 0.5) * 0.12 + (layer % 2) * Math.PI, 0, 0], s: 1 });
  }
  const g = new THREE.Group();
  g.add(kitInstances(ammoKit(), items));
  g.add(kitInstances(bombBoxKit(), bombs));
  return g;
}

// ------------------------------------------------------------------ posts
// Signal post: sandbagged niche with field telephones, cable drum, lamp on a tripod, flag and board.
export function signalPost(p) {
  const g = new THREE.Group();
  const ring = bagRing({ r: 1.6, courses: 5, arc: 200 * DEG, loophole: 0 }); ring.rotation.y = Math.PI; g.add(ring);
  const box = kitObject(ammoKit()); box.position.set(-0.3, 0, 0.3); g.add(box);
  const ph = kitObject(phoneKit()); ph.position.set(-0.3, 0.2, 0.3); g.add(ph);
  const ph2 = kitObject(phoneKit()); ph2.position.set(0.3, 0, 0.5); ph2.rotation.y = 0.6; g.add(ph2);
  const lamp = kitObject(signalLampKit()); lamp.position.set(0.7, 0, -0.4); lamp.rotation.y = 2.6; g.add(lamp);
  const drum = new THREE.Mesh(cached("fg-drum", () => mergeGeos([RZ(Cy(0.16, 0.16, 0.05, 16), Math.PI / 2).translate(-0.12, 0, 0), RZ(Cy(0.16, 0.16, 0.05, 16), Math.PI / 2).translate(0.12, 0, 0), RZ(Cy(0.1, 0.1, 0.24, 14), Math.PI / 2)])), FM.wood(0x4a3a2a));
  drum.position.set(0.1, 0.16, -0.8); g.add(drum);
  // cables snaking out and a pole line going to the rear
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.3, 0.25, 0.3), new THREE.Vector3(-0.8, 0.02, -0.2), new THREE.Vector3(-1.4, 0.02, -1.6), new THREE.Vector3(-1.2, 0.02, -4)]), 20, 0.008, 4), M("fr-cable", { color: 0x1a1816, roughness: 0.6, lineW: 0.5 }));
  g.add(cable);
  const sign = signBoard(p.text || (p.army === "german" ? "FERNSPRECHER" : p.army === "french" ? "TÉLÉPHONE" : "SIGNALS"), { w: 0.66 });
  sign.position.set(-1.2, 0, -1.4); sign.rotation.y = Math.PI * 0.8; g.add(sign);
  if (p.flag !== false) {
    const pole = new THREE.Mesh(Cy(0.02, 0.02, 2.4, 6), FM.wood(0x5a4632)); pole.position.set(1.3, 1.2, -0.9); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36, 6, 3), M("fg-sigflag", { color: 0x2a3a6a, roughness: 0.9, side: THREE.DoubleSide }));
    flag.position.set(1.56, 2.2, -0.9); g.add(flag);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), M("fg-sigflag2", { color: 0xd8d4c8, roughness: 0.9, side: THREE.DoubleSide }));
    band.position.set(1.56, 2.2, -0.899); g.add(band);
  }
  return g;
}
// Regimental aid post: sandbagged shelter with a Red Cross flag and lamp, stretchers, blankets, medical chest.
export function aidPost(p) {
  const g = new THREE.Group();
  const ring = bagRing({ r: 2.2, courses: 6, arc: 220 * DEG, loophole: 0, seed: 9 }); ring.rotation.y = Math.PI; g.add(ring);
  // corrugated-iron roof on posts over the back half
  const roofM = M("fr-corr", { color: 0xffffff, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide, hatch: 1.1, paint: 0.4, lineW: 0.55 });
  for (const [x, z] of [[-1.5, 0.2], [1.5, 0.2]]) { const post = new THREE.Mesh(B(0.14, 1.9, 0.14), FM.timber(0x6a5440)); post.position.set(x, 0.95, z); g.add(post); }
  const roof = new THREE.Mesh(B(3.6, 0.04, 2.6), FM.iron(0x6a6660)); roof.position.set(0, 1.95, -0.9); roof.rotation.x = 0.08; roof.castShadow = true; g.add(roof);
  // stretchers with blanketed shapes? No bodies: empty stretchers, folded blankets
  const st = kitInstances(stretcherKit(), [{ p: [1.2, 0, -1.2], r: [Math.PI / 2, 1.45, 0], s: 1 }, { p: [-1.1, 0, -1.4], r: [Math.PI / 2 + 0.1, 1.5, 0], s: 1 }]);
  g.add(st);
  const blankets = new THREE.Mesh(cached("fg-blankets", () => mergeGeos([T(B(0.6, 0.08, 0.4), 0, 0.04, 0), T(B(0.58, 0.08, 0.38), 0.02, 0.12, 0.01), T(B(0.6, 0.08, 0.4), -0.01, 0.2, 0)])), M("fr-blanket", { color: 0x6e6856, roughness: 1, side: THREE.DoubleSide, hatch: 1.3, lineW: 0.8 }));
  blankets.position.set(-0.4, 0, -1.8); g.add(blankets);
  const chest = new THREE.Mesh(B(0.5, 0.32, 0.34), FM.wood(0x6a5238)); chest.position.set(0.3, 0.16, -1.9); g.add(chest);
  const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), M("fg-redcross", { color: 0xffffff, map: redCross(), roughness: 0.9 })); cross.position.set(0.3, 0.2, -1.729); g.add(cross);
  // Red Cross flag on a pole
  const pole = new THREE.Mesh(Cy(0.022, 0.022, 3, 6), FM.wood(0x5a4632)); pole.position.set(-1.8, 1.5, 0.4); g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55, 8, 4), M("fg-rcflag", { color: 0xffffff, map: redCross(), roughness: 0.9, side: THREE.DoubleSide }));
  flag.position.set(-1.39, 2.7, 0.4); g.add(flag);
  // a hurricane lamp hung under the roof: lit at night
  const lamp = new THREE.Mesh(cached("fg-hlamp", () => lathe([[0, 0], [0.07, 0], [0.08, 0.05], [0.06, 0.16], [0.03, 0.2], [0, 0.21]], 10)), M("fg-lampglass", { color: 0xd8c8a0, roughness: 0.2 }));
  lamp.position.set(0, 1.6, -0.6); g.add(lamp);
  let light = null;
  if (p.lit ?? p.night) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glowMaterial(0xffb060, 10)); glow.position.set(0, 1.68, -0.6); glow.layers.set(1); g.add(glow);
    light = new THREE.PointLight(0xffa850, 3.5, 7, 1.6); light.position.set(0, 1.55, -0.6); g.add(light);
  }
  return { group: g, light };
}
function redCross() {
  return textTexture("fg-redcross", (c, w, h) => { c.fillStyle = "#e8e4da"; c.fillRect(0, 0, w, h); c.fillStyle = "#a01818"; c.fillRect(w * 0.4, h * 0.14, w * 0.2, h * 0.72); c.fillRect(w * 0.14, h * 0.4, w * 0.72, h * 0.2); }, 128, 128);
}

// Gun pit: sandbag horseshoe, camouflage net on poles, shells and boxes to hand.
export function gunPit(p = {}) {
  const g = new THREE.Group();
  const R = p.r ?? 3.4;
  g.add(berm(R, 230 * DEG, 0.95));
  const ring = bagRing({ r: R - 0.1, courses: p.courses ?? 5, arc: 230 * DEG, loophole: 0, seed: p.seed ?? 3, base: 0.05 });
  g.add(ring);
  const sp = shellPile({ kind: p.heavy ? "heavy" : "field", seed: 4 }); sp.position.set(-2.2, 0, -1.6); sp.rotation.y = 0.4; g.add(sp);
  const cs = shellPile({ kind: "cases", n: 40, seed: 6 }); cs.position.set(1.6, 0, -1.9); g.add(cs);
  const am = ammoStack({ n: 8, seed: 7 }); am.position.set(2.4, 0, -0.6); am.rotation.y = -0.5; g.add(am);
  if (p.net !== false) {
    // scrim net sagging on poles
    const W = (p.r ?? 3.4) * 2.4, D = (p.r ?? 3.4) * 2.2;
    const net = new THREE.PlaneGeometry(W, D, 16, 16); net.rotateX(-Math.PI / 2);
    const pp = net.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); const ex = Math.pow(Math.abs(2 * x / W), 3), ez = Math.pow(Math.abs(2 * z / D), 3); pp.setY(i, 2.3 - 1.3 * Math.max(ex, ez) - 0.25 * Math.cos((x / W) * Math.PI * 6) * Math.cos((z / D) * Math.PI * 5) + 0.08 * Math.sin(x * 3 + z * 2)); }
    net.computeVertexNormals();
    const nm = new THREE.Mesh(net, M("fg-net", { color: 0x5a5a40, roughness: 1, side: THREE.DoubleSide, pattern: "tiles", patScale: 6, hatch: 1.4, lineW: 0.6 }));
    nm.castShadow = true;
    g.add(nm);
    for (const [x, z] of [[-W / 4, -D / 4], [W / 4, -D / 4], [-W / 4, D / 4], [W / 4, D / 4]]) { const post = new THREE.Mesh(Cy(0.04, 0.05, 2.1, 6), FM.stake(0x5a4834)); post.position.set(x, 1.05, z); g.add(post); }
    // scraps of scrim tied into the net
    const rr = rng(9), bits = [];
    for (let i = 0; i < 60; i++) { const b = new THREE.PlaneGeometry(0.3 + rr() * 0.3, 0.12 + rr() * 0.2); b.rotateX(-Math.PI / 2 + (rr() - 0.5) * 0.6); b.rotateY(rr() * 6); const bx = (rr() - 0.5) * W * 0.9, bz = (rr() - 0.5) * D * 0.9; b.translate(bx, 2.32 - 1.3 * Math.max(Math.pow(Math.abs(2 * bx / W), 3), Math.pow(Math.abs(2 * bz / D), 3)) + 0.03, bz); bits.push(b); }
    g.add(new THREE.Mesh(mergeGeos(bits), M("fg-scrim", { color: 0x6a6448, roughness: 1, side: THREE.DoubleSide, hatch: 1.3, lineW: 0.6 })));
  }
  return g;
}
