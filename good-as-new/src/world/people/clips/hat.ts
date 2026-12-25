/**
 * A hat that is held is one hand less. Most things are done with the other one; for what needs both,
 * the hat goes where hats go, and is taken off again as soon as there is a hand for it.
 */
import type { Actor, Script } from './actor.ts';
import type { Spot } from './spots.ts';

/** Before the forehead, with the brim in the hand as it is before the belly: the hat sits on his head from there. */
const ON_THE_HEAD: Spot = { from: 'head', at: [14.7, 11, 0], fingers: [-0.9, -0.2, 0.4], palm: [-0.4, 0, -0.9], elbow: [1, 0, 0.2], grip: 'brim' };
const ABOVE_IT: Spot = { ...ON_THE_HEAD, at: [14.7, 27, 9] };

/** Over an ear like half a pair of headphones, the crown outside. */
export const ON_THE_EAR: Spot = { from: 'head', at: [22, -9, 2], fingers: [0, 1, 0], palm: [0, 0, -1], elbow: [0.7, -1, 0], grip: 'brim' };

/** Both hands free, if a hat was in one of them that fits him. */
export function* puts_on(a: Actor): Script {
  const side = a.has('hat');
  if ((side !== 'r' && side !== 'l') || !a.stage.things.fits('hat')) return;
  const over = a.between(6, 9.5);
  a.hand(side, ABOVE_IT, { over, arc: a.between(0.15, 0.4) });
  a.bend({ waist: [a.between(-3, 2), 0, a.between(-4, 4)], neck: [-4, 0, 0], head: [-6, a.between(-8, 8), a.between(-4, 6)] }, { over });
  yield over;
  a.hand(side, ON_THE_HEAD, { over: 3, arc: 0 });
  yield 3.5;
  a.wear('hat');
  // Down on it, so that it stays there.
  a.nudge(side, [0, -1.2, -1, 0, 0, 0], { over: 1.5, how: 'quick' });
  a.hit({ head: [-3, 0, 0] });
  yield 2;
  a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 3 });
  // Down beside him, and still this clip's: a hand that is nobody's takes it off again.
  a.hand(side, 'side', { over: 8 });
}

/** And off with it, if it was only up there because of that. `side`: whoever comes in, with this hand. */
export function* takes_off(a: Actor, side = a.stage.things.lent('hat')): Script {
  const { things } = a.stage;
  if (side === null || things.where('hat') !== 'worn') return;
  a.hand(side, ON_THE_HEAD, { over: 8 });
  a.bend({ neck: [-3, 0, 0], head: [-5, 0, 0] }, { over: 7 });
  yield 8.5;
  // Nothing that he fetches for a moment: it is where it belongs again.
  things.hold('hat', side);
  a.hand(side, ABOVE_IT, { over: 3, arc: 0 });
  yield 3;
  a.bend({ neck: [0, 0, 0], head: [0, 0, 0] }, { over: 7 });
  a.hand(side, null, { over: 9, arc: 0.2 });
  yield 6;
}
