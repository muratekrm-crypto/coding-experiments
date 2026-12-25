/** Somebody who keeps the shop: unpacks, fills shelves, opens, serves, refills, closes and goes to bed. The desk is in desk.ts. */
import { furniture, rooms } from '../../src/data/index';
import type { ProductId } from '../../src/data/types';
import * as exact from '../../src/shared/exact';
import { rotate, type Point } from '../../src/shared/grid';
import { roundTo5 } from '../../src/shared/money';
import { chance } from '../../src/shared/rng';
import { mainMisses } from '../../src/sim/look/report';
import { shelvesOf, type Shelf } from '../../src/sim/look/shelves';
import { fairPriceOf, priceOf } from '../../src/sim/state/prices';
import { cartonsInRacks, frontOf, slotId, type Carton, type Piece } from '../../src/sim/state/shop';
import { servedAt, standAt, type TillState } from '../../src/sim/state/tills';
import { carriedBy, landingOf, middleOf, onTopOf } from '../../src/sim/systems/cartons';
import { nextMove } from '../../src/sim/till/clerk';
import { createBody, routeTo, type Body, type Job, type World } from './body';
import type { Character } from './characters';
import { atDesk, type Desk } from './desk';
import { capacityOf, contentOf, moveFor, planShelves, slotsFor, type Plan } from './places';

/** Seconds each thing takes besides walking, looking and aiming: src/render/goods/pace.ts and the verbs of the game. */
const TAKES = { open: 0.35, take: 0.22, put: 0.13, store: 0.24, flatten: 0.66, sweep: 0.34, faceSlot: 0.12, putBack: 0.2, sign: 0.3, bed: 0.8, tap: 0.1 };
/** The sign in the door, seen from inside; the stairs door in the back room; the Curlew, the computer beside it. */
const SIGN = { at: { x: 6.5, y: 1.74, z: 0.2 }, from: { x: 6.5, z: -1.1 } };
const STAIRS = { at: { x: -0.25, y: 1.1, z: -8 }, from: { x: 0.6, z: -8 } };
const DESK: Point = { x: 1, z: -7.4 };
const KERB: Point = { x: 5, z: 3 };
/** More flat cartons than this are carried out as soon as there is time. */
const CARDS = 5;
/** Real seconds somebody with a plan spends each day on moving goods that stand in the wrong place. */
const TIDYING = 240;

export interface Keeper {
  readonly body: Body;
  readonly character: Character;
  /** What the slots are for, of those who have a plan. */
  plan: Plan;
  /** What they would buy next, in words, and what it costs. */
  goal: { what: string; cents: number } | null;
  /** Takes everything out of a piece of furniture, in trays, to other shelves or the back room. */
  empties(piece: number): Job<boolean>;
  /** From the morning to the next morning. */
  day(): Job;
}

export function createKeeper(world: World, character: Character, seed: number): Keeper {
  const body = createBody(world, character.pace, seed);
  const { act, dice } = body;
  const { state } = world;
  /** Cartons that nobody gets at, or that find no place: not tried again today. */
  const hopeless = new Set<number>();
  /** What has been given a better place because the day sheet asked for it. */
  const moved = new Set<ProductId>();

  const keeper: Keeper = { body, character, plan: new Map(), goal: null, empties, day };
  const desk: Desk = atDesk(keeper);

  const carried = () => carriedBy(world.state, undefined);
  const cards = () => (world.state.player.hands.left?.kind === 'cards' ? world.state.player.hands.left.count : 0);
  const phase = () => world.state.clock.phase;
  const isTrading = () => phase() === 'open' || phase() === 'closing';

  /* ---------------------------------------------------------------- cartons */

  const everyCarton = () => Object.values(world.state.shop.cartons);
  const lies = (carton: Carton) => carton.at.where !== 'hands' && carton.at.where !== 'truck' && !hopeless.has(carton.id);

  /** The carton itself, or the topmost of those that stand on it. */
  function topOf(carton: Carton): Carton {
    const above = onTopOf(world.state.shop, carton);
    return above ? topOf(above) : carton;
  }

  function* take(carton: Carton): Job<boolean> {
    const middle = middleOf(world.state.shop, carton);
    const { at } = carton;
    const rack = at.where === 'rack' ? world.state.shop.furniture[at.piece] : undefined;
    const front = rack && at.where === 'rack' ? frontOf(rack, at.level, at.index) : null;
    if (!middle || !(yield* body.reach(middle, front ? rotate({ x: 0, z: 1 }, front.rot) : undefined)) || !act({ type: 'carton.take', carton: carton.id }).ok) {
      hopeless.add(carton.id);
      return false;
    }
    yield* body.wait(TAKES.take, true);
    return true;
  }

  function* open(): Job {
    const carton = carried();
    if (!carton || carton.open) return;
    act({ type: 'carton.open' });
    yield* body.wait(TAKES.open, true);
  }

  /** Whatever is in the hands goes to the back room, into a rack if there is room, or on the floor. */
  function* putAway(): Job {
    const carton = carried();
    if (!carton) return;
    if (carton.count === 0 && carton.kind === 'carton') {
      if (cards() >= 8) {
        // No room under the arm: the box goes down, the cardboard out, and then the box is next.
        yield* putDown(carton);
        yield* dropCards();
        return;
      }
      yield* open();
      if (act({ type: 'carton.flatten' }).ok) yield* body.wait(TAKES.flatten, true);
      return;
    }
    const taken = cartonsInRacks(world.state.shop);
    for (const piece of Object.values(world.state.shop.furniture)) {
      for (const [level, { cartons = 0 }] of (furniture.get(piece.kind).levels ?? []).entries()) {
        for (let index = 0; index < cartons; index++) {
          const place = slotId(piece.id, level, index);
          if (taken.has(place)) continue;
          const front = frontOf(piece, level, index);
          if (!(yield* body.reach({ ...front, y: front.y + 0.15 }, rotate({ x: 0, z: 1 }, front.rot)))) break;
          if (act({ type: 'carton.store', place }).ok) {
            yield* body.wait(TAKES.store, true);
            return;
          }
        }
      }
    }
    yield* putDown(carton);
  }

  /** On the floor along the walls of a back room, if need be anywhere. */
  function* putDown(carton: Carton): Job {
    const spots = rooms.all.filter(({ id }) => world.state.shop.rooms[id]?.use === 'storage').flatMap(({ x, z }) =>
      [z[0] + 0.3, z[0] + 0.75, z[1] - 0.3].flatMap((row) => Array.from({ length: Math.floor((x[1] - x[0] - 0.6) / 0.5) + 1 }, (_, i) => ({ x: x[0] + 0.3 + i * 0.5, z: row, out: row > (z[0] + z[1]) / 2 ? -1 : 1 }))));
    // Not before the stairs and the desk, and rather on others of its size than all over the floor.
    const free = spots.filter(({ x, z }) => (x > 1.6 || z < -8.9) && !(x > 5.8 && z > -7.2)).flatMap((spot) => {
      const landing = landingOf(world.state, carton, { ...spot, heading: 0 });
      return typeof landing === 'string' || (landing.on !== null && world.state.shop.cartons[landing.on]?.product !== carton.product && carton.count > 0) ? [] : [{ ...spot, y: landing.y, on: landing.on }];
    });
    const { x, z } = world.state.player;
    for (const spot of free.toSorted((a, b) => Number(b.on !== null) - Number(a.on !== null) || exact.length(a.x - x, a.z - z) - exact.length(b.x - x, b.z - z)).slice(0, 4)) {
      if (!(yield* body.reach(spot, { x: 0, z: spot.out }))) continue;
      if (act({ type: 'carton.put', x: spot.x, z: spot.z, heading: 0 }).ok) {
        yield* body.wait(TAKES.put, true);
        // Not where it closes the last way out.
        if (routeTo(world, world.state.player, KERB) || !act({ type: 'carton.take', carton: carton.id }).ok) return;
        yield* body.wait(TAKES.take, true);
      }
    }
    // No room anywhere: in front of the feet, wherever that is.
    const here = world.state.player;
    for (let turn = 0; turn < 16; turn++) {
      const at = { x: here.x + exact.sin(turn * 0.785) * (turn < 8 ? 0.7 : 1.1), z: here.z + exact.cos(turn * 0.785) * (turn < 8 ? 0.7 : 1.1) };
      if (typeof landingOf(world.state, carton, { ...at, heading: 0 }) !== 'string' && act({ type: 'carton.put', ...at, heading: 0 }).ok) return;
    }
    yield* body.goTo(KERB);
  }

  /** Flat cartons from under the arm: into a cage, or out to the kerb. */
  function* dropCards(): Job {
    if (cards() === 0 || carried()) return;
    const cage = Object.values(world.state.shop.furniture).find(({ id, kind }) => (furniture.get(kind).cards ?? 0) >= (world.state.shop.cages[id] ?? 0) + cards());
    if (cage) yield* body.reach({ x: cage.x, y: 1, z: cage.z }, rotate({ x: 0, z: 1 }, cage.rot));
    else yield* body.goTo(KERB, 0.4);
    if (act(cage ? { type: 'cards.drop', piece: cage.id } : { type: 'cards.drop' }).ok) yield* body.wait(TAKES.put, true);
  }

  /* ---------------------------------------------------------------- shelves */

  const outOf = ({ outX, outZ }: Shelf): Point => ({ x: outX, z: outZ });

  /** Pours what is in the hands wherever it belongs. */
  function* pourOut(): Job {
    for (let i = 0; i < 12; i++) {
      const carton = carried();
      if (!carton || carton.count === 0) return;
      const [shelf] = slotsFor(world, character, carton.product, keeper.plan, dice);
      if (!shelf) return;
      if (!(yield* body.reach(shelf, outOf(shelf)))) return;
      const result = act({ type: 'slot.pour', slot: shelf.place.id });
      if (!result.ok) return;
      yield* body.stream((result as { count?: number }).count ?? 0);
    }
  }

  /** From a carton onto the shelves, and what is left into the back room. */
  function* stock(carton: Carton): Job {
    const from = topOf(carton);
    if (!(yield* take(from))) return;
    if (from === carton && carton.count > 0 && slotsFor(world, character, carton.product, keeper.plan, dice).length > 0) {
      yield* open();
      yield* pourOut();
    }
    yield* putAway();
    if (cards() >= CARDS && !isTrading()) yield* dropCards();
  }

  /** The most useful carton to fetch now: for the emptiest slots first. `least`: how empty they must be. */
  function nextCarton(least: number): Carton | null {
    const byProduct = new Map<ProductId, Carton>();
    for (const carton of everyCarton()) {
      // What stands under one that cannot be had cannot be had either.
      if (!lies(carton) || !lies(topOf(carton)) || carton.count === 0) continue;
      const known = byProduct.get(carton.product);
      // An open one first, then one that lies on the pavement.
      const rank = ({ open: isOpen, at }: Carton) => (isOpen ? 2 : 0) + (at.where === 'pavement' ? 1 : 0);
      if (!known || rank(carton) > rank(known)) byProduct.set(carton.product, carton);
    }
    let best: { carton: Carton; need: number } | null = null;
    for (const [product, carton] of byProduct) {
      const [shelf] = slotsFor(world, character, product, keeper.plan, dice);
      if (!shelf) continue;
      const slot = contentOf(world, shelf);
      const room = 1 - (slot?.count ?? 0) / Math.max(1, capacityOf(shelf, product));
      // As much as fits has to be worth the way.
      if (room < least || room * capacityOf(shelf, product) < Math.min(carton.count, 3)) continue;
      const isGone = shelvesOf(world).all.every((other) => { const at = contentOf(world, other); return at?.product !== product || at.count === 0; });
      const need = room + (isGone ? 2 : 0);
      if (!best || need > best.need) best = { carton, need };
    }
    return best?.carton ?? null;
  }

  function* faceUp(least: number): Job<boolean> {
    let did = false;
    const { x, z } = world.state.player;
    const untidy = shelvesOf(world).all.filter((shelf) => { const slot = contentOf(world, shelf); return slot !== null && slot.count > 0 && slot.pulled >= least; });
    for (const shelf of untidy.toSorted((a, b) => exact.length(a.x - x, a.z - z) - exact.length(b.x - x, b.z - z) || a.n - b.n)) {
      if (isTrading() && someoneWaits()) return did;
      if (carried() || !(yield* body.reach(shelf, outOf(shelf)))) continue;
      if (act({ type: 'slot.face', slot: shelf.place.id }).ok) did = true;
      yield* body.wait(TAKES.faceSlot, true);
    }
    return did;
  }

  function* empties(piece: number): Job<boolean> {
    for (const shelf of shelvesOf(world).all.filter(({ place }) => place.piece === piece)) {
      while ((contentOf(world, shelf)?.count ?? 0) > 0) {
        if (carried() || !(yield* body.reach(shelf, outOf(shelf))) || !act({ type: 'slot.sweep', slot: shelf.place.id }).ok) return false;
        yield* body.wait(TAKES.sweep, true);
        yield* putAway();
      }
    }
    return true;
  }

  /** Somebody with a plan takes what stands in the wrong place to where it belongs. */
  function* tidy(): Job {
    const { shop } = world.state;
    const range = [...new Set([...shelvesOf(world).all.flatMap((shelf) => { const slot = contentOf(world, shelf); return slot && slot.count > 0 && slot.product ? [slot.product] : []; }), ...Object.values(shop.cartons).filter(({ count }) => count > 0).map(({ product }) => product)])].toSorted();
    keeper.plan = planShelves(world, range, desk.perDay());
    const start = body.spent;
    for (const shelf of shelvesOf(world).all) {
      if (body.spent - start > TIDYING) break;
      const slot = contentOf(world, shelf);
      if (!slot?.product || slot.count === 0 || keeper.plan.get(shelf.place.id) === slot.product || carried()) continue;
      if (!keeper.plan.has(shelf.place.id) && slotsFor(world, character, slot.product, keeper.plan, dice).length === 0) continue;
      if (!(yield* body.reach(shelf, outOf(shelf)))) continue;
      if (!act({ type: 'slot.sweep', slot: shelf.place.id }).ok) continue;
      yield* body.wait(TAKES.sweep, true);
      yield* pourOut();
      yield* putAway();
    }
  }

  /** Takes what most people went without to where they would have found it, as the first line of the day sheet asks for. */
  function* followSheet(): Job {
    const move = moveFor(world, mainMisses(world), moved);
    const product = move && contentOf(world, move.from)?.product;
    if (!move || !product || carried()) return;
    const { from, to } = move;
    if (!(yield* body.reach(from, outOf(from))) || !act({ type: 'slot.sweep', slot: from.place.id }).ok) return;
    yield* body.wait(TAKES.sweep, true);
    if (yield* body.reach(to, outOf(to))) {
      const isEmpty = (contentOf(world, to)?.count ?? 0) === 0;
      if (act(isEmpty ? { type: 'slot.pour', slot: to.place.id } : { type: 'slot.exchange', slot: to.place.id }).ok) yield* body.wait(TAKES.sweep, true);
      moved.add(product);
    }
    // What stood there, or what found no place, goes to where the first thing was.
    if (carried() && (yield* body.reach(from, outOf(from))) && act({ type: 'slot.pour', slot: from.place.id }).ok) yield* body.wait(TAKES.sweep, true);
    // Or the next carton of it would be poured where nobody has found it.
    if (contentOf(world, from)?.count === 0) act({ type: 'slot.reserve', slot: from.place.id, product: null });
    yield* putAway();
  }

  /* ---------------------------------------------------------------- the till */

  const tills = (): TillState[] => Object.values(world.state.tills);
  const isCalling = (till: TillState) => servedAt(till) !== null;
  /** At the counter, or in line for it. */
  function someoneWaits(): boolean {
    return tills().some(isCalling) || Object.values(world.state.shoppers).some(({ doing }) => doing === 'queues' || doing === 'pays');
  }

  /** Behind the counter one looks at who stands before it, with the belt below in sight. */
  function faceCustomer(piece: Piece): void {
    body.lookAt({ ...standAt(piece, 'customer'), y: 1.25 });
  }

  function* serve(): Job {
    const till = tills().find(isCalling) ?? tills()[0];
    const piece = till && world.state.shop.furniture[till.id];
    if (!till || !piece) return void (yield* body.wait(1));
    if (carried()) yield* putAway();
    if (till.operator !== 0) {
      if (!(yield* body.goTo(standAt(piece, 'operator'), 0.25))) return void (yield* body.wait(1));
      if (!act({ type: 'till.enter', till: till.id }).ok) return void (yield* body.wait(0.5));
      yield* body.wait(character.pace.aim);
    }
    faceCustomer(piece);
    let idle = 0;
    while (idle < 1.2 && isTrading()) {
      const move = nextMove(world.state, till);
      if (move) {
        idle = 0;
        // Nobody tears a slip by hand: the page does it as soon as it is signed (src/game/till/serving.ts).
        if (move.type !== 'till.tearSlip') yield* body.wait('unit' in move ? character.pace.perUnit : character.pace.perPiece);
        // Meanwhile the customer may have gone.
        const now = nextMove(world.state, till);
        if (now && !act(now).ok) yield* body.wait(0.1, true);
      } else {
        const before = till.visits.length;
        yield* body.wait(0.1, true);
        idle = someoneWaits() ? 0 : idle + 0.1;
        if (till.visits.length === 0 && isAskedToMove()) return;
        if (till.visits.length < before && chance(dice, character.wanders)) {
          act({ type: 'till.leave' });
          yield* body.goTo(DESK, 0.6);
          yield* body.wait(character.away);
          return;
        }
      }
      if (till.operator !== 0) return;
    }
  }

  /** Somebody next to them has just said excuse me, and still does not get past. */
  function isAskedToMove(): boolean {
    const { player, bodies, walking, tick } = world.state;
    return Object.entries(walking.walks).some(([id, walk]) => {
      const one = bodies[Number(id)];
      return one !== undefined && tick - walk.trouble.excused < 30 && one.speed < 0.1 && exact.length(one.x - player.x, one.z - player.z) < one.radius + 0.7;
    });
  }

  /** Behind the counter there is no room for two. Out of there, and back when they have passed. */
  function* makeWay(): Job {
    leaveTill();
    yield* body.goTo(DESK, 0.6);
  }

  function leaveTill(): void {
    if (tills().some(({ operator }) => operator === 0)) act({ type: 'till.leave' });
  }

  /** Goods that nobody wanted in the end go back to their shelves. */
  function* putBack(): Job {
    const till = tills().find(({ returns }) => returns.length > 0);
    const piece = till && world.state.shop.furniture[till.id];
    if (!till || !piece || carried()) return;
    yield* dropCards();
    yield* body.goTo(standAt(piece, 'operator'), 0.4);
    if (!act({ type: 'till.collect', till: till.id }).ok) return;
    yield* body.wait(TAKES.take, true);
    for (let i = 0; i < 40; i++) {
      const { left } = world.state.player.hands;
      const goods = left?.kind === 'basket' ? left.goods : [];
      const unit = goods.at(-1);
      if (!unit) return;
      const shelf = shelvesOf(world).all.find((candidate) => { const slot = contentOf(world, candidate); return slot?.product === unit.product && slot.count < capacityOf(candidate, unit.product); });
      if (!shelf || !(yield* body.reach(shelf, outOf(shelf))) || !act({ type: 'slot.putBack', slot: shelf.place.id }).ok) break;
      yield* body.wait(TAKES.putBack, true);
    }
    // What belongs nowhere any more is given up.
    if (world.state.player.hands.left?.kind === 'basket') act({ type: 'goods.discard', what: 'all' });
  }

  /** Goes from tag to tag and makes things five cents dearer than people think is fair, or gives them back their price. */
  function* writeTags(): Job {
    const full = shelvesOf(world).all.filter((shelf) => (contentOf(world, shelf)?.count ?? 0) > 0);
    for (const shelf of full.slice(0, character.writes ?? 0)) {
      const product = contentOf(world, shelf)?.product;
      if (!product || !(yield* body.reach(shelf, outOf(shelf)))) continue;
      const now = priceOf(world.state, product);
      const usual = roundTo5(fairPriceOf(world.state, product));
      act({ type: 'price.set', product, price: now > usual ? usual : now + 5, slot: shelf.place.id });
      yield* body.wait(TAKES.tap, true);
    }
  }

  /* ---------------------------------------------------------------- the day */

  /** Fills shelves until nothing is left that would fit. Nobody waits at such an hour. */
  function* fillShelves(least: number, leaves = 0): Job {
    for (let i = 0; i < 90; i++) {
      const carton = nextCarton(least);
      if (!carton || everyCarton().filter(({ count }) => count > 0).length <= leaves) break;
      yield* stock(carton);
    }
  }

  /** What still stands on the pavement goes into the back room, unopened. */
  function* bringIn(): Job {
    for (let i = 0; i < 90; i++) {
      const carton = everyCarton().find((candidate) => candidate.at.where === 'pavement' && lies(candidate));
      if (!carton) return;
      if (yield* take(topOf(carton))) yield* putAway();
    }
  }

  function* clearBoxes(): Job {
    for (let i = 0; i < 20; i++) {
      const empty = everyCarton().find((carton) => carton.count === 0 && lies(carton) && topOf(carton) === carton);
      if (!empty) break;
      if (cards() >= 8) yield* dropCards();
      if (yield* take(empty)) yield* putAway();
    }
    yield* dropCards();
  }

  function* trade(): Job {
    while (isTrading()) {
      if (isAskedToMove()) yield* makeWay();
      if (someoneWaits()) {
        yield* serve();
        continue;
      }
      const carton = nextCarton(1 - character.refillsAt);
      if (carton) {
        leaveTill();
        yield* stock(carton);
      } else if (tills().some(({ returns }) => returns.length > 2)) {
        leaveTill();
        yield* putBack();
      } else if (character.facesUp === 'always' && shelvesOf(world).all.some((shelf) => (contentOf(world, shelf)?.pulled ?? 0) >= 3 && (contentOf(world, shelf)?.count ?? 0) > 0)) {
        leaveTill();
        yield* faceUp(3);
      } else {
        const [till] = tills();
        const piece = till && world.state.shop.furniture[till.id];
        if (till && piece && till.operator !== 0 && !(yield* body.goTo(standAt(piece, 'operator'), 0.25))) yield* body.wait(1);
        if (till && piece && till.operator !== 0 && act({ type: 'till.enter', till: till.id }).ok) faceCustomer(piece);
        yield* body.wait(0.5);
      }
    }
    leaveTill();
  }

  function* day(): Job {
    hopeless.clear();
    const { day: today } = state.clock;
    if (phase() === 'morning') {
      if (character.places === 'plan') yield* tidy();
      if (character.readsSheet) yield* followSheet();
      yield* fillShelves(0.05, character.leaves);
      if (character.places !== 'anywhere' || chance(dice, 0.5)) yield* bringIn();
      if (character.places !== 'anywhere') yield* clearBoxes();
      if (character.facesUp !== 'never') yield* faceUp(1);
      yield* writeTags();
      yield* body.goTo(SIGN.from);
      yield* body.reach(SIGN.at);
      act({ type: 'shop.open' });
      yield* body.wait(TAKES.sign, true);
    }
    if (isTrading()) yield* trade();
    if (phase() === 'evening' && state.clock.day === today) {
      if (carried()) yield* putAway();
      yield* putBack();
      if (character.places !== 'anywhere') {
        yield* fillShelves(0.3);
        yield* clearBoxes();
      }
      yield* body.goTo(DESK, 0.3);
      yield* desk.evening();
      yield* body.goTo(STAIRS.from);
      yield* body.reach(STAIRS.at);
      yield* body.wait(TAKES.bed, true);
      act({ type: 'day.end' });
    }
  }

  return keeper;
}
