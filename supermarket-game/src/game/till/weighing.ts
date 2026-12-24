/**
 * Goods without bars: into the pan of the scale, all of a kind at once, and then the key with their picture. What lies there is
 * only known here. For the rules it is on the belt until the right key is pressed, and there it is again after a load.
 */
import type { Ctx } from '../../app';
import type { ProductId } from '../../data/types';
import { weighedWith, type OnBelt } from '../../sim/state/tills';
import type { TypesAt } from './typing';
import type { Counter } from './counter';

export interface Weighing {
  /** What lies in the pan; null while it is empty. */
  readonly product: ProductId | null;
  /** What the needle shows. */
  readonly grams: number;
  has(unit: number): boolean;
  /** Into the pan with it, and with all of its kind. False if something else lies there already. */
  begin(thing: OnBelt): boolean;
  /** Which one is it? */
  ask(): void;
  /** One of the keys with a picture, from 0 on. */
  press(place: number): void;
  /** Ends it if nothing is left to be weighed. */
  frame(): void;
  forget(): void;
}

/** `changed` is told whenever the needle shows something else, `turns` when something is there to be weighed and when it is gone. */
export function createWeighing(ctx: Ctx, at: TypesAt, changed: () => void, turns: (isWeighing: boolean) => void): Weighing {
  let units: number[] = [];
  let product: ProductId | null = null;
  let grams = 0;
  /** Where it began. It is put back also if nobody stands there any more. */
  let counter: Counter | null = null;

  /** What the customer still wants of it. */
  const wanted = (): OnBelt[] => at.till?.belt.filter(({ id, unwanted }) => !unwanted && units.includes(id)) ?? [];

  const weighing: Weighing = {
    get product() { return product; },
    get grams() { return grams; },
    has: (unit) => units.includes(unit),
    begin(thing) {
      if (product !== null || !at.till || !at.counter) return false;
      const things = weighedWith(at.till, thing);
      ({ counter } = at);
      units = things.map(({ id }) => id);
      ({ product } = thing.unit);
      grams = 0;
      counter?.weigh(units);
      changed();
      turns(true);
      return true;
    },
    ask: () => counter?.scale.ask(),
    press(place) {
      const { counter: here } = at;
      if (!here) return;
      const as = here.scale.pictures[place] ?? null;
      const [thing] = wanted();
      here.pressPicture(place, !thing || as === null);
      if (!thing) ctx.player.refuse('Nothing lies on the scale');
      else if (as === null) ctx.player.refuse('There is no picture on this one');
      else if (ctx.player.act({ type: 'till.weigh', unit: thing.id, as }).ok) weighing.frame();
    },
    frame() {
      if (product === null) return;
      if (wanted().length === 0) weighing.forget();
      else if (counter && counter.scale.reads !== grams) {
        grams = counter.scale.reads;
        changed();
      }
    },
    forget() {
      if (product === null) return;
      counter?.unweigh();
      [units, product, grams, counter] = [[], null, 0, null];
      changed();
      turns(false);
    },
  };
  return weighing;
}
