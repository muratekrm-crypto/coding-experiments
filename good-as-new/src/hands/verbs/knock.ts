/**
 * What a hand does with something it can do nothing with: a knuckle on it, and it sounds like what it is.
 * The last one to be asked, so that no press is ever swallowed. And the smallest one there is, to copy from.
 */
import { CLOTH } from '../bay.ts';
import { Touch } from '../touch.ts';
import { Wiping } from '../wiping.ts';
import type { Work } from '../work.ts';
import type { Doing, Under, Verb } from './verb.ts';

export class Knock implements Verb {
  readonly id = 'knock';
  readonly #work: Work;
  /** Whether something lies on the cloth. */
  readonly #laid: () => boolean;

  constructor(work: Work, laid: () => boolean = () => false) {
    [this.#work, this.#laid] = [work, laid];
  }

  grab(under: Under): Doing {
    const work = this.#work;
    const { cloth } = work.bay;
    const { x, z } = cloth.worldToLocal(under.at.clone());
    // A cloth with nothing on it is for hands.
    const wipes = under.stuff === 'cloth' && !this.#laid() && Math.abs(x) < CLOTH.wide / 2 && Math.abs(z) < CLOTH.deep / 2;
    work.start(wipes ? new Wiping(work, under.at.clone().lerp(cloth.position.clone().setY(under.at.y), 0.5)) : new Touch(work, under));
    return { click: { spec: {} } };
  }
}
