import { ACT1 } from '../data/act1.ts';
import { GUESTS, MOODS } from '../data/stops.ts';
import { object } from '../save/shape.ts';
import type { Act } from './act.ts';

/** Act I, The Stop: shove on the breath, pull away. It is the core's own rules and nothing else; all it adds is data. */
export const stop: Act = {
  id: 'stop',
  content: { ...ACT1, kinds: [...ACT1.kinds, ...GUESTS], moods: MOODS },
  begin: () => ({}),
  shape: () => object({}),
};
