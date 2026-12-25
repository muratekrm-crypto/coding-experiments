/** The coupon on the mat: one points at it, and picks it up. */
import { lines } from '../../data/index';
import { areHandsFree } from '../../sim/systems/cartons';
import type { Post } from '../day/post';
import type { Thing } from '../interact/things';
import type { Verb } from '../interact/verbs';
import { outlineOf } from '../things/outline';

declare module '../interact/things' {
  interface Targets {
    /** What came through the door this morning, all of it together. */
    post: { on: 'mat' };
  }
}

export const mail = (post: Post): Thing<'post'> => ({
  kind: 'post',
  asked: 'frame',
  *boxes() {
    const box = post.box();
    if (box) yield { ...box, target: { kind: 'post', on: 'mat' } };
  },
  describe: () => ({ title: post.lying.map((line) => lines.get(line).name).join(', '), detail: post.lying.length > 1 ? 'Coupons' : 'A coupon' }),
  mark: outlineOf<'post'>(() => post.solid),
});

/** Both buttons, as for everything that lies about. */
export const pickUp = (post: Post): Verb<'post'>[] => (['take', 'use'] as const).map((by) => ({
  id: `post.${by}`, on: 'post', by, says: 'Pick it up',
  ...(by === 'use' && { shown: 'never' as const }),
  // The aim stays for a moment where the coupon was, and its words would lie on what the hand holds up.
  when: (ctx) => post.lying.length > 0 && (areHandsFree(ctx.sim.state.player.hands) || 'hands_full'),
  press: () => post.take(),
}));
