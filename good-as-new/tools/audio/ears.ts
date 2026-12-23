/** What of one sound can be heard through another: the part of hearing a spectrum alone doesn't show. */
import { dB, fft } from './analyse.ts';

/** Middle frequencies of the ear's channels, a third of an octave wide each. */
export const CHANNELS = Array.from({ length: 21 }, (_, k) => 125 * 2 ** (k / 3));

/** Power per channel in windows of 21 ms, one row per moment. */
export function channels(x: Float32Array, rate: number): Float64Array[] {
  const size = 2 ** Math.round(Math.log2(rate * 0.0213));
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const rows: Float64Array[] = [];
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let at = 0; at + size <= x.length; at += size / 2) {
    im.fill(0);
    for (let i = 0; i < size; i++) re[i] = x[at + i]! * window[i]!;
    fft(re, im);
    rows.push(Float64Array.from(CHANNELS, (hz) => {
      const from = Math.max(1, Math.round((hz * 2 ** (-1 / 6) * size) / rate));
      const to = Math.max(from + 1, Math.round((hz * 2 ** (1 / 6) * size) / rate));
      let sum = 1e-14;
      for (let i = from; i < Math.min(to, size / 2); i++) sum += (2 * (re[i]! ** 2 + im[i]! ** 2)) / (size * size * 0.375);
      return sum;
    }));
  }
  return rows;
}

const rank = (list: number[], share: number): number => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(share * list.length))]!;

/**
 * By how many dB a sound sticks out of another at its best moments, in the channel where it does so
 * most. `moments` is the share of the time that counts as the best. 0 is just there if you know what to listen for, 6 is plain, 12 is all you hear.
 */
export function sticksOut(x: Float32Array, over: Float32Array, rate: number, moments = 0.05): number {
  const masks = channels(over, rate);
  const usual = CHANNELS.map((_, k) => rank(masks.map((row) => row[k]!), 0.75));
  const best = channels(x, rate).map((row) => Math.max(...CHANNELS.map((_, k) => dB(row[k]!) - dB(usual[k]!))));
  return rank(best, 1 - moments);
}
