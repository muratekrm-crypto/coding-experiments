/** What makes anybody take their foot off and stop, as one sees, hears and smells it. Never why. */
import type { Stop, Stopped } from '../../src/sim/index.ts';
import { many } from './vary.ts';

type Say = (key: string, ...shapes: readonly string[]) => string;

export const SHOWS: Record<Stop, string> = {
  charge: 'the red charge lamp has come on, and stays on', needle: 'the needle for the water leans against the red', steam: 'steam shoots out under the bonnet',
  oil: 'the oil lamp has come on', iron: 'the iron ticks, and there is a smell of hot paint', knock: 'something has begun to knock, deep down',
  labours: 'the engine groans and drags, as if it were pulling a cart', thump: 'there was a dull thump, somewhere inside', died: 'it has gone quiet by itself',
};

/** Whoever would like to see more of it can say so. */
export const MORE = '("Go on" if you want to see more of that.)';

export function enough(say: Say, stopped: Stopped | null, driving = false): string {
  if (stopped === null) return '';
  const { by, after } = stopped;
  const when = after < 0.5 ? 'Right away' : after < 1.5 ? 'After a minute' : `After ${many(after, 'minute')}`;
  if (by === 'died') return `${when} ${SHOWS.died}.`;
  const stop = driving ? say('pull over', 'You pull over and turn the key back.', 'You let it roll to the side, and switch it off.') : say('enough', 'You turn it off.', 'Key back.', 'That is enough. You switch it off.');
  return `${when}, ${SHOWS[by]}. ${stop} ${MORE}`;
}
