// Critically damped smoothing helpers for the cameras (zero allocation, stable for any dt).
//
// The spring is integrated implicitly (backward Euler on x'' = ω²(target − x) − 2ωx'), so a big
// frame hitch never overshoots or explodes. ω ≈ 4 / settle-time: ω = 8 settles in ~0.5 s.
import * as THREE from 'three';

/** One implicit critically damped spring step for a scalar. state = { x, v }. */
export function springScalar(state, target, omega, dt) {
  if (!(dt > 0)) return state.x;
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const x = (f * state.x + dt * state.v + hhoo * target) * detInv;
  const v = (state.v + hoo * (target - state.x)) * detInv;
  state.x = x;
  state.v = v;
  return x;
}

/** Vector3 critically damped spring: value follows a target. */
export class SpringVec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.value = new THREE.Vector3(x, y, z);
    this.velocity = new THREE.Vector3();
  }

  /** Jump to a value, at rest or already moving with `vel` (a cut onto a moving target). */
  snap(v, vel = null) {
    this.value.copy(v);
    if (vel) this.velocity.copy(vel);
    else this.velocity.set(0, 0, 0);
    return this.value;
  }

  step(target, omega, dt) {
    if (!(dt > 0)) return this.value;
    const f = 1 + 2 * dt * omega;
    const oo = omega * omega;
    const hoo = dt * oo;
    const hhoo = dt * hoo;
    const detInv = 1 / (f + hhoo);
    const p = this.value;
    const v = this.velocity;
    // unrolled per component (no per-frame arrays / strings)
    const x = p.x;
    const y = p.y;
    const z = p.z;
    p.x = (f * x + dt * v.x + hhoo * target.x) * detInv;
    p.y = (f * y + dt * v.y + hhoo * target.y) * detInv;
    p.z = (f * z + dt * v.z + hhoo * target.z) * detInv;
    v.x = (v.x + hoo * (target.x - x)) * detInv;
    v.y = (v.y + hoo * (target.y - y)) * detInv;
    v.z = (v.z + hoo * (target.z - z)) * detInv;
    return p;
  }
}

/**
 * Quaternion critically damped spring (component-wise in the target's hemisphere, renormalised).
 * Behaves like a smooth slerp with momentum; fine for the small per-frame differences of a camera.
 */
export class SpringQuat {
  constructor() {
    this.value = new THREE.Quaternion();
    this.velocity = new THREE.Vector4();
  }

  snap(q) {
    this.value.copy(q);
    this.velocity.set(0, 0, 0, 0);
    return this.value;
  }

  step(target, omega, dt) {
    if (!(dt > 0)) return this.value;
    const q = this.value;
    // keep the target in our hemisphere so the spring takes the short way round
    const sgn = q._x * target._x + q._y * target._y + q._z * target._z + q._w * target._w < 0 ? -1 : 1;
    const f = 1 + 2 * dt * omega;
    const oo = omega * omega;
    const hoo = dt * oo;
    const hhoo = dt * hoo;
    const detInv = 1 / (f + hhoo);
    const v = this.velocity;
    // unrolled per component (no per-frame arrays / strings); the private fields skip the
    // per-component onChange callbacks, normalize() fires it once
    const qx = q._x;
    const qy = q._y;
    const qz = q._z;
    const qw = q._w;
    const tx = target._x * sgn;
    const ty = target._y * sgn;
    const tz = target._z * sgn;
    const tw = target._w * sgn;
    q._x = (f * qx + dt * v.x + hhoo * tx) * detInv;
    q._y = (f * qy + dt * v.y + hhoo * ty) * detInv;
    q._z = (f * qz + dt * v.z + hhoo * tz) * detInv;
    q._w = (f * qw + dt * v.w + hhoo * tw) * detInv;
    v.x = (v.x + hoo * (tx - qx)) * detInv;
    v.y = (v.y + hoo * (ty - qy)) * detInv;
    v.z = (v.z + hoo * (tz - qz)) * detInv;
    v.w = (v.w + hoo * (tw - qw)) * detInv;
    q.normalize(); // also fires onChange callbacks
    return q;
  }
}

/** Frame-rate independent exponential approach factor. */
export function approach(rate, dt) {
  return 1 - Math.exp(-rate * Math.max(dt, 0));
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
