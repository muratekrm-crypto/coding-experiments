/** What an ear has to go by when two things make the same kind of noise. */
import { fork, signals } from '../../src/sim/index.ts';
import type { NodeId } from '../../src/sim/index.ts';
import { band, centre, dB, fft, spectrum } from './analyse.ts';
import { play } from './machine.ts';
import { brokenCar } from './scenes-noises.ts';

export interface Signature extends Record<string, number> {
  /** Hz around which it balances, thump of the hand and the bone left out. */
  centre: number;
  /** Milliseconds after the beat until it is ten times weaker. */
  tail: number;
  /** dB of everything below 600 Hz against the rest. */
  weight: number;
  /** dB: 0 is pure noise, far below it are clear tones. */
  tones: number;
  /** Beats per turn of the crank. */
  pace: number;
}

/** Loudness from millisecond to millisecond, without what lies below 200 Hz. */
export function envelope(x: Float32Array, rate: number, per = 1000): Float64Array {
  const block = Math.round(rate / per);
  const soft = 1 - Math.exp((-2 * Math.PI * 200) / rate);
  let low = 0;
  return Float64Array.from({ length: Math.floor(x.length / block) }, (_, k) => {
    let sum = 0;
    for (let i = k * block; i < (k + 1) * block; i++) {
      low += soft * (x[i]! - low);
      sum += (x[i]! - low) ** 2;
    }
    return Math.sqrt(sum / block);
  });
}

/** How often per second it swells, between two limits: the strongest line in its loudness. */
export function pulse(x: Float32Array, rate: number, from: number, to: number): number {
  const per = 2000;
  const e = envelope(x, rate, per);
  let n = 1;
  while (n < e.length * 2) n *= 2;
  const mean = e.reduce((a, b) => a + b, 0) / e.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  e.forEach((v, i) => { re[i] = (v - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / e.length)); });
  fft(re, im);
  let best = 0;
  let at = 0;
  for (let i = Math.ceil((from * n) / per); i <= Math.min(n / 2, (to * n) / per); i++) {
    const power = re[i]! ** 2 + im[i]! ** 2;
    if (power > best) [best, at] = [power, i];
  }
  return (at * per) / n;
}

function tailOf(x: Float32Array, rate: number, perSecond: number): number {
  const per = 4000;
  const e = envelope(x, rate, per);
  const round = Math.round(per / perSecond);
  const found: number[] = [];
  for (let from = 0; from + 2 * round < e.length; from += round) {
    let top = from;
    for (let i = from; i < from + round; i++) if (e[i]! > e[top]!) top = i;
    let i = top;
    while (i < top + round && e[i]! > 0.316 * e[top]!) i++;
    // The last time it was that loud, not the first gap.
    for (let k = i; k < top + round * 0.4 && k < e.length; k++) if (e[k]! > 0.316 * e[top]!) i = k;
    found.push(((i - top) * 1000) / per);
  }
  return found.sort((a, b) => a - b)[found.length >> 1] ?? 0;
}

/** Listens to nothing but the fault of a car, at a node or, without one, in the air. */
export function listen(cause: string, node: NodeId | null, rate: number, seconds = 6): { sound: Float32Array; rpm: number } {
  const { run } = brokenCar(cause, 'cold');
  const kinds = signals(run).noises.filter(({ loud }) => loud > 0.12).map(({ kind }) => kind as string);
  const take = play(fork(run), seconds, {
    rate, alone: true, ...(node !== null && { rod: () => node }),
    keep: (note) => note.id >= 0 && kinds.includes(note.kind) && note.beats.some(({ loud }) => loud > 0.06),
  });
  const rpm = take.log.reduce((sum, { s }) => sum + s.rpm, 0) / take.log.length;
  if (node !== null) return { sound: take.rod, rpm };
  const sound = new Float32Array(take.rod.length);
  for (const { sound: one } of take.air) for (let i = 0; i < one.length; i++) sound[i] = sound[i]! + one[i]!;
  return { sound, rpm };
}

export function signature(cause: string, node: NodeId | null, rate: number): Signature {
  const { sound, rpm } = listen(cause, node, rate);
  const s = spectrum(sound, rate, 4096);
  const turn = rpm / 60;
  const pace = pulse(sound, rate, turn * 0.3, turn * 8);
  let logs = 0;
  let sum = 0;
  let count = 0;
  for (let i = Math.round(300 / s.step); i < Math.round(6000 / s.step); i++, count++) {
    logs += Math.log(s.power[i]! + 1e-20);
    sum += s.power[i]!;
  }
  return {
    centre: centre(s, 250),
    tail: tailOf(sound, rate, pace > turn * 2 ? turn * 1.5 : pace),
    weight: dB(band(s, 60, 600)) - dB(band(s, 600, 16000)),
    tones: dB(Math.exp(logs / count)) - dB(sum / count),
    pace: pace / turn,
  };
}

/** Which measures differ by more than somebody who listens closely needs. */
export function spread(a: Signature, b: Signature): string[] {
  const ratio = (x: number, y: number): number => Math.max(x, y) / Math.max(1e-9, Math.min(x, y));
  const found: string[] = [];
  if (ratio(a.centre, b.centre) > 1.25) found.push(`centre x${ratio(a.centre, b.centre).toFixed(1)}`);
  if (ratio(a.tail, b.tail) > 1.5) found.push(`tail x${ratio(a.tail, b.tail).toFixed(1)}`);
  if (Math.abs(a.weight - b.weight) > 4) found.push(`weight ${Math.abs(a.weight - b.weight).toFixed(0)} dB`);
  if (Math.abs(a.tones - b.tones) > 3) found.push(`tones ${Math.abs(a.tones - b.tones).toFixed(0)} dB`);
  if (ratio(a.pace, b.pace) > 1.12) found.push(`pace x${ratio(a.pace, b.pace).toFixed(2)}`);
  return found;
}
