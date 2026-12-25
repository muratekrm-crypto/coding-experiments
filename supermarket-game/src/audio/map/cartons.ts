/** Cartons from the van to the cage. */
import { carriedBy, middleOf } from '../../sim/systems/cartons';
import type { Carton, CartonPlace, ShopState } from '../../sim/state/shop';
import { placeInRack } from '../../sim/state/shop';
import { isThrown, letsGo } from '../../game/player';
import type { ProductId } from '../../data/types';
import { weightOf } from '../../game/carry/spot';
import { FLAP, FLAPS, FOLD, PUT, STAMPS, STORE, TOSS, TUCK } from '../../render/goods/pace';
import type { Hit, SoundMap } from '../rules';
import type { Spot } from '../space';
import { touchOf } from './stock';

/** undefined: in our own hands. */
function placeOf(shop: ShopState, at: CartonPlace): Spot | null | undefined {
  if (at.where === 'floor' || at.where === 'pavement') return { x: at.x, y: at.y + 0.15, z: at.z };
  if (at.where === 'hands') return at.by === 0 ? undefined : null;
  const piece = at.where === 'rack' ? shop.furniture[at.piece] : undefined;
  return at.where === 'rack' && piece ? placeInRack(piece, at.level, at.index) : null;
}

/** Heavy cartons are deep and loud, light ones a dry knock. */
function heard(carton: { count: number; product: ProductId }): { pitch: number; db: number } {
  const weight = weightOf(carton);
  return { pitch: 2.5 - 4 * weight, db: -4.5 + 5.5 * weight };
}

/** And one hears what is in them: jars clink, bags rustle. */
const inside = ({ count, product }: { count: number; product: ProductId }, at: Spot | null | undefined, delay: number): Hit[] =>
  count === 0 ? [] : [{ sound: `take_${touchOf(product)}`, at, delay, pitch: -2, db: -8 + 3 * Math.min(1, count / 12), gap: 0 }];

export const cartons: SoundMap = {
  events: {
    // The hands are at it at once, and what is in it moves when it leaves the floor.
    'carton.taken': (event, { sim }) => {
      const at = placeOf(sim.state.shop, event.from);
      return [{ sound: 'carton_take', at, ...heard(event) }, ...inside(event, at, 0.09)];
    },

    'carton.put': (event, ctx) => {
      const at = placeOf(ctx.sim.state.shop, event.at);
      const { pitch, db } = heard(event);
      const delay = isThrown(ctx) ? 0 : PUT;
      // Something is heard with the press, and the carton when it stands. On another carton no floor below answers.
      const isOnCarton = event.on !== null;
      return [
        ...(delay > 0 ? [{ sound: 'touch_card' as const, at, db: -6 }] : []),
        { sound: 'carton_put', at, delay, pitch: pitch + (isOnCarton ? 1.5 : 0), db: db - (isOnCarton ? 1.5 : 0) },
        ...inside(event, at, delay + 0.02),
      ];
    },

    'carton.stored': (event, { sim }) => {
      const at = placeOf(sim.state.shop, event.at);
      return [{ sound: 'carton_slide', at, pitch: 2, db: -4 }, { sound: 'carton_put', at, delay: STORE, ...heard(event) }, ...inside(event, at, STORE + 0.02)];
    },

    'carton.opened'({ carton }, { sim }) {
      const { shop } = sim.state;
      const at = middle(shop, shop.cartons[carton]);
      return [{ sound: 'carton_open', at }, ...FLAPS.map((starts, i) => ({ sound: 'carton_flap' as const, at, delay: starts + FLAP, db: -2 * i, gap: 0 }))];
    },

    // The flaps are pushed aside, the heel of the hand comes down, and it is under the arm.
    'carton.flattened': ({ at }, ctx) => {
      const place = placeOf(ctx.sim.state.shop, at);
      const blow = [{ sound: 'carton_flap', at: place, db: -5, pitch: 2 }, { sound: 'carton_flat', at: place, delay: STAMPS }] as const;
      return letsGo(ctx) === null ? [...blow, { sound: 'carton_tuck', delay: TUCK - 0.05 }] : blow;
    },

    // One slap, however many they are: the more, the deeper.
    'cards.dropped'({ piece, count: these }, ctx) {
      const { sim } = ctx;
      const all = letsGo(ctx);
      // They wait for the one that is folded, and fall with it.
      if (all !== null && carriedBy(sim.state, 0)) return [];
      const [count, waits] = [all ?? these, all === null ? 0 : FOLD];
      const cage = piece === null ? undefined : sim.state.shop.furniture[piece];
      return [{ sound: 'carton_tuck', delay: waits, db: -4, pitch: 2 }, { sound: 'cards_drop', at: cage && { x: cage.x, y: 0.5, z: cage.z }, delay: waits + TOSS, pitch: 1.5 - 0.5 * count, db: -4 + 0.6 * count }];
    },
  },

  silent: {
    'carton.arrived': 'the delivery as a whole knocks: order.arrived',
    'carton.softened': 'rain is patient',
    'cages.emptied': 'happens at night, when nobody is here',
  },
};

const middle = (shop: ShopState, carton: Carton | undefined) => (carton ? (middleOf(shop, carton) ?? undefined) : undefined);
