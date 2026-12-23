/**
 * Plucked strings on a wooden body. Every string is a loop as long as one swing, in which a wave
 * runs round and loses a little each time, treble first. All strings stand on one bridge, and that
 * is where the life comes from: two strings of a course pull at it together, tire quickly, drift
 * apart and go on ringing against each other, and those nobody touched begin to hum along.
 *
 * The hand is outside: it plucks, presses down another fret, slides, damps. See `music/hand-saz.ts`.
 */
import { CHUNK, Modes, Rand, clamp, lowpass } from './core.ts';

export interface StringSpec {
  /** Pitch as a multiple of the course's: 1, or 0.5 for the wound string an octave lower. */
  readonly ratio: number;
  /** How far it is out of tune, in cents. Nobody's strings agree. */
  readonly cents: number;
  /** Seconds until it is a thousand times weaker, at 250 Hz. */
  readonly ring: number;
  /** The same for its treble, at 3,000 Hz. */
  readonly bright: number;
  readonly loud: number;
}

export interface StringsBuild {
  /** The strings of each course, in the order a stroke downwards meets them. */
  readonly courses: readonly (readonly StringSpec[])[];
  /** Pitch of each open course in Hz. */
  readonly open: readonly number[];
  /** Tones of the body: Hz, loss, gain. */
  readonly body: readonly (readonly [hz: number, loss: number, gain: number])[];
  /** Share of a wave that the bridge passes on to all other strings. */
  readonly bridge: number;
  /** Below this the body gives nothing back. Hz. */
  readonly deep: number;
  /** How much of the string is heard without the body, as treble. */
  readonly air: number;
  /** Seconds the plectrum or finger needs to slip off, played softly. */
  readonly slip: number;
  /** Loudness of the plectrum itself: its scratch, and its tap on the wood. */
  readonly scratch: number;
  readonly tap: number;
  /** Cents a hard stroke pulls the string sharp. */
  readonly stretch: number;
  /** Seconds between two strings of a stroke that goes across. */
  readonly spread: number;
  readonly level: number;
}

export interface Pluck {
  course: number;
  hz: number;
  /** 0 to 1. */
  force: number;
  /** Where: distance from the bridge as a share of the string. */
  place: number;
  /** Upwards strokes meet the strings the other way round, and lighter. */
  up: boolean;
}

/** No stroke under way. */
const NOT = 1e9;
/** Lowest pitch a loop has room for. */
const LOWEST = 30;

export class Strings {
  readonly #build: StringsBuild;
  readonly #rate: number;
  readonly #rand: Rand;
  readonly #count: number;
  readonly #size: number;
  readonly #lines: Float64Array;
  #at = 0;

  /** Where each course's strings begin in the lists below. */
  readonly #first: readonly number[];
  readonly #spec: readonly StringSpec[];
  readonly #hz: Float64Array;
  readonly #delay: Float64Array;
  /** Delay it is on its way to, and how much of the way it goes per sample. */
  readonly #goal: Float64Array;
  readonly #pace: Float64Array;
  readonly #gain: Float64Array;
  readonly #dull: Float64Array;
  readonly #low: Float64Array;
  readonly #energy: Float64Array;
  /** A finger or a plectrum lying on the string: samples left and what is lost meanwhile. */
  readonly #held: Float64Array;
  readonly #hold: Float64Array;
  readonly #touch: Float64Array;

  // A pluck under way: samples since it began (negative: still to come), length, strength, distance.
  readonly #since: Float64Array;
  readonly #width: Float64Array;
  readonly #push: Float64Array;
  readonly #back: Float64Array;
  readonly #grit: Float64Array;

  readonly #body: Modes;
  readonly #sum = new Float64Array(CHUNK);
  readonly #drive = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);
  /** Bridge as felt by the others, force on the body, its slow part, plectrum noise and its colour. */
  readonly #s = new Float64Array(8);
  #awake = 0;

  constructor(sampleRate: number, build: StringsBuild, seed = 77) {
    this.#rate = sampleRate;
    this.#build = build;
    this.#rand = new Rand(seed);
    const first: number[] = [];
    const spec: StringSpec[] = [];
    for (const course of build.courses) {
      first.push(spec.length);
      spec.push(...course);
    }
    first.push(spec.length);
    this.#first = first;
    this.#spec = spec;
    const n = spec.length;
    this.#count = n;
    this.#size = 1 << Math.ceil(Math.log2(sampleRate / LOWEST + 8));
    this.#lines = new Float64Array(this.#size * n);
    const row = () => new Float64Array(n);
    [this.#hz, this.#delay, this.#goal, this.#pace] = [row(), row(), row(), row()];
    [this.#gain, this.#dull, this.#low, this.#energy] = [row(), row(), row(), row()];
    [this.#held, this.#hold, this.#touch] = [row(), row().fill(1), row().fill(1)];
    [this.#since, this.#width, this.#push, this.#back, this.#grit] = [row().fill(NOT), row(), row(), row(), row()];
    this.#body = new Modes(sampleRate, build.body.length);
    build.body.forEach(([hz, loss, gain], k) => this.#body.tune(k, hz, loss, gain));
    build.open.forEach((hz, course) => this.#stop(course, hz, 0));
  }

  /** Something still sounds. */
  get awake(): boolean {
    return this.#awake > 0;
  }

  /** Shortens a course to this pitch. Zero seconds: at once, before a stroke. */
  #stop(course: number, hz: number, seconds: number): void {
    for (let k = this.#first[course]!; k < this.#first[course + 1]!; k++) {
      const { ratio, cents, ring, bright } = this.#spec[k]!;
      const f = clamp(hz * ratio * 2 ** (cents / 1200), LOWEST, this.#rate / 8);
      this.#hz[k] = f;
      // How much of the treble goes per round, from the two times.
      const w = (2 * Math.PI * f) / this.#rate;
      const lost = (seconds: number) => 10 ** (-3 / (seconds * f));
      const whole = lost(ring * Math.sqrt(250 / f));
      const treble = 1 - Math.cos((2 * Math.PI * 3000) / this.#rate);
      const need = Math.max(1e-6, (whole / lost(bright)) ** 2 - 1) / (2 * treble);
      const p = 1 + 0.5 / need - Math.sqrt((1 + 0.5 / need) ** 2 - 1);
      this.#dull[k] = p;
      const passed = (1 - p) / Math.hypot(1 - p * Math.cos(w), p * Math.sin(w));
      this.#gain[k] = Math.min(0.99995, whole / passed);
      const late = Math.atan2(p * Math.sin(w), 1 - p * Math.cos(w)) / w;
      this.#goal[k] = this.#rate / f - late;
      if (seconds > 0) this.#pace[k] = (this.#goal[k]! - this.#delay[k]!) / (seconds * this.#rate);
      else this.#jump(k);
    }
  }

  /** On a string that is as good as silent the finger is simply there; else it takes 2 ms. */
  #jump(k: number): void {
    if (this.#energy[k]! < 1e-9 || this.#delay[k] === 0) {
      this.#delay[k] = this.#goal[k]!;
      this.#pace[k] = 0;
    } else this.#pace[k] = (this.#goal[k]! - this.#delay[k]!) / (0.002 * this.#rate);
  }

  pluck({ course, hz, force, place, up }: Pluck): void {
    if (!(course in this.#build.courses)) return;
    this.#stop(course, hz, 0);
    const from = this.#first[course]!;
    const to = this.#first[course + 1]!;
    const { slip, spread, scratch } = this.#build;
    for (let k = from; k < to; k++) {
      const order = up ? to - 1 - k : k - from;
      const spec = this.#spec[k]!;
      const own = force * (1 + 0.16 * this.#rand.white()) * (up && order > 0 ? 0.62 : 1);
      this.#since[k] = -order * spread * (1 + 0.3 * this.#rand.white()) * this.#rate * (1.25 - 0.5 * force);
      // A hard stroke lets go faster, and that is what makes it bright.
      this.#width[k] = Math.max(3, slip * (1.45 - force) * (1 + 0.12 * this.#rand.white()) * this.#rate);
      this.#push[k] = own * spec.loud * (up ? -1 : 1);
      this.#back[k] = clamp(place * (1 + 0.07 * this.#rand.white()), 0.02, 0.5) * this.#delay[k]!;
      this.#grit[k] = scratch * (0.45 + 0.55 * force);
      // The plectrum lies on the string for a moment and stops most of what was there.
      this.#held[k] = Math.max(0, -this.#since[k]!) + 0.0035 * this.#rate;
      this.#hold[k] = 0.55;
    }
    const s = this.#s;
    s[5] = Math.max(s[5]!, this.#build.tap * force * (up ? 0.5 : 1));
    this.#awake = this.#rate;
  }

  /**
   * Another fret without a stroke: hammered on, pulled off, or slid to in `seconds`. The finger
   * itself gives the string a little push.
   */
  fret(course: number, hz: number, seconds: number, force: number): void {
    if (!(course in this.#build.courses)) return;
    this.#stop(course, hz, Math.max(0.0015, seconds));
    if (force <= 0) return;
    for (let k = this.#first[course]!; k < this.#first[course + 1]!; k++) {
      this.#since[k] = 0;
      this.#width[k] = 0.0011 * this.#rate;
      this.#push[k] = 0.4 * force * this.#spec[k]!.loud;
      this.#back[k] = 0.45 * this.#goal[k]!;
      this.#grit[k] = 0;
    }
    this.#awake = this.#rate;
  }

  /** The hand lies down on a course: 0 not at all, 1 firmly. It stays until the next stroke. */
  damp(course: number, firmly: number): void {
    if (!(course in this.#build.courses)) return;
    for (let k = this.#first[course]!; k < this.#first[course + 1]!; k++) {
      this.#held[k] = Infinity;
      // Per swing, so that a low string is stilled as quickly as a high one.
      this.#hold[k] = Math.exp((-firmly * 60) / this.#hz[k]!);
    }
  }

  /** Adds `n` samples, at most `CHUNK`. */
  render(out: Float32Array, at: number, n: number): void {
    if (this.#awake <= 0) return;
    const { bridge, deep, air, level, stretch } = this.#build;
    const rate = this.#rate;
    const mask = this.#size - 1;
    const lines = this.#lines;
    const sum = this.#sum;
    const s = this.#s;
    sum.fill(0, 0, n);
    // The bridge answers a sample later, and not to the highest treble.
    const give = lowpass(5200, rate);
    let loudest = 0;
    let scratch = 0;
    const touching = 1 - Math.exp(-1 / (0.0012 * rate));

    const count = this.#count;
    const size = this.#size;
    const start = this.#at;
    // Local names: this loop is most of what the band costs.
    const [delays, goals, paces, energies] = [this.#delay, this.#goal, this.#pace, this.#energy];
    const [dulls, lows, gains] = [this.#dull, this.#low, this.#gain];
    const [helds, holds, touches, sinces] = [this.#held, this.#hold, this.#touch, this.#since];
    const [widths, pushes, backs, grits] = [this.#width, this.#push, this.#back, this.#grit];
    const pull = stretch * 5.78e-4;
    let felt = s[0]!;
    for (let i = 0; i < n; i++) {
      const here = (start + i) & mask;
      let all = 0;
      for (let k = 0; k < count; k++) {
        const base = k * size;
        let delay = delays[k]!;
        const pace = paces[k]!;
        if (pace !== 0) {
          delay += pace;
          const goal = goals[k]!;
          if (pace > 0 ? delay >= goal : delay <= goal) {
            delay = goal;
            paces[k] = 0;
          }
          delays[k] = delay;
        }
        const long = delay * (1 - energies[k]! * pull);
        const whole = (long | 0) - 1;
        // Four points and a curve through them: nothing gets lost between two samples.
        const d = long - whole;
        const d1 = d - 1;
        const d2 = d - 2;
        const d3 = d - 3;
        const from = here - whole;
        const y = (-lines[base + (from & mask)]! * d1 * d2 * d3 + lines[base + ((from - 3) & mask)]! * d * d1 * d2) / 6
          + (lines[base + ((from - 1) & mask)]! * d2 - lines[base + ((from - 2) & mask)]! * d1) * d * d3 * 0.5;
        const low = y + dulls[k]! * (lows[k]! - y);
        lows[k] = low;
        const held = helds[k]!;
        let touch = touches[k]!;
        if (held > 0) {
          helds[k] = held - 1;
          touch += touching * (holds[k]! - touch);
        } else touch += touching * (1 - touch);
        touches[k] = touch;
        let x = low * gains[k]! * touch - bridge * felt;

        const since = sinces[k]!;
        if (since < NOT) {
          const width = widths[k]!;
          const push = (pushes[k]! * 24) / width;
          if (since >= 0 && since < width) {
            const shape = 0.5 - 0.5 * Math.cos((2 * Math.PI * since) / width);
            x += push * shape;
            scratch += Math.abs(pushes[k]!) * shape * grits[k]!;
          }
          // The same wave ran the other way first, and comes back from the bridge upside down.
          const later = since - backs[k]!;
          if (later >= 0 && later < width) x -= push * (0.5 - 0.5 * Math.cos((2 * Math.PI * later) / width));
          sinces[k] = later > width ? NOT : since + 1;
        }
        lines[base + here] = x;
        all += x;
      }
      felt += give * (all - felt);
      sum[i] = all;
    }
    this.#at = (this.#at + n) & mask;
    s[0] = Math.abs(felt) < 1e-20 ? 0 : felt;

    // How hard each string swings pulls it sharp. Once per chunk is plenty.
    for (let k = 0; k < count; k++) {
      const base = k * this.#size;
      const long = Math.min(this.#size - 1, Math.round(this.#delay[k]!));
      let e = 0;
      for (let i = 0; i < 16; i++) e += lines[base + ((this.#at - 1 - ((i * long) >> 4)) & mask)]! ** 2;
      e /= 16;
      const now = this.#energy[k]!;
      this.#energy[k] = now + (n / rate / 0.03) * (Math.min(1, e * 6) - now);
      loudest = Math.max(loudest, e);
    }

    // From the wave to the force on the bridge, then through the wood.
    const drive = this.#drive;
    const wet = this.#wet;
    const slow = lowpass(deep, rate);
    const colour = lowpass(4200, rate);
    const fades = Math.exp(-1 / (0.0022 * rate));
    let force = s[1]!;
    let steady = s[2]!;
    let hiss = s[3]!;
    let tap = s[5]!;
    let noise = Math.max(s[4]!, scratch / n);
    for (let i = 0; i < n; i++) {
      force += 0.09 * sum[i]! - slow * force;
      steady += 0.35 * (sum[i]! - steady);
      noise *= fades;
      hiss += colour * (this.#rand.white() - hiss);
      const rasp = noise * (this.#rand.white() * 0.5 + hiss);
      drive[i] = force + rasp * 0.5 + tap;
      tap *= 0.985;
      wet[i] = air * (sum[i]! - 0.4 * steady + rasp * 2.4);
    }
    s[1] = Math.abs(force) < 1e-20 ? 0 : force;
    s[2] = Math.abs(steady) < 1e-20 ? 0 : steady;
    s[3] = hiss;
    s[4] = noise < 1e-9 ? 0 : noise;
    s[5] = tap < 1e-9 ? 0 : tap;
    this.#body.run(drive, wet, n);
    for (let i = 0; i < n; i++) out[at + i] = out[at + i]! + wet[i]! * level;

    const quiet = loudest < 1e-11 && !this.#since.some((v) => v < NOT);
    this.#awake = quiet ? this.#awake - n : rate;
    if (this.#awake <= 0) this.#still();
  }

  #still(): void {
    this.#lines.fill(0);
    this.#low.fill(0);
    this.#energy.fill(0);
    this.#body.clear();
    this.#s.fill(0);
  }
}
