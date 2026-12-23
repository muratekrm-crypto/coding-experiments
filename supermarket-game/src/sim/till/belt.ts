/** Where goods lie on the belt. It carries everything at once, stops when the first thing reaches the scanner, and has two lanes. */
import { tillRules } from '../../data/tills';
import type { ProductId, TillSpec } from '../../data/types';
import { sizeOnBelt, type BeltPlace, type TillState } from '../state/tills';

const { gap, divider: dividerSize } = tillRules.belt;

/** Tenths of a millimetre: sums of small steps stay short in a save. */
export const tidy = (metres: number) => Math.round(metres * 10_000) / 10_000;

/** One of the two lanes, or the whole belt for things that are too deep for one. */
function lanesFor(product: ProductId, width: number): number[] {
  return sizeOnBelt(product).d <= width / 2 - gap ? [width / 4, -width / 4] : [0];
}

/**
 * Room for one more thing, behind what lies there already and near `wanted` metres from the scanner. Goods of two
 * customers never mix: `divider` is where the wooden bar between them is, or has to be put now. null if there is no room.
 * `lane` is wanted too, if it is given.
 */
export function roomOnBelt(till: TillState, spec: TillSpec, customer: number, product: ProductId, wanted: number, lane?: number): { place: BeltPlace; divider: number | null } | null {
  const { length, width } = spec.belt;
  const { w } = sizeOnBelt(product);
  const tailOf = (things: TillState['belt']) => things.reduce((tail, { at, unit }) => Math.max(tail, at + sizeOnBelt(unit.product).w / 2), 0);

  const others = till.belt.filter((thing) => thing.customer !== customer);
  const own = till.belt.filter((thing) => thing.customer === customer);
  let { divider } = till;
  if (others.length > 0 && own.length === 0) divider ??= tidy(tailOf(others) + gap + dividerSize / 2);
  const start = divider === null ? 0 : divider + dividerSize / 2 + gap;

  const last = length - w / 2;
  let best: BeltPlace | null = null;
  for (const side of lanesFor(product, width)) {
    if (lane !== undefined && Math.abs(side - lane) > 0.001) continue;
    // A deep thing lies in the way of both lanes, and both are in its way.
    const before = own.filter((thing) => thing.side === side || thing.side === 0 || side === 0);
    const first = Math.max(start, before.length > 0 ? tailOf(before) + gap : 0) + w / 2;
    if (first > last) continue;
    const at = tidy(Math.min(last, Math.max(first, wanted)));
    if (!best || at < best.at) best = { at, side };
  }
  return best && { place: best, divider };
}

/** One tick of the motor. Returns the metres it ran. */
export function runBelt(till: TillState, { belt }: TillSpec): number {
  const fronts = till.belt.map(({ at, unit }) => at - sizeOnBelt(unit.product).w / 2);
  if (till.divider !== null) fronts.push(till.divider - dividerSize / 2);
  const free = Math.min(...fronts);
  if (fronts.length === 0 || free < 0.0001) return 0;
  const step = Math.min(belt.speed / 10, free);
  for (const thing of till.belt) thing.at = tidy(thing.at - step);
  if (till.divider !== null) till.divider = tidy(till.divider - step);
  till.run = tidy(till.run + step);
  return step;
}

/** The bar has come to the scanner, and nobody's goods are before it any more. */
export function isDividerDone({ divider }: TillState): boolean {
  return divider !== null && divider - dividerSize / 2 < 0.0001;
}
