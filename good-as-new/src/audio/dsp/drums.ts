/**
 * Everything that is struck. Each body keeps ringing from stroke to stroke, as it does in reality:
 * a *tek* on top of a *düm* finds the skin already moving. Two outputs: the drum, and the metal,
 * wood and glass that the others play.
 */
import { CHUNK, Rand, lowpass } from './core.ts';
import { BODY_IDS, STROKES, bodyTones } from './drums-bodies.ts';
import type { BodyId, Stroke, StrokeId } from './drums-bodies.ts';

/** Strokes on one body that may overlap. */
const PULSES = 4;
/** The deepest tone starts this much higher after a hard stroke and falls back: the skin is stretched. */
const STRETCH = 0.2;
const FALL = 0.028;

/** One thing that rings. */
class Struck {
  readonly #rate: number;
  readonly count: number;
  readonly #hz: Float64Array;
  readonly #fade: Float64Array;
  readonly #gain: Float64Array;
  readonly #a1: Float64Array;
  readonly #a2: Float64Array;
  readonly #b: Float64Array;
  readonly #u: Float64Array;
  readonly #v: Float64Array;
  readonly #since = new Float64Array(PULSES).fill(Infinity);
  readonly #width = new Float64Array(PULSES);
  readonly #push = new Float64Array(PULSES);
  #next = 0;
  /** Samples a hand still lies on it, and how much faster it fades meanwhile. */
  #held = 0;
  #stays = 0;
  #sharp = 0;
  readonly #x = new Float64Array(2);
  readonly #falls: boolean;
  awake = false;

  constructor(rate: number, id: BodyId) {
    const list = bodyTones(id);
    this.#rate = rate;
    this.count = list.length;
    this.#falls = id === 'skin';
    this.#hz = Float64Array.from(list, (t) => t.hz);
    this.#fade = Float64Array.from(list, (t) => t.fade);
    this.#gain = Float64Array.from(list, (t) => t.gain);
    [this.#a1, this.#a2, this.#b, this.#u, this.#v] = [0, 0, 0, 0, 0].map(() => new Float64Array(this.count)) as
      [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array];
    this.#tune();
  }

  #tune(): void {
    for (let k = 0; k < this.count; k++) {
      const hz = k === 0 ? this.#hz[0]! * (1 + this.#sharp) : this.#hz[k]!;
      const r = Math.exp(-(this.#fade[k]! + this.#stays) / this.#rate);
      this.#a1[k] = 2 * r * Math.cos((2 * Math.PI * hz) / this.#rate);
      this.#a2[k] = -r * r;
    }
  }

  strike(wakes: readonly number[] | undefined, width: number, level: number, stays: number, chance: Rand): void {
    // Every finger lands somewhere else, so every tone answers a little differently.
    let sum = 0;
    let square = 0;
    for (let k = 0; k < this.count; k++) {
      const a = this.#gain[k]! * (wakes ? wakes[k] ?? 0 : 0.55 + 0.45 * chance.unit()) * (1 + 0.22 * chance.white());
      this.#b[k] = a / 2;
      const x = this.#hz[k]! * width;
      const share = Math.abs(x - 1) < 1e-3 ? 0.5 : Math.abs(Math.sin(Math.PI * x) / (Math.PI * x * (1 - x * x)));
      sum += a * share;
      square += (a * share) ** 2;
    }
    const slot = this.#next;
    this.#next = (slot + 1) % PULSES;
    this.#since[slot] = 0;
    this.#width[slot] = Math.max(3, width * this.#rate);
    this.#push[slot] = (level / Math.max(1e-6, 0.42 * sum + 0.5 * Math.sqrt(square))) * (2 / this.#width[slot]!);
    this.#stays = stays;
    this.#held = stays > 0 ? 0.1 * this.#rate : 0;
    if (this.#falls && wakes![0]! > 0.5) this.#sharp = Math.max(this.#sharp, STRETCH * Math.min(1, level * 1.6));
    this.#tune();
    this.awake = true;
  }

  /** Adds to `out`. */
  render(out: Float64Array, input: Float64Array, n: number): void {
    if (!this.awake) return;
    if (this.#held > 0) {
      this.#held -= n;
      if (this.#held <= 0) {
        this.#stays = 0;
        this.#tune();
      }
    }
    if (this.#sharp > 0) {
      this.#sharp *= Math.exp(-n / (FALL * this.#rate));
      if (this.#sharp < 1e-4) this.#sharp = 0;
      this.#tune();
    }
    input.fill(0, 0, n);
    let pressed = false;
    for (let p = 0; p < PULSES; p++) {
      const since = this.#since[p]!;
      const width = this.#width[p]!;
      if (since > width) continue;
      pressed = true;
      const push = this.#push[p]!;
      for (let i = 0; i < n && since + i <= width; i++) {
        input[i] = input[i]! + push * (0.5 - 0.5 * Math.cos((2 * Math.PI * (since + i)) / width));
      }
      this.#since[p] = since + n;
    }
    const x = this.#x;
    let energy = 0;
    for (let k = 0; k < this.count; k++) {
      const c1 = this.#a1[k]!;
      const c2 = this.#a2[k]!;
      const g = this.#b[k]!;
      let u = this.#u[k]!;
      let v = this.#v[k]!;
      if (pressed || x[0] !== 0 || x[1] !== 0) {
        let p = x[0]!;
        let q = x[1]!;
        for (let i = 0; i < n; i++) {
          const z = input[i]!;
          const y = c1 * u + c2 * v + g * (z - q);
          q = p;
          p = z;
          v = u;
          u = y;
          out[i] = out[i]! + y;
        }
      } else {
        if (Math.abs(u) + Math.abs(v) < 1e-8) continue;
        for (let i = 0; i < n; i++) {
          const y = c1 * u + c2 * v;
          v = u;
          u = y;
          out[i] = out[i]! + y;
        }
      }
      energy += Math.abs(u) + Math.abs(v);
      this.#u[k] = u;
      this.#v[k] = v;
    }
    x[1] = n > 1 ? input[n - 2]! : x[0]!;
    x[0] = input[n - 1]!;
    if (!pressed && energy < 1e-6) {
      this.awake = false;
      this.#u.fill(0);
      this.#v.fill(0);
      x.fill(0);
    }
  }
}

/** Short breath of noise: what skin, nail and wood add before anything rings. */
class Burst {
  readonly #rate: number;
  readonly #s = new Float64Array(6);

  constructor(rate: number) {
    this.#rate = rate;
  }

  /** Level, slow part, fast part, fading, corners below and above. */
  start([loud, from, to, seconds]: Stroke['noise'], level: number): void {
    if (loud === 0) return;
    const s = this.#s;
    s[0] = Math.max(s[0]!, loud * level * 2.2);
    s[3] = Math.exp(-1 / (seconds * this.#rate));
    s[4] = lowpass(from, this.#rate);
    s[5] = lowpass(to, this.#rate);
  }

  render(out: Float64Array, n: number, chance: Rand): void {
    const s = this.#s;
    if (s[0]! < 1e-7) return;
    let [level, slow, fast] = [s[0]!, s[1]!, s[2]!];
    for (let i = 0; i < n; i++) {
      fast += s[5]! * (chance.white() - fast);
      slow += s[4]! * (fast - slow);
      out[i] = out[i]! + (fast - slow) * level;
      level *= s[3]!;
    }
    [s[0], s[1], s[2]] = [level, slow, fast];
  }
}

export class Drums {
  readonly #things = new Map<BodyId, Struck>();
  readonly #others: readonly Struck[];
  readonly #skin: Struck;
  readonly #chance: Rand;
  readonly #noise: readonly [Burst, Burst];
  readonly #wet = new Float64Array(CHUNK);
  readonly #input = new Float64Array(CHUNK);

  constructor(sampleRate: number, seed = 911) {
    this.#chance = new Rand(seed);
    for (const id of BODY_IDS) this.#things.set(id, new Struck(sampleRate, id));
    this.#skin = this.#things.get('skin')!;
    this.#others = BODY_IDS.filter((id) => id !== 'skin').map((id) => this.#things.get(id)!);
    this.#noise = [new Burst(sampleRate), new Burst(sampleRate)];
  }

  /** `force` 0 to 1. Harder is louder and shorter, so brighter. */
  strike(id: StrokeId, force: number): void {
    const stroke: Stroke | undefined = STROKES[id];
    if (!stroke) return;
    const level = stroke.loud * force ** 1.3 * 0.42;
    const width = stroke.width * (1.5 - 0.55 * force) * (1 + 0.1 * this.#chance.white());
    this.#things.get(stroke.body)!.strike(stroke.wakes, width, level, stroke.stays ?? 0, this.#chance);
    if (stroke.also) this.#things.get(stroke.also)!.strike(undefined, width, level * 0.2, 0, this.#chance);
    this.#noise[stroke.body === 'skin' ? 0 : 1].start(stroke.noise, level);
  }

  /** Adds `n` samples, at most `CHUNK`, to the drum and to the rest. */
  render(drum: Float32Array, rest: Float32Array, at: number, n: number): void {
    const wet = this.#wet;
    wet.fill(0, 0, n);
    this.#skin.render(wet, this.#input, n);
    this.#noise[0].render(wet, n, this.#chance);
    for (let i = 0; i < n; i++) drum[at + i] = drum[at + i]! + wet[i]!;
    wet.fill(0, 0, n);
    for (const thing of this.#others) thing.render(wet, this.#input, n);
    this.#noise[1].render(wet, n, this.#chance);
    for (let i = 0; i < n; i++) rest[at + i] = rest[at + i]! + wet[i]!;
  }
}
