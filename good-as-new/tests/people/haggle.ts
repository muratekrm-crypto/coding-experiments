/**
 * Thousands of handshakes without a game around them. Some play a pattern learned by heart, one
 * looks at the other person. Nobody here can see `hidden`.
 */
import { people } from '../../src/content/people/index.ts';
import type { Character, Hands, Limb, Move, PersonId } from '../../src/sim/index.ts';
import { leaves } from '../../src/sim/job/already.ts';
import { insults, pump, round, takeHand } from '../../src/sim/job/shake.ts';
import { stanceOf } from '../../src/sim/job/worth.ts';
import type { Today, View } from '../../src/sim/job/worth.ts';
import { clamp } from '../../src/sim/num.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import { stream } from '../../src/sim/rng.ts';

export const EVERYBODY: readonly PersonId[] = Object.keys(people);

/** What jobs cost, from a clamp to an alternator. */
const JOBS = [50, 62, 75, 125, 143, 200, 265];

export interface Case {
  id: PersonId;
  fair: number;
  today: Today;
  view: View;
}

/** `each` customers of every kind, on good days and bad ones, who know you a little. */
export function cases(each: number, seed: number): Case[] {
  const roll = stream({ cases: seed }, 'cases');
  return Array.from({ length: each }, () => EVERYBODY.map((id): Case => {
    const { hands, word } = people[id]!;
    return {
      id, fair: roll.pick(JOBS),
      today: { guess: roll.wobble(), means: roll.wobble(), nerves: roll.wobble(), bluff: roll.next() },
      view: { hands: clamp(hands + 0.2 * roll.wobble()), word: clamp(word + 0.2 * roll.wobble()), mood: 0, doubt: 0, proof: 0, tea: false, siftah: false },
    };
  })).flat();
}

/** Decides from what can be seen, and from how many shakes it has been. */
export type Player = (hands: Hands, n: number, who: Character) => Move;

export interface Ended {
  id: PersonId;
  /** What it brought, as a share of the fair price. 0 when they walked. */
  got: number;
  shakes: number;
  insulted: boolean;
}

/** `done`: it was mended before anybody had named a price. */
export function haggle({ id, fair, today, view }: Case, opening: number, player: Player, done = false): Ended {
  const who = people[id]!;
  const price = round(fair * opening);
  const at = stanceOf(who, fair, today, view);
  if (done && leaves(who) < 1) Object.assign(at, { before: at.limit, limit: at.limit * leaves(who) });
  const insulted = insults(who, price, at);
  if (insulted) {
    at.limit *= TUNE.shake.insulted.limit;
    if (at.before !== undefined) at.before *= TUNE.shake.insulted.limit;
    at.patience *= TUNE.shake.insulted.patience;
  }
  const shake = takeHand(who, price, at);
  for (let n = 0; shake.end === 'none'; n++) {
    const { hidden: _, ...hands } = shake;
    pump(who, shake, player(hands, n, who));
  }
  return { id, got: shake.end === 'deal' ? shake.price / fair : 0, shakes: shake.count, insulted };
}

const YOURS: Move = { move: 'clap', on: 'yours' };
const THEIRS: Move = { move: 'clap', on: 'theirs' };
const HOLD: Move = { move: 'hold' };
const GIVE: Move = { move: 'give' };

/**
 * Somebody who has shaken a few hands in this street. They know which part of whom doesn't lie, that
 * a stone doesn't move and that a sportsman wants to be held on to. That is all.
 */
export const reader: Player = ({ tells, yours, theirs, count, middle }, _, { body, manner }) => {
  const says = (limb: Limb, ...what: string[]) => body[limb] === 'true' && what.includes(tells[limb]);
  if (middle !== null || says('grip', 'soft') || says('shoulders', 'dropped') || says('feet', 'car')) return YOURS;
  if (says('grip', 'slipping') || says('shoulders', 'high') || says('feet', 'street')) return theirs > 0.75 * yours ? THEIRS : GIVE;
  if (says('brows', 'up') || manner === 'stone' || manner === 'fair' || manner === 'hurried') return GIVE;
  return count < 4 ? HOLD : GIVE;
};

/** h hold, g give, y clap on yours, t clap on theirs. The last one goes on for ever. */
export const byHeart = (moves: string): Player => ({ middle }, n) =>
  (middle !== null ? YOURS : { h: HOLD, g: GIVE, y: YOURS, t: THEIRS }[moves[Math.min(n, moves.length - 1)]!]!);

/** Looks at the numbers and at nothing else. */
export const byNumbers = (near: number, holds: number): Player => {
  let tried = false;
  return ({ yours, theirs, middle }, n) => {
    if (n === 0) tried = false;
    if (middle !== null) return YOURS;
    if (tried) return THEIRS;
    tried = theirs >= near * yours;
    return tried ? YOURS : n < holds ? HOLD : GIVE;
  };
};

/** Everything up to five moves long that ends in a clap, tries again, and then takes what it can get. */
export function patterns(longest = 5): string[] {
  const all: string[] = ['t', 'yt'];
  const grow = (so: string) => {
    for (const move of ['h', 'g']) {
      const next = so + move;
      all.push(`${next}t`, `${next}yt`, `${next}ygyt`);
      if (next.length < longest) grow(next);
    }
  };
  grow('');
  return all;
}

export interface Score {
  opening: number;
  mean: number;
  per: Record<PersonId, number>;
  ended: Ended[];
}

export function play(all: readonly Case[], opening: number, player: Player): Score {
  const ended = all.map((one) => haggle(one, opening, player));
  const per: Record<PersonId, number> = {};
  for (const { id, got } of ended) per[id] = (per[id] ?? 0) + got * EVERYBODY.length / all.length;
  return { opening, mean: ended.reduce((sum, { got }) => sum + got, 0) / all.length, per, ended };
}

export const OPENINGS = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8];
export const best = (scores: readonly Score[]): Score => scores.reduce((a, b) => (b.mean > a.mean ? b : a));
export const atBest = (all: readonly Case[], player: Player, openings = OPENINGS): Score => best(openings.map((opening) => play(all, opening, player)));
