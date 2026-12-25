/**
 * The handshake. You have said a price and put out your hand; they took it and haven't let go. With
 * every shake you do one thing, and they answer with a number and with their whole body.
 *
 * What they could live with (`lives`) starts below their limit and climbs towards it, faster or
 * slower depending on who they are and what you do. Meanwhile their patience runs out. Neither is
 * ever said, and their numbers are a bluff. `tellsOf` is how you know.
 */
import { clamp } from '../num.ts';
import { TUNE } from '../people/tune.ts';
import type { Play } from '../people/tune.ts';
import type { Character, Tells } from '../people/types.ts';

export interface Shake {
  /** How often the hands have gone up and down. */
  count: number;
  /** The last number of each. */
  yours: number;
  theirs: number;
  /** What you opened with. */
  opened: number;
  /** Şeref's number, once he has put his hand on top. */
  middle: number | null;
  tells: Tells;
  end: 'none' | 'deal' | 'off';
  /** What was agreed. */
  price: number;
  /** Nobody outside the rules looks in here. What shows of it is in `tells`. */
  hidden: {
    fair: number;
    /** What the parts cost you. */
    cost?: number | undefined;
    /** The most they would pay, and what they have on them. */
    limit: number;
    /** You have done it already. The most they would have paid otherwise, what they could have lived with by now, and whether that was ever your number. */
    before?: { limit: number; lives: number; ready: boolean };
    purse: number;
    lives: number;
    patience: number;
    /** Share by which they always say less than they mean today. */
    bluff: number;
    /** They don't believe that this is what's wrong with the car. */
    doubts: boolean;
  };
}

export type Move =
  /** Say the same number again and pump. */
  | { move: 'hold' }
  /** Let it drop a step. */
  | { move: 'give' }
  /** Put the other hand on top, at your number or at theirs. */
  | { move: 'clap'; on: 'yours' | 'theirs' }
  | { move: 'let go' };

const { manners, step, refused, middle, seref, shows, slow, nearer } = TUNE.shake;

/** Nobody says 137. */
export function round(price: number): number {
  const unit = price < 100 ? 5 : price < 400 ? 10 : 25;
  return Math.max(0, Math.round(price / unit) * unit);
}

/** How they stand there when they take your hand (`worth.ts`). */
export interface Stance {
  fair: number;
  /** What the parts cost you, which Şeref knows as well as you do. */
  cost?: number | undefined;
  /** What they think it is worth. */
  worth: number;
  limit: number;
  /** What the limit was before they saw that it is done already. */
  before?: number | undefined;
  purse: number;
  patience: number;
  bluff: number;
  doubts: boolean;
}

const playOf = (who: Character): Play => manners[who.manner];

export const insults = (who: Character, price: number, { worth }: Stance): boolean => price > worth * playOf(who).insult;

/** They take your hand and say their first number. */
export function takeHand(who: Character, price: number, stance: Stance): Shake {
  const { fair, cost = 0, limit, before, purse, patience, bluff, doubts } = stance;
  const { starts, offers } = playOf(who);
  const lives = limit * starts;
  const shake: Shake = {
    count: 1, yours: price, theirs: Math.min(price, round(lives * offers * (1 - bluff))), opened: price, middle: null,
    tells: { grip: 'firm', brows: 'level', shoulders: 'level', feet: 'you' }, end: 'none', price: 0,
    hidden: { fair, cost, limit, purse, lives, patience, bluff, doubts, ...(before === undefined ? {} : { before: { limit: before, lives: before * starts, ready: false } }) },
  };
  wouldHave(who, shake);
  if (shake.theirs >= price) close(shake, price);
  else shake.tells = tellsOf(who, shake);
  return shake;
}

function close(shake: Shake, price: number): void {
  shake.end = 'deal';
  shake.price = price;
}

/** Whether they could shake on this number. */
function acceptable(who: Character, { opened, hidden }: Shake, price: number, lives = hidden.lives): boolean {
  return price <= lives && price <= opened * (1 - playOf(who).beaten);
}

/** Remembers whether they would have shaken on your number by now, if it hadn't been done already. */
function wouldHave(who: Character, shake: Shake): void {
  const { hidden: { before }, yours } = shake;
  if (before !== undefined) before.ready ||= acceptable(who, shake, yours, round(before.lives));
}

/** Up they come, a share of the way to the most they would pay. */
function climb({ hidden }: Shake, share: number): void {
  for (const one of hidden.before === undefined ? [hidden] : [hidden, hidden.before]) one.lives += (one.limit - one.lives) * share;
}

/** One more shake. What came of it is in `shake`. */
export function pump(who: Character, shake: Shake, act: Move): void {
  if (shake.end !== 'none') throw new Error('Nobody is holding your hand');
  if (act.move === 'let go') {
    shake.end = 'off';
    return;
  }
  if (shake.middle !== null) return answerSeref(shake, act);
  const { hidden } = shake;
  const play = playOf(who);
  shake.count++;
  if (act.move === 'clap') {
    if (act.on === 'theirs') return close(shake, shake.theirs);
    if (acceptable(who, shake, shake.yours)) return close(shake, shake.yours);
    hidden.patience -= refused;
  } else if (act.move === 'hold') {
    climb(shake, play.hold);
    // Pumping away at a price from another world tires twice as fast.
    hidden.patience -= play.holding * (shake.yours > 1.5 * (hidden.before ?? hidden).limit ? 2 : 1);
  } else {
    shake.yours = Math.min(shake.yours, round(shake.yours * (1 - step)));
    climb(shake, play.give);
    hidden.patience -= play.giving;
  }
  answer(who, shake);
}

/** Your free hand puts something in front of them. `strength` below zero: it has backfired. */
export function showThem(who: Character, shake: Shake, strength: number): void {
  if (shake.end !== 'none' || shake.middle !== null) throw new Error('Too late to show anything');
  const { hidden } = shake;
  shake.count++;
  for (const one of hidden.before === undefined ? [hidden] : [hidden, hidden.before]) {
    const was = one.limit;
    one.limit = Math.min(hidden.purse, was * (1 + shows * strength));
    one.lives = Math.min(one.limit, one.lives * (one.limit / was) + Math.max(0, strength) * 0.5 * (one.limit - one.lives));
  }
  hidden.patience -= strength > 0 ? 0.3 : 1.5;
  if (strength < 0) hidden.doubts = true;
  else if (strength > 0.4) hidden.doubts = false;
  answer(who, shake);
}

function answer(who: Character, shake: Shake): void {
  const { hidden } = shake;
  wouldHave(who, shake);
  if (hidden.patience <= 0) {
    // It is done, and they owe you something for it. Whoever would have shaken on that number before doesn't
    // run away from it now. They have said their last one, that's all.
    if (hidden.before?.ready !== true) shake.end = 'off';
    else if (shake.theirs >= shake.yours) close(shake, shake.yours);
    else shake.tells = tellsOf(who, shake);
    return;
  }
  // Their number trots behind what they could live with, and never quite catches up.
  const goal = hidden.lives * (playOf(who).offers + nearer) * (1 - hidden.bluff);
  shake.theirs = Math.min(shake.yours, Math.max(shake.theirs, round(shake.theirs + slow * (goal - shake.theirs))));
  if (shake.theirs >= shake.yours) return close(shake, shake.yours);
  if (shake.count >= middle) callSeref(shake);
  shake.tells = tellsOf(who, shake);
}

/**
 * "Let's find the middle." He knows what is fair, so shouting louder doesn't move him. And nobody has
 * ever heard of a middle that lies outside, or that has you paying for the part yourself. What was done
 * first is no business of his.
 */
function callSeref(shake: Shake): void {
  const { yours, theirs, hidden: { fair, cost = 0, limit, before, purse } } = shake;
  const least = Math.max(theirs, yours > cost ? cost : 0);
  // They haven't got that much on them, and he knows it.
  if (least > purse) return;
  const between = clamp((yours + theirs) / 2, fair * (1 - seref), fair * (1 + seref));
  shake.middle = clamp(round(clamp(between, least, Math.max(least, before?.limit ?? limit))), least, yours);
}

/** Clap, or let yours sink with the two on top of it, and it is his number, unless you'd rather take theirs. Hold on to yours, and three hands come apart. */
function answerSeref(shake: Shake, act: Move): void {
  if (act.move === 'clap' && act.on === 'theirs') close(shake, shake.theirs);
  else if (act.move === 'clap' || act.move === 'give') close(shake, shake.middle!);
  else shake.end = 'off';
}

/** What their body says. Whoever is `still` shows nothing there, and whoever acts is always just about to leave. */
export function tellsOf(who: Character, shake: Shake): Tells {
  const { hidden, yours } = shake;
  const ready = acceptable(who, shake, yours);
  const leaving = !ready && hidden.patience <= playOf(who).holding;
  const pick = <T>(limb: keyof Tells, calm: T, show: T, truth: T): T => ({ still: calm, act: show, true: truth })[who.body[limb]];
  return {
    grip: pick('grip', 'firm', 'slipping', ready ? 'soft' : leaving ? 'slipping' : 'firm'),
    brows: pick('brows', 'level', 'up', hidden.doubts ? 'down' : yours > hidden.lives * 1.25 ? 'up' : 'level'),
    shoulders: pick('shoulders', 'level', 'high', ready ? 'dropped' : leaving ? 'high' : 'level'),
    feet: pick('feet', 'you', 'street', ready ? 'car' : leaving ? 'street' : 'you'),
  };
}
