/** What next? The list first, as far as one knows where things are; then along the shelves; then a stroll, or the till. */
import { kinds } from '../../data/kinds';
import { askWithin, lastSearches, lastWay, searching, seconds, talksWithin, whims } from '../../data/minds';
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import { headingTo } from '../../shared/heading';
import { heightsNow, isInSight, type World } from '../look/heights';
import { faceOf, groupNumber, shelvesOf, type Shelf } from '../look/shelves';
import { chanceOf, factorsOf, reasonFor, type Seeker } from '../look/why';
import type { Body } from '../state/people';
import { slotAt } from '../state/displays';
import type { Miss } from '../state/looks';
import { openNeeds, type Aim, type Need, type Shopper } from '../state/shoppers';
import { operatedBy } from '../state/tills';
import { stopWalking, turnTo, walkTo } from '../systems/movement';
import type { SimContext } from '../types';
import { appetitesOf } from './appetite';
import { gesture, goFor, ticks, turnToDoing } from './buy';
import { bestHeightOf } from './choose';
import { between, luckOf } from './luck';
import { goToPay, hasGoods } from './pay';
import { isWorthTheWay, nextSide } from './round';
import { mark, say } from './say';
import { getsTo, isBefore, metresToSides, sideById, sidesBehind, sidesBeside, type Side } from './sides';
import { leaveShop } from './visit';

/** Metres above the floor at which one talks to the player. */
const PLAYER_EYE = 1.6;

export function think(c: SimContext, shopper: Shopper, body: Body): void {
  shopper.aim = null;
  const isClosing = c.state.clock.phase === 'closing';
  const isDone = isClosing && hasGoods(body);
  // Before anything else they look along this shelf to its end. What they saw on it before that comes first.
  const { shelf, rest } = leftToLook(c, shopper, body);
  const known = nearestKnown(c, shopper, body, { within: rest > 0 ? shelf : null, most: isDone ? lastWay : Infinity });
  shopper.turn++;
  if (known) return goFor(c, shopper, body, known);
  if (rest > 0) return lookOn(c, shopper, rest);
  if (isClosing) {
    const side = !isDone && isLooking(shopper) && shopper.searches > 0 ? nextSide(c, shopper, body) : null;
    if (!side) return finish(c, shopper, body);
    shopper.searches--;
    return lookAlong(c, shopper, side);
  }

  if (isLooking(shopper)) {
    const side = shopper.searches > 0 ? (nextSide(c, shopper, body) ?? lookAgain(c, shopper, body)) : null;
    if (side) {
      shopper.searches--;
      return lookAlong(c, shopper, side);
    }
    if (askSomebody(c, shopper, body)) return;
  }
  // Others stood there before. By now they may be gone.
  const later = openNeeds(shopper).find((need) => need.known !== null);
  if (later) {
    const face = facePlace(c, later);
    if (face) return goFor(c, shopper, body, { ...face, need: shopper.needs.indexOf(later), because: null });
    later.known = null;
  }
  if (openNeeds(shopper).length > 0) return wonder(c, shopper, body);

  if (shopper.strolls > 0 && !shopper.needs.some(({ end }) => end !== 'got')) {
    const side = nextSide(c, shopper, body);
    shopper.strolls--;
    if (side) return lookAlong(c, shopper, side);
  }
  finish(c, shopper, body);
}

/**
 * The closing hour. Whoever has something finishes the shelf they stand at and goes to pay, and whoever has nothing yet
 * has one more look. Nobody lets go of what the hand is on, and nobody thinks of the nice things any more.
 */
export function hurry(c: SimContext, shopper: Shopper, body: Body): void {
  shopper.wishes = [];
  shopper.turn++;
  shopper.strolls = 0;
  const { doing } = shopper;
  if (doing === 'scans') shopper.until = Math.min(shopper.until, c.state.tick + ticks(longestLook(c)));
  // Whoever stands before a shelf, or is on the way to one, has their last look there.
  const isLast = hasGoods(body) || doing === 'scans' || doing === 'searches';
  shopper.searches = Math.min(shopper.searches, (isLast ? 0 : lastSearches) + (shopper.searches % 1));
  const ahead = doing === 'searches' ? sideById(c, shopper.round.at(-1) ?? -1)?.stand : doing === 'goes' && shopper.aim ? shelvesOf(c).byId.get(shopper.aim.slot) : undefined;
  const isFar = ahead !== undefined && exact.length(ahead.x - body.x, ahead.z - body.z) > lastWay;
  if (hasGoods(body) ? !isFar && doing !== 'searches' : !isFar || doing !== 'searches') return;
  // On the way to a shelf that is not worth it any more: turns round, and to the till or the door.
  turnBackFrom(shopper);
  turnToDoing(c, shopper, 'thinks', 0.1);
}

/** Pays, or leaves with empty hands. What was seen on the way does not matter any more. */
export function finish(c: SimContext, shopper: Shopper, body: Body): void {
  for (const need of openNeeds(shopper)) need.end = need.known === null ? whyMissed(c, shopper, body, need).reason : need.gone ? 'sold_out' : 'closed';
  Object.assign(shopper, { wishes: [], thought: null, seen: {}, passed: [], round: [], skipped: [] });
  shopper.turn++;
  if (hasGoods(body)) goToPay(c, shopper, body);
  else leaveShop(c, shopper, body);
}

/* ------------------------------------------------------------------ what one knows */

/** What should stand in the place one remembers. */
function facePlace(world: World, { known, group, product }: Need): { slot: string; product: ProductId } | null {
  const shelf = known === null ? undefined : shelvesOf(world).byId.get(known);
  if (!shelf || known === null) return null;
  const now = slotAt(world.state.shop, shelf.place)?.product;
  const expected = now && products.has(now) && products.get(now).group === group ? now : (product ?? products.all.find((one) => one.group === group)?.id);
  return expected ? { slot: known, product: expected } : null;
}

/** The nearest of all the things it knows the place of: on the list, or noticed on the way and wished for. `within`: only on these sides, `most`: only so many metres away. */
function nearestKnown(c: SimContext, shopper: Shopper, body: Body, { within, most }: { within: ReadonlySet<number> | null; most: number }): Omit<Aim, 'units'> | null {
  const { byId } = shelvesOf(c);
  const isWithin = (slot: string) => within === null || within.has(byId.get(slot)?.side ?? -1);
  const open = shopper.needs.filter(({ end, known, later }) => end === null && known !== null && later <= c.state.tick && isWithin(known));
  if (open.length === 0 && shopper.wishes.length === 0) return null;
  const far = metresToSides(c, body);
  const metresTo = (slot: string) => {
    const side = sideById(c, byId.get(slot)?.side ?? -1);
    return side ? far(side) : Infinity;
  };
  let best: Omit<Aim, 'units'> | null = null;
  let least = Infinity;
  for (const need of open) {
    const place = facePlace(c, need);
    const metres = place ? metresTo(place.slot) : Infinity;
    if (!place || metres === Infinity) {
      need.known = null;
      // Has it before their eyes, or was told where it is, and does not fit through.
      if (place && need.sure) {
        need.end = 'narrow';
        mark(c, shopper, 'narrow', { product: place.product, group: need.group, slot: place.slot, reason: 'narrow' });
      }
    } else if (metres < least && metres <= most) [best, least] = [{ need: shopper.needs.indexOf(need), because: null, ...place }, metres];
  }
  // For something that was not on the list nobody goes far back.
  shopper.wishes = shopper.wishes.filter(({ slot }) => metresTo(slot) < whims.back);
  for (const wish of shopper.wishes.filter(({ slot }) => isWithin(slot))) {
    const metres = metresTo(wish.slot);
    if (metres < least) [best, least] = [{ need: -1, ...wish }, metres];
  }
  if (best?.need === -1) shopper.wishes = shopper.wishes.filter(({ slot }) => slot !== best.slot);
  return best;
}

/* ------------------------------------------------------------------ looking for the rest */

/** Has seen all there is, and still has patience: once more, with less of it, and first where they are not now. In a small shop people look twice. */
function lookAgain(c: SimContext, shopper: Shopper, body: Body): Side | null {
  const last = shopper.round.at(-1);
  if (last === undefined) return null;
  shopper.searches = Math.ceil(shopper.searches / 2);
  Object.assign(shopper, { round: [...sidesBeside(c, last)], skipped: [] });
  return nextSide(c, shopper, body);
}

/** Walks to the next shelf. The side counts as seen from now on, so that nobody tries the same one for ever. */
function lookAlong(c: SimContext, shopper: Shopper, side: Side): void {
  shopper.round.push(side.id);
  turnToDoing(c, shopper, 'searches');
  walkTo(c, shopper.id, { to: 'point', ...side.stand });
}

/** Still has no idea where something on the list is. */
export const isLooking = (shopper: Shopper): boolean => openNeeds(shopper).some(({ known }) => known === null);

/** After the closing hour once over all the boards has to do. */
const longestLook = ({ state }: SimContext): number => (state.clock.phase === 'closing' ? seconds.looksOn : Infinity);

const timeToLook = (shopper: Shopper, side: number) => between(shopper, `looks ${side}`, kinds.get(shopper.kind).looks);

/**
 * Has found something on this shelf, and fetches it before looking for the rest. What is left of the look goes behind
 * the point of `searches`: so much of a shelf they still look along here.
 */
export function keepRest(c: SimContext, shopper: Shopper): void {
  const whole = timeToLook(shopper, shopper.round.at(-1) ?? -1);
  const rest = Math.min(0.99, (shopper.until - c.state.tick) / ticks(whole));
  shopper.searches = Math.floor(shopper.searches) + Math.round(Math.max(rest, 0) * 100) / 100;
}

/** The shelf before which somebody broke off to fetch something, and what part of the look along it is left. Whoever has been pushed away from it does not come back for that. */
function leftToLook(c: SimContext, shopper: Shopper, body: Body): { shelf: ReadonlySet<number>; rest: number } {
  const last = shopper.round.at(-1) ?? -1;
  const side = sideById(c, last);
  const rest = side && isLooking(shopper) && isBefore(body, side) ? shopper.searches % 1 : 0;
  if (rest === 0) shopper.searches = Math.floor(shopper.searches);
  return { shelf: sidesBeside(c, last), rest };
}

/** Looks on from where they stand, for the time that was left. */
function lookOn(c: SimContext, shopper: Shopper, rest: number): void {
  shopper.searches = Math.floor(shopper.searches);
  turnToDoing(c, shopper, 'scans', Math.min(longestLook(c), Math.max(seconds.looksOn, rest * timeToLook(shopper, shopper.round.at(-1) ?? -1))));
}

/** Stands in front of it, or in front of an aisle that is too narrow: lets the eyes wander. */
export function scan(c: SimContext, shopper: Shopper, body: Body): void {
  const side = sideById(c, shopper.round.at(-1) ?? -1);
  if (!side) return turnToDoing(c, shopper, 'thinks', 0.1);
  const isTooNarrow = !getsTo(c, body, side);
  if (isTooNarrow) {
    mark(c, shopper, 'narrow', { slot: side.shelves[0]?.place.id ?? null });
    gesture(c, body, 'shrug', seconds.shrug, null);
  }
  for (const id of [...sidesBeside(c, side.id), ...(isTooNarrow ? sidesBehind(c, body, side) : [])]) if (!shopper.round.includes(id)) shopper.round.unshift(id);
  turnToDoing(c, shopper, 'scans', Math.min(longestLook(c), timeToLook(shopper, side.id)));
}

/** On the way to the next shelf: walks on to another one if that one turns out to be for something else. */
export function glance(c: SimContext, shopper: Shopper, body: Body): void {
  if (isWorthTheWay(c, shopper, body)) return;
  const side = shopper.round.pop();
  if (luckOf(shopper, `passes ${side}`) >= searching.passing) shopper.searches++;
  think(c, shopper, body);
}

/** Others stand in the way, and will not move. That was a try, but they have not seen the shelf. */
export function turnBackFrom(shopper: Shopper): void {
  if (shopper.doing === 'searches') shopper.round.pop();
}

/** Has something else in mind before getting there. */
export function breakOff(shopper: Shopper): void {
  if (shopper.doing !== 'searches') return;
  shopper.round.pop();
  shopper.searches++;
}

/** Scratches the head, and gives up. */
function wonder(c: SimContext, shopper: Shopper, body: Body): void {
  const open = openNeeds(shopper);
  for (const need of open) {
    const { product, slot, reason } = whyMissed(c, shopper, body, need);
    need.end = reason;
    mark(c, shopper, reason === 'sold_out' ? 'empty' : reason === 'narrow' ? 'narrow' : 'not_found', { product, group: need.group, slot, reason });
    body.mood = Math.max(-1, body.mood - 0.3);
  }
  shopper.turn++;
  gesture(c, body, 'scratch', seconds.giveUp, null);
  turnToDoing(c, shopper, 'wonders', seconds.giveUp);
}

/** What made the difference, or that they never came by. */
function whyMissed(c: SimContext, shopper: Shopper, body: Body, need: Need): { product: ProductId | null; slot: string | null; reason: Miss } {
  if (need.gone) return { product: need.gone, slot: null, reason: 'sold_out' };
  const best = bestShelf(c, shopper, body, need.group, need.product);
  if (!best) {
    const tag = shelvesOf(c).all.find(({ place }) => isOf(slotAt(c.state.shop, place)?.product ?? null, need.group, need.product));
    const product = tag ? (slotAt(c.state.shop, tag.place)?.product ?? null) : need.product;
    return { product, slot: tag?.place.id ?? null, reason: tag ? 'sold_out' : 'not_carried' };
  }
  const side = sideById(c, best.side);
  const reason = (): Miss => {
    if (side && !getsTo(c, body, side)) return 'narrow';
    if (shopper.round.includes(best.side)) return reasonFor(c, best, seekerOf(c, shopper, body, need.group)) ?? 'overlooked';
    return c.state.clock.phase !== 'open' ? 'closed' : shopper.skipped.includes(best.side) ? 'misplaced' : 'not_passed';
  };
  return { product: faceOf(c, best)?.product ?? need.product, slot: best.place.id, reason: reason() };
}

function seekerOf(world: World, shopper: Shopper, body: Body, group: GroupId): Seeker {
  return { y: body.eye, best: bestHeightOf(shopper, body), keen: appetitesOf(world, shopper).keen[groupNumber(group)] ?? 1, isGrownUp: shopper.kind !== 'schoolchild' };
}

function isOf(id: ProductId | null, group: GroupId, only: ProductId | null): boolean {
  return id !== null && products.has(id) && (only === null ? products.get(id).group === group : id === only);
}

/** Where the goods of a group are seen best, and best of all at a shelf this person stood at. */
function bestShelf(c: SimContext, shopper: Shopper, body: Body, group: GroupId, only: ProductId | null): Shelf | null {
  const seeker = seekerOf(c, shopper, body, group);
  let best: Shelf | null = null;
  let most = 0;
  for (const shelf of shelvesOf(c).all) {
    const product = faceOf(c, shelf)?.product ?? null;
    const factors = isOf(product, group, only) ? factorsOf(c, shelf, seeker) : null;
    if (!factors) continue;
    const chance = chanceOf(factors, seeker) * (shopper.round.includes(shelf.side) ? 1 : 0.01);
    if (chance > most) [best, most] = [shelf, chance];
  }
  return best;
}

/* ------------------------------------------------------------------ asking */

/** Whoever works here, is near and has time: the player or staff. */
function askSomebody(c: SimContext, shopper: Shopper, body: Body): boolean {
  const { state } = c;
  if (!shopper.asks || luckOf(shopper, 'asks') >= kinds.get(shopper.kind).asks) return false;
  const heights = heightsNow(c);
  const helpers = [{ ...state.player, id: 0, y: PLAYER_EYE }, ...Object.values(state.bodies).filter(({ role }) => role === 'staff').map(({ id, x, z, eye }) => ({ id, x, z, y: eye }))];
  const isFree = ({ id, x, y, z }: { id: number; x: number; y: number; z: number }) =>
    exact.length(x - body.x, z - body.z) < askWithin &&
    (operatedBy(state, id)?.visits.length ?? 0) === 0 &&
    !Object.values(state.shoppers).some(({ helper }) => helper === id) &&
    isInSight(heights, body.x, body.eye, body.z, x, y, z);
  const helper = helpers.find(isFree);
  if (!helper) return false;
  shopper.asks = false;
  shopper.helper = helper.id;
  turnToDoing(c, shopper, 'asks', seconds.follows);
  walkTo(c, shopper.id, { to: 'body', body: helper.id });
  return true;
}

/** On the way to somebody who may know. A counter between them does not matter as long as they are close. */
export function comeCloser(c: SimContext, shopper: Shopper, body: Body): void {
  const { helper } = shopper;
  const other = helper === null ? undefined : helper === 0 ? c.state.player : c.state.bodies[helper];
  if (other && exact.length(other.x - body.x, other.z - body.z) < talksWithin) ask(c, shopper, body);
}

/** Close enough to talk. */
export function ask(c: SimContext, shopper: Shopper, body: Body): void {
  const [need] = openNeeds(shopper);
  const { helper } = shopper;
  stopWalking(c, shopper.id);
  if (!need || helper === null) return turnToDoing(c, shopper, 'thinks', 0.1);
  const other = helper === 0 ? { ...c.state.player, eye: PLAYER_EYE } : c.state.bodies[helper];
  if (other) turnTo(c, shopper.id, headingTo(body, other));
  gesture(c, body, 'talk', seconds.listen, other ? { x: other.x, y: other.eye, z: other.z } : null);
  say(c, shopper, 'asks', { product: need.product, group: need.group });
  c.emit('shopper.asked', { id: shopper.id, of: helper, group: need.group, product: need.product });
  turnToDoing(c, shopper, 'listens', seconds.listen);
}

/** Knows now where everything on the list is, as far as the shop has it. */
export function listen(c: SimContext, shopper: Shopper, body: Body): void {
  const { helper } = shopper;
  shopper.helper = null;
  let knows = false;
  for (const need of openNeeds(shopper)) {
    const shelf = bestShelf(c, shopper, body, need.group, need.product);
    if (!shelf) continue;
    Object.assign(need, { known: shelf.place.id, sure: true, later: 0 });
    knows = true;
  }
  shopper.turn++;
  if (helper !== null) c.emit('shopper.helped', { id: shopper.id, by: helper, knows });
  if (knows) say(c, shopper, 'thanks');
  turnToDoing(c, shopper, 'thinks', 0.2);
}
