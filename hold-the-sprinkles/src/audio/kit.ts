// The band's instruments (docs/SPEC.md, "Sound and music", Music), synthesised
// as plain sample arrays at load like the sound bank (synth.ts): an electric
// piano, an upright bass, a vibraphone, and brushes on a snare with a feathered
// kick and a brushed ride. No Web Audio here, so the band renders the same way
// in Node (tests/sound/band.test.ts) as in the browser.
//
// Pitched instruments are sampled every few semitones and played between at a
// rate (src/audio/band.ts). The samples are kept as 16-bit integers at 32 kHz:
// the band is warm (little above 10 kHz) and is mixed down below the effects,
// and this holds the whole kit in about 3 MB.

import { Noise } from './synth.ts';

/** The kit's own sample rate. */
export const KIT_RATE = 32000;

/** A pitched sample: its notes, and the MIDI note it sounds at rate 1. */
export interface PitchedSample {
  midi: number;
  data: Int16Array;
}

export interface Kit {
  /** Electric piano, MIDI 45 to 81. */
  keys: PitchedSample[];
  /** Upright bass, MIDI 28 to 52. */
  bass: PitchedSample[];
  /** Vibraphone, MIDI 58 to 86. */
  vibes: PitchedSample[];
  /** Brushes: a sweep (a stroke round the snare's head), a tap; a feathered kick; a brushed ride. */
  sweep: Int16Array;
  tap: Int16Array;
  kick: Int16Array;
  ride: Int16Array;
  /** Bytes held by the samples. */
  bytes: number;
}

const TAU = 2 * Math.PI;
const frames = (secs: number): number => Math.max(1, Math.floor(secs * KIT_RATE));
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** A sine table read with linear interpolation (phase in turns): the kit is built at load, so it must be quick. */
const SINE_BITS = 12;
const SINE_N = 1 << SINE_BITS;
const SINE = new Float32Array(SINE_N + 1);
for (let i = 0; i <= SINE_N; i++) SINE[i] = Math.sin((TAU * i) / SINE_N);
function sin1(turns: number): number {
  const x = (turns - Math.floor(turns)) * SINE_N;
  const i = x | 0;
  const a = SINE[i];
  return a + (SINE[i + 1] - a) * (x - i);
}
/** The same for a phase between -4 and 4 turns (no floor: the table wraps). */
function sinNear(turns: number): number {
  const x = (turns + 4) * SINE_N;
  const i = x | 0;
  const j = i & (SINE_N - 1);
  const a = SINE[j];
  return a + (SINE[j + 1] - a) * (x - i);
}

/** One scratch buffer for every sample while it is built (the longest is under 2.6 s). */
const scratch = new Float32Array(frames(2.6));
function work(secs: number): Float32Array {
  const b = scratch.subarray(0, frames(secs));
  b.fill(0);
  return b;
}

/** RBJ biquad at the kit's rate, in place. */
function filter(buf: Float32Array, type: 'lp' | 'hp' | 'bp', freq: number, q: number): void {
  const w = (TAU * freq) / KIT_RATE;
  const cw = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const b0 = type === 'lp' ? (1 - cw) / 2 : type === 'hp' ? (1 + cw) / 2 : alpha;
  const b1 = type === 'lp' ? 1 - cw : type === 'hp' ? -(1 + cw) : 0;
  const b2 = type === 'bp' ? -alpha : b0;
  const a0 = 1 + alpha;
  const n0 = b0 / a0;
  const n1 = b1 / a0;
  const n2 = b2 / a0;
  const m1 = (-2 * cw) / a0;
  const m2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = n0 * x + n1 * x1 + n2 * x2 - m1 * y1 - m2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
}

/** Fade the last `ms` to silence, scale the peak to full and store as 16-bit. */
function store(buf: Float32Array, ms = 20): Int16Array {
  const n = buf.length;
  const fade = Math.min(n, frames(ms / 1000));
  for (let i = 0; i < fade; i++) buf[n - 1 - i] *= i / fade;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const a = buf[i] < 0 ? -buf[i] : buf[i];
    if (a > peak) peak = a;
  }
  const k = peak > 0 ? 32760 / peak : 0;
  const out = new Int16Array(n);
  // the typed array rounds toward zero: well inside the range, so nothing wraps
  for (let i = 0; i < n; i++) out[i] = buf[i] * k;
  return out;
}

/**
 * The electric piano: a sine whose phase is swung by another at the same
 * pitch (two-operator FM), brighter at the strike and mellowing as it rings, a
 * short high tine at the attack, and a two-stage decay. The tremolo is added
 * as it is mixed (the mood's colour).
 */
function keyNote(midi: number): Float32Array {
  const f = hz(midi);
  const hi = Math.min(1, Math.max(0, (midi - 45) / 36));
  const buf = work(2.5 - 0.9 * hi);
  const w = f / KIT_RATE;
  const i0 = (1.45 - 0.55 * hi) / TAU;
  // the modulator and the tine turn as phasors (a rotation a sample); the carrier is read from the table
  const mw = TAU * w;
  const mc = Math.cos(mw);
  const ms = Math.sin(mw);
  const tw = TAU * w * (midi < 64 ? 13.9 : 7.03);
  const tc = Math.cos(tw);
  const ts = Math.sin(tw);
  // decays as multipliers per sample
  const kIdx = Math.exp(-1 / (0.3 * KIT_RATE));
  const kTine = Math.exp(-1 / (0.016 * KIT_RATE));
  const k1 = Math.exp(-1 / ((0.55 - 0.2 * hi) * KIT_RATE));
  const k2 = Math.exp(-1 / ((2.4 - 0.9 * hi) * KIT_RATE));
  const kAtk = Math.exp(-1 / (0.0022 * KIT_RATE));
  let idx = 1;
  let tine = 1;
  let e1 = 0.68;
  let e2 = 0.32;
  let atk = 1;
  let ph = 0;
  let mx = 1;
  let my = 0;
  let tx = 1;
  let ty = 0;
  for (let i = 0; i < buf.length; i++) {
    const y = sinNear(ph + i0 * (0.16 + 0.84 * idx) * my) + 0.2 * ty * tine;
    buf[i] = y * (1 - atk) * (e1 + e2);
    ph += w;
    if (ph > 1) ph -= 1;
    const nx = mx * mc - my * ms;
    my = my * mc + mx * ms;
    mx = nx;
    const ux = tx * tc - ty * ts;
    ty = ty * tc + tx * ts;
    tx = ux;
    idx *= kIdx;
    tine = tine > 1e-12 ? tine * kTine : 0;
    e1 *= k1;
    e2 *= k2;
    // short decays stop at zero rather than crawl through subnormal numbers (very slow arithmetic)
    atk = atk > 1e-12 ? atk * kAtk : 0;
  }
  filter(buf, 'lp', 5200 - 1500 * hi, 0.7);
  return buf;
}

/**
 * The upright bass: a round fundamental with its second, third and fourth
 * harmonics fading faster, the finger's little thump and a pitch that settles
 * a hair after the pluck.
 */
function bassNote(midi: number, noise: Noise): Float32Array {
  const f = hz(midi);
  const buf = work(1.7);
  const k = Math.exp(-1 / (0.85 * KIT_RATE));
  const k2 = Math.exp(-1 / (0.28 * KIT_RATE));
  const k3 = Math.exp(-1 / (0.14 * KIT_RATE));
  const kBend = Math.exp(-1 / (0.03 * KIT_RATE));
  const kThump = Math.exp(-1 / (0.007 * KIT_RATE));
  const kAtk = Math.exp(-1 / (0.004 * KIT_RATE));
  let e = 1;
  let e2 = 1;
  let e3 = 1;
  let bend = 1;
  let thump = 1;
  let atk = 1;
  let ph = 0;
  for (let i = 0; i < buf.length; i++) {
    const s = sin1(ph);
    const c = sin1(ph + 0.25);
    const s2 = 2 * s * c;
    const s3 = s * (3 - 4 * s * s);
    const s4 = 2 * s2 * (1 - 2 * s * s);
    const tone = s * e + 0.5 * s2 * e2 + 0.24 * s3 * e3 + 0.09 * s4 * e3;
    buf[i] = tone * (1 - atk) + (thump > 1e-4 ? noise.next() * 0.35 * thump : 0);
    ph += (f * (1 + 0.012 * bend)) / KIT_RATE;
    if (ph > 1) ph -= 1;
    e *= k;
    e2 *= k2;
    e3 *= k3;
    bend *= kBend;
    thump = thump > 1e-12 ? thump * kThump : 0;
    // short decays stop at zero rather than crawl through subnormal numbers (very slow arithmetic)
    atk = atk > 1e-12 ? atk * kAtk : 0;
  }
  filter(buf, 'lp', 1500, 0.6);
  return buf;
}

/**
 * The vibraphone: a struck bar, its fundamental long, the fourth partial
 * shorter and the tenth a ping, a soft mallet on the strike. The motor's
 * tremolo is added as it is mixed.
 */
function vibeNote(midi: number, noise: Noise): Float32Array {
  const f = hz(midi);
  const buf = work(2.2);
  const k1 = Math.exp(-1 / (1.35 * KIT_RATE));
  const k4 = Math.exp(-1 / (0.3 * KIT_RATE));
  const k10 = Math.exp(-1 / (0.05 * KIT_RATE));
  const kMallet = Math.exp(-1 / (0.0016 * KIT_RATE));
  const kAtk = Math.exp(-1 / (0.0009 * KIT_RATE));
  let e1 = 1;
  let e4 = 0.2;
  let e10 = f * 9.85 < 13000 ? 0.07 : 0;
  let mallet = 0.1;
  let atk = 1;
  // three partials as phasors: a rotation a sample each
  const r = (mult: number): [number, number] => [Math.cos((TAU * f * mult) / KIT_RATE), Math.sin((TAU * f * mult) / KIT_RATE)];
  const [c1, s1] = r(1);
  const [c4, s4] = r(3.99);
  const [c10, s10] = r(9.85);
  let x1 = 1;
  let y1 = 0;
  let x4 = 1;
  let y4 = 0;
  let x10 = 1;
  let y10 = 0;
  const n = buf.length;
  for (let i = 0; i < n; i++) {
    buf[i] = (y1 * e1 + y4 * e4 + y10 * e10) * (1 - atk) + (mallet > 1e-5 ? noise.next() * mallet : 0);
    let t = x1 * c1 - y1 * s1;
    y1 = y1 * c1 + x1 * s1;
    x1 = t;
    t = x4 * c4 - y4 * s4;
    y4 = y4 * c4 + x4 * s4;
    x4 = t;
    t = x10 * c10 - y10 * s10;
    y10 = y10 * c10 + x10 * s10;
    x10 = t;
    e1 *= k1;
    e4 *= k4;
    e10 *= k10;
    mallet = mallet > 1e-12 ? mallet * kMallet : 0;
    // short decays stop at zero rather than crawl through subnormal numbers (very slow arithmetic)
    atk = atk > 1e-12 ? atk * kAtk : 0;
  }
  filter(buf, 'lp', 7000, 0.7);
  return buf;
}

/** A brush swept round the snare's head: a soft swell of hiss, two turns of the wrist in it. */
function sweep(noise: Noise): Float32Array {
  const buf = work(1.9);
  for (let i = 0; i < buf.length; i++) buf[i] = noise.next();
  filter(buf, 'bp', 3200, 0.55);
  filter(buf, 'hp', 1100, 0.7);
  const n = buf.length;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    const swell = Math.min(1, x / 0.12) * (1 - 0.45 * x);
    const turn = 0.78 + 0.22 * sin1(2 * x - 0.19);
    buf[i] *= swell * turn;
  }
  return buf;
}

/** The brush patted on the head: a short hiss with a little of the drum's body under it. */
function tap(noise: Noise): Float32Array {
  const buf = work(0.22);
  const kHiss = Math.exp(-1 / (0.032 * KIT_RATE));
  const kBody = Math.exp(-1 / (0.028 * KIT_RATE));
  let hiss = 1;
  let body = 1;
  for (let i = 0; i < buf.length; i++) {
    buf[i] = noise.next() * hiss;
    hiss *= kHiss;
  }
  filter(buf, 'bp', 4200, 0.8);
  for (let i = 0; i < buf.length; i++) {
    buf[i] += 0.3 * sin1((185 * i) / KIT_RATE) * body;
    body *= kBody;
  }
  return buf;
}

/** The bass drum, feathered: felt more than heard. */
function kick(noise: Noise): Float32Array {
  const buf = work(0.42);
  let ph = 0;
  const kE = Math.exp(-1 / (0.1 * KIT_RATE));
  const kF = Math.exp(-1 / (0.04 * KIT_RATE));
  const kClick = Math.exp(-1 / (0.003 * KIT_RATE));
  const kAtk = Math.exp(-1 / (0.003 * KIT_RATE));
  let e = 1;
  let fall = 1;
  let click = 1;
  let atk = 1;
  for (let i = 0; i < buf.length; i++) {
    ph += (52 + 40 * fall) / KIT_RATE;
    buf[i] = sin1(ph) * e * (1 - atk) + noise.next() * 0.08 * click;
    e *= kE;
    fall *= kF;
    click = click > 1e-12 ? click * kClick : 0;
    // short decays stop at zero rather than crawl through subnormal numbers (very slow arithmetic)
    atk = atk > 1e-12 ? atk * kAtk : 0;
  }
  filter(buf, 'lp', 900, 0.7);
  return buf;
}

/** The ride cymbal under a brush: a hiss with a faint, untuned shimmer of the metal. */
function ride(noise: Noise): Float32Array {
  const buf = work(1.3);
  const kHiss = Math.exp(-1 / (0.28 * KIT_RATE));
  let hiss = 1;
  for (let i = 0; i < buf.length; i++) {
    buf[i] = noise.next() * hiss;
    hiss *= kHiss;
  }
  filter(buf, 'hp', 5200, 0.7);
  const partials = [412, 869, 1433, 2617, 3290];
  const tones = new Float32Array(buf.length);
  partials.forEach((p, j) => {
    const k = Math.exp(-1 / ((0.5 + 0.11 * (j % 4)) * KIT_RATE));
    let e = 0.6 + (0.4 * ((j * 7) % 5)) / 5;
    const c = Math.cos((TAU * p) / KIT_RATE);
    const sn = Math.sin((TAU * p) / KIT_RATE);
    let x = Math.cos(j);
    let y = Math.sin(j);
    for (let i = 0; i < tones.length; i++) {
      tones[i] += y * e;
      const t = x * c - y * sn;
      y = y * c + x * sn;
      x = t;
      e *= k;
    }
  });
  filter(tones, 'bp', 2200, 0.5);
  const kAtk = Math.exp(-1 / (0.0012 * KIT_RATE));
  let atk = 1;
  for (let i = 0; i < buf.length; i++) {
    buf[i] = (buf[i] + 0.035 * tones[i]) * (1 - atk);
    // short decays stop at zero rather than crawl through subnormal numbers (very slow arithmetic)
    atk = atk > 1e-12 ? atk * kAtk : 0;
  }
  return buf;
}

/**
 * The kit, built one sample at a time: `step()` builds the next and says whether more are left. The
 * browser takes them all in a worker once a mood is first chosen (src/audio/kitWorker.ts), or, with no
 * worker, a few at a time between frames (src/audio/jukebox.ts), so no frame waits for it; `buildKit` takes
 * them all at once (the tests).
 */
export class KitBuilder {
  private readonly noise = new Noise(9119);
  private readonly todo: (() => void)[] = [];
  private readonly keys: PitchedSample[] = [];
  private readonly bass: PitchedSample[] = [];
  private readonly vibes: PitchedSample[] = [];
  private readonly drums: { sweep: Int16Array; tap: Int16Array; kick: Int16Array; ride: Int16Array } = { sweep: new Int16Array(0), tap: new Int16Array(0), kick: new Int16Array(0), ride: new Int16Array(0) };
  private made: Kit | null = null;
  /** Milliseconds spent building so far, and the longest step. */
  ms = 0;
  longest = 0;

  constructor() {
    const n = this.noise;
    for (let m = 45; m <= 81; m += 4) this.todo.push(() => this.keys.push({ midi: m, data: store(keyNote(m)) }));
    for (let m = 28; m <= 52; m += 4) this.todo.push(() => this.bass.push({ midi: m, data: store(bassNote(m, n)) }));
    for (let m = 58; m <= 86; m += 4) this.todo.push(() => this.vibes.push({ midi: m, data: store(vibeNote(m, n), 250) }));
    this.todo.push(() => (this.drums.sweep = store(sweep(n), 120)));
    this.todo.push(() => (this.drums.tap = store(tap(n))));
    this.todo.push(() => (this.drums.kick = store(kick(n))));
    this.todo.push(() => (this.drums.ride = store(ride(n), 60)));
    this.todo.reverse();
  }

  /** Steps left. */
  get left(): number {
    return this.todo.length;
  }

  /** Build the next sample; false once the kit is complete. */
  step(): boolean {
    const job = this.todo.pop();
    if (job) {
      const t0 = performance.now();
      job();
      const ms = performance.now() - t0;
      this.ms += ms;
      if (ms > this.longest) this.longest = ms;
    }
    return this.todo.length > 0;
  }

  /** The finished kit, or null while samples are still to be built. */
  get kit(): Kit | null {
    if (this.todo.length > 0) return null;
    if (!this.made) {
      const d = this.drums;
      let bytes = d.sweep.byteLength + d.tap.byteLength + d.kick.byteLength + d.ride.byteLength;
      for (const x of [...this.keys, ...this.bass, ...this.vibes]) bytes += x.data.byteLength;
      this.made = { keys: this.keys, bass: this.bass, vibes: this.vibes, ...d, bytes };
    }
    return this.made;
  }
}

/** Build the whole kit at once (tests/sound/band.test.ts times it). */
export function buildKit(): Kit {
  const b = new KitBuilder();
  while (b.step());
  return b.kit!;
}

/** The sample nearest a note, and the rate that plays it at that note. */
export function samplesFor(set: readonly PitchedSample[], midi: number): { data: Int16Array; rate: number } {
  let best = set[0];
  for (const s of set) if (Math.abs(s.midi - midi) < Math.abs(best.midi - midi)) best = s;
  return { data: best.data, rate: 2 ** ((midi - best.midi) / 12) };
}
