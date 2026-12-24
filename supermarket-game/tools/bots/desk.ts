/** The evening at the Curlew: lines, orders, prices, shelves, lamps and rooms; and what they are saving for. */
import { lightWords } from '../../src/data/attention';
import { economy } from '../../src/data/economy';
import { departments, furniture, lines, products, rooms, walls } from '../../src/data/index';
import { openingArea } from '../../src/data/plot';
import type { FurnitureKind, ProductId, RoomId } from '../../src/data/types';
import { weekdayOf } from '../../src/shared/calendar';
import * as exact from '../../src/shared/exact';
import { CELL, footprint, overlaps, rotate, snap, type Placed, type Rect, type Turn } from '../../src/shared/grid';
import { chance, int, pick, shuffle } from '../../src/shared/rng';
import { lightAt } from '../../src/sim/look/light';
import { darkestCorner } from '../../src/sim/look/report';
import { shelvesOf } from '../../src/sim/look/shelves';
import { dailyPower, weeklyRent } from '../../src/sim/state/money';
import { cartonCostOf, previewOrder } from '../../src/sim/state/orders';
import { statsOf, stockFigures, type StockFigures } from '../../src/sim/state/stats';
import { hangs, whyNotHere } from '../../src/sim/systems/placing';
import { priceOfFurniture, whyNotThisRoom } from '../../src/sim/systems/shop';
import { routeTo, type Job } from './body';
import type { Keeper } from './keeper';
import { CROWDED, FLAT } from './offers';
import { contentOf } from './places';

export interface Desk {
  evening(): Job;
  /** Units a day of everything that sells, as the sheets of the last week say. */
  perDay(): Record<ProductId, number>;
}

/** Something worth having, and what it costs. */
export interface Wish {
  what: string;
  cents: number;
  buy(): Job<boolean>;
}

/** Slots for each product from which on another shelf is of no more use. */
const SLOTS_EACH = 2.2;
/** Metres of floor before a shelf that stay free, so that two prams can pass. */
const AISLE = 1.5;
/** Inside, in front of the door to the street. */
const DOOR = { x: 6.5, z: -1.1 };

export function atDesk(keeper: Keeper): Desk {
  const { body, character } = keeper;
  const { world, dice, act, pace } = body;
  /** Lines on offer, and the evening on which they were seen first. */
  const seen = new Map<string, number>();

  const cash = () => world.state.money.cash;
  const today = () => world.state.clock.day;

  /** What has to stay in the till for rent and power until Sunday. */
  function reserve(): number {
    const daysLeft = (7 - (today() % 7)) % 7;
    return character.keepsBack * (weeklyRent(world.state) + dailyPower(world.state) * (daysLeft + 1));
  }

  function rateOf({ soldInWeek, soldToday, soldYesterday }: StockFigures): number {
    const days = Math.min(8, today());
    return Math.max((soldInWeek + soldToday) / days, 0.5 * (soldToday + soldYesterday));
  }

  function perDay(): Record<ProductId, number> {
    return Object.fromEntries(Object.entries(stockFigures(world.state)).flatMap(([product, figures]) => (rateOf(figures) > 0 ? [[product, rateOf(figures)]] : [])));
  }

  const ours = () => products.all.filter(({ line, storage }) => storage === 'shelf' && world.state.orders.open.includes(line));

  /* ---------------------------------------------------------------- lines and orders */

  function* takeLines(): Job {
    for (const id of world.state.orders.offered.slice()) {
      if (!seen.has(id)) seen.set(id, today());
      const { fee } = lines.get(id);
      const isTime = today() - (seen.get(id) ?? today()) >= character.hesitates;
      // The first cartons have to be paid as well.
      if (!isTime || cash() - reserve() < fee + 1500) continue;
      yield* body.wait(pace.read);
      act({ type: 'line.open', line: id });
    }
  }

  function* order(): Job {
    if (chance(dice, character.forgets)) return;
    const figures = stockFigures(world.state);
    const budget = () => cash() - reserve() - previewOrder(world.state).cost - previewOrder(world.state).fee;
    const write = function* write(product: ProductId, cartons: number): Job {
      let some = Math.min(cartons, Math.floor(budget() / cartonCostOf(world.state, product)));
      some = Math.min(some, economy.orders.mostCartons - previewOrder(world.state).cartons);
      if (some <= 0) return;
      yield* body.wait(pace.read * 0.6);
      act({ type: 'order.write', product, cartons: some });
    };

    if (character.places === 'anywhere') {
      // By feeling: what they remember is gone, and something from the list that looks nice.
      const list = shuffle(dice, ours());
      for (const { id } of list) {
        const { onShelves = 0, inCartons = 0 } = figures[id] ?? {};
        if (onShelves + inCartons < 4 && chance(dice, 0.7)) yield* write(id, 1);
      }
      for (const { id } of list.slice(0, int(dice, 1, 4))) yield* write(id, 1);
    } else {
      let free = shelvesOf(world).all.filter((shelf) => (contentOf(world, shelf)?.count ?? 0) === 0).length;
      const rows = ours().map(({ id, carton }) => {
        const row = figures[id] as StockFigures;
        const have = row.onShelves + row.inCartons + row.inHands + row.ordered;
        const rate = rateOf(row) * (row.onShelves === 0 && row.soldToday > 0 ? 1.4 : 1);
        const isNew = have === 0 && (world.state.stats.ever[id]?.arrived ?? 0) === 0;
        // A day passes before the van is here. At least a handful, or the shelf looks sold out.
        const target = Math.max(rate * (character.covers + 1), isNew ? character.tries * carton : 5);
        return { id, have, isNew, rate, cartons: have < target ? Math.ceil((target - have) / carton) : 0, days: have / Math.max(0.3, rate) };
      });
      for (const { id, cartons, isNew, have } of rows.filter((row) => row.cartons > 0).toSorted((a, b) => a.days - b.days || (a.id < b.id ? -1 : 1))) {
        // Something new needs a place.
        if (isNew && free <= 0) continue;
        if (have === 0) free--;
        yield* write(id, cartons);
      }
      // A van for next to nothing costs a fee: what sells anyway comes along.
      for (const { id } of rows.toSorted((a, b) => a.days - b.days)) {
        if (previewOrder(world.state).fee === 0 || budget() < economy.orders.minimumCents) break;
        if (!(id in world.state.orders.form) && (figures[id]?.soldInWeek ?? 0) > 0) yield* write(id, 1);
      }
    }
    if (Object.keys(world.state.orders.form).length === 0) return;
    yield* body.wait(pace.aim);
    act({ type: 'order.send' });
  }

  /* ---------------------------------------------------------------- the shop itself */

  /** Where a piece can stand, the best place first. A player sees the same from the ghost in build mode. */
  function placesFor(kind: FurnitureKind, isRight: (at: Placed, room: RoomId) => number): Placed[] {
    const spec = furniture.get(kind);
    const found: { at: Placed; worth: number }[] = [];
    for (const { id, x, z } of rooms.all) {
      if (!world.state.shop.rooms[id]) continue;
      for (const rot of (spec.stands === 'ceiling' ? [0] : [0, 1, 2, 3]) as Turn[]) {
        for (let px = x[0]; px <= x[1]; px += CELL) {
          for (let pz = z[0]; pz <= z[1]; pz += CELL) {
            const at = snap(spec, { x: px, z: pz, rot });
            const worth = isRight(at, id);
            if (worth > 0) found.push({ at, worth });
          }
        }
      }
    }
    const best: Placed[] = [];
    for (const { at } of found.toSorted((a, b) => b.worth - a.worth || a.at.x - b.at.x || a.at.z - b.at.z)) {
      if (whyNotHere(world.state, world.derived, { kind, ...at }) !== null) continue;
      best.push(at);
      break;
    }
    return best;
  }

  const standing = () => Object.values(world.state.shop.furniture).filter((piece) => !hangs(piece));
  /** The floor in front of a side stays free, and what stands there already keeps its own. */
  function keepsAisles(kind: FurnitureKind, at: Placed): boolean {
    const own = footprint(furniture.get(kind), at);
    const before = (area: Rect, rot: Turn, side: Turn): Rect => {
      const out = rotate({ x: 0, z: 1 }, ((rot + side) % 4) as Turn);
      const grow = (span: [number, number], way: number): [number, number] => (way > 0.5 ? [span[1], span[1] + AISLE] : way < -0.5 ? [span[0] - AISLE, span[0]] : span);
      return { x: grow(area.x, out.x), z: grow(area.z, out.z) };
    };
    const sidesOf = (of: FurnitureKind) => [...new Set((furniture.get(of).levels ?? []).map(({ side }) => side))];
    return standing().every((piece) => {
      const area = footprint(furniture.get(piece.kind), piece);
      const mine = sidesOf(kind).some((side) => overlaps(before(own, at.rot, side), area));
      const theirs = sidesOf(piece.kind).some((side) => overlaps(before(area, piece.rot, side), own));
      const counter = furniture.get(piece.kind).till !== undefined && overlaps({ x: [area.x[0] - 1, area.x[1] + 1], z: [area.z[0] - 1.5, area.z[1] + 1.5] }, own);
      return !mine && !theirs && !counter;
    });
  }

  /** Close to others of its kind, back to the wall; aisles in line. */
  function shelfPlace(kind: FurnitureKind, not?: Rect): Placed | null {
    const isCareless = character.places === 'anywhere';
    const [place] = placesFor(kind, (at, room) => {
      if (world.state.shop.rooms[room]?.use !== 'sales') return 0;
      if (not && overlaps(footprint(furniture.get(kind), at), not)) return 0;
      if (isCareless) return 1 + pickAny();
      if (!keepsAisles(kind, at)) return 0;
      const near = standing().filter((piece) => piece.kind === kind && piece.rot % 2 === at.rot % 2);
      const inLine = near.some((piece) => (at.rot % 2 === 1 ? piece.x === at.x && Math.abs(piece.z - at.z) <= 1 : piece.z === at.z && Math.abs(piece.x - at.x) <= 1));
      return 1 + (inLine ? 1 : 0);
    });
    return place ?? null;
  }
  const pickAny = () => int(dice, 0, 1000) / 1000;

  function* buyAt(kind: FurnitureKind, at: Placed | null | undefined): Job<boolean> {
    yield* body.wait(pace.aim);
    return at ? act({ type: 'furniture.buy', kind, x: at.x, z: at.z, rot: at.rot }).ok : false;
  }

  const centsOf = (kind: FurnitureKind) => priceOfFurniture(kind) ?? Infinity;

  /**
   * The wall comes down, and what leans on it has to go first: with everything on it to another place. The game only says
   * that something is in the way, not what.
   */
  function* takeOver(room: RoomId): Job<boolean> {
    const buy = () => act({ type: 'room.buy', room });
    const first = buy();
    if (first.ok || first.reason !== 'furniture_in_the_way') return first.ok;
    const { rooms: owned } = world.state.shop;
    for (const wall of walls.all) {
      for (const opening of wall.openings) {
        if (opening.kind !== 'passage' || !opening.joins.includes(room) || !opening.joins.some((side) => side in owned)) continue;
        const hole = openingArea(wall, opening);
        const near: Rect = { x: [hole.x[0] - 0.3, hole.x[1] + 0.3], z: [hole.z[0] - 0.3, hole.z[1] + 0.3] };
        for (const { id, kind } of standing().filter((piece) => overlaps(footprint(furniture.get(piece.kind), piece), near))) {
          const at = shelfPlace(kind, near);
          if (at) act({ type: 'furniture.move', piece: id, x: at.x, z: at.z, rot: at.rot });
          // No other wall is free: it is sold, and there will be room for another one next door.
          else if (yield* keeper.empties(id)) act({ type: 'furniture.sell', piece: id });
        }
      }
    }
    return buy().ok;
  }

  /** Is not to be had at the moment, only wished for. */
  function* never(): Job<boolean> {
    yield* [];
    return false;
  }

  /** What would help now, the most useful first. */
  function* wishes(): Generator<Wish> {
    const { state } = world;
    for (const id of state.orders.offered) yield { what: `line ${lines.get(id).name}`, cents: lines.get(id).fee + 1500, buy: () => never() };

    const slots = shelvesOf(world).all.filter(({ kind }) => furniture.get(kind).storage === 'shelf').length;
    const needed = ours().length * (character.places === 'groups' ? 1.6 : SLOTS_EACH);
    let isFull = false;
    if (slots < needed) {
      const kind = (['wall_shelf', 'low_aisle_shelf'] as const).find((candidate) => shelfPlace(candidate) !== null);
      if (kind) yield { what: furniture.get(kind).name, cents: centsOf(kind), buy: () => buyAt(kind, shelfPlace(kind)) };
      else isFull = true;
    }

    const lying = Object.values(state.shop.cartons).filter(({ at }) => at.where === 'floor').length;
    if (lying > 6) {
      const inBack = () => placesFor('storage_rack', (at, room) => (state.shop.rooms[room]?.use === 'storage' && exact.length(at.x - 1, at.z + 7.4) > 1.4 ? 1 : 0))[0];
      if (inBack()) yield { what: 'Storage rack', cents: centsOf('storage_rack'), buy: () => buyAt('storage_rack', inBack()) };
    }

    const flat = Object.values(state.orders.last).reduce((sum, cartons) => sum + cartons, 0);
    if (character.places !== 'anywhere' && flat >= FLAT && !Object.values(state.shop.furniture).some(({ kind }) => furniture.get(kind).cards)) {
      const inBack = () => placesFor('cardboard_cage', (at, room) => (state.shop.rooms[room]?.use === 'storage' && exact.length(at.x - 1, at.z + 7.4) > 1.4 && at.x < 5 ? 1 : 0))[0];
      if (inBack()) yield { what: 'Cardboard cage', cents: centsOf('cardboard_cage'), buy: () => buyAt('cardboard_cage', inBack()) };
    }

    const corner = character.places === 'anywhere' ? null : darkestCorner(world);
    if (corner && corner.light < (character.places === 'plan' ? 0.5 : lightWords.dark)) {
      const above = () => placesFor('pendant_lamp', (at) => { const far = exact.length(at.x - corner.x, at.z - corner.z); return far < 1.3 ? 2 - far : 0; })[0];
      if (above() && lightAt(world, corner) < 0.7) yield { what: 'Pendant lamp', cents: centsOf('pendant_lamp'), buy: () => buyAt('pendant_lamp', above()) };
    }

    const visitors = statsOf(state, today())?.visitors ?? 0;
    const next = rooms.all.filter(({ id, use }) => use === 'sales' && whyNotThisRoom(state, id) === null).toSorted((a, b) => (economy.roomCents[a.id] ?? 0) - (economy.roomCents[b.id] ?? 0))[0];
    // A room without a use is only wished for, not bought.
    if (next) yield { what: next.name, cents: economy.roomCents[next.id] ?? Infinity, buy: () => (isFull || visitors >= CROWDED ? takeOver(next.id) : never()) };
  }

  function* build(): Job {
    const free = () => character.dares * (cash() - reserve());
    if (chance(dice, character.whims)) {
      const nice = furniture.all.filter(({ stands, id }) => stands !== 'wall' && centsOf(id) < free()).map(({ id }) => id);
      const kind = nice.length > 0 ? pick(dice, nice) : null;
      const [at] = kind ? placesFor(kind, () => pickAny() + 0.01) : [];
      if (kind && at && (yield* buyAt(kind, at))) {
        // Whoever has blocked their own way to the door with it notices that, and gives it back.
        const piece = Object.keys(world.state.shop.furniture).at(-1);
        if (!routeTo(world, world.state.player, DOOR)) act({ type: 'furniture.sell', piece: Number(piece) });
      }
    }
    keeper.goal = null;
    // One thing after the other: what was bought changes what is wished for.
    for (let i = 0; i < 4; i++) {
      let didBuy = false;
      for (const wish of wishes()) {
        yield* body.wait(pace.read);
        if (wish.cents <= free() && (yield* wish.buy())) {
          didBuy = true;
          yield* body.wait(pace.read * 2);
          break;
        }
        keeper.goal ??= { what: wish.what, cents: wish.cents };
      }
      if (!didBuy) break;
      keeper.goal = null;
    }
  }

  return {
    perDay,
    *evening() {
      yield* body.wait(pace.read * 3);
      if (character.markup !== 0) {
        for (const { id } of departments.all) {
          if (world.state.prices.rules[id]?.percent !== character.markup) act({ type: 'price.rule', department: id, rule: { percent: character.markup, rounding: 5 } });
        }
      }
      yield* takeLines();
      // Bills first on the days before Sunday, then goods, then dreams.
      yield* order();
      if (weekdayOf(today()) !== 'sat' || character.keepsBack < 1) yield* build();
      else {
        const [first] = wishes();
        keeper.goal = first ? { what: first.what, cents: first.cents } : null;
      }
    },
  };
}
