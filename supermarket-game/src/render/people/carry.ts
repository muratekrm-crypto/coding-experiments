/** Draws what people carry: the basket on the arm, and the units in hand and basket. Where they are says src/render/people/load.ts. */
import type { Unit } from '../goods/types';
import type { Solid } from '../solids/solids';
import type { View } from '../view';
import type { Actor } from './actor';
import type { Item } from './load';

interface Carried {
  basket: Solid | null;
  units: Map<Item, Unit>;
}

export interface Carry {
  /** After somebody was posed. */
  draw(actor: Actor): void;
  drop(id: number): void;
}

/** Handles stand a little apart, or they would be one. Radians. */
const APART = 0.05;

export function createCarry(view: View): Carry {
  const all = new Map<number, Carried>();

  /** Goods are made by a module that may start later than this one, or not at all. */
  function drawUnits({ hands: { load: { items } } }: Actor, { units }: Carried): void {
    const { goods } = view;
    if (!goods) return;
    for (const item of items) {
      const isSeen = item.by !== 'basket' || item.lying !== null;
      let unit = units.get(item);
      if (!unit) {
        if (!isSeen) continue;
        unit = goods.unit(item.product);
        units.set(item, unit);
      }
      unit.moveTo(item.place);
      unit.shade(item.by === 'basket' && item.lying ? item.lying.openness : 1);
    }
    if (units.size <= items.length) return;
    for (const [item, unit] of units) {
      if (items.includes(item)) continue;
      unit.remove();
      units.delete(item);
    }
  }

  return {
    draw(actor) {
      const { id, hands, hasBasketOn: has } = actor;
      let one = all.get(id);
      if (!one) {
        if (!has && hands.load.items.length === 0) return;
        all.set(id, (one = { basket: null, units: new Map() }));
      }
      if (has) {
        one.basket ??= hung(view);
        one.basket.moveTo(hands.basket);
      } else if (one.basket) {
        one.basket.remove();
        one.basket = null;
      }
      drawUnits(actor, one);
    },
    drop(id) {
      const one = all.get(id);
      if (!one) return;
      one.basket?.remove();
      for (const unit of one.units.values()) unit.remove();
      all.delete(id);
    },
  };
}

function hung({ solids }: View): Solid {
  const basket = solids.add('basket', { x: 0, y: -9, z: 0, heading: 0 }, { inks: ['tomato'], shadow: false });
  basket.move('front', APART);
  basket.move('back', -APART);
  return basket;
}
