// Critically damped smoothing (Game Programming Gems 4, "SmoothCD"): frame-rate independent,
// no overshoot, keeps velocity between frames. smoothTime ≈ time to (mostly) reach the target.
import * as THREE from 'three';

const TAU = Math.PI * 2;

/** One SmoothCD step. Returns the new value; writes the new velocity into state.v. */
export function smoothCD(x, target, state, smoothTime, dt) {
  if (dt <= 0) return x;
  const omega = 2 / Math.max(smoothTime, 1e-4);
  const k = omega * dt;
  const exp = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
  const change = x - target;
  const temp = (state.v + omega * change) * dt;
  state.v = (state.v - omega * temp) * exp;
  return target + (change + temp) * exp;
}

export class Spring {
  constructor(x = 0) {
    this.x = x;
    this.v = 0;
  }

  reset(x) {
    this.x = x;
    this.v = 0;
    return this;
  }

  step(target, smoothTime, dt) {
    this.x = smoothCD(this.x, target, this, smoothTime, dt);
    return this.x;
  }
}

/** Spring on an angle (radians): always takes the short way round. */
export class AngleSpring extends Spring {
  step(target, smoothTime, dt) {
    let d = target - this.x;
    d -= TAU * Math.round(d / TAU);
    this.x = smoothCD(this.x, this.x + d, this, smoothTime, dt);
    return this.x;
  }
}

export class VecSpring {
  constructor() {
    this.x = new THREE.Vector3();
    this.sx = { v: 0 };
    this.sy = { v: 0 };
    this.sz = { v: 0 };
  }

  reset(v) {
    this.x.copy(v);
    this.sx.v = this.sy.v = this.sz.v = 0;
    return this;
  }

  step(target, smoothTime, dt) {
    this.x.set(
      smoothCD(this.x.x, target.x, this.sx, smoothTime, dt),
      smoothCD(this.x.y, target.y, this.sy, smoothTime, dt),
      smoothCD(this.x.z, target.z, this.sz, smoothTime, dt),
    );
    return this.x;
  }
}

export const smoothstep = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Wraps an angle to (-π, π]. */
export function wrapAngle(a) {
  return a - TAU * Math.round(a / TAU);
}
