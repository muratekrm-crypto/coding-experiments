/**
 * A plug out of the dish goes into the hole one holds it over: "swap plugs 3 and 4" is how people find out
 * whether it's the plug or the cylinder. Where more than one hole is empty, the hand waits over the one
 * the pointer is at until somebody lets go. What is screwed in by itself can change places like that, every
 * other bolt is as good in one hole as in another.
 */
import type { Bolt } from '../bolts.ts';
import type { Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

/** Share of the height of the picture within which a hole is meant. */
const NEAR = 0.12;

export class Swapping implements Verb {
  readonly id = 'swap';
  readonly #verbs: Verbs;

  constructor(verbs: Verbs) {
    this.#verbs = verbs;
    verbs.work.waits = (bolt) => this.#others(bolt).length > 0;
  }

  grab(): null {
    return null;
  }

  /** Those that belong into the other empty holes of its kind. */
  #others(bolt: Bolt): Bolt[] {
    const { rules, work } = this.#verbs;
    const own = rules.is(bolt.spot.id);
    // Which of two new ones is which nobody sees, and the box says where it belongs.
    if (own === null || rules.ready.has(own)) return [];
    const { slots } = rules.spec;
    return work.bolts.filter((other) => {
      const slot = rules.is(other.spot.id);
      return other !== bolt && slot !== null && slots[slot]!.kind === slots[own]!.kind && other.where === 'loose' && !rules.ready.has(slot) && !work.away(other);
    });
  }

  step(): void {
    const { work, rules, player: { pointer, gestures } } = this.#verbs;
    const { task } = work;
    if (task === null || task.phase !== 'carry' || !gestures.busy) return;
    const bolt = work.bolts.find(({ spot }) => spot.id === task.bolt)!;
    if (bolt.where !== 'ring') return;
    const far = (one: Bolt) => pointer.screen(one.rim(0))?.distanceTo(pointer.at) ?? Infinity;
    const [nearest] = this.#others(bolt).sort((a, b) => far(a) - far(b));
    if (nearest === undefined || far(nearest) > Math.min(NEAR * pointer.size.y, far(bolt))) return;
    if (rules.act({ type: 'part.swap', slot: rules.is(bolt.spot.id)!, with: rules.is(nearest.spot.id)! }) === null) work.trade(nearest);
  }
}
