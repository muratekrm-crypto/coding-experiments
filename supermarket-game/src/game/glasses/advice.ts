/**
 * What the glasses answer about a slot: why its goods go as they go, and the one thing that would change most. The verdict
 * is that of the simulation; what a change is worth comes from the same factors that decide what shoppers notice.
 */
import { appetite, facings, lightSteps, lightWords, order } from '../../data/attention';
import { slotPacking } from '../../data/fitting';
import { products } from '../../data/index';
import { kinds } from '../../data/kinds';
import type { GroupId, ProductId } from '../../data/types';
import { lightsNow } from '../../sim/look/light';
import { factorsFor, type SlotReport } from '../../sim/look/report';
import { shelvesOf, type Shelf } from '../../sim/look/shelves';
import type { SimContext } from '../../sim/types';

export type World = Pick<SimContext, 'state' | 'derived'>;

export interface Advice {
  /** Why it is as it is, in five words at most; null where the verdict has said it all. */
  why: string | null;
  /** What to do about it. */
  remedy: string | null;
  /** The slot in which the same goods would do best, if it is a matter of height. */
  better: string | null;
}

interface Change extends Advice {
  /** One of the factors that stand in the way: the name the simulation has for it. */
  of: 'too_high' | 'too_low' | 'dark' | 'untidy' | 'few' | 'misplaced';
  /** So many times as much would draw the eye. */
  gain: number;
}

const NOTHING: Advice = { why: null, remedy: null, better: null };
/** What is no matter of the factors. */
const OTHERS: Partial<Record<SlotReport['verdict'], Advice>> = {
  narrow: { why: 'Too narrow to get there', remedy: 'A wider way to it', better: null },
  off_the_path: { why: 'Few people come by', remedy: 'Goods everybody needs', better: null },
  at_the_door: { why: 'Too close to the door', remedy: 'A few steps further in', better: null },
  dear: { why: 'Seen, but left standing', remedy: 'A lower price', better: null },
  not_wanted: { why: 'Seen, but left standing', remedy: 'Something else in its place', better: null },
  sold_out: { why: null, remedy: 'Fill it up', better: null },
  sells_well: NOTHING,
};
/** What is worth less than this is not worth the trouble. */
const WORTH = 1.12;
/** So much more has another change to bring before it takes the place of what the simulation says first. */
const CLEARLY = 1.2;
/** Goods that children want more than grown-ups do. */
const HALF = 0.5;
const NUMBERS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];

/** `fill`: 0 to 1, how full its slots are. */
export function adviceOn(world: World, { slot, product, verdict }: SlotReport, fill: number): Advice {
  const settled = OTHERS[verdict];
  if (settled) return settled;
  const shelf = shelvesOf(world).byId.get(slot);
  const changes = shelf ? changesFor(world, shelf, product, fill).filter(({ gain }) => gain >= WORTH).toSorted((a, b) => b.gain - a.gain) : [];
  const [best] = changes;
  if (!best) return NOTHING;
  const said = changes.find(({ of }) => of === verdict);
  const { why, remedy, better } = said && best.gain < said.gain * CLEARLY ? said : best;
  return { why, remedy, better };
}

/** Everything one could do to it by itself, and what that would be worth. */
export function changesFor(world: World, shelf: Shelf, product: ProductId, fill: number): Change[] {
  const { group } = products.get(product);
  const now = factorsFor(world, shelf, group).factors;
  if (!now) return [];
  const brightest = (lightSteps.at(-1) as [number, number])[1];
  const changes: Change[] = [
    { of: 'dark', gain: brightest / now.light, why: lightsNow(world)(shelf) < lightWords.dark ? 'No lamp here' : 'Too little light here', remedy: 'A lamp above it', better: null },
    { of: 'few', gain: Math.min(facings.most, now.facings + facings.doubled) / now.facings, why: 'Too few side by side', remedy: 'The next slot, too', better: null },
    { of: 'misplaced', gain: 1 / Math.max(appetite.atLeast, now.clear), why: 'Lost among other goods', remedy: 'A shelf with its own kind', better: null },
    {
      of: 'untidy', gain: 1 / Math.max(order.least, now.order), better: null,
      ...(fill < HALF ? { why: 'Half empty', remedy: 'Fill it up' } : { why: 'Untidy', remedy: 'Face it up' }),
    },
  ];
  const higher = bestBoard(world, shelf, product, group, now.height * now.light);
  if (higher) changes.push(higher);
  return changes;
}

/** The board above or below on which most eyes would find it. */
function bestBoard(world: World, shelf: Shelf, product: ProductId, group: GroupId, now: number): Change | null {
  const nearest = new Map<number, Shelf>();
  const off = (one: Shelf) => Math.hypot(one.x - shelf.x, one.z - shelf.z);
  for (const one of shelvesOf(world).sides.get(shelf.side) ?? []) {
    const { level } = one.place;
    const known = nearest.get(level);
    if (level !== shelf.place.level && (!known || off(one) < off(known)) && slotPacking(one.kind, level, product).capacity > 0) nearest.set(level, one);
  }
  let best: { one: Shelf; gain: number } | null = null;
  for (const one of nearest.values()) {
    // The same goods, seen up there: only place and light are others.
    const { factors } = factorsFor(world, { ...shelf, n: one.n, x: one.x, y: one.y, z: one.z }, group);
    const gain = factors ? (factors.height * factors.light) / now : 0;
    if (gain > (best?.gain ?? 1)) best = { one, gain };
  }
  if (!best) return null;
  const boards = best.one.place.level - shelf.place.level;
  const isUp = best.one.y > shelf.y;
  const whose = isForChildren(group) ? 'for children' : 'for most eyes';
  return {
    of: isUp ? 'too_low' : 'too_high', gain: best.gain, better: best.one.place.id, why: `Too ${isUp ? 'low' : 'high'} ${whose}`,
    remedy: `${NUMBERS[Math.abs(boards)] ?? 'Some'} board${Math.abs(boards) === 1 ? '' : 's'} ${isUp ? 'higher' : 'lower'}`,
  };
}

function isForChildren(group: GroupId): boolean {
  let [small, all] = [0, 0];
  for (const { share, liking, others, child } of kinds.all) {
    const theirs = child ? share * (child.liking[group] ?? child.others) : 0;
    small += theirs;
    all += theirs + share * (liking[group] ?? others);
  }
  return small > all * HALF;
}
