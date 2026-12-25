/**
 * What somebody does to every movement that is written for all. The same "sit down" is careful,
 * heavy or cocky, because the numbers here bend it: how long, how big, how far too far, how loose.
 */
import type { Feeling } from '../face.ts';
import type { Gait } from '../puppet-moves.ts';
import type { Swing } from './track.ts';

export interface Manner extends Swing {
  /** How long everything takes: 1 as written, 1.4 an old man, 0.8 somebody of eighteen. */
  readonly tempo: number;
  /** How big gestures are. What has to arrive somewhere arrives there all the same. */
  readonly size: number;
  /** How late chest, head and hands come after what carries them: 0 all at once, 1 as usual, 2 like a wet coat. */
  readonly loose: number;
  /** How much the hands have to say while the mouth talks, and how much the head. */
  readonly hands: number;
  readonly nods: number;
  /** How much of a show it is when they do the noise: 0 looks at the floor, 1 plays to the last row. */
  readonly show: number;
  /** How long they look at something, against others. */
  readonly stare: number;
  /** The hand that works, and how much rather than the other one. */
  readonly hand: 'r' | 'l';
}

export const PLAIN: Manner = { tempo: 1, size: 1, past: 1, wind: 1, loose: 1, hands: 0.6, nods: 0.7, show: 0.6, stare: 1, hand: 'r' };

export const MANNERS = {
  /** He has been told to hurry for fifty years and never saw why. Nothing swings; when he moves, it is because there is a reason. */
  sabri: { tempo: 1.3, size: 0.8, past: 0.55, wind: 0.6, loose: 1.2, hands: 0.35, nods: 0.5, show: 0.35, stare: 2.2, hand: 'r' },
  /** Small, exact, a little too early, and then he waits for you. Nothing ever goes too far with him. */
  hayri: { tempo: 1.1, size: 0.72, past: 0.35, wind: 0.8, loose: 0.6, hands: 0.45, nods: 1, show: 0.75, stare: 1.3, hand: 'r' },
  /** Every movement is an offer. It winds up, goes too far, and enjoys being there. */
  fikret: { tempo: 0.95, size: 1.3, past: 1.7, wind: 1.6, loose: 1.6, hands: 1.2, nods: 0.8, show: 1, stare: 0.8, hand: 'l' },
  /** Everything at once and a size too big, as for people behind glass. Then once more, slower, in case you hadn't seen it. */
  bride: { tempo: 0.82, size: 1.22, past: 1.5, wind: 1.1, loose: 1.3, hands: 1.1, nods: 1.2, show: 1, stare: 0.8, hand: 'r' },
  /** He begins every movement, and halfway through it he remembers what day it is. */
  bride_father: { tempo: 1.25, size: 0.85, past: 0.8, wind: 0.8, loose: 1.5, hands: 0.4, nods: 1.2, show: 0.4, stare: 1.7, hand: 'r' },
  zeyno: { tempo: 0.78, size: 1.15, past: 1.8, wind: 1, loose: 1.4, hands: 0.9, nods: 1, show: 1, stare: 0.9, hand: 'r' },
} as const satisfies Readonly<Record<string, Manner>>;

/** For whoever nobody has written anything about: it can be read from the way they walk. */
export function mannerOf(gait: Partial<Gait>): Manner {
  const { poses = 6, swing = 20, stoop = 0, wide = 0.55 } = gait;
  const old = Math.min(1, Math.max(0, (poses - 5.6) / 2.6));
  const lively = Math.min(1, Math.max(0, (swing - 6) / 22));
  const heavy = Math.min(1, Math.max(0, (wide - 0.7) / 0.3));
  return {
    ...PLAIN, tempo: 0.85 + 0.45 * old + 0.1 * heavy, size: 0.75 + 0.4 * lively, past: 0.5 + 1 * lively + 0.5 * heavy, wind: 0.7 + 0.5 * lively,
    loose: 0.8 + 0.6 * heavy + 0.03 * stoop, hands: 0.35 + 0.6 * lively, nods: 0.6 + 0.3 * lively, show: 0.35 + 0.55 * lively, stare: 0.9 + 0.5 * old,
  };
}

/** What a feeling does to somebody's own way of walking and standing: so many times as much, or so many degrees more. */
export interface Spirit {
  readonly times?: Partial<Omit<Gait, 'stoop' | 'lean'>>;
  readonly stoop?: number;
  readonly lean?: number;
}

/** From the other side of the street there is no face, only this. */
export const SPIRITS: Partial<Readonly<Record<Feeling, Spirit>>> = {
  /** Every step is meant for somebody. */
  furious: { times: { poses: 0.76, step: 1.14, swing: 1.5, lift: 1.5, bob: 2, sway: 0.7 }, lean: 12, stoop: -1 },
  /** Small, close to himself, with arms that hang. */
  hurt: { times: { poses: 1.22, step: 0.74, swing: 0.25, lift: 0.6, bob: 0.6, twist: 0.6 }, stoop: 13 },
  tired: { times: { poses: 1.3, step: 0.8, swing: 0.6, lift: 0.45, sway: 1.5, roll: 0.5 }, stoop: 10, lean: 3 },
  /** Ten kilos have gone. */
  relieved: { times: { poses: 1.05, swing: 1.5, bob: 2, sway: 1.5 }, stoop: -6, lean: -2 },
  amused: { times: { poses: 0.94, swing: 1.6, bob: 3, lift: 1.4, sway: 1.8, twist: 1.6 }, stoop: -7, lean: -3 },
  /** Whoever lies watches his arms. */
  lying: { times: { poses: 0.88, step: 0.8, swing: 0.15, twist: 0.4, sway: 0.6 }, stoop: 2 },
  doubting: { times: { poses: 1.2, step: 0.78, swing: 0.5, bob: 0.7 }, stoop: 3, lean: -3 },
  astonished: { times: { poses: 1.2, step: 0.7, swing: 0.2 }, stoop: -2, lean: -4 },
  listening: { times: { poses: 1.2, step: 0.8, lift: 0.7, swing: 0.4 }, stoop: 3, lean: 2 },
  polite: { times: { step: 0.92, swing: 0.8 }, stoop: 3 },
};
