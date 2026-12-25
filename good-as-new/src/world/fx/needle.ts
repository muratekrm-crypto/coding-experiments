/**
 * What a pen does that hangs on a piece of metal. It gets the same notes as the voice of the rod
 * (`InIron`), so the line on the paper and the sound at the ear are one thing: every beat of every
 * noise where it fell, as big as it arrives here. How a kind of noise writes is its hand:
 *
 *   tick     a hair, straight up and back          knock    a fat swing, over and back
 *   squeal   zigzag in bursts                      growl    ragged hills, never two the same
 *   hiss     fuzz                                  hum      a round wave
 *   whine    a fine comb                           rattle   a handful of thorns
 *   scrape   climbs and slips                      clunk    one big swing that dies away
 *   push     the engine's own heartbeat: a low hill for each cylinder that burns, none for one that doesn't
 */
import type { NoiseVoiceKind } from '../../audio/dsp/noise.ts';
import { STEEP } from '../../audio/dsp/noise-rod.ts';
import type { RodNote } from '../../audio/dsp/noise-rod.ts';
import type { Metal } from '../../audio/machine.ts';
import { InIron } from '../../audio/rod.ts';
import type { NodeId, Signals } from '../../sim/index.ts';
import { luck } from '../looks/motion/twos.ts';
import { Beats } from './beats.ts';
import { PACE, Roll } from './strip.ts';

const TAU = 2 * Math.PI;
/** Millimetres at which the arm hits its stop. */
export const STOP = 13;

/** Millimetres for so much loudness: quiet things are drawn larger than they are, or nobody would find them. Way costs as much as in the voice of the rod. */
const swing = (loud: number, share: number): number => 17 * (Math.max(0, loud) * share ** STEEP) ** 0.8;

/** Up is towards the wide margin of the paper. `t`: seconds since the blow. */
type Hand = (t: number, bright: number, rough: number, n: number) => number;

const ring = (t: number, hz: number, dies: number): number => Math.exp(-t / dies) * Math.sin(TAU * hz * t);
const HANDS: Partial<Readonly<Record<NoiseVoiceKind, Hand>>> = {
  // Up at once, and back before the paper has moved a millimetre. A puff of gas has frayed ends.
  tick: (t, bright, rough, n) => {
    const wide = 0.0058 - 0.0022 * bright;
    const spike = t < 0.0021 ? t / 0.0021 : Math.exp(-(((t - 0.0021) / wide) ** 1.6));
    return 1.25 * spike - 0.24 * ring(t, 74, 0.016) + rough * 0.42 * Math.exp(-t / 0.013) * (luck(n * 7 + Math.floor(t * 480), 3) - 0.5);
  },
  knock: (t) => 1.45 * ring(t, 25, 0.021),
  clunk: (t) => 1.55 * ring(t, 14, 0.052) + 0.22 * ring(t, 61, 0.03),
  pop: (t, _bright, rough, n) => -1.4 * ring(t, 19, 0.024) + rough * 0.4 * Math.exp(-t / 0.03) * (luck(n * 11 + Math.floor(t * 480), 5) - 0.5),
  // A few thorns to both sides, at no particular moment.
  rattle: (t, _bright, _rough, n) => {
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const after = t - luck(n * 5 + i, 7) * 0.026;
      if (after >= 0) sum += (luck(n * 5 + i, 9) - 0.42) * 1.9 * Math.exp(-after / 0.0032);
    }
    return sum;
  },
  push: (t, _bright, _rough, n) => (t < 0.03 ? Math.sin((Math.PI * t) / 0.03) ** 2 * (0.84 + 0.12 * luck(n, 13)) : 0),
  breath: (t) => (t < 0.034 ? 0.9 * Math.sin((Math.PI * t) / 0.034) ** 2 : 0),
};
/** Seconds after which nothing is left of a blow. */
const OVER = 0.3;

/** Something ragged that changes `hz` times a second, −1 to 1. */
function ragged(phase: number, salt: number): number {
  const i = Math.floor(phase);
  const f = phase - i;
  const at = (k: number) => 2 * luck(k, salt) - 1;
  return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f);
}
/** Highest frequency half a millimetre of paper can still show as teeth. */
const FINEST = 118;

interface Blow { hand: Hand; at: number; high: number; bright: number; rough: number; n: number }
interface Hum { kind: NoiseVoiceKind; high: number; goal: number; bright: number; rough: number; hz: number; rounds: number; salt: number; /** When its last beat fell. */ beat: number }

export class Needle {
  readonly #beats = new Beats();
  #blows: Blow[] = [];
  readonly #hums = new Map<number, Hum>();
  /** Seconds it has listened so far. */
  #now = 0;
  #count = 0;
  #pen = 0;

  /** Lets `dt` seconds pass at a piece of metal. Then ask `at` for any moment of them, in order. */
  feel(notes: readonly (RodNote | null)[], dt: number): void {
    this.#now += dt;
    this.#beats.frame();
    for (const hum of this.#hums.values()) hum.goal = 0;
    for (const note of notes) {
      if (note === null || note.kind === 'miss') continue;
      const { id, kind, bright, rough, share, hz } = note;
      const hand = HANDS[kind];
      const struck = this.#beats.of(note, dt);
      if (hand !== undefined) {
        for (const { ago, loud } of struck) this.#blows.push({ hand, at: this.#now - ago, high: swing(loud, share), bright, rough, n: this.#count++ });
        continue;
      }
      let hum = this.#hums.get(id);
      if (hum === undefined) this.#hums.set(id, (hum = { kind, high: 0, goal: 0, bright, rough, hz, rounds: 0, salt: id, beat: -1 }));
      const loudest = Math.max(0, ...note.beats.map(({ loud }) => loud));
      Object.assign(hum, { goal: swing(loudest, share), bright, rough, hz });
      const last = struck.at(-1);
      if (last !== undefined) hum.beat = this.#now - last.ago;
    }
    this.#blows = this.#blows.filter(({ at }) => this.#now - at < OVER + dt);
  }

  /** Where the pen stands `ago` seconds before now, millimetres. `step`: seconds since it was last asked. */
  at(ago: number, step: number): number {
    const t = this.#now - ago;
    let sum = 0;
    for (const { hand, at, high, bright, rough, n } of this.#blows) if (t >= at && t - at < OVER) sum += high * hand(t - at, bright, rough, n);
    for (const [id, hum] of this.#hums) {
      hum.high += (hum.goal - hum.high) * (1 - Math.exp(-step / 0.03));
      hum.rounds += step;
      if (hum.goal === 0 && hum.high < 0.02) this.#hums.delete(id);
      else sum += hum.high * steady(hum, t);
    }
    // The arm has a stop at each end, and a little weight of its own.
    const goal = STOP * Math.tanh(sum / STOP);
    this.#pen += (goal - this.#pen) * (1 - Math.exp(-step / 0.0013));
    return this.#pen;
  }
}

/** The hands of noises that go on. */
function steady({ kind, bright, rough, hz, rounds, salt, beat }: Hum, t: number): number {
  switch (kind) {
    // It screams once a round of the belt and gasps in between.
    case 'squeal': {
      const round = hz > 0 ? 1 / hz : 0.2;
      const along = beat < 0 ? 0.5 : Math.min(1, Math.max(0, (t - beat) / round));
      const teeth = 2 * Math.abs(2 * ((t * 62) % 1) - 1) - 1;
      return (0.16 + 0.84 * Math.sin(Math.PI * along) ** 1.5) * teeth * (0.85 + 0.3 * rough * ragged(t * 23, salt));
    }
    // Balls over bruises. A round of the shaft is three of them, and swells once.
    case 'growl': {
      const pace = Math.min(FINEST, Math.max(18, hz));
      return 1.25 * ragged(t * pace, salt) * (0.75 + 0.45 * Math.sin((TAU * t * pace) / 3.1)) + 0.3 * rough * ragged(t * 210, salt + 1);
    }
    case 'hiss': return 0.62 * (0.8 + 0.3 * ragged(t * 9, salt)) * (ragged(t * (250 + 190 * bright), salt) + 0.35 * rough * ragged(t * 38, salt + 2));
    case 'hum': return Math.sin(TAU * t * Math.min(FINEST, Math.max(4, hz))) * (0.9 + 0.2 * rough * ragged(t * 11, salt));
    case 'whine': return 0.55 * Math.sin(TAU * t * Math.min(FINEST, Math.max(70, hz)));
    case 'scrape': {
      const phase = rounds * Math.min(40, Math.max(9, hz / 6)) * (1 + 0.3 * ragged(rounds * 6, salt));
      return 1.5 * ((phase % 1) - 0.4) + 0.25 * ragged(t * 180, salt);
    }
    default: return 0;
  }
}

const TURN = [{ late: 0, loud: 1 }];

/** The rod, the needle and the paper that runs past it: all of the Scribbler that isn't wood. */
export class Scribe {
  readonly roll = new Roll();
  readonly #iron: InIron;
  readonly #needle = new Needle();
  readonly #turns = new Beats();

  constructor(metal: Metal) {
    this.#iron = new InIron(metal);
  }

  /** `node`: where the rod stands, null in the air. `speed` of the paper, 1 as it should be. */
  step(dt: number, signals: Signals, node: NodeId | null, speed = 1): void {
    // The list is asked for in the air too, so that nothing seems to happen when the rod comes down.
    const { notes } = this.#iron.hear(signals, node ?? '');
    this.#needle.feel(node === null ? [] : notes, dt);
    this.#turns.frame();
    const { crank, rpm } = signals;
    const turns = this.#turns.of({ id: 0, at: crank - Math.floor(crank), hz: rpm > 20 ? rpm / 60 : 0, beats: TURN, strike: 0 }, dt);
    this.roll.write(PACE * speed * dt, dt, (ago, step) => this.#needle.at(ago, step), turns.map(({ ago }) => ago));
  }
}
