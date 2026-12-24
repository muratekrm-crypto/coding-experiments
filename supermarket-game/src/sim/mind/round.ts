/** Looking for something: which shelf to try next. */
import { kinds } from '../../data/kinds';
import { searching as worth } from '../../data/minds';
import * as exact from '../../shared/exact';
import { forward } from '../../shared/heading';
import { heightsNow, isInSight, type World } from '../look/heights';
import { inSightFrom } from '../look/look';
import { kinOf, partOf } from '../look/kin';
import { groupNumber, shelvesOf, type Shelf } from '../look/shelves';
import type { Body } from '../state/people';
import { slotAt } from '../state/displays';
import type { Shopper } from '../state/shoppers';
import type { WorldState } from '../types';
import { between, luckOf } from './luck';
import { dislikeOf } from './places';
import { metresToSides, mouthOf, sideById, sidesOf, type Side } from './sides';

/** Goods or at least a tag stand there. */
function isInUse(state: WorldState, { shelves }: Side): boolean {
  return shelves.some(({ place }) => (slotAt(state.shop, place)?.product ?? null) !== null);
}

/* ------------------------------------------------------------------ what a shelf is for */

/** Everything that belongs with some of the things on the list; `which` has a 1 for each of them, from the right. */
function kindredOf(shopper: Shopper, which: number): Uint8Array {
  const known = kindreds.get(shopper) ?? new Map<number, Uint8Array>();
  kindreds.set(shopper, known);
  let kindred = known.get(which);
  if (!kindred) {
    kindred = kinOf(shopper.needs.filter((_, i) => which & (1 << i)).map(({ group }) => groupNumber(group)));
    known.set(which, kindred);
  }
  return kindred;
}

const kindreds = new WeakMap<Shopper, Map<number, Uint8Array>>();

const openOnes = ({ needs }: Shopper) => needs.reduce((bits, { end }, i) => (end === null ? bits | (1 << i) : bits), 0);

/**
 * Where somebody who was here lately expects what they still look for: at the shelf where most people saw it yesterday.
 * Until they have been there they look for it nowhere else. `others` are the things they have no idea about.
 */
function expectations(world: World, shopper: Shopper): { sides: Set<number>; others: number } {
  const sides = new Set<number>();
  let others = openOnes(shopper);
  if (others === 0 || luckOf(shopper, 'was here lately') >= kinds.get(shopper.kind).local) return { sides, others };
  shopper.needs.forEach(({ group, end }, i) => {
    const place = end === null ? world.state.looks.places[group] : undefined;
    const side = place && shelvesOf(world).byId.get(place.slot)?.side;
    if (side === undefined || shopper.round.includes(side) || shopper.skipped.includes(side)) return;
    sides.add(side);
    others &= ~(1 << i);
  });
  return { sides, others };
}

/** Near enough and in sight, so that one can tell what stands there. */
function canTell(world: World, body: Body, { x, z, out, top }: Side): boolean {
  const [dx, dz] = [body.x - x, body.z - z];
  if (dx * out.x + dz * out.z <= 0 || dx * dx + dz * dz > exact.square(worth.tells)) return false;
  return isInSight(heightsNow(world), body.x, body.eye, body.z, x + out.x * 0.1, top, z + out.z * 0.1);
}

const isTakenForOther = (shopper: Shopper, { id }: Side, part: number) => part < between(shopper, `tells ${id}`, worth.few);

/**
 * On the way to a shelf: takes in what the others are for in passing, and the one ahead, too. False if that one is for
 * something else: then there is no need to walk up to it.
 */
export function isWorthTheWay(world: World, shopper: Shopper, body: Body): boolean {
  const open = openOnes(shopper);
  const aim = shopper.round.at(-1);
  // Was taken for something else before, and is looked at for want of anything better.
  const isLastResort = aim === undefined || shopper.skipped.includes(aim);
  if (open === 0 || isLastResort) return true;
  const kindred = kindredOf(shopper, open);
  const ahead = forward(body.heading);
  for (const { row } of inSightFrom(world, body, body.eye)) {
    const id = (row.shelves[0] as Shelf).side;
    const side = id === aim || shopper.round.includes(id) || shopper.skipped.includes(id) ? undefined : sideById(world, id);
    if (!side || (side.x - body.x) * ahead.x + (side.z - body.z) * ahead.z < 0) continue;
    if (isTakenForOther(shopper, side, partOf(world, side.id, kindred))) shopper.skipped.push(id);
  }
  const side = sideById(world, aim);
  if (!side || !canTell(world, body, side) || !isTakenForOther(shopper, side, partOf(world, side.id, kindred))) return true;
  shopper.skipped.push(aim);
  return false;
}

/* ------------------------------------------------------------------ which one next */

/**
 * The next shelf to look along, or null if all of them have been seen. Where a pram does not fit into the aisle, the
 * place to stand is in front of it: only there one learns that it is too narrow.
 */
export function nextSide(world: World, shopper: Shopper, body: Body): Side | null {
  const { state } = world;
  const far = metresToSides(world, body);
  let farOnFoot: typeof far | null = null;
  const ahead = forward(body.heading);
  const ways: { side: Side; price: number }[] = [];
  for (const one of sidesOf(world)) {
    if (shopper.round.includes(one.id)) continue;
    let side = one;
    let metres = far(side);
    if (metres === Infinity) {
      const mouth = mouthOf(world, body, side);
      if (!mouth) continue;
      farOnFoot ??= metresToSides(world, body, true);
      metres = farOnFoot(side);
      if (metres === Infinity) continue;
      side = { ...side, stand: mouth };
    }
    const [dx, dz] = [side.stand.x - body.x, side.stand.z - body.z];
    const length = Math.max(0.3, Math.sqrt(dx * dx + dz * dz));
    ways.push({ side, price: metres + (1 - (dx * ahead.x + dz * ahead.z) / length) * worth.back });
  }
  ways.sort((a, b) => a.price - b.price || a.side.n - b.side.n);

  const open = openOnes(shopper);
  const { sides: expected, others: unknown } = expectations(world, shopper);
  const [ofAll, ofUnknown] = [kindredOf(shopper, open), kindredOf(shopper, unknown)];
  const others = Object.values(state.bodies).filter(({ id, role }) => role === 'shopper' && id !== body.id);
  let best: Side | null = null;
  let least = Infinity;
  for (const { side, price: way } of ways) {
    // No other one can be so good that it makes up for its way.
    if (way - worth.kindred >= least) break;
    if (!isInUse(state, side)) continue;
    const { stand } = side;
    let price = way + luckOf(shopper, `round ${side.id}`) * worth.whim;
    for (const { x, z } of others) if (exact.square(x - stand.x) + exact.square(z - stand.z) < 0.81) price += worth.crowd;
    price += dislikeOf(world, stand);
    if (expected.has(side.id)) price -= worth.kindred;
    else if (open !== 0) {
      const tells = !shopper.skipped.includes(side.id) && canTell(world, body, side);
      if (tells && isTakenForOther(shopper, side, partOf(world, side.id, ofAll))) shopper.skipped.push(side.id);
      const part = tells ? partOf(world, side.id, ofUnknown) : null;
      const isNothing = unknown === 0 || shopper.skipped.includes(side.id) || (part !== null && isTakenForOther(shopper, side, part));
      price += isNothing ? worth.other : -worth.kindred * (part ?? 0);
    }
    if (price < least) [best, least] = [side, price];
  }
  return best;
}
