/**
 * What a layout is worth: the goods, shelves, lamps and prices of the second week, once as somebody arranges them who
 * knows how people look, once as they come out of the cartons. The same people come on the same days, and the same
 * clerk serves. In a shop with more shelves than goods, as in the first week, there is little to arrange.
 */
import type { ProductId, ShopStart } from '../../src/data/types';
import { furniture, rooms } from '../../src/data/index';
import { isInside } from '../../src/shared/grid';
import { createRng, int } from '../../src/shared/rng';
import { createSim } from '../../src/sim/kernel';
import { shelvesOf } from '../../src/sim/look/shelves';
import { bookOf, sumOf } from '../../src/sim/state/money';
import { standAt } from '../../src/sim/state/tills';
import type { Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { capacityOf, contentOf, planShelves, scatterShelves, type Plan } from './places';

/** How full the shelves are, a day after they were filled; and part of the slot that is empty in front if nobody faces up. */
const FULL = 0.7;

export interface LayoutFactor {
  /** Takings with a plan, for each cent without one. */
  arranged: number;
  /** The same if the careless one never faces up and hung the lamps anywhere, too: that is the factor of design.md 5. */
  whole: number;
  cents: { planned: number; scattered: number; untidy: number };
}

/** `first`: which day of the working week to begin with, so that parts of a trial can run apart. */
export function layoutFactor(days: number, seed: number, first = 0): LayoutFactor {
  const from = startPreset('week2', { seed });
  const goods = [...new Set(shelvesOf(from).all.flatMap((shelf) => { const slot = contentOf(from, shelf); return slot?.product && slot.count > 0 ? [slot.product] : []; }))].toSorted();
  const planned = planShelves(from, goods, {});
  const scattered = scatterShelves(from, goods, {}, createRng(seed, 'layout'));
  const cents = { planned: 0, scattered: 0, untidy: 0 };
  for (let i = 0; i < days; i++) {
    const day = 8 + ((first + i) % 6);
    cents.planned += takingsOf(from, planned, false, day, seed + i);
    cents.scattered += takingsOf(from, scattered, false, day, seed + i);
    cents.untidy += takingsOf(from, scattered, true, day, seed + i);
  }
  return { arranged: cents.planned / Math.max(1, cents.scattered), whole: cents.planned / Math.max(1, cents.untidy), cents };
}

function takingsOf(from: Sim, plan: Plan, isUntidy: boolean, day: number, seed: number): number {
  const { shop } = from.state;
  const dice = createRng(seed, 'lamps');
  const hall = rooms.get('shop');
  const taken = new Set<string>();
  /** Some place on the ceiling of the shop that is still free. */
  const anywhere = (): { x: number; z: number } => {
    for (;;) {
      const at = { x: int(dice, 1, 14) / 2 + 0.25, z: hall.z[0] + int(dice, 1, 10) / 2 + 0.25 };
      const cell = `${at.x} ${at.z}`;
      if (!taken.has(cell) && taken.add(cell)) return at;
    }
  };
  const start: ShopStart = {
    rooms: structuredClone(shop.rooms), front: shop.front, cartons: [],
    furniture: Object.values(shop.furniture).map(({ id, kind, x, z, rot, on }) => {
      const stands = shelvesOf(from).all.filter(({ place }) => place.piece === id && plan.has(place.id)).map((shelf): [string, [ProductId, number, number]] => {
        const product = plan.get(shelf.place.id) as ProductId;
        const count = Math.max(1, Math.round(capacityOf(shelf, product) * FULL));
        return [`${shelf.place.level}:${shelf.place.index}`, [product, count, isUntidy ? capacityOf(shelf, product) - count : 0]];
      });
      const isLamp = furniture.get(kind).lamp !== undefined && isInside(hall, { x, z });
      return { kind, ...(isUntidy && isLamp ? anywhere() : { x, z }), rot, on, goods: Object.fromEntries(stands) };
    }),
  };
  const sim = createSim({ seed, day, shop: start, cash: 50_000, bot: true });
  sim.state.town.reputation = from.state.town.reputation;
  const [till] = Object.values(sim.state.tills);
  const piece = till && sim.state.shop.furniture[till.id];
  if (!till || !piece) return 0;
  sim.do({ type: 'body.place', body: { role: 'staff', ...standAt(piece, 'operator') } });
  const by = Object.values(sim.state.bodies).findLast(({ role }) => role === 'staff')?.id;
  if (by === undefined) throw new Error('Nobody stands at the till');
  sim.do({ type: 'till.enter', till: till.id, by, clerk: { secondsPerUnit: 0.7, secondsPerPiece: 0.4, mistakes: 0, neat: 1 } });
  sim.do({ type: 'shop.open' });
  for (let i = 0; i < 12_000 && sim.state.clock.phase !== 'evening'; i++) sim.tick();
  const book = bookOf(sim.state, day);
  return book ? sumOf(book, 'sales') : 0;
}
