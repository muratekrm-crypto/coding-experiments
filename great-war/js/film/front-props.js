// Small period props of the front, as cached geometry per material (for instancing inside
// sets) plus a helper that turns one into a standalone Object3D.
// rifle, ladder, periscope, brazier, ammo box, bomb box, petrol tin, rum jar, shovel, pick,
// stretcher, gas gong, loophole plate, field telephone, signal lamp, sign board.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial } from "./ink.js";
import { box, lathe, tube, cached } from "./figures.js";
import { M } from "./props.js";
import { rng, clamp, lerp } from "./util.js";
import { FM, mergeGeos, xf, instances, mat4, signTexture } from "./front-kit.js";

// A "kit" is { parts: [[materialKey, geometry], ...] } in the prop's local frame (metres, Y up).
const MATS = {
  wood: () => FM.wood(0x4a3322),
  darkwood: () => FM.wood(0x2e2016),
  plank: () => FM.plank(0x6a5238),
  steel: () => FM.steel(0x34363a),
  iron: () => M("fp-iron", { color: 0x2c2a28, roughness: 0.55, metalness: 0.5 }),
  brass: () => M("fp-brass", { color: 0x9a7a3a, roughness: 0.35, metalness: 0.75 }),
  olive: () => M("fp-olive", { color: 0x5a5a44, roughness: 0.6, metalness: 0.2 }),
  tin: () => M("fp-tin", { color: 0x6a665a, roughness: 0.5, metalness: 0.45 }),
  stone: () => M("fp-stoneware", { color: 0x8a7a60, roughness: 0.5 }),
  jarglaze: () => M("fp-glaze", { color: 0x3a2a1e, roughness: 0.3 }),
  canvas: () => M("fp-canvas", { color: 0x8a7e62, roughness: 1, side: THREE.DoubleSide, hatch: 1.2 }),
  rope: () => M("fp-rope", { color: 0x8a7a58, roughness: 1 }),
  glass: () => M("fp-glass", { color: 0x1a2228, roughness: 0.1, metalness: 0.3 }),
  black: () => M("fp-black", { color: 0x050505, roughness: 1 }),
};
export const PMAT = (k) => (MATS[k] ? MATS[k]() : FM.cloth(k));

const tr = (g, x = 0, y = 0, z = 0) => { g.translate(x, y, z); return g; };
const rx = (g, a) => { g.rotateX(a); return g; };
const rz = (g, a) => { g.rotateZ(a); return g; };
const ry = (g, a) => { g.rotateY(a); return g; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);

function kit(key, build) {
  return cached("fkit:" + key, () => {
    const by = new Map();
    for (const [m, g] of build()) { if (!by.has(m)) by.set(m, []); by.get(m).push(g); }
    return [...by].map(([m, gs]) => [m, mergeGeos(gs)]);
  });
}

// ------------------------------------------------------------------ the kits
// Short Magazine Lee-Enfield (or Mauser/Mosin with bayonet) lying along +Y (butt at 0, muzzle up).
export const rifleKit = (bayonet = true) => kit("rifle" + bayonet, () => {
  const p = [];
  // butt and wrist
  p.push(["wood", tr(B(0.04, 0.3, 0.12), 0, 0.15, 0.01)]);
  p.push(["wood", tr(B(0.034, 0.16, 0.05), 0, 0.37, 0.0)]);
  // fore-end with handguards to the nose cap
  p.push(["wood", tr(B(0.042, 0.62, 0.05), 0, 0.76, 0.0)]);
  p.push(["steel", tr(Cy(0.0085, 0.0085, 0.16, 6), 0, 1.13, 0.0)]);
  p.push(["steel", tr(B(0.044, 0.035, 0.055), 0, 1.06, 0.0)]); // nose cap
  p.push(["steel", tr(B(0.03, 0.12, 0.07), 0, 0.5, -0.045)]); // magazine
  p.push(["steel", tr(B(0.02, 0.03, 0.06), 0, 0.46, 0.045)]); // bolt handle
  p.push(["steel", tr(B(0.012, 0.18, 0.02), 0, 0.58, 0.03)]); // action
  if (bayonet) {
    p.push(["steel", tr(B(0.024, 0.06, 0.016), 0, 1.2, 0.0)]); // hilt
    p.push(["steel", tr(B(0.022, 0.43, 0.004), 0, 1.44, 0.004)]); // blade
    p.push(["steel", tr(new THREE.ConeGeometry(0.011, 0.05, 4), 0, 1.68, 0.004)]);
  }
  return p;
});

// Scaling ladder: rails along +Y, length L (default 3.2 m), rungs every 0.3 m.
export const ladderKit = (L = 3.2) => kit("ladder" + L, () => {
  const p = [];
  for (const x of [-0.24, 0.24]) p.push(["plank", tr(B(0.075, L, 0.045), x, L / 2, 0)]);
  for (let y = 0.25; y < L - 0.1; y += 0.3) p.push(["wood", tr(rz(Cy(0.02, 0.02, 0.52, 6), Math.PI / 2), 0, y, 0)]);
  return p;
});

// Box periscope (0.1 x 0.8 x 0.07) wired to a stake standing on the fire step: the box runs
// from 1.3 to 2.1 m; upper window faces +Z (over the parapet), lower mirror faces -Z (the observer).
export const periscopeKit = () => kit("periscope", () => {
  const p = [];
  p.push(["wood", tr(B(0.05, 1.45, 0.05), 0, 0.72, -0.06)]);
  p.push(["plank", tr(B(0.1, 0.8, 0.07), 0, 1.7, 0)]);
  p.push(["plank", tr(rx(B(0.1, 0.12, 0.02), -0.78), 0, 2.14, 0.005)]);
  p.push(["glass", tr(B(0.07, 0.06, 0.01), 0, 2.06, 0.037)]);
  p.push(["glass", tr(B(0.07, 0.06, 0.01), 0, 1.38, -0.037)]);
  for (const y of [1.4, 1.95]) p.push(["iron", tr(B(0.12, 0.012, 0.13), 0, y, -0.03)]);
  return p;
});

// Brazier: perforated bucket on three stones; coals are added separately (glow).
export const brazierKit = () => kit("brazier", () => {
  const p = [];
  const bucket = lathe([[0.16, 0], [0.19, 0.34], [0.2, 0.36], [0.185, 0.36], [0.175, 0.34], [0.148, 0.02]], 14);
  p.push(["iron", tr(bucket, 0, 0.14, 0)]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const s = new THREE.IcosahedronGeometry(0.1, 0); s.scale(1, 0.8, 1); p.push(["stone", tr(s, Math.cos(a) * 0.12, 0.07, Math.sin(a) * 0.12)]); }
  // handle
  p.push(["iron", tr(rz(new THREE.TorusGeometry(0.19, 0.008, 4, 12, Math.PI), 0), 0, 0.5, 0)]);
  return p;
});

// Wooden SAA ammunition box with rope handle and a stencil band, 0.46 x 0.2 x 0.17.
export const ammoKit = () => kit("ammo", () => {
  const p = [];
  p.push(["plank", tr(B(0.46, 0.2, 0.17), 0, 0.1, 0)]);
  p.push(["darkwood", tr(B(0.47, 0.03, 0.18), 0, 0.2, 0)]);
  for (const x of [-0.24, 0.24]) p.push(["rope", tr(rz(new THREE.TorusGeometry(0.035, 0.008, 4, 8, Math.PI), -Math.PI / 2), x, 0.12, 0)]);
  return p;
});
// Mills bomb box: squat box with a hinged lid, 0.4 x 0.24 x 0.3
export const bombBoxKit = () => kit("bombbox", () => [["plank", tr(B(0.4, 0.24, 0.3), 0, 0.12, 0)], ["darkwood", tr(B(0.41, 0.04, 0.31), 0, 0.25, 0)]]);
// Two-gallon petrol tin used for water, 0.33 x 0.3 x 0.16
export const tinKit = () => kit("tin", () => [["tin", tr(B(0.24, 0.3, 0.14), 0, 0.15, 0)], ["tin", tr(Cy(0.02, 0.02, 0.04, 6), 0.07, 0.32, 0)], ["tin", tr(B(0.14, 0.015, 0.02), -0.03, 0.32, 0)]]);
// S.R.D. rum jar: stoneware with dark glazed shoulder
export const jarKit = () => kit("jar", () => [["stone", lathe([[0, 0], [0.1, 0.0], [0.115, 0.08], [0.11, 0.22], [0.0, 0.22]], 12)], ["jarglaze", lathe([[0.11, 0.22], [0.09, 0.3], [0.035, 0.34], [0.03, 0.38], [0.0, 0.38]], 12)]]);
// Shovel (GS) leaning: blade at 0, handle up +Y
export const shovelKit = () => kit("shovel", () => [["steel", tr(B(0.22, 0.28, 0.01), 0, 0.14, 0)], ["wood", tr(Cy(0.017, 0.017, 0.8, 6), 0, 0.68, 0)], ["wood", tr(rz(Cy(0.015, 0.015, 0.14, 6), Math.PI / 2), 0, 1.1, 0)]]);
// Pick
export const pickKit = () => kit("pick", () => [["wood", tr(Cy(0.02, 0.022, 0.9, 6), 0, 0.45, 0)], ["steel", tr(rz(Cy(0.018, 0.006, 0.7, 5), Math.PI / 2), 0, 0.9, 0)]]);
// Rolled stretcher leaning (poles along +Y)
export const stretcherKit = () => kit("stretcher", () => {
  const p = [];
  for (const x of [-0.05, 0.05]) p.push(["wood", tr(Cy(0.02, 0.02, 2.3, 6), x, 1.15, 0)]);
  p.push(["canvas", tr(Cy(0.08, 0.08, 1.7, 10), 0, 1.15, 0.03)]);
  return p;
});
// Gas gong: an empty shell case hanging from a picket gallows, with a striker
export const gongKit = () => kit("gong", () => {
  const p = [];
  p.push(["wood", tr(B(0.07, 1.6, 0.07), 0, 0.8, 0)]);
  p.push(["wood", tr(B(0.45, 0.06, 0.06), 0.2, 1.55, 0)]);
  p.push(["brass", tr(lathe([[0.043, 0], [0.043, 0.28], [0.04, 0.3], [0.0, 0.3]], 12), 0.36, 1.18, 0)]);
  p.push(["rope", tr(Cy(0.004, 0.004, 0.08, 4), 0.36, 1.5, 0)]);
  p.push(["iron", tr(rz(Cy(0.01, 0.01, 0.3, 5), 0.3), 0.1, 1.05, 0.05)]);
  return p;
});
// Steel loophole plate, 0.46 x 0.36 x 0.02 facing +Z with a shuttered slit
export const loopholeKit = () => kit("loophole", () => [["iron", tr(B(0.46, 0.36, 0.02), 0, 0.18, 0)], ["black", tr(B(0.07, 0.11, 0.022), 0, 0.2, 0.001)], ["iron", tr(B(0.09, 0.02, 0.03), 0, 0.28, 0.012)]]);
// Field telephone in its leather case, 0.28 x 0.22 x 0.14
export const phoneKit = () => kit("phone", () => [["darkwood", tr(B(0.28, 0.2, 0.14), 0, 0.1, 0)], ["iron", tr(rx(Cy(0.02, 0.025, 0.17, 8), 0), -0.09, 0.24, 0)], ["iron", tr(rz(new THREE.TorusGeometry(0.03, 0.006, 4, 8), 0), 0.1, 0.1, 0.075)]]);
// Signal lamp on a tripod (Lucas daylight signalling lamp)
export const signalLampKit = () => kit("siglamp", () => {
  const p = [];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const l = Cy(0.012, 0.012, 1.1, 5); l.rotateZ(0.3); l.rotateY(a); p.push(["wood", tr(l, Math.cos(a) * 0.16, 0.55, Math.sin(a) * 0.16)]); }
  p.push(["olive", tr(B(0.16, 0.18, 0.2), 0, 1.15, 0)]);
  p.push(["olive", tr(rx(Cy(0.07, 0.07, 0.08, 14), Math.PI / 2), 0, 1.16, -0.13)]);
  p.push(["iron", tr(B(0.08, 0.04, 0.12), 0, 1.02, 0.12)]);
  return p;
});

// Turn a kit into an Object3D (one mesh per material).
export function kitObject(k, o = {}) {
  const g = new THREE.Group();
  for (const [mk, geo] of k) {
    const m = new THREE.Mesh(geo, PMAT(mk));
    m.castShadow = o.cast ?? true; m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
// Instanced copies of a kit: items [{p, r, s}] -> Group of InstancedMeshes.
export function kitInstances(k, items, o = {}) {
  const g = new THREE.Group();
  if (!items.length) return g;
  for (const [mk, geo] of k) { const im = instances(geo, PMAT(mk), items, o); if (im) g.add(im); }
  return g;
}

// Brazier / fire glow: coals mesh (layer 1) and an optional flickering light. Returns { object, update }.
export function brazierGlow(o = {}) {
  const g = new THREE.Group();
  const coals = new THREE.Mesh(cached("fk:coals", () => { const s = new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); return s; }), glowMaterial(0xff7a30, o.glow ?? 5));
  coals.position.y = 0.44; coals.scale.y = 0.35;
  coals.layers.set(1);
  g.add(coals);
  // hot slits seen through the perforations
  const slitM = glowMaterial(0xff9040, (o.glow ?? 5) * 0.8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const s = new THREE.Mesh(cached("fk:slit", () => new THREE.PlaneGeometry(0.025, 0.05)), slitM);
    s.position.set(Math.cos(a) * 0.191, 0.26 + (i % 2) * 0.1, Math.sin(a) * 0.191);
    s.rotation.y = Math.PI / 2 - a;
    s.layers.set(1);
    g.add(s);
  }
  // warm halo over the coals (no outline, additive)
  const halo = new THREE.Mesh(cached("fk:halo", () => new THREE.SphereGeometry(0.55, 12, 8)), glowMaterial(0xff7a30, 0.35 * (o.glow ?? 5) / 5, { transparent: true, opacity: 0.22, additive: true, depthWrite: false }));
  halo.position.y = 0.55; halo.layers.set(1); g.add(halo);
  let light = null;
  if (o.light !== false) {
    light = new THREE.PointLight(0xff8a3a, o.power ?? 6, o.range ?? 7, 1.6);
    light.position.set(0, 0.75, 0);
    g.add(light);
  }
  const base = o.power ?? 6, seed = o.seed ?? 1;
  return {
    object: g, light,
    update(t) { if (light) light.intensity = base * (0.82 + 0.1 * Math.sin(t * 11.3 + seed) + 0.08 * Math.sin(t * 23.7 + seed * 2)); },
  };
}

// Sign board on a stake with painted text; faces +Z.
export function signBoard(text, o = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 0.7, h = w * 0.3125;
  const post = new THREE.Mesh(cached("fk:signpost", () => { const c = B(0.06, 1.6, 0.05); c.translate(0, 0.8, 0); return c; }), FM.stake(0x3e3024));
  post.castShadow = true;
  g.add(post);
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.025), FM.plank(0x5a4632));
  board.position.set(0, o.y ?? 1.35, 0.04); board.rotation.z = (o.tilt ?? 0.04);
  board.castShadow = true;
  g.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, h * 0.9), M("fr-sign-" + String(text).replace(/[^A-Za-z0-9]/g, "_"), { color: 0xffffff, map: signTexture(text, o), roughness: 0.9, hatch: 0.8 }));
  face.position.set(0, o.y ?? 1.35, 0.054); face.rotation.z = board.rotation.z;
  g.add(face);
  return g;
}
