/**
 * Damped springs, solved exactly. They cannot blow up at any dt, and two steps of 8 ms give the same result as one of 16.
 *
 * `freq` is in wobbles per second (higher = snappier). `damping` is the ratio: 1 = critical, arrives without overshoot;
 * 0.2 = jelly; 0.5 = one lively overshoot.
 */
export interface SpringOpts {
  freq?: number;
  damping?: number;
}

/** x' = xx*x + xv*v ; v' = vx*x + vv*v, where x is the distance from the target. For hot loops: compute once per dt. */
export interface SpringCoeffs {
  xx: number;
  xv: number;
  vx: number;
  vv: number;
}

export function springCoeffs(freq: number, damping: number, dt: number): SpringCoeffs {
  const w = 2 * Math.PI * freq;
  if (!(w > 0) || !(dt > 0)) return { xx: 1, xv: dt > 0 ? dt : 0, vx: 0, vv: 1 };
  const z = Math.max(0, damping);
  if (Math.abs(z - 1) < 1e-4) {
    const e = Math.exp(-w * dt);
    return { xx: e * (1 + w * dt), xv: e * dt, vx: -e * w * w * dt, vv: e * (1 - w * dt) };
  }
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    const e = Math.exp(-z * w * dt);
    const c = Math.cos(wd * dt);
    const s = Math.sin(wd * dt) / wd;
    return { xx: e * (c + z * w * s), xv: e * s, vx: -e * w * w * s, vv: e * (c - z * w * s) };
  }
  const q = w * Math.sqrt(z * z - 1);
  const r1 = -z * w + q;
  const r2 = -z * w - q;
  const e1 = Math.exp(r1 * dt);
  const e2 = Math.exp(r2 * dt);
  const k = 1 / (r1 - r2);
  return { xx: k * (r1 * e2 - r2 * e1), xv: k * (e1 - e2), vx: k * r1 * r2 * (e2 - e1), vv: k * (r1 * e1 - r2 * e2) };
}

/** One number on a spring. Set `target`; call `step(dt)` with seconds; read `value`. */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  private _freq: number;
  private _damping: number;
  private forDt = -1;
  private k: SpringCoeffs = { xx: 1, xv: 0, vx: 0, vv: 1 };

  constructor(value = 0, opts: SpringOpts = {}) {
    this.value = this.target = value;
    this._freq = opts.freq ?? 3;
    this._damping = opts.damping ?? 1;
  }

  get freq(): number {
    return this._freq;
  }
  set freq(f: number) {
    if (f !== this._freq) {
      this._freq = f;
      this.forDt = -1;
    }
  }
  get damping(): number {
    return this._damping;
  }
  set damping(z: number) {
    if (z !== this._damping) {
      this._damping = z;
      this.forDt = -1;
    }
  }

  step(dt: number): number {
    if (dt !== this.forDt) {
      this.k = springCoeffs(this._freq, this._damping, dt);
      this.forDt = dt;
    }
    const k = this.k;
    const x = this.value - this.target;
    const v = this.velocity;
    this.value = this.target + k.xx * x + k.xv * v;
    this.velocity = k.vx * x + k.vv * v;
    return this.value;
  }

  /** Hit it: adds speed, in units per second. */
  kick(velocity: number): void {
    this.velocity += velocity;
  }

  /** Jump there and stand still. */
  snap(value: number): void {
    this.value = this.target = value;
    this.velocity = 0;
  }

  settled(eps = 1e-3): boolean {
    return Math.abs(this.value - this.target) < eps && Math.abs(this.velocity) < eps * 10;
  }
}

/** A point on a spring. */
export class Spring2 {
  readonly sx: Spring;
  readonly sy: Spring;

  constructor(x = 0, y = 0, opts: SpringOpts = {}) {
    this.sx = new Spring(x, opts);
    this.sy = new Spring(y, opts);
  }

  get x(): number {
    return this.sx.value;
  }
  get y(): number {
    return this.sy.value;
  }
  get vx(): number {
    return this.sx.velocity;
  }
  get vy(): number {
    return this.sy.velocity;
  }

  to(x: number, y: number): void {
    this.sx.target = x;
    this.sy.target = y;
  }
  kick(vx: number, vy: number): void {
    this.sx.kick(vx);
    this.sy.kick(vy);
  }
  snap(x: number, y: number): void {
    this.sx.snap(x);
    this.sy.snap(y);
  }
  step(dt: number): void {
    this.sx.step(dt);
    this.sy.step(dt);
  }
}

/** Move `value` towards `target`, covering half of the way every `halfLife` seconds. The same at any frame rate. */
export function approach(value: number, target: number, halfLife: number, dt: number): number {
  return halfLife <= 0 ? target : target + (value - target) * Math.pow(2, -dt / halfLife);
}
