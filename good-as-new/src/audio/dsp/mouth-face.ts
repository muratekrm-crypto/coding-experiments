/**
 * What a mouth looks like while it makes a sound. The same muscles move as in the sound itself, so
 * lips meet when an m is heard and not a moment later.
 *
 * Puppets swap whole mouths twelve times a second, so ten of them have to do. `shape` says which one
 * comes closest for each twelfth. A mouth that shuts, however briefly, is always shown shut: that is
 * the one thing people see at once if it's missing.
 */
import { clamp, step } from './core.ts';
import { Muscles } from './mouth-muscles.ts';
import { PART, STRIDE } from './mouth-score.ts';
import type { Score } from './mouth-score.ts';
import { POINTS } from './mouth-shapes.ts';

/** `half` is a smile on one side, `ciyk` is all teeth and tendons. */
export const MOUTH_SHAPES = ['closed', 'small', 'open', 'wide', 'round', 'smile', 'half', 'pressed', 'teeth', 'ciyk'] as const;
export type MouthShape = (typeof MOUTH_SHAPES)[number];

export interface Look {
  /** 0 shut, 1 as wide as it goes. */
  open: number;
  /** 1 pushed forward, -1 drawn apart. */
  round: number;
  shape: MouthShape;
  /** 0 to about 1.5, as somebody close by hears it. */
  loud: number;
  /** Semitones above their ordinary voice. */
  pitch: number;
}

const { lips: LIPS, tip: TIP, back: BACK, round: ROUND, jaw: JAW, air: AIR, voice: VOICE, apart: APART, gain: GAIN, pitch: PITCH, pop: POP } = PART;

/** What can be seen of a mouth at this moment. */
export function lookOf(muscles: Muscles): Look {
  const { at, shape } = muscles;
  const round = clamp(at[ROUND]!, -1, 1);
  // Small lips on a wide mouth are pursed, small lips on a narrow one are just nearly shut.
  const own = shape[POINTS - 1]!;
  let front = 0;
  for (let i = 13; i < 20; i++) front += shape[i]! / 7;
  const pursed = 1 - step(0.65, 1.2, own);
  const lips = Math.min(own, Math.max(0, at[LIPS]!));
  const jaw = clamp(at[JAW]!, 0, 1.4);
  // Nobody waits with an open mouth. Without breath it falls shut, which nobody hears.
  const breath = step(0.02, 0.22, Math.abs(at[AIR]!));
  const gape = clamp(0.38 * (own - 0.4) + 0.28 * (front - 1), 0.08, 1.15) * (0.35 + 0.65 * jaw);
  const open = clamp(Math.min(gape, 0.75 * lips + 0.02), 0, 1) * breath;
  // An i is a smile, whether one feels like it or not.
  const drawn = own > 1.2 ? 0.45 * step(1.5, 1.2, front) : 0;
  const spread = clamp(0.75 * pursed + 0.6 * Math.max(0, round) + Math.min(0, round) - drawn, -1, 1);
  const through = Math.min(1, 3 * Math.max(0, Math.min(at[LIPS]!, at[TIP]!, at[BACK]!)) + at[PART.nose]! * 0.4);
  const sound = at[VOICE]! * (1 - step(0.3, 0.8, at[APART]!));
  const loud = Math.abs(at[AIR]!) ** 1.25 * (0.25 + 0.75 * sound) * through * Math.min(1.5, at[GAIN]!);
  return { open, round: spread, shape: nearest(muscles, open, spread, loud), loud, pitch: at[PITCH]! };
}

function nearest({ at }: Muscles, open: number, round: number, loud: number): MouthShape {
  if (at[LIPS]! < 0.07) return at[LIPS]! < -0.26 && at[AIR]! > 0.3 ? 'pressed' : 'closed';
  if (open < 0.04) return round < -0.25 ? 'half' : 'closed';
  if (at[PITCH]! > 9 && round < -0.2 && loud > 0.2) return 'ciyk';
  if (at[JAW]! < 0.52 && at[TIP]! < 0.6) return 'teeth';
  if (round > 0.3) return open > 0.16 ? 'round' : 'small';
  if (open > 0.72) return 'wide';
  if (round < -0.25) return 'smile';
  return open > 0.3 ? 'open' : 'small';
}

/** Looks a second that are kept, and how many of them one pose lasts. */
const RATE = 60;
const POSE = 5;
const FINE = 4;

/** A whole performance as it is seen. Any moment of it can be asked for, in any order. */
export class Face {
  readonly seconds: number;
  readonly #looks: Look[] = [];

  constructor(score: Score, size: number) {
    this.seconds = score.seconds;
    const muscles = new Muscles(size);
    muscles.play(score);
    const count = Math.ceil((score.seconds + 0.2) * RATE);
    const votes: Partial<Record<MouthShape, number>>[] = [];
    for (let i = 0; i < count; i++) {
      const vote = (votes[Math.floor(i / POSE)] ??= {});
      let look = lookOf(muscles);
      for (let k = 0; k < FINE; k++) {
        muscles.step(1 / RATE / FINE);
        look = lookOf(muscles);
        const shut = look.shape === 'closed' || look.shape === 'pressed';
        vote[look.shape] = (vote[look.shape] ?? 0) + (shut ? 6 : look.shape === 'teeth' ? 1.6 : 1);
      }
      this.#looks.push(look);
    }
    this.#looks.forEach((look, i) => {
      const [first] = Object.entries(votes[Math.floor(i / POSE)]!).sort((a, b) => b[1] - a[1]);
      look.shape = first![0] as MouthShape;
    });
    // Clicks of the tongue move no air, but everybody sees and hears them.
    for (let i = 0; i < score.moves.length; i += STRIDE) {
      if (score.moves[i + 1] !== POP) continue;
      const from = Math.round(score.moves[i]! * RATE);
      for (let k = 0; k < 4; k++) {
        const look = this.#looks[from + k];
        if (look) look.loud = Math.max(look.loud, 0.8 * score.moves[i + 2]! * 0.6 ** k);
      }
    }
  }

  /** Before it begins and after it ends the mouth is shut and quiet. */
  at(seconds: number): Look {
    return this.#looks[Math.floor(seconds * RATE)] ?? { open: 0, round: 0, shape: 'closed', loud: 0, pitch: 0 };
  }
}
