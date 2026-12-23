/** The wall of the belly, measured: places by distance along it, with the direction that points outwards. */
export class WallPath {
  /** Every STEP units: x, y, outward normal. */
  private x = new Float32Array(1024);
  private y = new Float32Array(1024);
  private nx = new Float32Array(1024);
  private ny = new Float32Array(1024);
  n = 0;
  length = 0;
  /** Distances of the four corners: rear top, front top, front bottom, rear bottom. */
  readonly corner = new Float32Array(4);
  /** Distance of every point that was given to `set`. */
  private given = new Float32Array(512);
  private givenN = 0;

  set(p: ArrayLike<number>, corners: ArrayLike<number>, step = 9): void {
    const m = p.length / 2;
    let total = 0;
    for (let i = 1; i < m; i++) total += Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!);
    if (this.given.length < m) this.given = new Float32Array(m * 2);
    this.givenN = m;
    this.given[0] = 0;
    const n = Math.min(this.x.length, Math.max(8, Math.round(total / step) + 1));
    const gap = total / (n - 1);
    let k = 0;
    let s = 0;
    let c = 0;
    const mark = (i: number): void => {
      while (c < 4 && corners[c]! <= i) this.corner[c++] = s;
    };
    mark(0);
    for (let i = 1; i < m && k < n; i++) {
      const x0 = p[i * 2 - 2]!;
      const y0 = p[i * 2 - 1]!;
      const dx = p[i * 2]! - x0;
      const dy = p[i * 2 + 1]! - y0;
      const d = Math.hypot(dx, dy);
      while (k < n && k * gap <= s + d + 1e-6) {
        const t = d > 0 ? (k * gap - s) / d : 0;
        this.x[k] = x0 + dx * t;
        this.y[k] = y0 + dy * t;
        k++;
      }
      s += d;
      this.given[i] = s;
      mark(i);
    }
    while (k < n) {
      this.x[k] = p[m * 2 - 2]!;
      this.y[k] = p[m * 2 - 1]!;
      k++;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2);
      const b = Math.min(n - 1, i + 2);
      const tx = this.x[b]! - this.x[a]!;
      const ty = this.y[b]! - this.y[a]!;
      const l = Math.hypot(tx, ty) || 1;
      this.nx[i] = ty / l;
      this.ny[i] = -tx / l;
    }
    this.n = n;
    this.length = total;
  }

  /** Distance along the wall of a place in the given outline, as a (fractional) point number. */
  distance(i: number): number {
    const k = Math.max(0, Math.min(this.givenN - 1.001, i));
    const f = Math.floor(k);
    return this.given[f]! + (this.given[f + 1]! - this.given[f]!) * (k - f);
  }

  /** The point at distance `s`, `out` units outside the wall. */
  at(s: number, out: number, o: { x: number; y: number }): void {
    const f = (Math.max(0, Math.min(1, s / this.length)) * (this.n - 1)) || 0;
    const i = Math.min(this.n - 2, Math.floor(f));
    const t = f - i;
    const nx = this.nx[i]! * (1 - t) + this.nx[i + 1]! * t;
    const ny = this.ny[i]! * (1 - t) + this.ny[i + 1]! * t;
    const l = Math.hypot(nx, ny) || 1;
    o.x = this.x[i]! * (1 - t) + this.x[i + 1]! * t + (nx / l) * out;
    o.y = this.y[i]! * (1 - t) + this.y[i + 1]! * t + (ny / l) * out;
  }

  /** Direction of travel at `s`, in radians. */
  angle(s: number): number {
    const i = Math.round(Math.max(0, Math.min(1, s / this.length)) * (this.n - 1));
    return Math.atan2(this.nx[i]!, -this.ny[i]!);
  }
}
