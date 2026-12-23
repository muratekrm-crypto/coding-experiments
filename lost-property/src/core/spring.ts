/**
 * Damped springs. f is the frequency in Hz (how strong), z the damping (1 = no overshoot, less = bouncier).
 * The fixed inner step makes them behave the same at any frame rate.
 */
export interface Feel { f: number; z: number }

/** Starting values from docs/notes/feel-sound-look.md, section 2. */
export const FEEL = {
  lift: { f: 9, z: .75 }, paper: { f: 5, z: .5 }, heavy: { f: 7, z: .8 }, settle: { f: 3.4, z: .86 }, fly: { f: 4.6, z: .9 }, nudge: { f: 12, z: .7 }, shadow: { f: 6, z: 1 }, lamp: { f: 7, z: .82 },
} satisfies Record<string, Feel>;

const INNER = 1 / 240;

export class Spring {
  v = 0; to: number;
  constructor(public x: number, public feel: Feel = FEEL.lift, private readonly eps = .01) { this.to = x; }
  /** Moves on by dt seconds. Returns true while it has not come to rest. */
  step(dt: number): boolean {
    const w = 2 * Math.PI * this.feel.f, z = this.feel.z, n = Math.max(1, Math.ceil(dt / INNER - 1e-6)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (w * w * (this.to - this.x) - 2 * z * w * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.to - this.x) < this.eps && Math.abs(this.v) < this.eps * 12) { this.x = this.to; this.v = 0; return false; }
    return true;
  }
  /** Goes there at once. */
  jump(x: number) { this.x = this.to = x; this.v = 0; return this; }
  get still() { return this.x === this.to && this.v === 0; }
}
