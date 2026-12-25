/** What the slip says about a slot: how it goes, why, what would help most, and how often it was seen, picked up and bought. */
import { slotPacking } from '../../data/fitting';
import { products } from '../../data/index';
import { reasons } from '../../data/text/reasons';
import type { ProductId } from '../../data/types';
import { capitalise } from '../../shared/text';
import { dayInTalk, reportOn, type Verdict } from '../../sim/look/report';
import { shelvesOf } from '../../sim/look/shelves';
import { slotAt } from '../../sim/state/displays';
import type { DayStats } from '../../sim/state/stats';
import { adviceOn, type Advice, type World } from './advice';
import { lampsFor } from './levels';

export type { World };

export interface Counts {
  seen: number;
  taken: number;
  sold: number;
}

export interface SlotSlip extends Advice {
  slot: string;
  product: ProductId;
  name: string;
  verdict: Verdict;
  /** How it goes, in three words at most. */
  title: string;
  /** Nothing is wrong: the words are praise, or there is nothing to say yet. */
  isWell: boolean;
  /** False in the morning, until somebody comes in: then `today` is the last day and `yesterday` the one before it. */
  isToday: boolean;
  /** The day the glasses talk about. */
  today: Counts;
  /** The day before, or null if it did not stand here, or nobody knows any more. */
  yesterday: Counts | null;
}

/** What says more than how often it was seen. */
const TITLES: Partial<Record<Verdict, string>> = { sells_well: 'Sells well', sold_out: capitalise(reasons.sold_out), dear: capitalise(reasons.dear), not_wanted: 'Not wanted' };
const WELL: ReadonlySet<string> = new Set(['Sells well', 'Seen like most', 'Too early to say']);

/** `null` for a place that holds nothing. */
export function slipOn(world: World, slot: string): SlotSlip | null {
  const report = reportOn(world, slot);
  if (!report) return null;
  const { product, verdict, tally } = report;
  const { stats } = dayInTalk(world);
  const title = TITLES[verdict] ?? titleFor(verdict, tally.looks, stats);
  const advice = adviceOn(world, report, fillOf(world, slot));
  const isWell = WELL.has(title);
  return {
    slot, product, verdict, title, isWell, name: products.get(product).name,
    // Whoever has nothing to complain about gets no advice.
    ...(isWell ? { why: null, remedy: null, better: null } : advice),
    isToday: stats.day === world.state.clock.day,
    today: { seen: tally.looks, taken: tally.taken, sold: tally.sold },
    yesterday: dayBefore(world, slot, product),
  };
}

/** The same steps as the lamps along the edge: what is said fits what one sees. */
function titleFor(verdict: Verdict, looks: number, { slots }: DayStats): string {
  const isEarly = verdict === 'too_early';
  if (looks === 0) return isEarly ? 'Nobody yet' : 'Nobody looked';
  if (isEarly) return 'Too early to say';
  const most = Object.values(slots).reduce((top, row) => Math.max(top, row.looks), 0);
  if (lampsFor(looks, most) <= 1) return 'Hardly seen';
  return verdict === 'fine' ? 'Seen like most' : 'Could do better';
}

/** Of this slot and those beside it with the same goods, as in the report: for the eye they are one. */
function together({ state, derived }: World, slot: string, product: ProductId): string[] {
  const shelf = shelvesOf({ state, derived }).byId.get(slot);
  if (!shelf) return [];
  const { row: { shelves }, at } = shelf;
  const isSame = (n: number) => shelves[n] !== undefined && slotAt(state.shop, shelves[n].place)?.product === product;
  let [first, last] = [at, at];
  while (isSame(first - 1)) first--;
  while (isSame(last + 1)) last++;
  return shelves.slice(first, last + 1).map(({ place }) => place.id);
}

function fillOf(world: World, slot: string): number {
  const { state, derived } = world;
  let [count, room] = [0, 0];
  for (const id of together(world, slot, (slotOf(world, slot)?.product ?? '') as ProductId)) {
    const place = derived.slots.get(id);
    const piece = place && state.shop.furniture[place.piece];
    const held = slotOf(world, id);
    if (!place || !piece || !held?.product) continue;
    count += held.count;
    room += slotPacking(piece.kind, place.level, held.product).capacity;
  }
  return room > 0 ? count / room : 1;
}

function slotOf({ state, derived }: World, id: string) {
  const place = derived.slots.get(id);
  return place && slotAt(state.shop, place);
}

/** Only the last finished day still knows its slots; of those before it one knows what became of each product. */
function dayBefore(world: World, slot: string, product: ProductId): Counts | null {
  const { days } = world.state.stats;
  const { stats } = dayInTalk(world);
  const before = days.findLast(({ day }) => day < stats.day);
  if (!before) return null;
  if (Object.keys(before.slots).length > 0) return sum(before, together(world, slot, product));
  // Then the numbers of the product are those of the slot only if it stood nowhere else.
  const places = new Set(shelvesOf(world).all.filter(({ place }) => slotAt(world.state.shop, place)?.product === product).map(({ place }) => place.id));
  for (const id of together(world, slot, product)) places.delete(id);
  const { looks, taken, sold } = before.products[product] ?? { looks: 0, taken: 0, sold: 0 };
  return places.size === 0 ? { seen: looks, taken, sold } : null;
}

function sum({ slots }: DayStats, ids: readonly string[]): Counts {
  const all: Counts = { seen: 0, taken: 0, sold: 0 };
  for (const id of ids) {
    const tally = slots[id];
    if (!tally) continue;
    all.seen += tally.looks;
    all.taken += tally.taken;
    all.sold += tally.sold;
  }
  return all;
}
