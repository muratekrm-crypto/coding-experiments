// Every sound in the game, synthesised as plain sample arrays. No Web Audio
// here, so the sounds can be built at load time (and checked in Node: peaks,
// lengths, silence at the ends) before the audio context even exists.

export const SAMPLE_RATE = 48000;
/** -1 dBFS: no buffer may peak above this. */
export const PEAK_LIMIT = 0.891;

/** Small deterministic noise source, so the sounds are the same on every load. */
class Noise {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 2147483648 - 1;
  }
}

/** RBJ biquad, applied in place. */
function biquad(buf: Float32Array, type: 'lp' | 'hp' | 'bp', freq: number, q: number): void {
  const w = (2 * Math.PI * freq) / SAMPLE_RATE;
  const cw = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0: number;
  let b1: number;
  let b2: number;
  if (type === 'lp') {
    b0 = (1 - cw) / 2;
    b1 = 1 - cw;
    b2 = (1 - cw) / 2;
  } else if (type === 'hp') {
    b0 = (1 + cw) / 2;
    b1 = -(1 + cw);
    b2 = (1 + cw) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }
  const a0 = 1 + alpha;
  const a1 = -2 * cw;
  const a2 = 1 - alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    buf[i] = y;
  }
}

/** Scale so the loudest sample sits at `peak`, and fade the last few milliseconds to silence. */
function finish(buf: Float32Array, peak: number, fadeMs = 4, inMs = 0.5): Float32Array {
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  const k = m > 0 ? peak / m : 0;
  const fade = Math.min(buf.length, Math.floor((SAMPLE_RATE * fadeMs) / 1000));
  // A ramp of half a millisecond: the attack keeps its bite without a step from silence.
  const rise = Math.floor((SAMPLE_RATE * inMs) / 1000);
  for (let i = 0; i < buf.length; i++) {
    let g = k;
    const left = buf.length - 1 - i;
    if (left < fade) g *= left / fade;
    if (i < rise) g *= i / rise;
    buf[i] *= g;
  }
  return buf;
}

const len = (seconds: number): number => Math.max(1, Math.floor(seconds * SAMPLE_RATE));

/** Pentatonic steps for the pluck tick, in semitones above the root (12 steps, then it wraps). */
export const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];

/** The pluck: a soft, round tick with a tiny click on the attack. */
export function pluckTick(step: number): Float32Array {
  const f = 587.33 * 2 ** (PENTATONIC[step % PENTATONIC.length] / 12);
  const buf = new Float32Array(len(0.14));
  const n = new Noise(101 + step);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = (1 - Math.exp(-t / 0.0012)) * Math.exp(-t / 0.034);
    const tone = Math.sin(2 * Math.PI * f * t) + 0.22 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t / 0.018);
    const click = n.next() * Math.exp(-t / 0.0009) * 0.5;
    buf[i] = tone * env + click;
  }
  biquad(buf, 'lp', 6500, 0.7);
  return finish(buf, 0.32);
}

/** The pouch is full: a short, soft thump. */
export function thump(): Float32Array {
  // long enough for the 75 ms decay to reach silence on its own
  const buf = new Float32Array(len(0.36));
  const n = new Noise(7);
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const f = 70 + 80 * Math.exp(-t / 0.03);
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    buf[i] = Math.sin(phase) * Math.exp(-t / 0.075) + n.next() * 0.25 * Math.exp(-t / 0.012);
  }
  biquad(buf, 'lp', 900, 0.7);
  return finish(buf, 0.55);
}

/** The pouch is nearly full: a small rising tone. */
export function fillTone(): Float32Array {
  const buf = new Float32Array(len(0.2));
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const f = 520 * 2 ** ((t / 0.2) * 0.6);
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const env = Math.sin(Math.PI * Math.min(1, t / 0.2)) ** 1.5;
    buf[i] = (Math.sin(phase) + 0.15 * Math.sin(phase * 3)) * env;
  }
  return finish(buf, 0.2);
}

/** The tool cannot act (pouch full, zone not certified): dull and short. */
export function dull(): Float32Array {
  const buf = new Float32Array(len(0.1));
  const n = new Noise(19);
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (2 * Math.PI * 190) / SAMPLE_RATE;
    const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
    buf[i] = (tri * 0.8 + n.next() * 0.2) * Math.exp(-t / 0.025);
  }
  biquad(buf, 'lp', 700, 0.8);
  return finish(buf, 0.3);
}

/** A rain-stick rattle, one second long and loopable without a seam. */
export function rattleLoop(): Float32Array {
  const total = len(1.0);
  const buf = new Float32Array(total);
  const n = new Noise(311);
  const grain = len(0.004);
  const g = new Float32Array(grain);
  for (let k = 0; k < 1100; k++) {
    const at = Math.floor(((n.next() + 1) / 2) * total);
    const amp = 0.25 + 0.75 * ((n.next() + 1) / 2) ** 2;
    for (let i = 0; i < grain; i++) g[i] = n.next() * Math.exp(-i / (grain * 0.18)) * amp;
    for (let i = 0; i < grain; i++) buf[(at + i) % total] += g[i];
  }
  biquad(buf, 'bp', 4200, 0.9);
  biquad(buf, 'hp', 1500, 0.7);
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  for (let i = 0; i < buf.length; i++) buf[i] *= 0.3 / m;
  return buf;
}

/** A tally tick: the inlet's own counter clicking over. */
export function tally(): Float32Array {
  const buf = new Float32Array(len(0.05));
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    buf[i] = (Math.sin(2 * Math.PI * 1250 * t) + 0.5 * Math.sin(2 * Math.PI * 2710 * t)) * Math.exp(-t / 0.009);
  }
  return finish(buf, 0.18);
}

/** The cash register: a drawer and a bell. Bigger sales play it louder (see sfx.ts). */
export function register(): Float32Array {
  const buf = new Float32Array(len(1.0));
  const n = new Noise(997);
  const base = 1568;
  const partials: [number, number, number][] = [
    [1, 1, 0.55],
    [2.0, 0.45, 0.4],
    [2.76, 0.4, 0.28],
    [4.07, 0.22, 0.18],
    [5.4, 0.16, 0.1],
  ];
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    let bell = 0;
    const tb = t - 0.045;
    if (tb > 0) for (const [r, a, d] of partials) bell += a * Math.sin(2 * Math.PI * base * r * tb) * Math.exp(-tb / d);
    const drawer = t < 0.07 ? n.next() * (1 - t / 0.07) * 0.6 : 0;
    buf[i] = bell * 0.7 + drawer;
  }
  return finish(buf, 0.5, 20);
}

/** The hop and the landing: a breath of air, a soft thud. */
export function hop(): Float32Array {
  const buf = new Float32Array(len(0.2));
  const n = new Noise(5);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    buf[i] = n.next() * Math.sin(Math.PI * Math.min(1, t / 0.2));
  }
  biquad(buf, 'bp', 900, 1.2);
  return finish(buf, 0.12);
}

export function land(): Float32Array {
  const buf = new Float32Array(len(0.12));
  const n = new Noise(9);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    buf[i] = (Math.sin(2 * Math.PI * 95 * t) + n.next() * 0.4) * Math.exp(-t / 0.03);
  }
  biquad(buf, 'lp', 600, 0.7);
  return finish(buf, 0.22);
}

/** An interface click: buttons and menus. */
export function uiClick(): Float32Array {
  const buf = new Float32Array(len(0.04));
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    buf[i] = Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t / 0.006);
  }
  return finish(buf, 0.16);
}

export type SoundName = 'thump' | 'fill' | 'dull' | 'rattle' | 'tally' | 'register' | 'hop' | 'land' | 'ui' | `tick${number}`;

/** Build every sound once. Takes a few milliseconds; done at load, never during play. */
export function buildAll(): Map<SoundName, Float32Array> {
  const m = new Map<SoundName, Float32Array>();
  for (let i = 0; i < PENTATONIC.length; i++) m.set(`tick${i}`, pluckTick(i));
  m.set('thump', thump());
  m.set('fill', fillTone());
  m.set('dull', dull());
  m.set('rattle', rattleLoop());
  m.set('tally', tally());
  m.set('register', register());
  m.set('hop', hop());
  m.set('land', land());
  m.set('ui', uiClick());
  return m;
}
