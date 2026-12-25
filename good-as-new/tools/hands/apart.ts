/**
 * How far two takes of the same gesture are apart to somebody who listens closely, in dB: in the eight channels of the
 * ear that differ most, how loud it is there in between, on its beats and at its loudest. Which moment was which
 * doesn't count, because no hand is on the same frame twice and no engine on the same stroke.
 */
import { CHANNELS, channels } from '../audio/ears.ts';

/** Shares of the time below which a channel stays: in between, on the beat, at its loudest. */
const MOMENTS = [0.5, 0.9, 0.98];
/** dB below the loudest at which nothing counts any more. */
const DEEP = 45;
const FEW = 8;

export function apart(x: Float32Array, y: Float32Array, rate: number): number {
  const [a, b] = [levels(x, rate), levels(y, rate)];
  const floor = Math.max(...a, ...b) - DEEP;
  const off = a.map((value, i) => Math.abs(Math.max(floor, value) - Math.max(floor, b[i]!))).sort((one, two) => two - one);
  return off.slice(0, FEW).reduce((sum, value) => sum + value, 0) / FEW;
}

function levels(x: Float32Array, rate: number): number[] {
  const rows = channels(x, rate);
  return CHANNELS.flatMap((_hz, k) => {
    const all = rows.map((row) => 10 * Math.log10(Math.max(1e-14, row[k]!))).sort((one, two) => one - two);
    return MOMENTS.map((share) => all[Math.floor((all.length - 1) * share)]!);
  });
}
