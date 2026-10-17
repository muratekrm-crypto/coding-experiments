// Crowds: figures baked into single vertex-coloured meshes, instanced, with
// limb swing / bob / cheering animated in the vertex shader.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, inkUniforms } from "./ink.js";
import { Figure, POSES, C } from "./figures.js";
import { PROPS } from "./props.js";
import { rng, lerp, clamp, DEG } from "./util.js";
import { pathAt } from "./vehicles.js";

// Style presets (Figure specs). Variants are chosen per instance group.
export const CROWD_STYLES = {
  civilian: [
    { coat: "#2a2a30", trousers: "#2a2a30", skirt: "jacket", hat: "boater", mustache: "full", hairColor: "#3a2a1c", collar: "high", collarColor: "#d8d4c8" },
    { coat: "#3a3228", trousers: "#2e2a26", skirt: "jacket", hat: "bowler", mustache: "walrus", hairColor: "#2a2018" },
    { coat: "#4a4438", trousers: "#3a3630", skirt: "jacket", hat: "flatcap", mustache: "none", hairColor: "#4a3a2a" },
    { sex: "f", coat: "#3a2a3a", skirt: "dress", skirtColor: "#3a2a3a", hat: "womanhat", hatColor: "#d8d0c0", hair: "bun", hairColor: "#3a2a1c" },
    { sex: "f", coat: "#d8d0c4", skirt: "dress", skirtColor: "#d0c8b8", hat: "womanhat", hatColor: "#2a2a2a", hair: "bun", hairColor: "#5a4030" },
  ],
  worker: [
    { coat: "#3a3630", trousers: "#2e2c28", skirt: "jacket", hat: "flatcap", mustache: "full", hairColor: "#2a2018" },
    { coat: "#4a3a2a", trousers: "#3a3026", skirt: "jacket", hat: "papakha", hatColor: "#3a3430", beard: "short", hairColor: "#3a2a1a" },
    { sex: "f", coat: "#4a3a34", skirt: "dress", skirtColor: "#3a3030", hat: "none", hair: "bun", hairColor: "#2a2018" },
  ],
  // Istanbul streets and mosques: men in fez and dark frock coats, older men in turban and robe,
  // women in the black çarşaf
  "ottoman-civilian": [
    { coat: "#23232a", trousers: "#23232a", skirt: "frock", hat: "fez", mustache: "full", hairColor: "#2a2018", collar: "high", collarColor: "#d8d4c8", skin: C.skinOlive },
    { coat: "#3a3228", trousers: "#2e2a26", skirt: "jacket", hat: "fez", mustache: "walrus", hairColor: "#1e1814", skin: C.skinOlive },
    { coat: "#4a4438", skirt: "robe", skirtColor: "#3e3a30", hat: "turban", hatColor: "#e2dccb", beard: "full", beardColor: "#6a6258", skin: C.skinOlive },
    { sex: "f", coat: "#16161a", skirt: "robe", skirtColor: "#16161a", hat: "keffiyeh", hatColor: "#18181c", hair: "none", skin: C.skinOlive },
  ],
  // Indian Army infantry (Mesopotamia, France 1914–15, Gallipoli): turbans, khaki, puttees
  indian: [
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "turban", hatColor: "#8a7a58", beard: "full", mustache: "full", puttees: "#6a5e42", right: "rifle", skin: C.skinOlive },
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "turban", hatColor: "#6e6248", mustache: "full", puttees: "#6a5e42", right: "rifle", pack: "#6a6048", skin: C.skinOlive },
  ],
  // townspeople of the Arab provinces without weapons
  "arab-civilian": [
    { coat: "#d8d0bd", skirt: "robe", skirtColor: "#c8bca4", hat: "keffiyeh", beard: "short", mustache: "full", skin: C.skinOlive },
    { coat: "#5a4a3a", skirt: "robe", skirtColor: "#4a3a2c", hat: "fez", beard: "full", skin: C.skinOlive },
    { coat: "#3a3230", skirt: "robe", skirtColor: "#2e2826", hat: "turban", hatColor: "#d8d0c0", beard: "full", skin: C.skinOlive },
  ],
  ottoman: [
    { coat: C.ottoman, trousers: C.ottoman, skirt: "tunic", belt: true, hat: "kabalak", mustache: "full", puttees: "#6a5e42", right: "rifle", pack: "#6a5e42" },
    { coat: C.ottoman, trousers: C.ottoman, skirt: "tunic", belt: true, hat: "kabalak", mustache: "chevron", puttees: "#6a5e42", right: "rifle" },
  ],
  german14: [
    { coat: C.fieldgrey, skirt: "tunic", belt: true, hat: "pickelhaube", hatColor: "#6a6e62", mustache: "full", tallBoots: true, right: "rifle", pack: "#5a4a3a" },
    { coat: C.fieldgrey, skirt: "greatcoat", belt: true, hat: "pickelhaube", hatColor: "#6a6e62", mustache: "none", tallBoots: true, right: "rifle" },
  ],
  german16: [
    { coat: C.fieldgrey, skirt: "tunic", belt: true, hat: "stahlhelm", mustache: "none", tallBoots: true, right: "rifle", pack: "#5a4a3a" },
    { coat: C.fieldgrey, skirt: "greatcoat", belt: true, hat: "stahlhelm", mustache: "full", tallBoots: true, right: "rifle" },
  ],
  french14: [
    { coat: "#2b3450", trousers: "#8a1e1e", skirt: "greatcoat", belt: true, hat: "kepi", hatColor: "#8a1e22", mustache: "full", right: "rifle", pack: "#4a3a2a" },
    { coat: "#2b3450", trousers: "#8a1e1e", skirt: "greatcoat", belt: true, hat: "kepi", hatColor: "#8a1e22", mustache: "walrus", right: "rifle" },
  ],
  french16: [
    { coat: C.horizon, trousers: C.horizon, skirt: "greatcoat", belt: true, hat: "adrian", mustache: "full", puttees: "#5a6a7a", right: "rifle", pack: "#4a3a2a" },
    { coat: C.horizon, trousers: C.horizon, skirt: "greatcoat", belt: true, hat: "adrian", mustache: "none", beard: "short", puttees: "#5a6a7a", right: "rifle" },
  ],
  british14: [
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "peaked", hatColor: C.khaki, mustache: "toothbrush", puttees: "#6a5e42", right: "rifle", pack: "#6a6048" },
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "peaked", hatColor: C.khaki, mustache: "none", puttees: "#6a5e42", right: "rifle" },
  ],
  british16: [
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "brodie", mustache: "none", puttees: "#6a5e42", right: "rifle", pack: "#6a6048" },
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "brodie", mustache: "toothbrush", puttees: "#6a5e42", right: "rifle" },
  ],
  anzac: [
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "slouch", mustache: "none", puttees: "#6a5e42", right: "rifle", pack: "#6a6048" },
    { coat: C.khaki, skirt: "tunic", belt: true, hat: "slouch", mustache: "full", puttees: "#6a5e42", right: "rifle" },
  ],
  russian: [
    { coat: C.russian, skirt: "greatcoat", belt: true, hat: "papakha", hatColor: "#4a4038", mustache: "full", beard: "short", tallBoots: true, right: "rifle" },
    { coat: C.russian, skirt: "greatcoat", belt: true, hat: "peaked", hatColor: C.russian, mustache: "full", tallBoots: true, right: "rifle" },
  ],
  austrian: [
    { coat: C.austria, skirt: "tunic", belt: true, hat: "kepi", hatColor: C.austria, mustache: "full", puttees: "#6a7078", right: "rifle", pack: "#5a4a3a" },
  ],
  italian: [
    { coat: "#6a6a58", skirt: "tunic", belt: true, hat: "adrian", hatColor: "#5a5e50", mustache: "full", puttees: "#5a5a48", right: "rifle" },
  ],
  american: [
    { coat: C.usod, skirt: "tunic", belt: true, hat: "brodie", hatColor: "#5a5a44", mustache: "none", puttees: "#5a5a3a", right: "rifle", pack: "#6a6048" },
  ],
  sailor: [
    { coat: "#1c2232", trousers: "#1c2232", skirt: "jacket", hat: "sailor", mustache: "none", collar: "none" },
    { coat: "#1c2232", trousers: "#1c2232", skirt: "jacket", hat: "sailor", mustache: "full", collar: "none" },
  ],
  arab: [
    { coat: "#d8d0bd", skirt: "robe", skirtColor: "#c8bca4", hat: "keffiyeh", beard: "short", mustache: "full", right: "rifle", skin: C.skinOlive },
    { coat: "#5a4a3a", skirt: "robe", skirtColor: "#4a3a2c", hat: "keffiyeh", hatColor: "#c8b8a0", beard: "full", skin: C.skinOlive },
  ],
};

// far = true: the distant level of detail (coarser head and hands, about half the triangles)
export function crowdLooks(style, far = false) {
  return (CROWD_STYLES[style] || CROWD_STYLES.civilian).map((l) => ({ ...l, lod: far ? 5 : 4, drawnFace: false, face: { ...(l.face || {}), lod: far ? 5 : 3 } }));
}

// crowd figures are small and far: lift the darkest cloth (linear colour) a little so dark suits and
// greatcoats keep some shading instead of reading as solid black cut-outs
const lift = (x) => x * 0.82 + 0.03;
const LIMB = { hipL: 1, knL: 1, anL: 1, hipR: 2, knR: 2, anR: 2, shL: 3, elL: 3, wrL: 3, shR: 4, elR: 4, wrR: 4 };
const bakeCache = new Map();
// Bake a posed Figure into one geometry with colour, limb id and pivot height.
export function bakeFigure(look, poseName = "stand") {
  const key = JSON.stringify([look, poseName]);
  if (bakeCache.has(key)) return bakeCache.get(key);
  const f = new Figure(look);
  f.writePose(f.applyPose(POSES[poseName] || POSES.stand, 1, {}));
  f.root.updateMatrixWorld(true);
  const pivots = { 1: f.bones.hipL.getWorldPosition(new THREE.Vector3()).y, 2: f.bones.hipR.getWorldPosition(new THREE.Vector3()).y, 3: f.bones.shL.getWorldPosition(new THREE.Vector3()).y, 4: f.bones.shR.getWorldPosition(new THREE.Vector3()).y };
  const pos = [], nor = [], col = [], limb = [], piv = [];
  const nm = new THREE.Matrix3();
  const BONE_LIMB = { hipL: 1, knL: 1, anL: 1, hipR: 2, knR: 2, anR: 2, shL: 3, elL: 3, wrL: 3, shR: 4, elR: 4, wrR: 4 };
  f.root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh) {
      // bake the skinned body in this pose: skinned positions, smooth normals, colour per garment
      const src = o.geometry, P = src.attributes.position, SI = src.attributes.skinIndex, SW = src.attributes.skinWeight;
      const v = new THREE.Vector3();
      o.skeleton.update();
      const sp = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); sp[i * 3] = v.x; sp[i * 3 + 1] = v.y; sp[i * 3 + 2] = v.z; }
      const tmp = new THREE.BufferGeometry();
      tmp.setAttribute("position", new THREE.BufferAttribute(sp, 3));
      tmp.setIndex(src.index);
      tmp.computeVertexNormals();
      const N = tmp.attributes.normal;
      const limbOf = new Uint8Array(P.count);
      const names = o.skeleton.bones.map((b) => b.name);
      for (let i = 0; i < P.count; i++) {
        let best = 0, bw = -1;
        for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; best = SI.getComponent(i, k); } }
        limbOf[i] = BONE_LIMB[names[best]] || 0;
      }
      const idx = src.index.array;
      for (const grp of src.groups) {
        const c = (Array.isArray(o.material) ? o.material[grp.materialIndex] : o.material).color || new THREE.Color(0.5, 0.5, 0.5);
        for (let t = grp.start; t < grp.start + grp.count; t++) {
          const vi = idx[t];
          pos.push(sp[vi * 3], sp[vi * 3 + 1], sp[vi * 3 + 2]);
          nor.push(N.getX(vi), N.getY(vi), N.getZ(vi));
          col.push(lift(c.r), lift(c.g), lift(c.b));
          const id = limbOf[vi];
          limb.push(id); piv.push(pivots[id] || 0);
        }
      }
      return;
    }
    let p = o, id = 0;
    while (p && p !== f.root) { if (LIMB[p.name]) { id = LIMB[p.name]; break; } p = p.parent; }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const P = g.attributes.position, N = g.attributes.normal;
    nm.getNormalMatrix(o.matrixWorld);
    const c = o.material.color || new THREE.Color(0.5, 0.5, 0.5);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(lift(c.r), lift(c.g), lift(c.b)); limb.push(id); piv.push(pivots[id] || 0);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute("aLimb", new THREE.Float32BufferAttribute(limb, 1));
  out.setAttribute("aPivot", new THREE.Float32BufferAttribute(piv, 1));
  out.userData.cached = true;
  bakeCache.set(key, out);
  return out;
}

const CROWD_VERT = {
  key: "crowd",
  pars: /* glsl */ `
attribute float aLimb; attribute float aPivot; attribute vec3 aInst;
uniform float uCTime, uCFreq, uCLeg, uCArm, uCRaise, uCBob, uCSway;
`,
  begin: /* glsl */ `
{
  float ph = uCTime * uCFreq * (0.85 + aInst.y * 0.3) + aInst.x * 6.2831;
  float sw = sin(ph);
  float ang = 0.0;
  if (aLimb > 0.5 && aLimb < 1.5) ang = -sw * uCLeg;
  else if (aLimb > 1.5 && aLimb < 2.5) ang = sw * uCLeg;
  else if (aLimb > 2.5 && aLimb < 3.5) ang = sw * uCArm - uCRaise * (0.6 + 0.4 * sin(ph * 1.7 + aInst.z * 5.0));
  else if (aLimb > 3.5) ang = -sw * uCArm - uCRaise * (0.8 + 0.2 * sin(ph * 1.3));
  if (aLimb > 0.5) {
    float c = cos(ang), s = sin(ang);
    vec3 q = transformed - vec3(0.0, aPivot, 0.0);
    transformed = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c) + vec3(0.0, aPivot, 0.0);
  }
  transformed.y += abs(sw) * uCBob;
  transformed.x += sin(uCTime * 0.7 + aInst.x * 9.0) * uCSway * transformed.y * 0.05;
}
`,
};

function crowdMaterials(uniforms) {
  const mat = inkMaterial({ name: "crowd", color: 0xffffff, vertexColors: true, roughness: 0.85, rim: 1, vertex: CROWD_VERT, uniforms, lineW: 0.5 });
  const nmat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  nmat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + CROWD_VERT.pars).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + CROWD_VERT.begin);
    sh.fragmentShader = sh.fragmentShader.replace(/#ifdef OPAQUE\s*gl_FragColor\.a = 1\.0;\s*#endif/, "gl_FragColor.a = 0.5;");
  };
  nmat.customProgramCacheKey = () => "crowdnormal";
  mat.userData.normalMat = nmat;
  return mat;
}

const MODES = {
  idle: { freq: 1.1, leg: 0.0, arm: 0.03, raise: 0.0, bob: 0.004, sway: 0.25 },
  march: { freq: 5.2, leg: 0.42, arm: 0.2, raise: 0.0, bob: 0.03, sway: 0.0 },
  walk: { freq: 4.2, leg: 0.36, arm: 0.28, raise: 0.0, bob: 0.025, sway: 0.0 },
  run: { freq: 8.5, leg: 0.75, arm: 0.5, raise: 0.0, bob: 0.07, sway: 0.0 },
  cheer: { freq: 3.0, leg: 0.02, arm: 0.12, raise: 2.2, bob: 0.03, sway: 0.4 },
  wave: { freq: 2.2, leg: 0.0, arm: 0.25, raise: 1.2, bob: 0.01, sway: 0.3 },
};

// Crowd prop: { styles:[..], n, area:[x0,z0,x1,z1] | rows:{...}, mode, face (deg), pose, path (moves the whole block), speed, seed,
//   styles: civilian, worker, ottoman-civilian, arab-civilian, ottoman, german14, german16, french14, french16,
//           british14, british16, anzac, indian, russian, austrian, italian, american, sailor, arab
//               lod: "auto" (default: near figures detailed, distant ones simplified each frame) | "near" | "far",
//   y: height of the ground the crowd stands on where the set has no ground height (a station platform: 0.55) }
PROPS.crowd = (p, ctx) => {
  const r = rng(p.seed ?? 21);
  const mode = MODES[p.mode || "idle"];
  const uniforms = { uCTime: { value: 0 }, uCFreq: { value: mode.freq }, uCLeg: { value: mode.leg }, uCArm: { value: mode.arm }, uCRaise: { value: mode.raise }, uCBob: { value: mode.bob }, uCSway: { value: mode.sway } };
  const mat = crowdMaterials(uniforms);
  const styles = p.styles || [p.style || "civilian"];
  const looks = styles.flatMap((s) => crowdLooks(s));
  const farLooks = styles.flatMap((s) => crowdLooks(s, true));
  const pose = p.pose || (p.mode === "march" ? "shoulder_arms" : p.mode === "run" ? "rifle_charge" : "stand");
  const lodMode = p.lod || "auto";
  // placement
  const spots = [];
  const n = p.n ?? 40;
  if (p.rows) {
    const { cols = 4, spacing = [1.0, 1.3] } = p.rows;
    for (let i = 0; i < n; i++) spots.push([(i % cols - (cols - 1) / 2) * spacing[0] + (r() - 0.5) * 0.08, Math.floor(i / cols) * -spacing[1] + (r() - 0.5) * 0.1]);
  } else {
    const [x0, z0, x1, z1] = p.area || [-6, -6, 6, 6];
    for (let i = 0; i < n; i++) spots.push([lerp(x0, x1, r()), lerp(z0, z1, r())]);
  }
  const g = new THREE.Group();
  const groups = looks.map(() => []);
  spots.forEach((s, i) => groups[Math.floor(r() * looks.length)].push(s));
  const o3 = new THREE.Object3D();
  const baseFace = (p.face ?? 0) * DEG;
  // per look: a detailed and a simplified instanced mesh; each frame every figure goes to one of them
  const batches = [];
  const mkMesh = (look, count) => {
    const geo = bakeFigure(look, pose).clone();
    const inst = new THREE.InstancedMesh(geo, mat, count);
    geo.setAttribute("aInst", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
    inst.castShadow = true; inst.receiveShadow = true;
    inst.frustumCulled = false;
    g.add(inst);
    return inst;
  };
  looks.forEach((look, li) => {
    const list = groups[li];
    if (!list.length) return;
    const m = list.length;
    const mats = new Float32Array(m * 16), ia = new Float32Array(m * 3), pos = new Float32Array(m * 3);
    list.forEach(([x, z], k) => {
      o3.position.set(x, ctx?.groundY ? ctx.groundY(x + (p.at?.[0] ?? 0), z + (p.at?.[1] ?? 0)) : 0, z);
      o3.rotation.set(0, baseFace + (p.jitter ?? 0.25) * (r() - 0.5), 0);
      o3.scale.setScalar(0.92 + r() * 0.16);
      o3.updateMatrix(); o3.matrix.toArray(mats, k * 16);
      pos[k * 3] = o3.position.x; pos[k * 3 + 1] = o3.position.y + 1.5; pos[k * 3 + 2] = o3.position.z;
      ia[k * 3] = p.mode === "march" ? 0 : r(); ia[k * 3 + 1] = r(); ia[k * 3 + 2] = r();
    });
    const near = lodMode === "far" ? null : mkMesh(look, m);
    const far = lodMode === "near" ? null : mkMesh(farLooks[li], m);
    batches.push({ near, far, mats, ia, pos, m });
  });
  // fill a mesh's instance buffers with the chosen figures
  const fill = (inst, b, pick) => {
    if (!inst) return;
    const M = inst.instanceMatrix.array, A = inst.geometry.attributes.aInst.array;
    let j = 0;
    for (let k = 0; k < b.m; k++) {
      if (!pick(k)) continue;
      M.set(b.mats.subarray(k * 16, k * 16 + 16), j * 16);
      A[j * 3] = b.ia[k * 3]; A[j * 3 + 1] = b.ia[k * 3 + 1]; A[j * 3 + 2] = b.ia[k * 3 + 2];
      j++;
    }
    inst.count = j;
    inst.instanceMatrix.needsUpdate = true;
    inst.geometry.attributes.aInst.needsUpdate = true;
  };
  for (const b of batches) { fill(b.near, b, () => true); fill(b.far, b, () => !b.near); }
  const root = new THREE.Group(); root.add(g);
  const at = p.at || [0, 0];
  root.position.set(at[0], p.y ?? 0, at[1]);
  const cp = new THREE.Vector3(), wp = new THREE.Vector3();
  let lastSplit = "";
  let dirty = false;
  // a block moving along a path keeps every figure on the ground under it (slopes, ridges)
  const followGround = (gY) => {
    root.updateMatrixWorld(true);
    for (const b of batches) {
      for (let k = 0; k < b.m; k++) {
        wp.set(b.mats[k * 16 + 12], 0, b.mats[k * 16 + 14]).applyMatrix4(g.matrixWorld);
        const ly = gY(wp.x, wp.z) - root.position.y;
        b.mats[k * 16 + 13] = ly; b.pos[k * 3 + 1] = ly + 1.5;
      }
    }
    dirty = true;
  };
  return {
    object: root, focus: [0, 1.6, 0],
    update(t, c) {
      uniforms.uCTime.value = t;
      if (p.path) {
        const q = pathAt(p, t);
        if (q) { root.position.set(q.x, q.y + (p.y ?? 0), q.z); g.rotation.y = q.heading - baseFace; }
        if (c?.groundY && p.ground !== false) {
          followGround(c.groundY);
          if (lodMode !== "auto") { for (const b of batches) { fill(b.near, b, () => true); fill(b.far, b, () => !b.near); } dirty = false; }
        }
      }
    },
    // after the camera is placed: figures whose head would be more than ~14 px tall stay detailed
    late(t, c, camera) {
      if (lodMode !== "auto" || !camera) return;
      camera.getWorldPosition(cp);
      g.updateMatrixWorld(true);
      const viewH = c?.viewH || 540;
      const dNear = (0.25 * viewH) / (14 * 2 * Math.tan((camera.fov * DEG) / 2)) * (p.lodScale ?? 1);
      const d2 = dNear * dNear;
      let sig = "";
      const near = batches.map((b) => {
        const flags = new Uint8Array(b.m);
        for (let k = 0; k < b.m; k++) {
          wp.set(b.pos[k * 3], b.pos[k * 3 + 1], b.pos[k * 3 + 2]).applyMatrix4(g.matrixWorld);
          flags[k] = wp.distanceToSquared(cp) < d2 ? 1 : 0;
        }
        sig += flags.join("");
        return flags;
      });
      if (sig === lastSplit && !dirty) return;
      lastSplit = sig; dirty = false;
      batches.forEach((b, i) => { fill(b.near, b, (k) => near[i][k] === 1); fill(b.far, b, (k) => near[i][k] === 0); });
    },
  };
};

export function crowdShapeRequests(p, figureShapeRequests) {
  const styles = p.styles || [p.style || "civilian"];
  const looks = [...(p.lod === "far" ? [] : styles.flatMap((s) => crowdLooks(s))), ...(p.lod === "near" ? [] : styles.flatMap((s) => crowdLooks(s, true)))];
  return looks.flatMap((l) => figureShapeRequests(l));
}
