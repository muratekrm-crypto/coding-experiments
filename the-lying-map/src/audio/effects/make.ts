// What a maker of sounds is given and what it gives back.
import type { Tape, Wave } from '../engine/dsp.ts';
import type { Spot } from '../engine/place.ts';
import type { Random } from '../engine/random.ts';
import type { EventName, Params } from './events.ts';

export interface Given extends Spot {
  /** Notes of the chord that sounds now, low to high, for the few effects that have a pitch of their own choosing. */
  scale: readonly number[];
  /** How many times in a row, for effects that answer to being repeated. */
  step: number;
}

export interface Maker<P> {
  /** One track, or a tape that is wide. The middle of both is put in its place, and moved, by the desk. */
  make(r: Random, p: P & Given): Wave | Tape;
  /** Where the answer names the same thing, the same few takes are used again. Without an answer the call is made afresh. */
  same?(p: P & Given): string | undefined;
  /** Seconds in which it runs from x to `to`. */
  travels?(p: P & Given): number;
  /** How many takes of the same are kept; 4 */
  takes?: number;
  /** Decibels above or below the list, for what is asked. */
  louder?(p: P & Given): number;
  /** Close and dry, without an answer from the hills. */
  dry?: boolean;
  /** Highest peak in dB; -5 */
  ceiling?: number;
}

export type Makers<K extends EventName> = { [N in K]: Maker<Params[N]> };
