// Landscapes: Gallipoli coast, desert, snow and mountains, forests, the sky for aerial scenes.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached, ellipsoid, merge, tube } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh, place, textTexture } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import { lightRig, finish } from "./rig.js";
import { rng, clamp, lerp, ease, smoothstep, DEG, noise1, catmull } from "./util.js";
import { skyline } from "./architecture.js";

// ---------------------------------------------------------------- coast (Gallipoli beaches and cliffs)
SETS.coast = (s, ctx) => {
  const group = new THREE.Group();
  const hf = heightFn("cliffs", { shoreZ: s.shoreZ ?? 0, amp: s.amp ?? 1, gullyX: s.gullyX ?? 10 });
  const t = terrain({ size: 420, seg: 300, height: hf, color: 0x8a7a5a, pattern: "plaster", patScale: 0.5, hatch: 1.1 });
  t.mesh.position.z = -140;
  // shift the height function accordingly
  const hf2 = (x, z) => hf(x, z + 140);
  t.mesh.position.z = 0;
  group.add(t.mesh);
  // scrub on the slopes
  group.add(forest({ n: s.scrub ?? 400, kinds: ["olive"], area: [-200, -200, 200, -12], heightAt: hf, seed: 21, scale: 0.35, shadows: false }));
  const rig = lightRig(group, s, { shadowSpan: 80 });
  const w = sea({ size: 3000, amp: 0.35, chop: 0.7, deep: s.time === "night" ? 0x060c14 : 0x1a2c3a, shallow: 0x3a5864, sky: s.time === "dawn" ? 0x9a8a8a : 0x8a9aa8, sunDir: rig.sun.position.clone().normalize().toArray(), fogDensity: 0.002 });
  w.mesh.position.y = -0.4;
  w.mesh.layers.set(1);
  group.add(w.mesh);
  return finish(group, rig, { groundY: hf, waveAt: (x, z, tt) => w.waveAt(x, z, tt) - 0.4, update(tt) { w.update(tt); } });
};

// ---------------------------------------------------------------- desert
SETS.desert = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 6);
  const flat = s.terrain === "flat";
  const flattenList = [{ x: 0, z: 0, r: s.clearing ?? 40, y: 0 }];
  const hf = heightFn(flat ? "fields" : "dunes", { amp: flat ? 0.4 : 1, flatten: flattenList });
  const t = terrain({ size: 900, seg: 220, height: hf, color: s.sand ?? 0xc0a47a, pattern: "plaster", patScale: 0.4, hatch: 0.9 });
  group.add(t.mesh);
  if (s.palms) group.add(forest({ n: s.palms, kinds: ["palm"], area: s.palmArea || [-120, -160, 120, -30], heightAt: hf, seed: 9 }));
  if (s.river) {
    const w = sea({ size: 900, amp: 0.05, chop: 0.3, deep: 0x2a3a34, shallow: 0x5a6a5a, sky: 0x9aa4a8, fogDensity: 0.002 });
    w.mesh.scale.set(1, 1, 0.08);
    w.mesh.position.set(0, -0.6, s.riverZ ?? -40);
    w.mesh.layers.set(1);
    group.add(w.mesh);
  }
  if (s.town) for (let i = 0; i < (s.town.n ?? 14); i++) {
    const b = building({ style: "arab", w: 6 + r() * 8, d: 6 + r() * 8, seed: 40 + i, night: s.time === "night", floors: 1 + Math.floor(r() * 2) });
    b.position.set((s.town.x ?? 0) + (r() - 0.5) * (s.town.spread ?? 80), 0, (s.town.z ?? -90) + (r() - 0.5) * 40);
    b.rotation.y = (r() - 0.5) * 0.4;
    group.add(b);
  }
  if (s.arch) {
    // the great arch of Ctesiphon (Taq Kasra): a brick facade pierced by a parabolic vault
    const am = M("taq", { color: 0xb49a70, roughness: 0.95, pattern: "bricks", patScale: 0.6 });
    const arch = new THREE.Group();
    const face = new THREE.Shape();
    face.moveTo(-40, 0); face.lineTo(28, 0); face.lineTo(28, 34); face.lineTo(-40, 34); face.lineTo(-40, 0);
    const hole = new THREE.Path();
    hole.moveTo(-12.5, 0);
    for (let i = 0; i <= 24; i++) { const u = i / 24; const x = -12.5 + 25 * u; const y = 29 * (1 - Math.pow(2 * u - 1, 2)); hole.lineTo(x, Math.max(0.01, y)); }
    hole.lineTo(12.5, 0);
    face.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(face, { depth: 6, bevelEnabled: false, curveSegments: 4 });
    arch.add(mesh(fg, am, [0, 0, 0]));
    // blind arcades on the facade
    for (let r2 = 0; r2 < 4; r2++) for (let c = 0; c < 6; c++) { const x = -38 + c * 4.2; if (x > -14) continue; arch.add(mesh(new THREE.BoxGeometry(2.2, 4.2, 0.6), M("taqniche", { color: 0x6a5a42 }), [x + 1.4, 4 + r2 * 7.5, 6.1])); }
    // the vault running back
    const vault = new THREE.Group();
    for (let k = 0; k < 10; k++) {
      const ring = new THREE.Shape();
      ring.moveTo(-14.5, 0);
      for (let i = 0; i <= 20; i++) { const u = i / 20; ring.lineTo(-14.5 + 29 * u, 32 * (1 - Math.pow(2 * u - 1, 2))); }
      for (let i = 20; i >= 0; i--) { const u = i / 20; ring.lineTo(-12.5 + 25 * u, 29 * (1 - Math.pow(2 * u - 1, 2)) + 0.01); }
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 3.6, bevelEnabled: false, curveSegments: 2 });
      vault.add(mesh(rg, M("taqin", { color: 0xa88e66, pattern: "bricks", patScale: 0.6 }), [0, 0, -k * 3.6]));
    }
    arch.add(vault);
    arch.position.set(...(s.arch.at || [0, 0, -120]));
    arch.rotation.y = (s.arch.face ?? 0) * DEG;
    group.add(arch);
  }
  if (s.railway) {
    const railM = M("rail", { color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 });
    for (const sx of [-0.72, 0.72]) group.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 900), railM, [s.railway.x ?? 0 + sx, 0.25, 0]));
    const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 0.25), M("sleeper", { color: 0x4a3a2a }), 900);
    const o3 = new THREE.Object3D();
    for (let i = 0; i < 900; i++) { o3.position.set(s.railway.x ?? 0, 0.12, -450 + i); o3.updateMatrix(); sleepers.setMatrixAt(i, o3.matrix); }
    group.add(sleepers);
  }
  const rig = lightRig(group, { ...s, sun: s.sun ?? 5.5 }, { shadowSpan: 80 });
  rig.fog.color.set(s.time === "night" ? 0x0c1018 : 0xc8b898);
  rig.fog.density = s.fogDensity ?? 0.004;
  return finish(group, rig, { groundY: hf, grade: s.grade || (s.time === "night" ? "night" : s.time === "dusk" || s.time === "dawn" ? s.time : "desert"), gradeOverride: { fogColor: rig.fog.color.toArray(), fogDensity: rig.fog.density }, fx: s.dust === false ? [] : [{ type: "ash", color: 0xd8c8a0, opacity: 0.25, n: 800 }] });
};

// ---------------------------------------------------------------- snow / mountains (Caucasus, Alps)
SETS.snow = (s, ctx) => {
  const group = new THREE.Group();
  const hf0 = heightFn("mountains", { amp: s.amp ?? 1 });
  const base = hf0(0, 0);
  const hf = (x, z) => { const d = Math.hypot(x, z); const k = Math.min(1, d / 60); return lerp(base + noise1(x * 0.1) * 0.3, hf0(x, z), k * k) - base; };
  const t = terrain({ size: 1600, seg: 260, height: hf, color: 0xdfe4ea, pattern: "plaster", patScale: 0.3, hatch: 1.2 });
  group.add(t.mesh);
  group.add(forest({ n: s.trees ?? 300, kinds: ["pine"], area: [-300, -500, 300, 120], heightAt: hf, seed: 31, clear: [[0, 0, 25]] }));
  const rig = lightRig(group, { ...s, weather: s.weather ?? "snow" }, { shadowSpan: 70 });
  rig.fog.color.set(s.time === "night" ? 0x1a2230 : 0xb8c0cc);
  rig.fog.density = s.fogDensity ?? (s.weather === "clear" ? 0.004 : 0.018);
  return finish(group, rig, { groundY: hf, grade: s.grade || (s.time === "night" ? "night" : "snow"), gradeOverride: { fogColor: rig.fog.color.toArray(), fogDensity: rig.fog.density } });
};

// ---------------------------------------------------------------- forest clearing (Compiègne, Argonne, Tannenberg)
SETS.forest = (s, ctx) => {
  const group = new THREE.Group();
  const hf = heightFn("fields", { amp: 0.4, flatten: [{ x: 0, z: 0, r: 30, y: 0 }] });
  const t = terrain({ size: 600, seg: 160, height: hf, color: s.snow ? 0xd8dce0 : 0x4a4a36, pattern: "plaster", patScale: 0.5 });
  group.add(t.mesh);
  group.add(forest({ n: s.trees ?? 500, kinds: s.kinds || ["oak", "poplar", "pine"], area: [-160, -160, 160, 160], heightAt: hf, seed: 17, clear: [[0, 0, s.clearing ?? 22], ...(s.clearings || [])] }));
  if (s.rails) {
    const railM = M("rail", { color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 });
    for (const rz of s.rails) {
      for (const sx of [-0.72, 0.72]) group.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 300), railM, [rz + sx, 0.25, 0]));
      const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 0.25), M("sleeper", { color: 0x4a3a2a }), 300);
      const o3 = new THREE.Object3D();
      for (let i = 0; i < 300; i++) { o3.position.set(rz, 0.12, -150 + i); o3.updateMatrix(); sleepers.setMatrixAt(i, o3.matrix); }
      group.add(sleepers);
    }
  }
  const rig = lightRig(group, s, { shadowSpan: 50 });
  return finish(group, rig, { groundY: hf, fx: s.mist === false ? [] : [{ type: "fog", size: 260, y: 0.3, opacity: 0.3, color: s.time === "night" ? 0x3a4250 : 0xa8aca8 }] });
};

// ---------------------------------------------------------------- sky (aerial combat, zeppelins)
SETS.sky = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const ground = terrain({ size: 6000, seg: 120, kind: "fields", color: night ? 0x1a1c20 : 0x5a5e46, amp: 3 });
  ground.mesh.position.y = -(s.altitude ?? 900);
  group.add(ground.mesh);
  if (night && s.city) {
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(2, 6, 4), glowMaterial(0xffb060, 6), 1500);
    const o3 = new THREE.Object3D(); const r = rng(5);
    for (let i = 0; i < 1500; i++) { o3.position.set((r() - 0.5) * 1800, -(s.altitude ?? 900) + 2, (r() - 0.5) * 1800 - 400); o3.updateMatrix(); lights.setMatrixAt(i, o3.matrix); }
    lights.layers.set(1);
    group.add(lights);
  }
  // cloud banks as large soft billboards
  const rig = lightRig(group, s, { shadowSpan: 200 });
  rig.fog.density = s.fogDensity ?? 0.0009;
  const fx = [{ type: "smoke", at: [0, -60, -500], n: 90, life: 40, loop: true, spread: 900, rise: 0.4, size0: 3000, size1: 5000, opacity: night ? 0.35 : 0.55, color0: night ? 0x2a3040 : 0xd8dce0, color1: night ? 0x1a2030 : 0xeef0f4, wind: 0.8 }];
  return finish(group, rig, { fx, gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 2000 } });
};
