/** Cartons from the van to the cage. */
import { middleOf } from '../../sim/systems/cartons';
import type { Carton, CartonPlace, ShopState } from '../../sim/state/shop';
import { placeInRack } from '../../sim/state/shop';
import { isThrown } from '../../game/player';
import { FLAP, FLAPS, PUT, STORE, TOSS, TUCK } from '../../render/goods/pace';
import type { SoundMap } from '../rules';
import type { Spot } from '../space';

/** undefined: in our own hands. */
function placeOf(shop: ShopState, at: CartonPlace): Spot | null | undefined {
  if (at.where === 'floor' || at.where === 'pavement') return { x: at.x, y: at.y + 0.15, z: at.z };
  if (at.where === 'hands') return at.by === 0 ? undefined : null;
  const piece = at.where === 'rack' ? shop.furniture[at.piece] : undefined;
  return at.where === 'rack' && piece ? placeInRack(piece, at.level, at.index) : null;
}

/** An empty carton is lighter and sounds higher; a full one sits. */
const weight = (count: number) => (count === 0 ? { pitch: 2.5, db: -4 } : { pitch: 0, db: 0 });

export const cartons: SoundMap = {
  events: {
    'carton.taken': ({ from, count }, { sim }) => ({ sound: 'carton_take', at: placeOf(sim.state.shop, from), ...weight(count) }),

    'carton.put': ({ at, on, count }, ctx) => {
      const { sim } = ctx;
      const { pitch, db } = weight(count);
      // On another carton: no floor below that answers.
      return { sound: 'carton_put', at: placeOf(sim.state.shop, at), delay: isThrown(ctx) ? 0 : PUT, pitch: pitch + (on === null ? 0 : 1.5), db: db - (on === null ? 0 : 1.5) };
    },

    'carton.stored': ({ at, count }, { sim }) => [
      { sound: 'carton_slide', at: placeOf(sim.state.shop, at), pitch: 2, db: -4 },
      { sound: 'carton_put', at: placeOf(sim.state.shop, at), delay: STORE, ...weight(count) },
    ],

    'carton.opened'({ carton }, { sim }) {
      const { shop } = sim.state;
      const at = middle(shop, shop.cartons[carton]);
      return [{ sound: 'carton_open', at }, ...FLAPS.map((starts, i) => ({ sound: 'carton_flap' as const, at, delay: starts + FLAP, db: -2 * i, gap: 0 }))];
    },

    'carton.flattened': ({ at }, { sim }) => [{ sound: 'carton_flat', at: placeOf(sim.state.shop, at) }, { sound: 'carton_tuck', delay: TUCK }],

    'cards.dropped'({ piece, count }, { sim }) {
      const cage = piece === null ? undefined : sim.state.shop.furniture[piece];
      return { sound: 'cards_drop', at: cage && { x: cage.x, y: 0.5, z: cage.z }, delay: TOSS, pitch: count > 4 ? -2 : 0, db: count > 1 ? 0 : -3 };
    },
  },

  silent: {
    'carton.arrived': 'the delivery as a whole knocks: order.arrived',
    'carton.softened': 'rain is patient',
    'cages.emptied': 'happens at night, when nobody is here',
  },
};

const middle = (shop: ShopState, carton: Carton | undefined) => (carton ? (middleOf(shop, carton) ?? undefined) : undefined);
