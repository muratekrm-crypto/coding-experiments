/** What a job is worth, and what somebody would pay for it. */
import type { Grade, KindId } from '../car/types.ts';
import type { Action } from '../people/lines.ts';
import { TUNE } from '../people/tune.ts';
import type { Character } from '../people/types.ts';
import type { Stance } from './shake.ts';
import type { Prices } from './types.ts';

/** What the street would call right: the part, and the work. */
export function fairPrice({ labour, kinds, mend, look }: Prices, kind: KindId | null, action: Action, grade: Grade = 'original'): number {
  if (action === 'nothing' || action === 'later' || kind === null) return look;
  if (action === 'mend') return mend;
  const about = kinds[kind];
  if (about === undefined) throw new Error(`Nobody knows what a '${kind}' costs`);
  return action === 'replace' ? about.part[grade] + labour[about.fit] : labour[about.set];
}

/** How somebody happens to be today. Rolled when they come in; from -1 to 1, `bluff` from 0. */
export interface Today {
  guess: number;
  means: number;
  nerves: number;
  bluff: number;
}

/** What they think of you, and of what you say. */
export interface View {
  hands: number;
  word: number;
  mood: number;
  /** 0 believes your verdict, 1 not a word of it. */
  doubt: number;
  /** What you have shown them, 0 to 1. */
  proof: number;
  tea: boolean;
  siftah: boolean;
}

const { worth: W, shake: S } = TUNE;

export function stanceOf(who: Character, fair: number, today: Today, view: View): Stance {
  const worth = fair * (1 + (1 - who.cars) * W.guess * today.guess);
  const trust = (view.hands + view.word) / 2;
  const limit = Math.min(
    who.purse,
    fair * W.rival * (0.85 + 0.3 * view.word),
    worth * (W.base + W.trust * trust) * (1 + W.hurry * who.hurry) * (1 + W.proof * view.proof) * (1 - W.doubt * view.doubt)
      * (1 + W.day * today.means) * (view.siftah ? 1 + W.siftah : 1),
  );
  const patience = (who.patience * (1 + S.nerves * today.nerves) + (view.tea ? S.tea : 0)) * (1 + S.mood * Math.min(0, view.mood));
  return { fair, worth, limit, purse: who.purse, patience, bluff: S.bluff * today.bluff, doubts: view.doubt > 0.5 };
}
