/** Something has caught an eye: a moment to think about it, and then to the shelf, on to something else, or past it. */
import { whims, seconds } from '../../data/minds';
import { groups, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import { shelvesOf, type Shelf } from '../look/shelves';
import type { Body } from '../state/people';
import { fairPriceOf, priceOf } from '../state/prices';
import { needFor, openNeeds, spentBy, type Doing, type Shopper, type Thought } from '../state/shoppers';
import type { SimContext } from '../types';
import { goFor, ticks, turnToDoing } from './buy';
import { luckOf } from './luck';
import { limitOf } from './price';
import { changePace } from './paces';
import { breakOff, isLooking, keepRest } from './plan';

/** The best view of a product in one look. */
export interface Glimpse {
  product: ProductId;
  shelf: Shelf;
  /** Points it gets, and the part of them that is appetite. */
  gain: number;
  appetite: number;
  /** It was the child who saw it best. */
  child: boolean;
  /** They stand there and look for just this. */
  sought: boolean;
  /** Position in the list of groups of what goes with it, if that made it more tempting. */
  because: number | null;
}

/** It was noticed: they slow down and think about it. */
export function startThought(c: SimContext, shopper: Shopper, { product, shelf, child, appetite, because }: Glimpse): void {
  const body = c.state.bodies[shopper.id];
  if (!body) return;
  shopper.thought = {
    slot: shelf.place.id, product, need: needFor(shopper, products.get(product).group, product), until: c.state.tick + ticks(seconds.ponder), child,
    appetite: Math.round(appetite * 100) / 100, because: because === null ? null : (groups.all[because]?.id ?? null),
  };
  shopper.turn++;
  // Whoever stands before a shelf and looks for more than this looks on afterwards: no time for that is lost.
  if (shopper.doing === 'scans') shopper.until += ticks(seconds.ponder);
  body.gesture = { kind: 'look', start: c.state.tick, duration: ticks(seconds.ponder), target: { x: shelf.x, y: shelf.y, z: shelf.z } };
  changePace(c, shopper.id, body.pace * seconds.slower);
}

/** What people do when nothing keeps them from going somewhere else. */
const ROAMS: ReadonlySet<Doing> = new Set(['thinks', 'searches', 'scans', 'wonders']);

/** Has thought about it: goes there, or walks on. */
export function decide(c: SimContext, shopper: Shopper, body: Body): void {
  const { thought } = shopper;
  if (!thought) return;
  const { product, slot, because } = thought;
  const { group } = products.get(product);
  // Has just given up on it, and there it is.
  const lost = shopper.doing === 'wonders' ? shopper.needs.find((one) => one.end !== 'got' && one.group === group && (one.product ?? product) === product) : undefined;
  if (lost) lost.end = null;
  const need = needFor(shopper, group, product);
  shopper.thought = null;
  shopper.turn++;
  changePace(c, shopper.id, body.pace);
  const wanted = shopper.needs[need];
  if (wanted) {
    Object.assign(wanted, { known: slot, sure: true, later: 0 });
    // Finishes what it is about first, unless it was on the way to where this used to stand.
    if (!ROAMS.has(shopper.doing) && shopper.aim?.need !== need) return;
  } else {
    if (!isTempted(c, shopper, body, thought)) {
      shopper.passed.push(product);
      return;
    }
    if (!ROAMS.has(shopper.doing) || (shopper.doing === 'scans' && isLooking(shopper))) {
      // First this, then that.
      if (shopper.wishes.length < whims.inMind) shopper.wishes.push({ slot, product, because });
      return;
    }
  }
  if (shopper.doing === 'scans' && isLooking(shopper)) keepRest(c, shopper);
  breakOff(shopper);
  if (wanted && shopper.doing !== 'goes') turnToDoing(c, shopper, 'thinks', 0.1);
  else goFor(c, shopper, body, { slot, product, need, because });
}

/** Off the list: is it worth the way and the money? Once the closing bell has rung nothing is. */
function isTempted({ state, derived }: SimContext, shopper: Shopper, body: Body, { slot, product, appetite, because }: Thought): boolean {
  const shelf = shelvesOf({ state, derived }).byId.get(slot);
  if (state.clock.phase !== 'open' || !shelf || exact.length(shelf.x - body.x, shelf.z - body.z) > whims.way) return false;
  // Whoever is after one certain kind of tea does not take another one instead.
  if (openNeeds(shopper).some(({ group }) => group === products.get(product).group)) return false;
  const left = Math.min(shopper.treats - shopper.record.whims, shopper.money - spentBy(state, shopper));
  const price = priceOf(state, product);
  if (price > left) return false;
  const { group } = products.get(product);
  const ratio = price / fairPriceOf(state, product);
  // Only a price that is higher than fair is worth a look at the tag, and a word. Whoever is not after it at a fair one walks on.
  if (ratio <= 1 && ratio > limitOf(shopper, group, because === null ? 'whim' : 'company')) return false;
  return luckOf(shopper, `whim ${group}`) < Math.min(because === null ? whims.most : 1, whims.chance * appetite * exact.pow(whims.perTenth, 10 * (1 - ratio)));
}
