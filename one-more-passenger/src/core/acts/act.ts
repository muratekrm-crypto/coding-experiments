import type { Command, Refusal } from '../commands.ts';
import type { Content } from '../content.ts';
import type { InForce, Rule } from '../effects.ts';
import type { Receipt } from '../fares.ts';
import type { Rulebook } from '../rulebook.ts';
import type { Shape } from '../save/shape.ts';
import type { Sheet, Tally } from '../sheet.ts';
import type { Push } from '../shove.ts';
import type { Bus, Party, Shove, Turn } from '../state.ts';
import type { World } from '../world.ts';

/**
 * An act is a layer on the game. `S` is the state it adds. When the next act begins the layer stays in force, so that the air of
 * Act II is still there in the city; a layer that has nothing to do with a bus looks at its level. All but the first four are optional.
 * `sketch.test.ts` shows toys of Acts II to IV.
 */
export interface Act<S extends object = object> {
  readonly id: string;
  readonly content: Content;
  /** Its state, as the act begins. The old body is empty and its patches are gone. */
  begin(w: World): S;
  /** Reads that state from a save. */
  shape(book: Rulebook): Shape<S>;
  /** Rules for effects that only this act's data uses. */
  readonly rules?: Readonly<Record<string, Rule<never>>>;

  /** Asked after each trip. Left out: the act is done when its last milestone is reached. */
  done?(w: World, s: S): boolean;
  /** Commands of its own. undefined = not mine. */
  command?(w: World, s: S, c: Command): Refusal | null | undefined;
  /** Whatever the player has just done, in any act, has worked. */
  touched?(w: World, s: S, c: Command): void;
  step?(w: World, s: S, dt: number): void;

  /** More buses. They run by the same rules as the one in the street; each needs a level of its own. */
  buses?(s: S): readonly Bus[];
  /** The bus under the player's hand, if it is one of them. */
  focus?(s: S): Bus | null;

  // The answers to these five are kept. If they hang on the state of the act, call `w.touch(bus)` when it changes.
  /** What a bus that is not the one in the street is made of. */
  kit?(w: World, s: S, bus: Bus): Kit | null;
  /** Whole parties that are aboard, but not among the riders, by kind: what they do for the bus goes on. */
  kinds?(w: World, s: S, bus: Bus): Readonly<Record<string, number>> | null;
  /** Changes the numbers of a bus. */
  numbers?(w: World, s: S, bus: Bus, t: Tally): void;
  /** Effects in force without a part or a kind, such as the rule of a district. `w.book.tie` makes them from data. */
  effects?(w: World, s: S, bus: Bus): readonly InForce[];
  /** What is left of the acts before on this bus. Null = all of it. */
  limits?(w: World, s: S, bus: Bus): Limits | null;
  /** Who and what is aboard besides the riders: people who stay; `dead` = room taken by what nobody pays for, such as trapped air. */
  aboard?(w: World, s: S, bus: Bus): { people: number; load: number; dead?: number } | null;

  /** Strain besides the crowd and shocks, at this moment. */
  strain?(w: World, s: S, bus: Bus): number;
  /** Room that this shove would take besides those who go in. Changes nothing: it is asked beforehand. */
  drags?(w: World, s: S, bus: Bus, push: Push): number;

  /** Somebody to wait or to walk on, of about this many heads. null = nobody is left. undefined = the usual people. */
  fetch?(w: World, s: S, bus: Bus, heads: number, walksOn: boolean): Party | null | undefined;
  /** May the hand take them? */
  allow?(w: World, s: S, bus: Bus, party: Party): Refusal | null;
  /** Whoever is as big as a ferry goes in bit by bit: so many heads with this shove. 0 = nobody, it bounces off. undefined = whole, like everybody else. Changes nothing: it is asked beforehand. */
  bite?(w: World, s: S, bus: Bus, push: Push): number | undefined;
  /** Nobody went in. Whoever was in the hand is first in line again. */
  bounced?(w: World, s: S, bus: Bus, push: Push): void;
  shoved?(w: World, s: S, bus: Bus, shove: Shove): void;
  /** The bus is on the road. True = nobody knows yet where to: it goes on, and the act lets it `enter` the ride once more when somebody does. Asked again and again. */
  roams?(w: World, s: S, bus: Bus): boolean;
  /** True = the bus stays where it is, whoever pulls the cord. */
  holds?(w: World, s: S, bus: Bus): boolean;
  /** True = somebody is being asked to do something for the first time: the conductors do not pull the cord meanwhile. The player still may. */
  waits?(w: World, s: S, bus: Bus): boolean;
  /** The bus is about to pull away or to burst, and nothing has been counted yet: whoever is in a bus inside it rides, pays and falls like all the others. */
  leaves?(w: World, s: S, bus: Bus, why: 'away' | 'burst'): void;
  /** All its riders, and those people among them as they would ride along if it left now. Changes nothing: it is asked beforehand. */
  within?(w: World, s: S, bus: Bus): readonly Party[] | null;
  /** The bus pulls away or bursts. True = the act has settled it in its own way: no fares, no coins, no trip on the count. */
  settle?(w: World, s: S, bus: Bus, receipt: Receipt, why: 'away' | 'burst'): boolean;
  /** The bus is rid of them. For acts that must not lose anybody. */
  gone?(w: World, s: S, bus: Bus, parties: readonly Party[], why: Exit): void;
  /** It stands at a stop again, or mended at the same one, and nobody has walked on yet. */
  stands?(w: World, s: S, bus: Bus): void;
  /** Whose turn it is at the stops of a bus that is not the one in the street. Without it nothing ever goes on there. */
  turn?(w: World, s: S, bus: Bus): Turn | null;
  /** What cannot be true of its state. For saves that somebody has edited, and for tests after every step. */
  faults?(w: World, s: S): readonly string[];
}

/** The make of a bus: its numbers, its holes, and the level of each part that hangs in it. No milestone makes it longer. */
export interface Kit {
  base: Partial<Sheet>;
  openings: readonly string[];
  parts: Readonly<Record<string, number>>;
}

/** An act that turns the bus into something else may close holes, put effects out of force, and say what an ordinary shove takes. */
export interface Limits {
  openings?: readonly string[];
  /** Types of effects that parts and people of earlier acts have, and that do nothing now. */
  mutes?: readonly string[];
  unit?: number;
  /** Seconds until the hand lets go by itself. */
  tired?: number;
}

/** At the next stop, through the seams, at the back while the bus was saved from bursting, or never aboard: they still waited as it drove off. */
export type Exit = 'arrived' | 'burst' | 'spilled' | 'missed';
