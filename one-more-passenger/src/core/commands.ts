import type { ActCommand } from './acts/index.ts';

/** Everything a player can do. Mouse, keys, bots and tests all come down to these. */
export type BaseCommand =
  /** Press somebody into the doorway: the first of the queue at the door, unless told otherwise. */
  | { type: 'beginShove'; person?: number; opening?: string }
  /** While the button is down: carry them to another opening, or (null) through the air. */
  | { type: 'aim'; opening: string | null }
  /** Let go: pop them in. In the air it puts them back in the queue. */
  | { type: 'endShove' }
  | { type: 'pullAway' }
  /** Buy what hangs on a hook. */
  | { type: 'buy'; part: string }
  /** Reach for a part that waits for it, such as the megaphone. */
  | { type: 'use'; part: string }
  /** Comfort: this many times as long for a good shove, 1..2. */
  | { type: 'assist'; window: number };

/** Acts bring their own: kneading, diving, stamping. */
export type Command = BaseCommand | ActCommand;

/** Why a command did nothing. */
export const REFUSALS = [
  'not-now', 'hand-full', 'hand-empty', 'nobody', 'out-of-reach', 'no-such-opening', 'too-empty', 'not-on-sale', 'too-dear', 'nothing-to-use', 'used-up',
  'no-such-command',
] as const;
export type Refusal = (typeof REFUSALS)[number];
