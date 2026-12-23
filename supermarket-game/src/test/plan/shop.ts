/** Two layers for work on the shop rules: how full the slots are, and what the money does. */
import { slotPacking } from '../../data/fitting';
import type { Ink } from '../../data/types';
import { weekdayOf } from '../../shared/calendar';
import type { Point } from '../../shared/grid';
import { forward, headingOfTurn } from '../../shared/heading';
import { formatMoney } from '../../shared/money';
import { slotAt, type SlotPlace } from '../../sim/state/displays';
import { forecastSunday, type Category } from '../../sim/state/money';
import { faceOf, priceOf } from '../../sim/state/prices';
import type { Derived, WorldState } from '../../sim/types';
import type { PlanLayer } from './layers';
import type { Pen } from './pen';

/** One mark for each slot before the shelf it is in, the lowest board nearest to it. */
function markSlots(pen: Pen, { slots }: Derived, inkOf: (place: SlotPlace) => Ink | null): void {
  for (const place of slots.values()) {
    const ink = inkOf(place);
    const { x, z, rot } = place.front;
    const ahead = forward(headingOfTurn(rot));
    // Boards of the back side of an aisle shelf are counted on from those of the front.
    const row = Math.round((place.front.y - 0.14) / 0.38);
    const far = 0.09 + row * 0.12;
    const at: Point = { x: x + ahead.x * far, z: z + ahead.z * far };
    pen.circle(at, 0.045, ink ? { fill: ink, line: 'soot', width: 0.5 } : { line: 'clay', width: 0.5 });
  }
}

/** Green is well filled, yellow under a third, red sold out, a ring has no product. */
export const stockLayer: PlanLayer = {
  id: 'stock',
  draw(pen, { shop }, derived) {
    markSlots(pen, derived, (place) => {
      const slot = slotAt(shop, place);
      const kind = shop.furniture[place.piece]?.kind;
      if (!slot?.product || !kind) return null;
      if (slot.count === 0) return 'tomato';
      return slot.count < slotPacking(kind, place.level, slot.product).capacity / 3 ? 'mustard' : 'bottle';
    });
  },
};

const FACES = { bargain: 'bottle', fair: 'milk', dear: 'tomato' } as const satisfies Record<string, Ink>;

/** Green tags are bargains, red ones dear, white ones fair. The ledger of the day lies on the pavement. */
export const moneyLayer: PlanLayer = {
  id: 'money',
  draw(pen, state, derived) {
    markSlots(pen, derived, (place) => {
      const product = slotAt(state.shop, place)?.product;
      return product ? FACES[faceOf(state, product)] : null;
    });
    ledgerOf(state).forEach((line, i) => pen.text(line, { x: 0.15, z: 2.7 + (i * 16) / pen.scale }, { align: 'left', size: 12, bold: i === 0, on: 'paper' }));
  },
};

function ledgerOf(state: WorldState): string[] {
  const { cash, book, books } = state.money;
  const page = book.lines.length === 0 && state.clock.phase === 'evening' ? (books.at(-1) ?? book) : book;
  const sums = new Map<Category, number>();
  for (const { category, cents, worth } of page.lines) sums.set(category, (sums.get(category) ?? 0) + (cents || -worth));
  const { day, left } = forecastSunday(state);
  const byHand = Object.values(state.prices.tags).filter((tag) => tag.byHand).length;
  const dearest = Object.keys(state.prices.tags).toSorted((a, b) => priceOf(state, b) - priceOf(state, a))[0];
  return [
    `${formatMoney(cash)} in cash`,
    `Day ${page.day}, ${weekdayOf(page.day)}: ${[...sums].map(([category, cents]) => `${category.replaceAll('_', ' ')} ${formatMoney(cents)}`).join(', ') || 'nothing yet'}`,
    `By the evening of day ${day}, a Sunday, about ${formatMoney(left)}`,
    `${byHand} prices by hand, ${Object.keys(state.prices.rules).length} by rule${dearest ? `, the highest tag ${formatMoney(priceOf(state, dearest))}` : ''}`,
  ];
}
