import type { Command, Refusal } from '../commands.ts';
import type { Content } from '../content.ts';
import type { InForce, Rule } from '../effects.ts';
import type { Receipt } from '../fares.ts';
import type { Rulebook } from '../rulebook.ts';
import type { Shape } from '../save/shape.ts';
import type { Tally } from '../sheet.ts';
import type { Push } from '../shove.ts';
import type { Bus, Party, Shove } from '../state.ts';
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
  step?(w: World, s: S, dt: number): void;

  /** More buses. They run by the same rules as the one in the street; each needs a level of its own. */
  buses?(s: S): readonly Bus[];
  /** The bus under the player's hand, if it is one of them. */
  focus?(s: S): Bus | null;

  // The answers to these three are kept. If they hang on the state of the act, call `w.touch(bus)` when it changes.
  /** Changes the numbers of a bus. */
  numbers?(w: World, s: S, bus: Bus, t: Tally): void;
  /** Effects in force without a part or a kind, such as the rule of a district. `w.book.tie` makes them from data. */
  effects?(w: World, s: S, bus: Bus): readonly InForce[];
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
  shoved?(w: World, s: S, bus: Bus, shove: Shove): void;
  /** The bus pulls away or bursts. True = the act has settled it in its own way: no fares, no coins, no trip on the count. */
  settle?(w: World, s: S, bus: Bus, receipt: Receipt, why: 'away' | 'burst'): boolean;
  /** The bus is rid of them. For acts that must not lose anybody. */
  gone?(w: World, s: S, bus: Bus, parties: readonly Party[], why: Exit): void;
  /** What cannot be true of its state. For saves that somebody has edited, and for tests after every step. */
  faults?(w: World, s: S): readonly string[];
}

/** At the next stop, through the seams, at the back while the bus was saved from bursting, or never aboard: they still waited as it drove off. */
export type Exit = 'arrived' | 'burst' | 'spilled' | 'missed';
