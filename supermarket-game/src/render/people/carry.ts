/** Draws what people carry: the basket on the arm or the paper bag in the hand, and the units in hand, basket and bag. Where they are says src/render/people/load.ts. */
import type { Unit } from '../goods/types';
import type { Solid } from '../solids/solids';
import type { View } from '../view';
import type { Actor } from './actor';
import type { Item } from './load';

interface Carried {
  /** A basket or a bag, and which shape of it. */
  vessel: Solid | null;
  shape: string | null;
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
    let drawn = 0;
    for (const item of items) {
      const isSeen = item.by !== 'basket' || item.lying !== null;
      let unit = units.get(item);
      if (!unit) {
        if (!isSeen) continue;
        unit = goods.unit(item.product);
        units.set(item, unit);
      }
      drawn++;
      unit.moveTo(item.place);
      unit.shade(item.by === 'basket' && item.lying ? item.lying.openness : 1);
    }
    if (units.size === drawn) return;
    for (const [item, unit] of units) {
      if (items.includes(item)) continue;
      unit.remove();
      units.delete(item);
    }
  }

  return {
    draw(actor) {
      const { id, hands } = actor;
      const shape = actor.hasBasketOn ? 'basket' : actor.hasBagOn ? hands.load.shape : null;
      let one = all.get(id);
      if (!one) {
        if (!shape && hands.load.items.length === 0) return;
        all.set(id, (one = { vessel: null, shape: null, units: new Map() }));
      }
      if (shape !== one.shape) {
        one.vessel?.remove();
        one.vessel = shape && hung(view, shape);
        one.shape = shape;
      }
      one.vessel?.moveTo(hands.basket);
      drawUnits(actor, one);
    },
    drop(id) {
      const one = all.get(id);
      if (!one) return;
      one.vessel?.remove();
      for (const unit of one.units.values()) unit.remove();
      all.delete(id);
    },
  };
}

function hung({ solids }: View, shape: string): Solid {
  const vessel = solids.add(shape, { x: 0, y: -9, z: 0, heading: 0 }, { inks: ['tomato'], shadow: false });
  // The cords of a bag meet in the hand.
  if (shape !== 'basket') return vessel;
  vessel.move('front', APART);
  vessel.move('back', -APART);
  return vessel;
}
