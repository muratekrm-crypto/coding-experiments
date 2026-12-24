import type { ActEffect } from './acts/index.ts';
import { gasp } from './breath.ts';
import type { Refusal } from './commands.ts';
import type { Cue } from './events.ts';
import type { Bill } from './fares.ts';
import type { Stat, Tally } from './sheet.ts';
import { helpingHand, type Push } from './shove.ts';
import type { Bus, Party, Shove } from './state.ts';
import type { Glance, MoodEffect } from './stops.ts';
import { bump, calm } from './strain.ts';
import type { World } from './world.ts';

/** What sets something off. Left out: one of this kind is shoved in. Parts must say it. */
export type Trigger =
  /** The door opens. */
  | 'start'
  /** Every so many of your shoves. */
  | { every: number }
  /** Every so many perfect ones without a dull one between them. */
  | { streak: number }
  /** A pocket of air gets out. */
  | 'pfft'
  /** Only when it was the player's hand that has pressed it out. */
  | 'press';

/**
 * What parts do and what people do, as data. A part's effects are in force from the day it is bolted on, a kind's while one
 * of them is aboard, a mood's at its stop. Every type has one rule in `RULES` or `MOOD_RULES`; nothing else in the core knows the ids
 * of parts, kinds or moods.
 */
export type Effect =
  /** Changes a number, once for each level or person, but at most `most` times. `with`: only while one of that kind is aboard. */
  | { type: 'mod'; stat: Stat; add?: number; times?: number; most?: number; with?: string }
  /** One more hole to shove through. */
  | { type: 'opening'; opening: string }
  /** Brings everybody to order: takes away this share of the shock. */
  | { type: 'soothe'; share: number; on?: Trigger }
  /** Everybody sighs: the next exhale is this many times longer. */
  | { type: 'sigh'; longer: number; on?: Trigger }
  /** Your next few shoves slide in with only this share of their shock. */
  | { type: 'slick'; shoves: number; shock: number; on?: Trigger }
  /** Somebody throws in a coin: so many fares for each one that a shove takes in, so that it still counts when hands are many. */
  | { type: 'tip'; fares: number; on?: Trigger }
  /** A jolt on this eighth of every so many bars, so that one can wait for it. */
  | { type: 'hiccup'; bars: number; beat: number; shock: number }
  /** Holds the bus together when it should burst, so many times a trip. Then there is a little more room. */
  | { type: 'charm'; saves: number; room: number }
  /** The player's to use, so many times a trip: "Everybody breathe out!" */
  | { type: 'shout'; times: number }
  /** Shoves somebody in unasked, on every so many exhales, until the bus is this full. */
  | { type: 'conductor'; bars: number; quality: number; upTo: number }
  | MoodEffect
  | ActEffect;

/** Where an effect comes from, the key of its memory, and the level of the part or the number of such people aboard. */
export interface Own {
  from: string;
  key: string;
  n: number;
}

/** What an effect can do, and when. */
export interface Rule<E> {
  /** The numbers of the bus are being added up. */
  numbers?(e: E, own: Own, t: Tally, bus: Bus): void;
  /** May change the shove that is about to go in, and nothing else: it is also asked what would happen. */
  judge?(e: E, own: Own, w: World, bus: Bus, push: Push): void;
  shoved?(e: E, own: Own, w: World, bus: Bus, shove: Shove): void;
  /** Its trigger has gone off. `party`: the one who came in, if that was it. */
  happen?(e: E, own: Own, w: World, bus: Bus, party?: Party): void;
  /** Each eighth of the bar, 0..8, while the door is open. */
  beat?(e: E, own: Own, w: World, bus: Bus, beat: number): void;
  /** Room that it will have filled by itself by the time the bus is full: so many fewer walk on. */
  helps?(e: E, own: Own, w: World, bus: Bus): number;
  /** The scream is over. True = the bus holds after all. */
  rescue?(e: E, own: Own, w: World, bus: Bus): boolean;
  /** The player reaches for it. */
  use?(e: E, own: Own, w: World, bus: Bus): Refusal | null;
  /** Fares are being added up. Also asked while the door is open: what would it bring? */
  pay?(e: E, own: Own, w: World, bus: Bus, bill: Bill): void;

  // For what is going on at a stop
  /** The stop comes into sight, and its queue forms. */
  comes?(e: E, own: Own, w: World, bus: Bus): void;
  /** The bus is there: the trip begins, the memory is empty. */
  ready?(e: E, own: Own, w: World, bus: Bus): void;
  /** All the time while the door is open, after the hand has moved. */
  step?(e: E, own: Own, w: World, bus: Bus): void;
  /** The next in line is of this kind. */
  who?(e: E, w: World, bus: Bus): string | undefined;
  /** This one is not taken along unless the player asks for them. */
  stays?(e: E, party: Party): boolean;
  /** So many more hang on to whoever is shoved, after pressing for so long. */
  along?(e: E, own: Own, w: World, bus: Bus, held: number): number;
  /** What one sees of it. */
  tell?(e: E, own: Own, w: World, bus: Bus): Partial<Glance>;
}
export type Rules<E extends { type: string }> = { readonly [T in E['type']]: Rule<Extract<E, { type: T }>> };

/** An effect that is in force on a bus. */
export interface InForce extends Own {
  effect: Effect;
  rule: Rule<Effect>;
}

const used = (bus: Bus, own: Own): number => bus.trip.used[own.key] ?? 0;
const use = (bus: Bus, own: Own, n = 1): number => (bus.trip.used[own.key] = used(bus, own) + n);
const cue = (w: World, bus: Bus, what: Cue, own: Own, party?: Party): void =>
  w.emit({ type: 'cue', level: bus.level, cue: what, from: own.from, ...(party && { party }) });

export const RULES: Rules<Exclude<Effect, ActEffect | MoodEffect>> = {
  mod: {
    numbers(e, own, t) {
      if (e.with !== undefined && !t.aboard.has(e.with)) return;
      const n = Math.min(own.n, e.most ?? own.n);
      if (e.add !== undefined) t.add(e.stat, e.add * n);
      if (e.times !== undefined) t.times(e.stat, e.times ** n);
    },
  },

  opening: { numbers: (e, _own, t) => t.open(e.opening) },

  soothe: {
    happen(e, own, w, bus, party) {
      calm(bus, e.share);
      cue(w, bus, 'soothe', own, party);
    },
  },

  sigh: {
    happen(e, own, w, bus, party) {
      const { breath } = w.state;
      breath.sigh = Math.max(breath.sigh, e.longer);
      cue(w, bus, 'sigh', own, party);
    },
  },

  slick: {
    judge(e, own, _w, bus, push) {
      if (push.by === 'you' && used(bus, own) > 0) push.rough *= e.shock;
    },
    shoved(_e, own, _w, bus, shove) {
      if (shove.by === 'you' && used(bus, own) > 0) use(bus, own, -1);
    },
    happen(e, own, w, bus, party) {
      bus.trip.used[own.key] = e.shoves;
      cue(w, bus, 'slick', own, party);
    },
  },

  tip: {
    happen(_e, own, w, bus, party) {
      use(bus, own, own.n);
      cue(w, bus, 'tip', own, party);
    },
    pay(e, own, w, bus, bill) {
      bill.tips += used(bus, own) * e.fares * w.live(bus).unit;
    },
  },

  hiccup: {
    beat(e, own, w, bus, beat) {
      if (beat !== e.beat) return;
      // They take turns, so that two of them are twice as often and not twice as hard. A hundred of them are one a bar.
      if (w.state.breath.bar % e.bars >= own.n) return;
      bump(w, bus, own.from, e.shock * (0.3 + w.live(bus).fill));
      cue(w, bus, 'hiccup', own);
    },
  },

  charm: {
    // The strings it is tied up with stay on for the rest of the trip.
    numbers: (e, own, t, bus) => t.times('room', 1 + e.room * used(bus, own)),
    rescue(e, own, w, bus) {
      if (used(bus, own) >= e.saves * own.n) return false;
      use(bus, own);
      calm(bus, 1);
      return true;
    },
  },

  shout: {
    use(e, own, w, bus) {
      if (bus.phase !== 'board') return 'not-now';
      if (used(bus, own) >= e.times * own.n) return 'used-up';
      if (!gasp(w)) return 'not-now';
      use(bus, own);
      cue(w, bus, 'shout', own);
      return null;
    },
  },

  conductor: {
    beat(e, own, w, bus, beat) {
      if (beat !== 7 || w.state.breath.bar % e.bars !== 0) return;
      for (let i = 0; i < own.n && w.live(bus).fill < e.upTo; i++) helpingHand(w, bus, own.from, e.quality);
    },
  },
};

const triggerOf = (x: InForce): Trigger | undefined => (x.effect as { on?: Trigger }).on;

export function doorOpens(w: World, bus: Bus): void {
  for (const x of w.live(bus).effects) if (triggerOf(x) === 'start') x.rule.happen?.(x.effect, x, w, bus);
}

export function pocketLeaves(w: World, bus: Bus, mine: boolean): void {
  for (const x of w.live(bus).effects) if (triggerOf(x) === 'pfft' || (mine && triggerOf(x) === 'press')) x.rule.happen?.(x.effect, x, w, bus);
}

/** A shove has gone in. What does it set off? */
export function setOff(w: World, bus: Bus, shove: Shove): void {
  const { effects } = w.live(bus);
  for (const x of effects) x.rule.shoved?.(x.effect, x, w, bus, shove);
  for (const x of effects) {
    const on = triggerOf(x);
    if (on === undefined) {
      for (const party of shove.parties) if (party.kind === x.from) x.rule.happen?.(x.effect, x, w, bus, party);
    } else if (typeof on === 'object' && shove.by === 'you') {
      const due = 'every' in on ? bus.trip.shoves % on.every === 0 : shove.grade === 'perfect' && shove.streak % on.streak === 0;
      if (due) x.rule.happen?.(x.effect, x, w, bus);
    }
  }
}
