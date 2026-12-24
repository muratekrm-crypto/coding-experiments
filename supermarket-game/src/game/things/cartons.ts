/** Cartons and trays that stand somewhere, and the free places in racks for the one that is carried. */
import { furniture, products } from '../../data/index';
import { headingOfTurn } from '../../shared/heading';
import { carriedBy, middleOf, onTopOf } from '../../sim/systems/cartons';
import { cartonsInRacks, frontOf, insideOf, placeInRack, roomIn, slotId } from '../../sim/state/shop';
import type { Thing } from '../interact/things';
import { markGoods } from './outline';

export const cartons: Thing<'carton'> = {
  kind: 'carton',
  asked: 'change',
  *boxes({ sim: { state } }) {
    for (const carton of Object.values(state.shop.cartons)) {
      // Whoever points at a pile means the one on top: nothing can be done with the others before it is gone.
      let top = carton;
      for (let next = onTopOf(state.shop, top); next; next = onTopOf(state.shop, top)) top = next;
      const middle = middleOf(state.shop, carton);
      if (!middle) continue;
      const { at } = carton;
      const { w, d, h } = insideOf(carton);
      const piece = at.where === 'rack' ? state.shop.furniture[at.piece] : undefined;
      const heading = piece && at.where === 'rack' ? headingOfTurn(placeInRack(piece, at.level, at.index).rot) : 'heading' in at ? at.heading : 0;
      yield { target: { kind: 'carton', carton: top.id }, ...middle, heading, halfW: w / 2, halfH: h / 2, halfD: d / 2, ...(piece && { piece: piece.id }) };
    }
  },
  describe({ sim: { state } }, { carton: id }) {
    const carton = state.shop.cartons[id];
    if (!carton) return null;
    const { name } = products.get(carton.product);
    return carton.count === 0 ? { title: 'Empty carton', detail: name } : { title: name, detail: `${carton.count} of ${roomIn(carton)}` };
  },
  mark: (ctx, target) => markGoods(ctx, target && { carton: target.carton }),
};

export const places: Thing<'place'> = {
  kind: 'place',
  asked: 'change',
  *boxes({ sim: { state } }) {
    if (!carriedBy(state, 0)) return;
    const taken = cartonsInRacks(state.shop);
    for (const piece of Object.values(state.shop.furniture)) {
      const { levels = [] } = furniture.get(piece.kind);
      for (const [level, board] of levels.entries()) {
        for (let index = 0; index < (board.cartons ?? 0); index++) {
          const place = slotId(piece.id, level, index);
          if (taken.has(place)) continue;
          const { x, y, z, rot } = placeInRack(piece, level, index);
          yield {
            target: { kind: 'place', place }, x, y: y + board.h / 2, z, heading: headingOfTurn(rot), piece: piece.id, isOpenInFront: true,
            halfW: board.w / (board.cartons ?? 1) / 2, halfH: board.h / 2, halfD: board.d / 2, touch: frontOf(piece, level, index),
          };
        }
      }
    }
  },
  describe: () => ({ title: 'Room for a carton' }),
};
