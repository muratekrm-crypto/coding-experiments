/**
 * The skin of a liquid in something round, and how it answers what shakes it. Pure numbers.
 *
 * A glass has its own notes, like a bell: rings that rise and fall (m = 0), a tilt from side to side
 * (m = 1), a saddle, a clover. How fast each swings follows from the size of the glass alone, water
 * waves of a few centimetres being half weight and half skin. In a tea glass the first ring swings
 * seven times a second. That is how often a cylinder fires at idle, so tea knows at once when one
 * of them doesn't.
 */

/**
 * Zeros of J'm, where the waves stand level at the wall, and how willingly each swings. From below
 * only rings rise. From the side everything tilts, and what that throws up at the wall breaks into
 * finer shapes.
 */
const NOTES: readonly (readonly [m: number, x: number, willing: number])[] = [
  [0, 3.8317, 0.36], [0, 7.0156, 0.36], [0, 10.1735, 0.36], [0, 13.3237, 0.36], [0, 16.4706, 0.6], [0, 19.6159, 0.5],
  [1, 1.8412, 1], [1, 5.3314, 0.5], [1, 8.5363, 0.5], [2, 3.0542, 0.3], [2, 6.7061, 0.3], [3, 4.2012, 0.2], [3, 8.0152, 0.2],
];
const GRAVITY = 9.81;
/** Surface tension over density, m³/s². */
const SKIN = 6.5e-5;
const TAU = 2 * Math.PI;

/** Bessel's function by its integral, which is exact enough with so few waves. */
export function bessel(m: number, x: number): number {
  const many = 32;
  let sum = 0;
  for (let i = 0; i < many; i++) {
    const a = ((i + 0.5) / many) * Math.PI;
    sum += Math.cos(m * a - x * Math.sin(a));
  }
  return sum / many;
}

interface Note {
  m: number;
  k: number;
  willing: number;
  /** Radians a second, and how fast it dies. */
  fast: number;
  dies: number;
  /** Height at the wall is this times what `up` and `side` say. */
  size: number;
  /** Metres and metres a second along the way in which it was pushed, and across it. */
  up: number;
  upSpeed: number;
  side: number;
  sideSpeed: number;
}

export class Waves {
  readonly radius: number;
  readonly #notes: readonly Note[];

  constructor(radius: number, depth: number) {
    this.radius = radius;
    this.#notes = NOTES.map(([m, x, willing]) => {
      const k = x / radius;
      const fast = Math.sqrt((GRAVITY * k + SKIN * k ** 3) * Math.tanh(k * depth));
      return { m, k, willing, fast, dies: 1.5 + 2.6e-5 * k * k, size: 1 / Math.max(...Array.from({ length: 20 }, (_, i) => Math.abs(bessel(m, (x * i) / 19)))), up: 0, upSpeed: 0, side: 0, sideSpeed: 0 };
    });
  }

  /** Swings a second of its notes, for whoever wants to check that against a real glass. */
  get hertz(): readonly { m: number; hz: number }[] {
    return this.#notes.map(({ m, fast }) => ({ m, hz: fast / TAU }));
  }

  /** `lift`: what pushes the glass up and down, m/s². `x`, `z`: what pushes it aside. */
  step(dt: number, lift: number, x: number, z: number): void {
    for (const note of this.#notes) {
      const { m, k, willing, fast, dies } = note;
      const [along, across] = m === 0 ? [willing * lift, 0] : [willing * x, willing * z];
      note.upSpeed += (along - fast * fast * note.up - 2 * dies * note.upSpeed) * dt;
      note.sideSpeed += (across - fast * fast * note.side - 2 * dies * note.sideSpeed) * dt;
      // Nothing in a glass gets steeper than this without spilling.
      const most = Math.min(0.0045, 0.42 / k);
      note.up = Math.max(-most, Math.min(most, note.up + note.upSpeed * dt));
      note.side = Math.max(-most, Math.min(most, note.side + note.sideSpeed * dt));
    }
  }

  /** What each note does at so many places from the middle, for `heights`. */
  table(radii: readonly number[]): Float32Array {
    const out = new Float32Array(this.#notes.length * radii.length * 2);
    this.#notes.forEach(({ m, k, size }, n) => radii.forEach((r, i) => {
      const at = (n * radii.length + i) * 2;
      out[at] = bessel(m, k * r) * size;
      out[at + 1] = (bessel(m, k * (r + 1e-5)) - bessel(m, k * (r - 1e-5))) * size / 2e-5;
    }));
    return out;
  }

  /** Height, slope outwards and slope round, for every place and every direction. */
  heights(table: Float32Array, radii: readonly number[], sectors: number, put: (ring: number, sector: number, high: number, outward: number, around: number) => void): void {
    const round = Float64Array.from({ length: sectors * 2 }, (_, i) => (i % 2 === 0 ? Math.cos : Math.sin)(((i >> 1) / sectors) * TAU));
    for (let i = 0; i < radii.length; i++) {
      const r = Math.max(1e-4, radii[i] as number);
      for (let s = 0; s < sectors; s++) {
        let high = 0;
        let outward = 0;
        let around = 0;
        for (let n = 0; n < this.#notes.length; n++) {
          const { m, up, side } = this.#notes[n] as Note;
          const at = (n * radii.length + i) * 2;
          const c = round[((m * s) % sectors) * 2] as number;
          const d = round[((m * s) % sectors) * 2 + 1] as number;
          const swing = up * c + side * d;
          high += (table[at] as number) * swing;
          outward += (table[at + 1] as number) * swing;
          if (m > 0) around += ((table[at] as number) * m * (side * c - up * d)) / r;
        }
        put(i, s, high, outward, around);
      }
    }
  }

  /** Metres from the lowest to the highest place at the wall and in the middle. */
  get unrest(): number {
    let sum = 0;
    for (const { up, side } of this.#notes) sum += Math.hypot(up, side);
    return sum;
  }

  /** How much of each note there is just now. */
  get swings(): readonly { m: number; hz: number; high: number }[] {
    return this.#notes.map(({ m, fast, up, side }) => ({ m, hz: fast / TAU, high: m === 0 ? up : Math.hypot(up, side) }));
  }
}

/** A cylinder as tea feels it: when in the cycle it fires, 0 to 2 turns of the crank. */
export interface Push { fires: number; push: number }

/**
 * What the engine does to a glass that stands on it, m/s², from where the crank is. Each push is a
 * bump. What is the same for all of them only trembles; what one of them does otherwise also comes
 * from its corner.
 */
export function engineLift(cylinders: readonly Push[], crank: number): { lift: number; x: number; z: number } {
  const mean = cylinders.reduce((sum, { push }) => sum + push, 0) / (cylinders.length || 1);
  let [lift, x, z] = [0, 0, 0];
  cylinders.forEach(({ fires, push }, i) => {
    const since = (((crank - fires) % 2) + 2) % 2;
    const wide = 2 / cylinders.length;
    const bump = since < wide ? Math.sin((Math.PI * since) / wide) ** 2 : 0;
    lift += push * (bump - 0.5 / cylinders.length);
    // The engine stands lengthways: first cylinder in front.
    const corner = 0.7 + (i / Math.max(1, cylinders.length - 1)) * 2.2;
    x += (push - mean) * bump * Math.cos(corner);
    z += (push - mean) * bump * Math.sin(corner);
  });
  return { lift, x, z };
}
