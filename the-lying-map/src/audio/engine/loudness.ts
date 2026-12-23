// How loud a sound is to an ear, after ITU-R BS.1770, in LUFS. The level written in the list of events is made true with
// this, so nobody has to guess a gain.
import { db, RATE } from './dsp.ts';

/** The power of one track as the ear weighs it, summed over blocks of a tenth of a second. */
function weigh(x: Float32Array, block: number, into: Float64Array): void {
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
  for (let k = 0, i = 0; i < x.length; k++) {
    const end = Math.min(i + block, x.length);
    let power = 0;
    for (; i < end; i++) {
      // Two filters in a row: the head throws treble at the ear, and the ear is dull in the bass.
      const a0 = x[i] + 1.69065929318241 * a1 - 0.73248077421585 * a2;
      const v = 1.53512485958697 * a0 - 2.69169618940638 * a1 + 1.19839281085285 * a2;
      a2 = a1;
      a1 = a0;
      const b0 = v + 1.99004745483398 * b1 - 0.99007225036621 * b2;
      const y = b0 - 2 * b1 + b2;
      b2 = b1;
      b1 = b0;
      power += y * y;
    }
    into[k] += power;
  }
}

export const SILENCE = -120;

/** Loudness of each stretch of 0.4 s, a tenth of a second apart. Shorter sounds are heard against the silence round them. */
export function momentary(...tracks: Float32Array[]): Float64Array {
  const block = RATE / 10;
  const n = Math.ceil(tracks[0].length / block);
  const power = new Float64Array(n);
  for (const x of tracks) weigh(x, block, power);
  return Float64Array.from({ length: Math.max(1, n) }, (_, k) => {
    let p = 0;
    for (let j = k; j < Math.min(k + 4, n); j++) p += power[j];
    return p > 0 ? Math.max(SILENCE, -0.691 + 10 * Math.log10(p / (4 * block))) : SILENCE;
  });
}

/** The loudest moment of a sound. */
export const loudest = (...tracks: Float32Array[]): number => momentary(...tracks).reduce((a, b) => Math.max(a, b), SILENCE);

/** The loudness of all of it together, and `x` brought to a wanted one: for stretches that go round. */
export function settle(x: Float32Array, level: number): void {
  steady(x, true);
  const parts = momentary(x).slice(0, -4);
  const now = 10 * Math.log10(parts.reduce((p, l) => p + 10 ** (l / 10), 0) / parts.length);
  const g = db(level - now);
  for (let i = 0; i < x.length; i++) x[i] *= g;
  round(x, db(level + 15));
}

/** Takes away what is too low to be heard and only moves the speakers. A loop begins as if it had just come round. */
function steady(x: Float32Array, loop = false): void {
  const n = x.length;
  let before = 0;
  let y = 0;
  for (let i = loop ? Math.max(0, n - RATE / 10) : n; i < n; i++) {
    y = 0.9965 * (y + x[i] - before);
    before = x[i];
  }
  for (let i = 0; i < n; i++) {
    const v = x[i] === x[i] ? x[i] : 0;
    y = 0.9965 * (y + v - before);
    before = v;
    x[i] = y;
  }
}

/** Bends what stands above `top` back under it, as tape does; what is well below stays as it is. */
function round(x: Float32Array, top: number): void {
  const knee = top * 0.7;
  const room = top - knee;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > knee) x[i] = Math.sign(x[i]) * (knee + room * Math.tanh((a - knee) / room));
  }
}

export function peak(...tracks: Float32Array[]): number {
  let p = 0;
  for (const x of tracks) for (let i = 0; i < x.length; i++) if (x[i] > p) p = x[i]; else if (-x[i] > p) p = -x[i];
  return p;
}

const EDGE_IN = 24; // half a millisecond: too short to dull a knock, long enough not to click
const EDGE_OUT = RATE / 100;

/**
 * Makes a sound fit to play: no rumble below hearing, clean edges, exactly as loud as asked, and no peak above `ceiling`
 * (in dB). What stands above is rounded off, as tape does, not cut.
 */
export function finish(tracks: Float32Array[], level: number, ceiling = -4): void {
  const n = tracks[0].length;
  for (const x of tracks) {
    steady(x);
    for (let i = 0; i < EDGE_IN && i < n; i++) x[i] *= i / EDGE_IN;
    for (let i = 0; i < EDGE_OUT && i < n; i++) x[n - 1 - i] *= (i / EDGE_OUT) ** 2;
  }
  const g = db(level - loudest(...tracks));
  for (const x of tracks) {
    for (let i = 0; i < n; i++) x[i] *= g;
    round(x, db(ceiling));
  }
}
