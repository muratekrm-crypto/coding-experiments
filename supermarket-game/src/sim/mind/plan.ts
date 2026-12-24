/** What next? The list first, as far as one knows where things are; then along the shelves; then a stroll, or the till. */
import { kinds } from '../../data/kinds';
import { askWithin, lastSearches, searching, seconds, talksWithin, whims } from '../../data/minds';
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import { headingTo } from '../../shared/heading';
import { heightsNow, isInSight, type World } from '../look/heights';
import { faceOf, shelvesOf, type Shelf } from '../look/shelves';
import { lightFactorsNow } from '../look/light';
import { drawOf } from '../look/look';
import { weaknessOf } from '../look/why';
import type { Body } from '../state/people';
import { slotAt } from '../state/displays';
import type { Miss } from '../state/looks';
import { openNeeds, type Aim, type Need, type Shopper } from '../state/shoppers';
import { operatedBy } from '../state/tills';
import { stopWalking, turnTo, walkTo } from '../systems/movement';
import type { SimContext } from '../types';
import { gesture, goFor, turnToDoing } from './buy';
import { bestHeightOf } from './choose';
import { between, luckOf } from './luck';
import { goToPay, hasGoods } from './pay';
import { isWorthTheWay, nextSide } from './round';
import { mark, say } from './say';
import { getsTo, metresToSides, sideById, sidesBehind, sidesBeside, type Side } from './sides';
import { leaveShop } from './visit';

/** Metres above the floor at which one talks to the player. */
const PLAYER_EYE = 1.6;

export function think(c: SimContext, shopper: Shopper, body: Body): void {
  shopper.aim = null;
  const known = nearestKnown(c, shopper, body, c.state.tick);
  shopper.turn++;
  if (known) return goFor(c, shopper, body, known);

  if (openNeeds(shopper).some((need) => need.known === null)) {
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

/** The bell rings: they fetch what they know the place of, try one or two more shelves, and forget about the nice things. */
export function hurry(shopper: Shopper): void {
  shopper.wishes = [];
  shopper.turn++;
  shopper.strolls = 0;
  shopper.searches = Math.min(shopper.searches, lastSearches);
}

/** Pays, or leaves with empty hands. What was seen on the way does not matter any more. */
export function finish(c: SimContext, shopper: Shopper, body: Body): void {
  Object.assign(shopper, { wishes: [], thought: null, seen: {}, passed: [], round: [], skipped: [] });
  for (const need of openNeeds(shopper)) need.end = need.gone ? 'sold_out' : 'closed';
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

/** The nearest of all the things it knows the place of: on the list, or noticed on the way and wished for. */
function nearestKnown(c: SimContext, shopper: Shopper, body: Body, tick: number): Omit<Aim, 'units'> | null {
  const open = shopper.needs.filter(({ end, known, later }) => end === null && known !== null && later <= tick);
  if (open.length === 0 && shopper.wishes.length === 0) return null;
  const far = metresToSides(c, body);
  const metresTo = (slot: string) => {
    const side = sideById(c, shelvesOf(c).byId.get(slot)?.side ?? -1);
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
    } else if (metres < least) [best, least] = [{ need: shopper.needs.indexOf(need), because: null, ...place }, metres];
  }
  // For something that was not on the list nobody goes far back.
  shopper.wishes = shopper.wishes.filter(({ slot }) => metresTo(slot) < whims.back);
  for (const wish of shopper.wishes) {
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
  turnToDoing(c, shopper, 'scans', between(shopper, `looks ${side.id}`, kinds.get(shopper.kind).looks));
}

/** On the way to the next shelf: walks on to another one if that one turns out to be for something else. */
export function glance(c: SimContext, shopper: Shopper, body: Body): void {
  if (isWorthTheWay(c, shopper, body)) return;
  shopper.round.pop();
  shopper.searches += 1 - searching.passing;
  think(c, shopper, body);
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

/** One of the factors, or that they never came by. */
function whyMissed(c: SimContext, shopper: Shopper, body: Body, need: Need): { product: ProductId | null; slot: string | null; reason: Miss } {
  if (need.gone) return { product: need.gone, slot: null, reason: 'sold_out' };
  const best = bestShelf(c, shopper, body, need.group, need.product);
  if (!best) {
    const tag = shelvesOf(c).all.find(({ place }) => isOf(slotAt(c.state.shop, place)?.product ?? null, need.group, need.product));
    const product = tag ? (slotAt(c.state.shop, tag.place)?.product ?? null) : need.product;
    return { product, slot: tag?.place.id ?? null, reason: tag ? 'sold_out' : 'not_carried' };
  }
  const eyes = { y: body.eye, best: bestHeightOf(shopper, body) };
  const side = sideById(c, best.side);
  const reason = (): Miss => {
    if (side && !getsTo(c, body, side)) return 'narrow';
    if (shopper.round.includes(best.side)) return weaknessOf(c, best, eyes) ?? 'overlooked';
    return c.state.clock.phase !== 'open' ? 'closed' : shopper.skipped.includes(best.side) ? 'misplaced' : 'not_passed';
  };
  return { product: faceOf(c, best)?.product ?? need.product, slot: best.place.id, reason: reason() };
}

function isOf(id: ProductId | null, group: GroupId, only: ProductId | null): boolean {
  return id !== null && products.has(id) && (only === null ? products.get(id).group === group : id === only);
}

/** Where the goods of a group are seen best, and best of all at a shelf this person stood at. */
function bestShelf(c: SimContext, shopper: Shopper, body: Body, group: GroupId, only: ProductId | null): Shelf | null {
  const eyes = { y: body.eye, best: bestHeightOf(shopper, body) };
  const light = lightFactorsNow(c);
  let best: Shelf | null = null;
  let most = 0;
  for (const shelf of shelvesOf(c).all) {
    const face = faceOf(c, shelf);
    if (!face || !isOf(face.product, group, only)) continue;
    const draw = drawOf(shelf, face, eyes, light(shelf)) * (shopper.round.includes(shelf.side) ? 1 : 0.01);
    if (draw > most) [best, most] = [shelf, draw];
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
