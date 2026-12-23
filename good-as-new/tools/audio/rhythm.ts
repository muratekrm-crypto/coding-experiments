/** Every beat of a sound laid on top of each other, held against when the machine says they fall. */
import type { NoiseKind, Signals } from '../../src/sim/index.ts';
import { beats, play } from './machine.ts';
import { KINDS } from './scenes-noises.ts';

const TURNS: Partial<Record<string, (s: Signals) => number>> = {
  cam: (s) => s.crank / 2, crank: (s) => s.crank, belt: (s) => s.belt.turns, wheel: (s) => s.wheels,
};
/** Those that are a row of blows. The others swell and fade once per beat. */
const BLOWS: ReadonlySet<NoiseKind> = new Set(['tick', 'knock', 'rattle', 'miss']);
/** Steps per second. */
const FINE = 4000;

export interface Rhythm {
  /** What it keeps time with, and beats per second. */
  sync: string;
  perSecond: number;
  /** Milliseconds between the beat of the machine and its blow, or the middle of its swell. */
  off: number;
}

/** A kind at the rod, on its own, while the engine idles, races and slows down. */
export function rhythm(kind: NoiseKind, rate: number): Rhythm {
  const { car, at, cue, bend } = KINDS[kind];
  const seconds = 6;
  const { rod, log } = play(car(), seconds, {
    rate, alone: true, rod: () => at, ...(cue && { cue }), ...(bend && { bend }), keep: (note) => note.kind === kind && note.beats.some(({ loud }) => loud > 0.12),
  });
  const noise = log.flatMap(({ s }) => s.noises).find((one) => one.kind === kind && one.loud > 0.12)!;
  const all = beats(log, TURNS[noise.sync]!, noise.phase, noise.rate).filter((t) => t > 0.1 && t < seconds - 0.1);
  const block = rate / FINE;
  const loud = Float64Array.from({ length: Math.floor(rod.length / block) }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < block; k++) sum += rod[i * block + k]! ** 2;
    return Math.sqrt(sum);
  });
  const perSecond = all.length / (seconds - 0.2);
  if (!BLOWS.has(kind)) {
    // Where in its round it has its weight, as a hand that goes round.
    let [x, y, beat] = [0, 0, 0];
    for (let i = Math.ceil(all[0]! * FINE); i + 1 < all.at(-1)! * FINE; i++) {
      const t = (i + 0.5) / FINE;
      while (all[beat + 1]! <= t) beat++;
      const angle = (2 * Math.PI * (t - all[beat]!)) / (all[beat + 1]! - all[beat]!);
      x += loud[i]! * Math.cos(angle);
      y += loud[i]! * Math.sin(angle);
    }
    return { sync: noise.sync, perSecond, off: (Math.atan2(y, x) / (2 * Math.PI * perSecond)) * 1000 };
  }
  const reach = Math.round(0.012 * FINE);
  const laid = Array.from({ length: 2 * reach + 1 }, (_, k) => all.reduce((sum, t) => sum + (loud[Math.floor(t * FINE) + k - reach] ?? 0), 0));
  // A blow is where it gets louder fastest, whatever is still ringing from the one before.
  const rises = laid.map((v, k) => (laid[k + 1] ?? 0) + v - (laid[k - 1] ?? Infinity) - (laid[k - 2] ?? Infinity));
  return { sync: noise.sync, perSecond, off: ((rises.indexOf(Math.max(...rises.slice(0, -1))) - reach) / FINE) * 1000 };
}
