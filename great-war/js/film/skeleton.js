// The figures' joint layout and the bind pose the sculpted bodies are skinned in.
// Shared by the main thread (figures.js) and the shape workers (body.js).
import * as THREE from "../vendor/three.module.min.js";

// Joint layout for a 1.76 m adult (parent, offset from parent); scaled by height.
export const JOINTS = {
  hips: [null, 0, 0.93, 0],
  spine: ["hips", 0, 0.1, 0],
  chest: ["spine", 0, 0.2, 0],
  neck: ["chest", 0, 0.255, 0.0],
  head: ["neck", 0, 0.085, 0.01],
  shL: ["chest", 0.182, 0.195, -0.01],
  elL: ["shL", 0, -0.285, 0],
  wrL: ["elL", 0, -0.255, 0],
  shR: ["chest", -0.182, 0.195, -0.01],
  elR: ["shR", 0, -0.285, 0],
  wrR: ["elR", 0, -0.255, 0],
  hipL: ["hips", 0.095, -0.03, 0],
  knL: ["hipL", 0, -0.43, 0],
  anL: ["knL", 0, -0.405, 0],
  hipR: ["hips", -0.095, -0.03, 0],
  knR: ["hipR", 0, -0.43, 0],
  anR: ["knR", 0, -0.405, 0],
};
export const BONES = Object.keys(JOINTS);
export const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b, i]));

// Arms lowered 38 degrees from horizontal-out, elbows slightly bent, legs a little apart:
// far enough apart for clean skin weights, close enough that shoulders deform well.
export const BIND = { shL: [0, 0, 52], shR: [0, 0, -52], elL: [-8, 0, 0], elR: [-8, 0, 0], hipL: [0, 0, 5], hipR: [0, 0, -5] };

const DEG = Math.PI / 180;

// World matrices of every joint in a pose (degrees per bone, Euler "ZXY"), unscaled.
export function jointMatrices(pose = BIND, k = 1) {
  const out = {};
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (const name of BONES) {
    const [parent, x, y, z] = JOINTS[name];
    const r = pose[name] || [0, 0, 0];
    e.set(r[0] * DEG, r[1] * DEG, r[2] * DEG, "ZXY");
    q.setFromEuler(e);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x * k, y * k, z * k), q, one);
    out[name] = parent ? new THREE.Matrix4().multiplyMatrices(out[parent], local) : local;
  }
  return out;
}
