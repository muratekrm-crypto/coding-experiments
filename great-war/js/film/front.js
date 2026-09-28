// The war front: trenches, no-man's-land and battlefields, field guns and sandbags.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached, ellipsoid, merge, tube } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh, place, textTexture } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import { lightRig, finish } from "./rig.js";
import { rng, clamp, lerp, ease, smoothstep, DEG, noise1, catmull } from "./util.js";

// ---------------------------------------------------------------- trench
const ARMY_BAGS = { british: 0x8a7a58, french: 0x8a8268, german: 0x7a7258, ottoman: 0x9a8a62, russian: 0x7a7258, italian: 0x8a8268, anzac: 0x9a8a62, austrian: 0x7a7258, american: 0x8a7a58 };
function zigzag(len = 80, step = 7, amp = 2.2) {
  const pts = [];
  for (let x = -len / 2, i = 0; x <= len / 2; x += step, i++) pts.push([x, (i % 2 ? amp : -amp) * 0.5]);
  return pts;
}
SETS.trench = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 3);
  const path = s.path || zigzag(90, 7, 2.2);
  const craters = [];
  for (let i = 0; i < (s.craters ?? 60); i++) { const x = (r() - 0.5) * 140, z = -6 - r() * 80; craters.push({ x, z, r: 1.5 + r() * 4, d: 0.8 + r() * 1.6 }); }
  for (let i = 0; i < 10; i++) craters.push({ x: (r() - 0.5) * 140, z: 8 + r() * 30, r: 1.5 + r() * 3, d: 0.6 + r() });
  const hf = heightFn("moor", { amp: 0.6, craters, trenches: [{ pts: path, w: 1.3, d: 2.2, parapet: 0.55 }] });
  const mud = s.snow ? 0xd8dce0 : s.season === "summer" ? 0x6e6248 : 0x5e5040;
  const near = terrain({ size: 70, seg: 280, height: hf, color: mud, pattern: "plaster", patScale: 0.8, hatch: 1.1 });
  group.add(near.mesh);
  const far = terrain({ size: 700, seg: 140, height: (x, z) => (Math.abs(x) < 34 && Math.abs(z) < 34 ? hf(x, z) - 0.6 : hf(x, z)), color: mud });
  far.mesh.position.y = -0.02;
  group.add(far.mesh);
  // revetments: planks and wattle on both trench walls; duckboards on the floor
  const plankM = M("revet", { color: 0x5a4632, roughness: 0.9, pattern: "planks", patScale: 3 });
  const plankG = cached("plank", () => box(1.0, 0.18, 0.06, 0.01));
  const duckG = cached("duck", () => box(0.6, 0.06, 1.1, 0.01));
  const planks = [], ducks = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const nx = Math.cos(ang), nz = -Math.sin(ang);
    for (let d = 0.5; d < len; d += 1.0) {
      const x = ax + ((bx - ax) * d) / len, z = az + ((bz - az) * d) / len;
      const floorY = hf(x, z);
      for (const side of [-1, 1]) for (let k = 0; k < 9; k++) planks.push([x + nx * side * 0.66, floorY + 0.15 + k * 0.2, z + nz * side * 0.66, ang + Math.PI / 2 + (r() - 0.5) * 0.06]);
      ducks.push([x, floorY + 0.05, z, ang]);
    }
  }
  const o3 = new THREE.Object3D();
  const pInst = new THREE.InstancedMesh(plankG, plankM, planks.length);
  planks.forEach(([x, y, z, a], i) => { o3.position.set(x, y, z); o3.rotation.set((r() - 0.5) * 0.08, a, (r() - 0.5) * 0.05); o3.scale.set(1, 1, 1); o3.updateMatrix(); pInst.setMatrixAt(i, o3.matrix); });
  pInst.castShadow = pInst.receiveShadow = true; group.add(pInst);
  const dInst = new THREE.InstancedMesh(duckG, M("duckboard", { color: 0x6a5238, pattern: "planks", patScale: 5 }), ducks.length);
  ducks.forEach(([x, y, z, a], i) => { o3.position.set(x, y, z); o3.rotation.set(0, a, 0); o3.updateMatrix(); dInst.setMatrixAt(i, o3.matrix); });
  dInst.receiveShadow = true; group.add(dInst);
  // sandbag parapets along the front lip
  const bagG = cached("sandbag", () => box(0.52, 0.16, 0.3, 0.07));
  const bagM = M("sandbag" + (ARMY_BAGS[s.army] ?? 0x8a7a58), { color: ARMY_BAGS[s.army] ?? 0x8a7a58, roughness: 1, hatch: 1.3 });
  const bags = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const nx = Math.cos(ang), nz = -Math.sin(ang);
    for (let d = 0.2; d < len; d += 0.48) for (const side of [-1]) for (let k = 0; k < 3; k++) {
      const x = ax + ((bx - ax) * d) / len + nx * side * 1.0, z = az + ((bz - az) * d) / len + nz * side * 1.0;
      bags.push([x, hf(x, z) + 0.05 + k * 0.15, z, ang + Math.PI / 2]);
    }
  }
  const bInst = new THREE.InstancedMesh(bagG, bagM, bags.length);
  bags.forEach(([x, y, z, a], i) => { o3.position.set(x + (r() - 0.5) * 0.05, y, z); o3.rotation.set((r() - 0.5) * 0.1, a + (r() - 0.5) * 0.2, (r() - 0.5) * 0.1); o3.updateMatrix(); bInst.setMatrixAt(i, o3.matrix); });
  bInst.castShadow = bInst.receiveShadow = true; group.add(bInst);
  // wire belts in no-man's-land, stumps and dead trees
  for (const zz of s.wire ?? [-9, -14, -40, -46]) group.add(barbedWire([[-60, zz], [-20, zz + 1.5], [20, zz - 1], [60, zz + 0.5]], { y: hf(0, zz) - 0.1 }));
  group.add(forest({ n: s.trees ?? 26, kinds: ["dead", "stump"], area: [-70, -90, 70, -8], heightAt: hf, seed: 7 }));
  const rig = lightRig(group, s, { shadowSpan: 40 });
  const fx = [{ type: "fog", size: 260, y: s.fogY ?? -1.2, opacity: s.fogAmount ?? (s.time === "night" ? 0.25 : 0.3), color: s.time === "night" ? 0x3a4250 : 0x9a9a96 }];
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 260, span: 500, glow: s.time === "night" ? 1.2 : 0.3 });
  return finish(group, rig, { groundY: hf, fx, anchors: { trench: [0, hf(0, 0) + 1.6, 0], nml: [0, 1.5, -25] } });
};

// ---------------------------------------------------------------- battlefield / no-man's-land
SETS.battlefield = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 8);
  const craters = [];
  for (let i = 0; i < (s.craters ?? 160); i++) craters.push({ x: (r() - 0.5) * 220, z: (r() - 0.5) * 220, r: 1.5 + r() * 5, d: 0.8 + r() * 2 });
  const hf = heightFn(s.terrain || "moor", { amp: 1, craters, flatten: s.flatten || [] });
  const mud = s.snow ? 0xd8dce0 : s.desert ? 0xb8a07a : 0x5e5242;
  const t = terrain({ size: 260, seg: 260, height: hf, color: mud, hatch: 1.1 });
  group.add(t.mesh);
  const far = terrain({ size: 1400, seg: 120, height: (x, z) => hf(x, z) - (Math.hypot(x, z) < 120 ? 0.8 : 0), color: mud });
  far.mesh.position.y = -0.05;
  group.add(far.mesh);
  for (const zz of s.wire ?? [-12, 16]) group.add(barbedWire([[-80, zz], [-30, zz + 2], [20, zz - 1], [80, zz + 1]], { y: hf(0, zz) }));
  group.add(forest({ n: s.trees ?? 40, kinds: s.treeKinds || ["dead", "stump"], area: [-110, -110, 110, 110], heightAt: hf, seed: 12, clear: s.clear }));
  const rig = lightRig(group, s, { shadowSpan: 70 });
  const fx = [{ type: "fog", size: 300, y: 0.2, opacity: s.fogAmount ?? 0.28, color: s.time === "night" ? 0x3a4250 : 0x9a9894 }];
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 300, span: 600, glow: s.time === "night" ? 1.2 : 0.3 });
  if (s.smoke !== false) for (let i = 0; i < 4; i++) fx.push({ type: "smoke", at: [(r() - 0.5) * 120, 0, -40 - r() * 60], n: 50, size1: 900, life: 12, opacity: 0.55 });
  return finish(group, rig, { groundY: hf, fx });
};


PROPS.sandbags = (p) => {
  const n = p.n ?? 12, rows = p.rows ?? 3;
  const geo = cached("sandbag", () => { const g = box(0.52, 0.16, 0.3, 0.07); return g; });
  const matl = M("sandbag", { color: p.color ?? 0x8a7a58, roughness: 1, hatch: 1.3 });
  const inst = new THREE.InstancedMesh(geo, matl, n * rows);
  const r = rng(p.seed ?? 3), o = new THREE.Object3D();
  let k = 0;
  for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
    o.position.set((i - n / 2) * 0.5 + (row % 2) * 0.25 + (r() - 0.5) * 0.05, 0.08 + row * 0.15, (r() - 0.5) * 0.06);
    o.rotation.set((r() - 0.5) * 0.1, (r() - 0.5) * 0.18, (r() - 0.5) * 0.08);
    o.scale.set(1 + (r() - 0.5) * 0.15, 1, 1 + (r() - 0.5) * 0.1);
    o.updateMatrix(); inst.setMatrixAt(k++, o.matrix);
  }
  inst.castShadow = inst.receiveShadow = true;
  const g = new THREE.Group(); g.add(inst);
  return { object: place(g, p) };
};

PROPS.gun = (p) => {
  // WWI field gun (e.g. French 75 / 18-pounder) with recoil and muzzle flash
  const g = new THREE.Group();
  const iron = M("gunmetal", { color: p.color ?? 0x4a4c44, roughness: 0.5, metalness: 0.5 });
  const wheelG = cached("gunwheel", () => { const t = new THREE.TorusGeometry(0.6, 0.05, 8, 28); return t; });
  for (const sx of [-1, 1]) {
    const wh = mesh(wheelG, MAT.darkwood(), [sx * 0.75, 0.62, 0], [0, 90, 0]);
    g.add(wh);
    for (let i = 0; i < 12; i++) g.add(mesh(box(0.035, 1.16, 0.03), MAT.darkwood(), [sx * 0.75, 0.62, 0], [(i / 12) * 180, 0, 0]));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 10), iron, [0, 0.62, 0], [0, 0, 90]));
  g.add(mesh(box(1.3, 1.0, 0.06, 0.01), iron, [0, 1.0, 0.2], [-8, 0, 0]));
  const barrel = new THREE.Group();
  barrel.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 14), iron, [0, 0, 1.0], [90, 0, 0]));
  barrel.add(mesh(box(0.28, 0.28, 1.2, 0.03), iron, [0, -0.08, 0.1]));
  barrel.position.set(0, 1.0, 0);
  barrel.rotation.x = -(p.elev ?? 12) * DEG;
  g.add(barrel);
  g.add(mesh(box(0.2, 0.14, 2.2, 0.02), iron, [0, 0.35, -1.3], [-12, 0, 0]));
  const flash = mesh(new THREE.SphereGeometry(0.35, 12, 8), glowMaterial(0xffc070, 18), [0, 0, 2.35]);
  flash.visible = false;
  barrel.add(flash);
  const light = new THREE.PointLight(0xffa050, 0, 30, 1.5);
  light.position.set(0, 1.2, 2.5);
  g.add(light);
  const shots = p.fire || [];
  return {
    object: place(g, p), focus: [0, 1.0, 0.5],
    update(t, ctx) {
      let k = 0;
      for (const s of shots) { const u = t - s; if (u >= 0 && u < 0.6) k = Math.max(k, Math.exp(-u * 10)); }
      flash.visible = k > 0.15;
      flash.scale.setScalar(0.6 + k * 1.6);
      light.intensity = k * 60;
      barrel.position.z = -0.25 * k;
      if (ctx && !this._registered) { this._registered = true; for (const s of shots) { ctx.flashes.push({ t: s, d: 0.5, a: 0.25 }); ctx.impulses.push({ t: s, d: 0.6, a: 0.6 }); } }
    },
  };
};
