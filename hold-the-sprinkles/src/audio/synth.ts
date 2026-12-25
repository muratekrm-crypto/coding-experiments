// Every sound in the game, synthesised as plain sample arrays. No Web Audio
// here, so the sounds can be built at load time (and checked in Node: peaks,
// lengths, silence at the ends) before the audio context even exists.

export const SAMPLE_RATE = 48000;
/** -1 dBFS: no buffer may peak above this. */
export const PEAK_LIMIT = 0.891;

/** Small deterministic noise source, so the sounds are the same on every load. */
export class Noise {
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

/** How many variants of the candy pop there are (pop0, pop1, ...), played in turn so a chain does not repeat itself. */
export const CANDY_POPS = 4;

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

/**
 * The dowsing fork: the tink of a dinner fork's tines, short and high, with the
 * bar's far overtone on the strike. Played faster and a little higher as the
 * fork warms (sfx.ts).
 */
export function dowse(): Float32Array {
  const buf = new Float32Array(len(0.12));
  const n = new Noise(4243);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const tone = Math.sin(2 * Math.PI * 2093 * t) * Math.exp(-t / 0.035) + 0.3 * Math.sin(2 * Math.PI * 2093 * 6.27 * t) * Math.exp(-t / 0.006);
    const click = n.next() * Math.exp(-t / 0.0007) * 0.35;
    buf[i] = tone + click;
  }
  return finish(buf, 0.2, 6);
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

/** Photo mode's shutter: the curtain opening and, 55 ms on, closing, two small dry clacks. */
export function shutter(): Float32Array {
  const buf = new Float32Array(len(0.13));
  const n = new Noise(3535);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const t2 = t - 0.055;
    const open = Math.exp(-t / 0.004) * (0.8 * n.next() + 0.6 * Math.sin(2 * Math.PI * 1250 * t));
    const shut = t2 < 0 ? 0 : Math.exp(-t2 / 0.007) * (0.7 * n.next() + 0.7 * Math.sin(2 * Math.PI * 820 * t2));
    buf[i] = 0.7 * open + shut;
  }
  biquad(buf, 'lp', 4200, 0.7);
  return finish(buf, 0.24);
}

/** A purchase, part one: a rubber stamp coming down on paper. */
export function stamp(): Float32Array {
  const buf = new Float32Array(len(0.16));
  const n = new Noise(4242);
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const f = 120 + 90 * Math.exp(-t / 0.012);
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const thud = Math.sin(phase) * Math.exp(-t / 0.03);
    const paper = n.next() * Math.exp(-t / 0.008) * 0.55;
    buf[i] = thud + paper;
  }
  biquad(buf, 'lp', 2600, 0.7);
  return finish(buf, 0.42);
}

/** A purchase, part two: the cash drawer slides out and knocks against its stop. */
export function drawer(): Float32Array {
  const buf = new Float32Array(len(0.32));
  const n = new Noise(5150);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    // a rolling rattle that speeds up, then the knock at the end of its travel
    const roll = t < 0.16 ? n.next() * (0.25 + 0.75 * (t / 0.16)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (40 + 160 * t) * t)) : 0;
    const tk = t - 0.17;
    const knock = tk > 0 ? (Math.sin(2 * Math.PI * 310 * tk) + 0.6 * Math.sin(2 * Math.PI * 1830 * tk) * Math.exp(-tk / 0.01)) * Math.exp(-tk / 0.035) : 0;
    const coins = tk > 0.01 ? Math.sin(2 * Math.PI * 3520 * tk) * Math.exp(-(tk - 0.01) / 0.06) * 0.22 : 0;
    buf[i] = roll * 0.35 + knock + coins;
  }
  biquad(buf, 'hp', 160, 0.7);
  return finish(buf, 0.4, 10);
}

/** One mallet note (a small marimba): a fundamental, a soft fourth partial, a quick decay. */
function mallet(buf: Float32Array, at: number, freq: number, amp: number, decay: number): void {
  const start = Math.floor(at * SAMPLE_RATE);
  for (let i = start; i < buf.length; i++) {
    const t = (i - start) / SAMPLE_RATE;
    const env = (1 - Math.exp(-t / 0.0015)) * Math.exp(-t / decay);
    if (env < 1e-4 && t > 0.05) break;
    buf[i] += amp * env * (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 3.98 * t) * Math.exp(-t / (decay * 0.25)));
  }
}

/** A tile is finished: a three-note rising figure. */
export function tileFigure(): Float32Array {
  const buf = new Float32Array(len(0.55));
  mallet(buf, 0, 1046.5, 0.8, 0.09);
  mallet(buf, 0.065, 1318.5, 0.85, 0.09);
  mallet(buf, 0.13, 1568, 1, 0.16);
  return finish(buf, 0.3, 12);
}

/** Many tiles a second: one bright shimmer, two seconds long and loopable without a seam. */
export function shimmerLoop(): Float32Array {
  const total = len(2.0);
  const buf = new Float32Array(total);
  const n = new Noise(777);
  const notes = [1046.5, 1318.5, 1568, 2093, 2637, 3136];
  for (let k = 0; k < 140; k++) {
    const at = ((n.next() + 1) / 2) * 2.0;
    const f = notes[Math.floor(((n.next() + 1) / 2) * notes.length) % notes.length];
    const amp = 0.3 + 0.7 * ((n.next() + 1) / 2);
    const start = Math.floor(at * SAMPLE_RATE);
    const dur = len(0.25);
    for (let i = 0; i < dur; i++) {
      const t = i / SAMPLE_RATE;
      buf[(start + i) % total] += amp * Math.sin(2 * Math.PI * f * t) * (1 - Math.exp(-t / 0.002)) * Math.exp(-t / 0.06);
    }
  }
  let m = 0;
  for (let i = 0; i < total; i++) m = Math.max(m, Math.abs(buf[i]));
  for (let i = 0; i < total; i++) buf[i] *= 0.22 / m;
  return buf;
}

/** A zone is certified: a slow chord swell, warm and round. */
export function chordSwell(): Float32Array {
  const buf = new Float32Array(len(2.2));
  const chord = [261.63, 329.63, 392.0, 523.25, 587.33];
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / 0.45) ** 2 * Math.exp(-Math.max(0, t - 0.45) / 0.6);
    const trem = 1 + 0.12 * Math.sin(2 * Math.PI * 5.2 * t);
    let x = 0;
    for (let k = 0; k < chord.length; k++) {
      const f = chord[k];
      x += (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * 2 * f * t)) * (k === 4 ? 0.5 : 1);
    }
    buf[i] = x * env * trem;
  }
  biquad(buf, 'lp', 3200, 0.7);
  return finish(buf, 0.42, 60);
}

/** A zone is finished: the longest jingle in the game, a little run up and a held chord. */
export function jingle(): Float32Array {
  const buf = new Float32Array(len(3.2));
  const run: [number, number][] = [
    [0.0, 392.0],
    [0.12, 523.25],
    [0.24, 659.25],
    [0.36, 783.99],
    [0.54, 659.25],
    [0.66, 783.99],
    [0.84, 1046.5],
  ];
  for (const [at, f] of run) mallet(buf, at, f, 1, 0.22);
  for (const f of [523.25, 659.25, 783.99, 1046.5]) mallet(buf, 1.08, f, 0.7, 0.9);
  mallet(buf, 1.08, 261.63, 0.8, 1.1);
  return finish(buf, 0.45, 80);
}

/** Grains of a dry texture, loopable: the brush (soft bristle swish) and the scraper (gritty push). */
function grainLoop(seed: number, grains: number, grainMs: number, bp: number, q: number, peak: number, passes = 1): Float32Array {
  const total = len(1.0);
  const buf = new Float32Array(total);
  const n = new Noise(seed);
  const g = len(grainMs / 1000);
  for (let k = 0; k < grains; k++) {
    const at = Math.floor(((n.next() + 1) / 2) * total);
    const amp = 0.2 + 0.8 * ((n.next() + 1) / 2) ** 2;
    for (let i = 0; i < g; i++) buf[(at + i) % total] += n.next() * Math.sin((Math.PI * i) / g) * amp;
  }
  // more passes narrow the band: a texture keeps to its own part of the spectrum; filtered as a steady
  // signal, so the seam does not click
  for (let k = 0; k < passes; k++) loopFilter(buf, 'bp', bp, q);
  let m = 0;
  for (let i = 0; i < total; i++) m = Math.max(m, Math.abs(buf[i]));
  for (let i = 0; i < total; i++) buf[i] *= peak / m;
  return buf;
}

// Each tool's texture has its own place in the spectrum, so they are told apart by ear (tests/sound/tools.test.ts):
// the brush a soft swish of long grains in the middle, the scraper a low gritty push, the vac (below) a high
// rattle of tiny hard grains over its motor, the Glazier's deck a rumble under its engine.
export const brushLoop = (): Float32Array => grainLoop(2024, 700, 16, 2400, 0.9, 0.22, 2);
export const scrapeLoop = (): Float32Array => grainLoop(4048, 1400, 6, 640, 1.1, 0.26, 2);

/** Something put down on the glaze: two soft knocks. */
export function setDown(): Float32Array {
  const buf = new Float32Array(len(0.22));
  const n = new Noise(61);
  for (const [at, f, a] of [
    [0, 140, 1],
    [0.07, 190, 0.55],
  ] as const) {
    const start = Math.floor(at * SAMPLE_RATE);
    for (let i = start; i < buf.length; i++) {
      const t = (i - start) / SAMPLE_RATE;
      buf[i] += a * (Math.sin(2 * Math.PI * f * t) + n.next() * 0.3) * Math.exp(-t / 0.025);
    }
  }
  biquad(buf, 'lp', 1400, 0.7);
  return finish(buf, 0.3);
}

/** Something picked up: a short rising blip. */
export function pickUp(): Float32Array {
  const buf = new Float32Array(len(0.12));
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (2 * Math.PI * (420 * 2 ** (t / 0.12))) / SAMPLE_RATE;
    buf[i] = Math.sin(phase) * Math.sin(Math.PI * (t / 0.12)) ** 2;
  }
  return finish(buf, 0.18);
}

/**
 * Filter one period of a loop as if it had been playing for a period already:
 * the filter runs over two copies and the second is kept, so the seam is part
 * of a steady signal and does not click.
 */
function loopFilter(buf: Float32Array, type: 'lp' | 'hp' | 'bp', freq: number, q: number): void {
  const two = new Float32Array(buf.length * 2);
  two.set(buf, 0);
  two.set(buf, buf.length);
  biquad(two, type, freq, q);
  buf.set(two.subarray(buf.length));
}

/** Scale a loop so its loudest sample sits at `peak` (no fades: it has no ends). */
function level(buf: Float32Array, peak: number): Float32Array {
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  const k = m > 0 ? peak / m : 0;
  for (let i = 0; i < buf.length; i++) buf[i] *= k;
  return buf;
}

/** Periodic noise for a one-second loop, filtered seamlessly. */
function loopNoise(seed: number, type: 'lp' | 'hp' | 'bp', freq: number, q: number): Float32Array {
  const buf = new Float32Array(len(1.0));
  const n = new Noise(seed);
  for (let i = 0; i < buf.length; i++) buf[i] = n.next();
  loopFilter(buf, type, freq, q);
  return buf;
}

/** The crumb vac's motor while it pulls: a small fan's whine over rushing air. Every tone fits whole cycles in the second. */
export function vacMotorLoop(): Float32Array {
  const air = loopNoise(9090, 'bp', 1900, 0.55);
  const buf = new Float32Array(air.length);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const whine = Math.sin(2 * Math.PI * 440 * t) + 0.35 * Math.sin(2 * Math.PI * 880 * t) + 0.12 * Math.sin(2 * Math.PI * 1760 * t);
    buf[i] = air[i] * 0.8 + whine * 0.05 * (1 + 0.15 * Math.sin(2 * Math.PI * 6 * t));
  }
  loopFilter(buf, 'hp', 220, 0.7);
  return level(buf, 0.24);
}

/** What the vac pulls in: tiny hard grains rattling up the hose (a texture: its density follows sprinkles a second). */
export const vacLoop = (): Float32Array => grainLoop(6060, 1700, 2, 6400, 1.1, 0.2, 2);

/** The Glazier's engine: a low two-stroke putter and the drum's whirr. Rate follows its speed (see sfx.ts). */
export function engineLoop(): Float32Array {
  const whirr = loopNoise(7070, 'bp', 1200, 0.8);
  const buf = new Float32Array(whirr.length);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    // 25 firings a second: a pulse train on a 50 Hz body with a few harmonics
    const fire = 0.5 + 0.5 * Math.cos(2 * Math.PI * 25 * t);
    const body = Math.sin(2 * Math.PI * 50 * t) + 0.5 * Math.sin(2 * Math.PI * 100 * t) + 0.25 * Math.sin(2 * Math.PI * 150 * t);
    const drum = whirr[i] * (0.6 + 0.4 * Math.sin(2 * Math.PI * 8 * t));
    buf[i] = body * fire ** 3 * 0.9 + drum * 0.35;
  }
  loopFilter(buf, 'lp', 2400, 0.7);
  return level(buf, 0.3);
}

/** The Glazier's deck taking up sprinkles: a soft, rumbling sweep (a texture). */
export const deckLoop = (): Float32Array => grainLoop(8080, 1100, 12, 700, 0.7, 0.26);

/** A ride down the tube: air drawn in, rising as the capsule goes, then gone. */
export function whoosh(): Float32Array {
  const dur = 0.75;
  const buf = new Float32Array(len(dur));
  const n = new Noise(3131);
  let low = 0;
  let band = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const x = t / dur;
    // the band sweeps up to 2.4 kHz at two thirds of the way, then falls back
    const fc = x < 0.66 ? 300 + 2100 * (x / 0.66) ** 2 : 2400 - 1700 * ((x - 0.66) / 0.34);
    const f = 2 * Math.sin((Math.PI * fc) / SAMPLE_RATE);
    const high = n.next() - low - 0.55 * band;
    band += f * high;
    low += f * band;
    const env = Math.sin(Math.PI * Math.min(1, x)) ** 1.6;
    buf[i] = band * env;
  }
  return finish(buf, 0.3, 30, 2);
}

/**
 * A gust from the ceiling fan: the blades bite the air (two soft low beats),
 * then a broad rush that falls in pitch as the wind runs away down the strip.
 * About as long as a gust takes to travel.
 */
export function gustRush(): Float32Array {
  const dur = 1.6;
  const air = new Float32Array(len(dur));
  const n = new Noise(6262);
  let low = 0;
  let band = 0;
  for (let i = 0; i < air.length; i++) {
    const t = i / SAMPLE_RATE;
    // the band falls from 1.6 kHz to 350 Hz over the gust
    const fc = 1600 * (350 / 1600) ** (t / dur);
    const f = 2 * Math.sin((Math.PI * fc) / SAMPLE_RATE);
    const high = n.next() - low - 0.7 * band;
    band += f * high;
    low += f * band;
    // quick in, long out
    const env = Math.min(1, t / 0.08) * Math.exp(-Math.max(0, t - 0.08) / 0.5);
    air[i] = (band + 0.4 * low) * env;
  }
  level(air, 0.8);
  for (let i = 0; i < air.length; i++) {
    const t = i / SAMPLE_RATE;
    if (t >= 0.32) break;
    // the blades: two beats at 55 Hz, the second a little softer
    const beats = Math.exp(-t / 0.05) + (t > 0.13 ? 0.7 * Math.exp(-(t - 0.13) / 0.05) : 0);
    air[i] += 0.45 * Math.sin(2 * Math.PI * 55 * t) * beats;
  }
  return finish(air, 0.34, 40, 2);
}

/**
 * The trained swarm at work: a few dozen flies, heard as six reedy voices a
 * little apart in pitch, each wavering on its own. One second, loopable
 * without a seam: every tone and every wobble fits whole cycles in it.
 */
export function swarmLoop(): Float32Array {
  const buf = new Float32Array(len(1.0));
  // pitch (Hz), wobble (Hz), phase
  const voices = [
    [173, 2, 0.3],
    [181, 3, 1.7],
    [196, 5, 2.9],
    [207, 4, 0.8],
    [219, 3, 4.1],
    [232, 2, 5.3],
  ];
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    let sum = 0;
    for (const [f, w, p] of voices) {
      const ph = 2 * Math.PI * f * t + 0.8 * Math.sin(2 * Math.PI * w * t + p);
      let saw = 0;
      for (let k = 1; k <= 6; k++) saw += Math.sin(k * ph) / k;
      sum += saw * (0.7 + 0.3 * Math.sin(2 * Math.PI * (w + 6) * t + 1.3 * p));
    }
    buf[i] = sum;
  }
  loopFilter(buf, 'bp', 650, 0.6);
  loopFilter(buf, 'lp', 3400, 0.7);
  return level(buf, 0.24);
}

/** The zipline's pulley: a buzzing roll along the cable with a hiss. Rate follows the ride (see sfx.ts). */
export function zipLoop(): Float32Array {
  const hiss = loopNoise(5151, 'bp', 3200, 0.9);
  const buf = new Float32Array(hiss.length);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    let saw = 0;
    for (let k = 1; k <= 8; k++) saw += Math.sin(2 * Math.PI * 120 * k * t) / k;
    // the cable's strands knock the wheel sixteen times a second
    const strands = 0.75 + 0.25 * Math.cos(2 * Math.PI * 16 * t);
    buf[i] = saw * strands * 0.35 + hiss[i] * 0.5;
  }
  loopFilter(buf, 'lp', 4200, 0.7);
  return level(buf, 0.22);
}

/** A busbot acknowledges: two quick rising notes, soft. */
export function beep(): Float32Array {
  const buf = new Float32Array(len(0.17));
  for (const [at, f] of [
    [0, 880],
    [0.075, 1318.5],
  ] as const) {
    const start = Math.floor(at * SAMPLE_RATE);
    const n = len(0.06);
    for (let i = 0; i < n && start + i < buf.length; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / 0.003) * Math.exp(-t / 0.03);
      const sq = Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * 3 * f * t) + 0.12 * Math.sin(2 * Math.PI * 5 * f * t);
      buf[start + i] += sq * env;
    }
  }
  biquad(buf, 'lp', 3500, 0.7);
  return finish(buf, 0.2, 8);
}

/**
 * A ticket printing: a dot-matrix head chattering across six lines in 250 ms
 * (the ticket appears in six steps), then the paper advancing with a thunk.
 */
export function printer(): Float32Array {
  const head = new Float32Array(len(0.34));
  const n = new Noise(6161);
  const line = 0.25 / 6;
  for (let i = 0; i < head.length; i++) {
    const t = i / SAMPLE_RATE;
    if (t >= 0.25) break;
    const k = Math.floor(t / line);
    // the head strikes for most of each line, a buzz of needle hits, a little louder on some lines
    const on = t - k * line < line * 0.78 ? 1 : 0;
    const hit = (0.5 + 0.5 * Math.cos(2 * Math.PI * 1150 * t)) ** 6;
    head[i] = on * hit * (0.65 + 0.35 * (((k * 37) % 5) / 4)) * n.next();
  }
  biquad(head, 'bp', 3200, 0.8);
  const buf = new Float32Array(head.length);
  for (let i = 0; i < buf.length; i++) {
    const tf = i / SAMPLE_RATE - 0.25;
    const feed = tf > 0 ? Math.sin(2 * Math.PI * 170 * tf) * Math.exp(-tf / 0.018) * 0.35 : 0;
    buf[i] = head[i] + feed;
  }
  return finish(buf, 0.22, 10);
}

/** The service bell: a bright strike and a ring that dies away. A filled ticket; at the end, the last order. */
export function serviceBell(): Float32Array {
  const buf = new Float32Array(len(1.6));
  const n = new Noise(1975);
  const base = 1975;
  // a small struck bell: inharmonic partials, the higher ones dying first; two close fundamentals beat slowly
  const partials: [number, number, number][] = [
    [1, 0.55, 0.55],
    [1.0021, 0.45, 0.5],
    [2.32, 0.32, 0.3],
    [3.86, 0.18, 0.17],
    [5.6, 0.09, 0.1],
  ];
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    let ring = 0;
    for (const [r, a, d] of partials) ring += a * Math.sin(2 * Math.PI * base * r * t) * Math.exp(-t / d);
    const strike = n.next() * Math.exp(-t / 0.0025) * 0.5;
    buf[i] = ring + strike;
  }
  return finish(buf, 0.42, 40);
}

/**
 * A milestone: a short brass fanfare, da-da-DAAH, shorter than the zone's
 * jingle. Each note is a sum of harmonics whose upper partials open up just
 * after the attack, the way a horn speaks, then a lowpass rounds it off.
 */
export function fanfare(): Float32Array {
  const buf = new Float32Array(len(1.25));
  const notes: [number, number, number, number][] = [
    // start (s), frequency (Hz), length (s), level
    [0.0, 392.0, 0.11, 0.75],
    [0.12, 523.25, 0.11, 0.8],
    [0.24, 659.25, 0.85, 1],
  ];
  for (const [at, f, dur, amp] of notes) {
    const start = Math.floor(at * SAMPLE_RATE);
    const end = Math.min(buf.length, start + len(dur + 0.12));
    for (let i = start; i < end; i++) {
      const t = (i - start) / SAMPLE_RATE;
      const env = Math.min(1, t / 0.018) * (t < dur ? 1 - 0.25 * Math.min(1, t / 0.25) : 0.75 * Math.exp(-(t - dur) / 0.04));
      const open = 1 - Math.exp(-t / 0.03);
      const vib = dur > 0.5 ? 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * Math.max(0, t - 0.2)) : 1;
      let x = 0;
      for (let k = 1; k <= 8; k++) x += (Math.sin(2 * Math.PI * f * k * vib * t) / k) * (k === 1 ? 1 : open ** (k / 2));
      buf[i] += amp * env * x;
    }
  }
  biquad(buf, 'lp', 2600, 0.6);
  return finish(buf, 0.4, 30);
}

/** The counter's flourish: every wheel flipping in turn, a run of small clicks that slows as they settle. */
export function ratchet(): Float32Array {
  const buf = new Float32Array(len(0.42));
  const n = new Noise(8128);
  let at = 0;
  let gap = 0.024;
  for (let k = 0; k < 11; k++) {
    const start = Math.floor(at * SAMPLE_RATE);
    for (let i = 0; i < len(0.012) && start + i < buf.length; i++) {
      const t = i / SAMPLE_RATE;
      buf[start + i] += (n.next() * 0.6 + Math.sin(2 * Math.PI * 2900 * t) * 0.5) * Math.exp(-t / 0.0022) * (k === 10 ? 1.2 : 0.8);
    }
    at += gap;
    gap *= 1.13;
  }
  biquad(buf, 'bp', 2800, 0.9);
  return finish(buf, 0.2, 8);
}

/** A house rule taken: two soft taps of chalk on slate and a short dry stroke, never a squeak. */
export function chalk(): Float32Array {
  const buf = new Float32Array(len(0.4));
  const n = new Noise(1312);
  for (const at of [0, 0.07]) {
    const start = Math.floor(at * SAMPLE_RATE);
    for (let i = 0; i < len(0.03); i++) {
      const t = i / SAMPLE_RATE;
      buf[start + i] += n.next() * Math.exp(-t / 0.004) * 0.9;
    }
  }
  const s0 = Math.floor(0.13 * SAMPLE_RATE);
  const sl = len(0.22);
  for (let i = 0; i < sl && s0 + i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    // a scratch is many tiny catches of the stick on the board: noise, chopped at about 90 per second
    const catches = 0.55 + 0.45 * Math.sin(2 * Math.PI * 90 * t) ** 2;
    buf[s0 + i] += n.next() * Math.sin((Math.PI * i) / sl) * catches * 0.5;
  }
  biquad(buf, 'bp', 2100, 0.7);
  biquad(buf, 'lp', 4500, 0.7);
  return finish(buf, 0.2, 10);
}

/** A house rule put back: a felt eraser wiped across the slate, a soft swish. */
export function erase(): Float32Array {
  const buf = new Float32Array(len(0.38));
  const n = new Noise(2718);
  for (let i = 0; i < buf.length; i++) {
    const t = i / buf.length;
    buf[i] = n.next() * Math.sin(Math.PI * t) ** 1.5;
  }
  biquad(buf, 'lp', 1500, 0.6);
  biquad(buf, 'hp', 300, 0.7);
  return finish(buf, 0.18, 20);
}

/**
 * A find picked up: the discovery sting. A soft glide up, then a bright bell
 * chord rolled upwards over a low note, ringing on a little: curious, not
 * triumphant, and unlike the tile's three-note figure or the zone's jingle.
 */
export function sting(): Float32Array {
  const buf = new Float32Array(len(1.2));
  const glide = len(0.13);
  let ph = 0;
  for (let i = 0; i < glide; i++) {
    const x = i / glide;
    const f = 660 * 2 ** x;
    ph += (2 * Math.PI * f) / SAMPLE_RATE;
    buf[i] += 0.35 * Math.sin(ph) * Math.sin(Math.PI * x) ** 0.7;
  }
  mallet(buf, 0.12, 329.63, 0.55, 0.5);
  const chord = [1318.5, 1661.2, 1975.5, 2637.0];
  for (let k = 0; k < chord.length; k++) mallet(buf, 0.12 + k * 0.035, chord[k], 0.75 - k * 0.08, 0.55);
  // a faint shimmer on the top note: the same note a hair sharp
  mallet(buf, 0.225, 2641.5, 0.25, 0.7);
  biquad(buf, 'lp', 6000, 0.7);
  return finish(buf, 0.36, 40);
}

/**
 * A plaque goes up at the Pass: two small taps of metal on brass, the screws
 * going in, then the plate's own short ring, bright and quiet. Softer than the
 * find's sting: it often arrives with a purchase or a finished zone.
 */
export function plaque(): Float32Array {
  const buf = new Float32Array(len(0.95));
  const n = new Noise(1873);
  for (const at of [0, 0.12]) {
    const i0 = Math.floor(at * SAMPLE_RATE);
    const m = len(0.05);
    for (let i = 0; i < m; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t / 0.006);
      buf[i0 + i] += env * (0.45 * n.next() + 0.5 * Math.sin(2 * Math.PI * 3720 * t) + 0.25 * Math.sin(2 * Math.PI * 5410 * t));
    }
  }
  // the plate: a small brass bar struck once, its two lowest modes a little inharmonic
  mallet(buf, 0.26, 1567.98, 0.7, 0.32);
  mallet(buf, 0.26, 1567.98 * 2.76, 0.16, 0.12);
  mallet(buf, 0.3, 2093.0, 0.4, 0.28);
  biquad(buf, 'lp', 7500, 0.7);
  return finish(buf, 0.3, 40);
}

/**
 * The Staff Party Fund: a paper party blower, unrolled and let go. A reedy
 * buzz that rises as it unrolls, wavers, and sags at the end. Played quietly:
 * it is a joke, not a fanfare.
 */
export function partyHorn(): Float32Array {
  const buf = new Float32Array(len(0.62));
  const n = new Noise(1999);
  let ph = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const rise = Math.min(1, t / 0.09);
    const sag = t > 0.42 ? (t - 0.42) / 0.2 : 0;
    const f = 392 + 70 * rise - 90 * sag * sag + 6 * Math.sin(2 * Math.PI * 7 * t);
    ph += f / SAMPLE_RATE;
    const saw = 2 * (ph - Math.floor(ph + 0.5));
    const env = Math.min(1, t / 0.02) * (t > 0.5 ? Math.max(0, 1 - (t - 0.5) / 0.12) : 1);
    buf[i] = env * (saw + 0.08 * n.next());
  }
  // the paper tube: a kazoo's nasal formant, and nothing above it
  biquad(buf, 'bp', 1150, 1.4);
  biquad(buf, 'lp', 3200, 0.7);
  return finish(buf, 0.32, 30);
}

/**
 * One piece of popping candy going: a few dry crackles within 40 ms, bright
 * and tiny, the way the candy pops on the tongue. `seed` gives a few variants.
 */
export function candyPop(seed = 0): Float32Array {
  const buf = new Float32Array(len(0.07));
  const n = new Noise(5150 + seed * 97);
  const cracks = 3 + (seed % 2);
  for (let k = 0; k < cracks; k++) {
    const at = Math.floor(((k === 0 ? 0 : (n.next() + 1) / 2) * 0.04) * SAMPLE_RATE);
    const amp = k === 0 ? 1 : 0.35 + 0.5 * ((n.next() + 1) / 2);
    const tau = 0.0006 + 0.0012 * ((n.next() + 1) / 2);
    for (let i = 0; at + i < buf.length; i++) {
      const t = i / SAMPLE_RATE;
      buf[at + i] += n.next() * amp * Math.exp(-t / tau);
    }
  }
  biquad(buf, 'hp', 1800, 0.7);
  biquad(buf, 'bp', 4200, 0.9);
  return finish(buf, 0.3, 6, 0.1);
}

/**
 * A chain burning fast: dense crackle, one second and loopable without a
 * seam. Its playback rate and level follow the pops a second (sfx.ts).
 */
export function crackleLoop(): Float32Array {
  const total = len(1.0);
  const buf = new Float32Array(total);
  const n = new Noise(6262);
  for (let k = 0; k < 520; k++) {
    const at = Math.floor(((n.next() + 1) / 2) * total);
    const amp = 0.15 + 0.85 * ((n.next() + 1) / 2) ** 3;
    const tau = 0.0004 + 0.001 * ((n.next() + 1) / 2);
    const dur = Math.floor(tau * 6 * SAMPLE_RATE);
    for (let i = 0; i < dur; i++) buf[(at + i) % total] += n.next() * amp * Math.exp(-i / SAMPLE_RATE / tau);
  }
  loopFilter(buf, 'hp', 1500, 0.7);
  loopFilter(buf, 'bp', 3800, 0.8);
  return level(buf, 0.3);
}

/**
 * The housefly's buzz: a reedy hum at its wingbeat, about 190 a second, that
 * wavers in pitch and level. One second, loopable without a seam: every tone
 * and every wobble fits whole cycles in it.
 */
export function buzzLoop(): Float32Array {
  const buf = new Float32Array(len(1.0));
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const ph = 2 * Math.PI * 190 * t + 0.9 * Math.sin(2 * Math.PI * 3 * t) + 0.4 * Math.sin(2 * Math.PI * 7 * t + 0.6);
    let saw = 0;
    for (let k = 1; k <= 12; k++) saw += Math.sin(k * ph) / k ** 0.9;
    const am = 0.75 + 0.15 * Math.sin(2 * Math.PI * 11 * t) + 0.1 * Math.sin(2 * Math.PI * 23 * t + 1.3);
    buf[i] = saw * am;
  }
  loopFilter(buf, 'bp', 700, 0.5);
  loopFilter(buf, 'lp', 3800, 0.7);
  return level(buf, 0.26);
}

/**
 * The giant hand lifts the mug: a deep knock of china leaving the counter,
 * the air of something very large passing over, and the coffee sloshing.
 */
export function mugLift(): Float32Array {
  const dur = 1.7;
  const buf = new Float32Array(len(dur));
  const n = new Noise(4242);
  let low = 0;
  let band = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    // china: a low knock with a few inharmonic partials ringing briefly
    const f = 92;
    const knock = (Math.sin(2 * Math.PI * f * t) + 0.45 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / 0.12) + 0.25 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t / 0.06)) * Math.exp(-t / 0.22);
    // the air: low noise swelling and settling over the second that follows
    const fc = 180 + 260 * Math.sin(Math.PI * Math.min(1, t / 1.3));
    const g = 2 * Math.sin((Math.PI * fc) / SAMPLE_RATE);
    const high = n.next() - low - 0.7 * band;
    band += g * high;
    low += g * band;
    const air = band * Math.sin(Math.PI * Math.min(1, t / 1.5)) ** 2 * 0.9;
    // the coffee: a slosh in slow waves
    const slosh = t > 0.15 ? n.next() * (0.5 + 0.5 * Math.sin(2 * Math.PI * 2.3 * t)) * Math.exp(-(t - 0.15) / 0.45) * 0.35 : 0;
    buf[i] = knock * 0.9 + air + slosh;
  }
  biquad(buf, 'lp', 1800, 0.7);
  return finish(buf, 0.42, 60, 1);
}

/** The drop lets go: a soft falling whistle, the length of its fall. */
export function dripFall(): Float32Array {
  const dur = 1.05;
  const buf = new Float32Array(len(dur));
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const x = t / dur;
    const f = 1500 * (520 / 1500) ** (x * x) * (1 + 0.012 * Math.sin(2 * Math.PI * 6 * t));
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const env = Math.min(1, t / 0.08) * (0.7 + 0.3 * x);
    buf[i] = (Math.sin(phase) + 0.08 * Math.sin(2 * phase)) * env;
  }
  return finish(buf, 0.2, 45, 2);
}

/**
 * The drop lands: a deep plop, the splatter of it, a few droplets coming
 * down, and the coffee fizzing into the glaze.
 */
export function splash(): Float32Array {
  const dur = 1.6;
  const buf = new Float32Array(len(dur));
  const n = new Noise(5353);
  let phase = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    // the plop: a bubble's tone rising as it closes
    const f = 170 + 280 * (1 - Math.exp(-t / 0.05));
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const plop = Math.sin(phase) * (1 - Math.exp(-t / 0.002)) * Math.exp(-t / 0.09);
    const splat = n.next() * Math.exp(-t / 0.07) * 0.8;
    const fizz = n.next() * Math.min(1, t / 0.15) * Math.exp(-t / 0.5) * 0.12;
    buf[i] = plop + splat + fizz;
  }
  biquad(buf, 'lp', 5200, 0.7);
  // droplets landing round about
  for (const [at, fq, a] of [
    [0.16, 1350, 0.35],
    [0.23, 1720, 0.25],
    [0.31, 1180, 0.3],
    [0.42, 1960, 0.18],
    [0.55, 1500, 0.14],
  ] as const) {
    const start = Math.floor(at * SAMPLE_RATE);
    for (let i = start; i < buf.length; i++) {
      const t = (i - start) / SAMPLE_RATE;
      if (t > 0.06) break;
      buf[i] += a * Math.sin(2 * Math.PI * fq * (1 + 2 * t) * t) * Math.exp(-t / 0.012);
    }
  }
  return finish(buf, 0.5, 40, 0.5);
}

/**
 * The room at night, under everything (the ambience bus): the cold case's low
 * hum and the ceiling fan's soft air, swelling three times in the loop. Four
 * seconds, so the air does not repeat every second; every tone and swell fits
 * whole cycles in it, and the air is filtered as a seamless loop.
 */
export function roomLoop(): Float32Array {
  const buf = new Float32Array(len(4.0));
  const n = new Noise(4242);
  for (let i = 0; i < buf.length; i++) buf[i] = n.next();
  loopFilter(buf, 'lp', 380, 0.7);
  loopFilter(buf, 'lp', 520, 0.7);
  let m = 0;
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const air = (buf[i] / m) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 0.75 * t));
    const hum = 0.5 * Math.sin(2 * Math.PI * 60 * t) + 0.35 * Math.sin(2 * Math.PI * 120 * t + 0.4) + 0.12 * Math.sin(2 * Math.PI * 180 * t + 1.1);
    buf[i] = air * 0.7 + hum * 0.18;
  }
  return level(buf, 0.12);
}

/**
 * The crew at work round the donut, far off (the ambience bus): a patter of
 * tiny steps and nibbles over the busbots' low whirr. A texture: its density
 * and level follow what the crew take a second (sfx.ts). Its grains sit at
 * about 1.1 kHz, between the scraper's and the brush's.
 */
export function crewLoop(): Float32Array {
  const grit = grainLoop(7171, 900, 3, 1100, 0.8, 1, 2);
  const buf = new Float32Array(grit.length);
  for (let i = 0; i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const whirr = Math.sin(2 * Math.PI * 150 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 5 * t)) + 0.4 * Math.sin(2 * Math.PI * 300 * t + 0.7);
    buf[i] = grit[i] * 0.8 + whirr * 0.14;
  }
  loopFilter(buf, 'lp', 3000, 0.7);
  return level(buf, 0.2);
}

export type SoundName =
  | 'thump'
  | 'fill'
  | 'dull'
  | 'rattle'
  | 'tally'
  | 'register'
  | 'hop'
  | 'land'
  | 'ui'
  | 'shutter'
  | 'stamp'
  | 'drawer'
  | 'tile'
  | 'shimmer'
  | 'chord'
  | 'jingle'
  | 'brush'
  | 'scrape'
  | 'set'
  | 'pickup'
  | 'vac'
  | 'vacMotor'
  | 'engine'
  | 'deck'
  | 'whoosh'
  | 'zip'
  | 'beep'
  | 'printer'
  | 'bell'
  | 'fanfare'
  | 'ratchet'
  | 'chalk'
  | 'erase'
  | 'sting'
  | 'dowse'
  | 'crackle'
  | 'buzz'
  | 'mug'
  | 'dripFall'
  | 'splash'
  | 'gust'
  | 'swarm'
  | 'plaque'
  | 'horn'
  | 'room'
  | 'crew'
  | `pop${number}`
  | `tick${number}`;

type Recipe = readonly [name: SoundName, make: () => Float32Array];

/** Every sound and what makes it, in the order they are built (each on its own: none needs another). */
export const RECIPES: readonly Recipe[] = [
  ...Array.from({ length: PENTATONIC.length }, (_, i): Recipe => [`tick${i}`, () => pluckTick(i)]),
  ['thump', thump],
  ['fill', fillTone],
  ['dull', dull],
  ['rattle', rattleLoop],
  ['tally', tally],
  ['register', register],
  ['hop', hop],
  ['land', land],
  ['ui', uiClick],
  ['shutter', shutter],
  ['stamp', stamp],
  ['drawer', drawer],
  ['tile', tileFigure],
  ['shimmer', shimmerLoop],
  ['chord', chordSwell],
  ['jingle', jingle],
  ['brush', brushLoop],
  ['scrape', scrapeLoop],
  ['set', setDown],
  ['pickup', pickUp],
  ['vac', vacLoop],
  ['vacMotor', vacMotorLoop],
  ['engine', engineLoop],
  ['deck', deckLoop],
  ['whoosh', whoosh],
  ['zip', zipLoop],
  ['beep', beep],
  ['printer', printer],
  ['bell', serviceBell],
  ['fanfare', fanfare],
  ['ratchet', ratchet],
  ['chalk', chalk],
  ['erase', erase],
  ['sting', sting],
  ['dowse', dowse],
  ...Array.from({ length: CANDY_POPS }, (_, i): Recipe => [`pop${i}`, () => candyPop(i)]),
  ['crackle', crackleLoop],
  ['buzz', buzzLoop],
  ['mug', mugLift],
  ['dripFall', dripFall],
  ['splash', splash],
  ['gust', gustRush],
  ['swarm', swarmLoop],
  ['plaque', plaque],
  ['horn', partyHorn],
  ['room', roomLoop],
  ['crew', crewLoop],
];

/** Every sound, built one after another: most of a second on a slow machine. The game builds them a few at a time (engine.ts). */
export function buildAll(): Map<SoundName, Float32Array> {
  return new Map(RECIPES.map(([name, make]) => [name, make()]));
}
