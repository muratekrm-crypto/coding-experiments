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

  /** Jump to a value with zero velocity. */
  snap(v) {
    this.value.copy(v);
    this.velocity.set(0, 0, 0);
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
    for (const k of ['x', 'y', 'z']) {
      const x = p[k];
      const vv = v[k];
      p[k] = (f * x + dt * vv + hhoo * target[k]) * detInv;
      v[k] = (vv + hoo * (target[k] - x)) * detInv;
    }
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
    const sgn = q.x * target.x + q.y * target.y + q.z * target.z + q.w * target.w < 0 ? -1 : 1;
    const f = 1 + 2 * dt * omega;
    const oo = omega * omega;
    const hoo = dt * oo;
    const hhoo = dt * hoo;
    const detInv = 1 / (f + hhoo);
    const v = this.velocity;
    const comps = ['x', 'y', 'z', 'w'];
    for (const k of comps) {
      const x = q['_' + k];
      const t = target['_' + k] * sgn;
      const vv = v[k];
      q['_' + k] = (f * x + dt * vv + hhoo * t) * detInv;
      v[k] = (vv + hoo * (t - x)) * detInv;
    }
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
