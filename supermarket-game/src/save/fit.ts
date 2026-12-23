/**
 * Makes an old shop fit the content of this build. Between two builds a product may go, a board may become lower or a
 * carton smaller; the shop has to stand all the same. What no longer fits goes back to the supplier, who pays what it
 * costs today, so that goods and money still add up. A shop that fits is not touched.
 *
 * A feature that keeps ids of products or furniture in a branch of its own adds a function to `parts`.
 */
import { slotPacking } from '../data/fitting';
import { departments, finishes, floors, fronts, furniture, groups, lines, products, rooms } from '../data/index';
import { kinds } from '../data/kinds';
import type { FurnitureKind, Ink, ProductId } from '../data/types';
import { boxesOverlap } from '../shared/boxes';
import { sorted } from '../shared/coins';
import { takeOut, type Stock, type Unit } from '../sim/state/goods';
import type { BookLine } from '../sim/state/money';
import type { Held } from '../sim/state/people';
import { findRackPlace, insideOf, roomIn, slotId, type Carton, type Piece, type Slot } from '../sim/state/shop';
import { landingOf } from '../sim/systems/cartons';
import { sizeOnBelt, tillSpecOf, type TillState, type Visit } from '../sim/state/tills';
import { boxOfCarton, isLying } from '../sim/systems/placing';
import { createTill } from '../sim/systems/tills';
import type { WorldState } from '../sim/types';
import { retired as retiredContent, type Retired } from './retired';

/** What the player should know about. */
export interface Returned {
  /** Units, pieces and cartons that went back. */
  units: number;
  pieces: number;
  /** What we got for them. */
  cents: number;
}

interface Fitting {
  state: WorldState;
  back: Returned;
  /** Takes note that these units have left the shop. */
  giveBack(product: ProductId, units: number): void;
}

type Part = (fitting: Fitting) => void;

/** In this order: prices are asked for until the end. */
const parts: Part[] = [fitRooms, fitFurniture, fitCartons, fitHands, fitTills, fitShoppers, fitOrders, fitBooks, fitChanges, fitPrices];

/** Changes the state in place. null if nothing had to go. */
export function fit(state: WorldState, retired: Retired = retiredContent): Returned | null {
  replaceRetired(state, retired);
  const back: Returned = { units: 0, pieces: 0, cents: 0 };
  const giveBack = (product: ProductId, units: number) => {
    if (units <= 0) return;
    back.units += units;
    back.cents += units * (state.prices.market[product]?.cost ?? 0);
    // As if they had never come.
    const ever = (state.stats.ever[product] ??= { arrived: 0, sold: 0, lost: 0 });
    ever.arrived -= units;
  };
  for (const part of parts) part({ state, back, giveBack });
  if (back.cents > 0) {
    const { money } = state;
    const line: BookLine = { category: 'resale', about: null, count: Math.max(1, back.units), cents: back.cents, worth: 0 };
    money.book.lines.push(line);
    money.cash += back.cents;
  }
  return back.units + back.pieces > 0 || back.cents > 0 ? back : null;
}

/* ------------------------------------------------------------------ other names */

/** Puts the successor wherever the old id stands, as a value or as a key, in branches this file knows nothing about, too. */
function replaceRetired(state: WorldState, { products: goods, furniture: pieces, others }: Retired): void {
  const next = new Map<string, string>();
  for (const [id, successor] of Object.entries({ ...goods, ...pieces, ...others })) if (successor !== null) next.set(id, successor);
  if (next.size === 0) return;
  const today = (id: string) => {
    let name = id;
    for (let step = next.get(name); step !== undefined; step = next.get(name)) name = step;
    return name;
  };

  /** `adds`: two rows that become one are counts and are added up. Elsewhere the row of the successor stays. */
  const walk = (value: unknown, adds: boolean): void => {
    if (typeof value !== 'object' || value === null) return;
    const holder = value as Record<string, unknown>;
    for (const key of Object.keys(holder)) {
      const child = holder[key];
      if (typeof child === 'string') holder[key] = today(child);
      else walk(child, adds);
      const name = today(key);
      if (name === key) continue;
      if (!(name in holder)) holder[name] = holder[key];
      else if (adds) holder[name] = sum(holder[name], holder[key]);
      delete holder[key];
    }
  };
  for (const [branch, value] of Object.entries(state)) walk(value, branch === 'stats' || branch === 'orders');
}

function sum(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return a + b;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return a;
  return Object.fromEntries(Object.entries(a).map(([key, value]) => [key, sum(value, (b as Record<string, unknown>)[key])]));
}

/* ------------------------------------------------------------------ the shop */

function fitRooms({ state: { shop } }: Fitting): void {
  for (const [id, room] of Object.entries(shop.rooms)) {
    if (!rooms.has(id)) delete (shop.rooms as Record<string, unknown>)[id];
    if (room.floor !== null && !floors.has(room.floor)) room.floor = floors.all[0]?.id ?? null;
    if (room.wall !== null && !finishes.has(room.wall)) room.wall = finishes.all[0]?.id ?? null;
  }
  if (!fronts.has(shop.front)) shop.front = fronts.all[0]?.id ?? shop.front;
}

function fitFurniture(fitting: Fitting): void {
  const { state: { shop, clock }, back, giveBack } = fitting;
  const empty = (slot: Slot) => {
    if (slot.product) giveBack(slot.product, slot.count);
    Object.assign(slot, { product: null, count: 0, pulled: 0, batches: [] } satisfies Slot);
  };

  for (const piece of Object.values(shop.furniture)) {
    const isKnown = furniture.has(piece.kind);
    const { colours = [], levels = [], storage, cards = 0 } = isKnown ? furniture.get(piece.kind) : {};
    if (!isKnown) {
      for (const slot of piece.slots.flat()) empty(slot);
      delete shop.furniture[piece.id];
      back.pieces++;
    }
    if (piece.colours.length !== colours.length || piece.colours.some((ink, i) => !colours[i]?.inks.includes(ink))) {
      piece.colours = colours.map(({ inks }) => inks[0] as Ink);
    }
    const cage = shop.cages[piece.id];
    if (cage !== undefined && cage > cards) {
      if (cards > 0) shop.cages[piece.id] = cards;
      else delete shop.cages[piece.id];
    }
    fitSlots(piece, levels.map(({ slots = 0 }) => slots), empty);
    piece.slots.forEach((level, l) => {
      for (const slot of level) fitSlot(piece.kind, l, slot, storage, clock.day, empty, giveBack);
    });
  }
}

/** As many levels and slots as the piece has today. */
function fitSlots(piece: Piece, wanted: number[], empty: (slot: Slot) => void): void {
  if (piece.slots.length === wanted.length && piece.slots.every((level, l) => level.length === wanted[l])) return;
  const free = (): Slot => ({ product: null, count: 0, pulled: 0, batches: [] });
  const before = piece.slots;
  piece.slots = wanted.map((slots, l) => Array.from({ length: slots }, (_, i) => before[l]?.[i] ?? free()));
  const kept = new Set(piece.slots.flat());
  for (const slot of before.flat()) if (!kept.has(slot)) empty(slot);
}

function fitSlot(
  kind: FurnitureKind, level: number, slot: Slot, storage: string | undefined, day: number,
  empty: (slot: Slot) => void, giveBack: Fitting['giveBack'],
): void {
  const { product } = slot;
  if (product === null) return;
  if (!products.has(product) || products.get(product).storage !== storage) return empty(slot);
  const { capacity } = slotPacking(kind, level, product);
  slot.pulled = Math.max(0, Math.min(slot.pulled, capacity - slot.count));
  keepOnly(slot, product, capacity, giveBack);
  fitDates(slot, product, day);
}

function keepOnly(stock: Stock, product: ProductId, most: number, giveBack: Fitting['giveBack']): void {
  const over = stock.count - most;
  if (over <= 0) return;
  // Not yet known to go off, or no longer: then the batches say nothing.
  if (stock.batches.reduce((units, { count }) => units + count, 0) !== stock.count) stock.batches = [];
  takeOut(stock, over, 'newest');
  giveBack(product, over);
}

/** Goods that did not go off and do now are as fresh as on the day they came. */
function fitDates(stock: Stock, product: ProductId, day: number): void {
  const { keeps } = products.get(product);
  const dated = stock.batches.reduce((units, { count }) => units + count, 0);
  if (dated === (keeps === null ? 0 : stock.count)) return;
  stock.batches = keeps === null || stock.count === 0 ? [] : [{ count: stock.count, best: day + keeps, sticker: null }];
}

function fitCartons({ state, giveBack }: Fitting): void {
  const { shop, clock } = state;
  const taken = new Set<string>();
  const homeless: Carton[] = [];
  for (const carton of Object.values(shop.cartons)) {
    const { product, at } = carton;
    if (!products.has(product)) {
      giveBack(product, carton.count);
      delete shop.cartons[carton.id];
      continue;
    }
    keepOnly(carton, product, roomIn(carton), giveBack);
    fitDates(carton, product, clock.day);
    if (at.where !== 'rack') continue;
    const place = slotId(at.piece, at.level, at.index);
    if (!findRackPlace(shop, place) || taken.has(place)) homeless.push(carton);
    taken.add(place);
  }
  settle(Object.values(shop.cartons));
  for (const carton of homeless) {
    const at = findSpot(state, carton);
    if (at) carton.at = at;
    else {
      giveBack(carton.product, carton.count);
      delete shop.cartons[carton.id];
    }
  }
}

/** Lets cartons down, or lifts them, if the ones below are gone or have another size. */
function settle(cartons: Carton[]): void {
  const lying = cartons.filter(isLying).toSorted((a, b) => a.at.y - b.at.y);
  for (const [i, carton] of lying.entries()) {
    const box = boxOfCarton(carton);
    const tops = lying.slice(0, i).filter((other) => boxesOverlap(boxOfCarton(other), box)).map((other) => other.at.y + insideOf(other).h);
    const y = Math.max(0, ...tops);
    // The audit allows two millimetres.
    if (Math.abs(y - carton.at.y) > 0.002) carton.at.y = y;
  }
}

/** On the pavement, where deliveries stand. */
function findSpot(state: WorldState, carton: Carton): Carton['at'] | null {
  for (const highest of [undefined, Infinity]) {
    for (const z of [1.05, 1.65, 2.25]) {
      for (let x = 0.45; x < 21; x += 0.6) {
        const landing = landingOf(state, carton, { x, z, heading: 0 }, highest);
        if (typeof landing !== 'string') return { where: 'pavement', x, y: landing.y, z, heading: 0 };
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ people, papers */

function fitHands({ state, giveBack }: Fitting): void {
  const { player, bodies, shop, clock } = state;
  const fitHeld = (held: Held | null): Held | null => {
    if (held?.kind === 'carton') return shop.cartons[held.carton] ? held : null;
    if (held?.kind !== 'product' && held?.kind !== 'basket' && held?.kind !== 'bag') return held;
    const units = held.kind === 'product' ? [held] : held.goods;
    const known = units.filter((unit) => products.has(unit.product));
    if (held.kind !== 'bag') for (const unit of units) if (!known.includes(unit)) giveBack(unit.product, 1);
    for (const unit of known) fitDate(unit, clock.day);
    if (held.kind === 'product') return known.length > 0 ? held : null;
    if (known.length < units.length) held.goods = held.goods.filter((unit) => products.has(unit.product));
    return held;
  };
  for (const { hands } of [player, ...Object.values(bodies)]) {
    hands.left = fitHeld(hands.left);
    hands.right = fitHeld(hands.right);
  }
}

function fitDate(unit: Unit, day: number): void {
  const { keeps } = products.get(unit.product);
  if ((unit.best === null) !== (keeps === null)) Object.assign(unit, { best: keeps === null ? null : day + keeps, sticker: null });
}

/** After the hands: a customer can have goods in the basket, on the belt and in the bag. */
function fitTills(fitting: Fitting): void {
  const { state, giveBack } = fitting;
  // Before there were tills there is nothing to do: they are set up when the shop is loaded.
  const { tills = null, shop, clock } = state as Partial<Pick<WorldState, 'tills'>> & Omit<WorldState, 'tills'>;
  if (!tills) return;
  /** Those of these things that are still made. */
  const keep = <T>(things: T[], unitOf: (thing: T) => Unit, isOurs = true): T[] => {
    const known = things.filter((thing) => products.has(unitOf(thing).product));
    if (isOurs) for (const thing of things) if (!known.includes(thing)) giveBack(unitOf(thing).product, 1);
    for (const thing of known) fitDate(unitOf(thing), clock.day);
    return known.length < things.length ? known : things;
  };

  for (const till of Object.values(tills)) {
    const piece = shop.furniture[till.id];
    const spec = piece && tillSpecOf(piece);
    if (!spec) {
      closeTill(fitting, till);
      continue;
    }
    const belt = keep(till.belt, ({ unit }) => unit);
    const isShorter = belt !== till.belt;
    till.belt = belt;
    till.returns = keep(till.returns, (unit) => unit);
    for (const visit of till.visits) {
      const isPaid = visit.stage === 'goodbye';
      const rung = keep(visit.rung, ({ unit }) => unit, !isPaid);
      if (rung === visit.rung) continue;
      visit.rung = rung;
      if (!isPaid) askAgain(state, visit);
    }

    const { length, width } = spec.belt;
    for (const thing of till.belt) {
      thing.at = Math.min(thing.at, length - sizeOnBelt(thing.unit.product).w / 2);
      if (thing.side !== 0) thing.side = (Math.sign(thing.side) * width) / 4;
    }
    const { divider } = till;
    if (divider === null) continue;
    // Without goods behind it the bar is of no use. It is put down again with the next ones.
    till.divider = isShorter && !till.belt.some(({ at }) => at > divider) ? null : Math.min(divider, length);
  }
  for (const piece of Object.values(shop.furniture)) if (tillSpecOf(piece)) tills[piece.id] ??= createTill(piece.id);
}

/**
 * Another sum: the money goes back into the purse, and the customer is where they were before the total. The rules do
 * the rest, for somebody who is left with nothing, too.
 */
function askAgain({ bodies }: WorldState, visit: Visit): void {
  const body = bodies[visit.customer];
  if (body) body.purse = sorted([...(body.purse ?? []), ...visit.tendered]);
  Object.assign(visit, { stage: 'goods', tendered: [], given: [], mostGiven: 0 } satisfies Partial<Visit>);
  Object.assign(visit.record, { units: 0, total: 0 });
}

/** The counter is gone. Who has paid gets the bag, all others keep their money and what is in their basket. */
function closeTill({ state, giveBack }: Fitting, till: TillState): void {
  for (const unit of [...till.belt.map((thing) => thing.unit), ...till.returns]) giveBack(unit.product, 1);
  for (const visit of till.visits) {
    const units = visit.rung.map(({ unit }) => unit);
    if (visit.stage !== 'goodbye') {
      for (const { product } of units) giveBack(product, 1);
      askAgain(state, visit);
      continue;
    }
    const hands = state.bodies[visit.customer]?.hands;
    if (hands && !visit.hasBag) hands[hands.left ? 'right' : 'left'] ??= { kind: 'bag', goods: units.filter(({ product }) => products.has(product)) };
  }
  delete state.tills[till.id];
}

/**
 * What is gone from the world is gone from their lists and minds. A slot that is gone needs nothing here: whoever
 * remembers it finds something else there, as they would after a morning of moving shelves.
 */
function fitShoppers({ state }: Fitting): void {
  // A shop from before there were any gets them when it is loaded.
  const { shoppers = {}, looks = null, town = null, arrivals = null } = state as Partial<Pick<WorldState, 'shoppers' | 'looks' | 'town' | 'arrivals'>>;
  const isGood = ({ product }: { product: ProductId | null }) => product === null || products.has(product);
  for (const shopper of Object.values(shoppers)) {
    if (!kinds.has(shopper.kind)) shopper.kind = kinds.all[0]?.id ?? shopper.kind;
    const list = shopper.needs;
    shopper.needs = list.filter((need) => groups.has(need.group) && isGood(need));
    for (const need of shopper.needs) if (need.gone !== null && !products.has(need.gone)) need.gone = null;
    const { aim, thought } = shopper;
    for (const one of [aim, thought]) if (one) one.need = shopper.needs.findIndex((need) => need === list[one.need]);
    if (aim && !isGood(aim)) shopper.aim = null;
    if (thought && !isGood(thought)) shopper.thought = null;
    shopper.wishes = shopper.wishes.filter(isGood);
    shopper.passed = shopper.passed.filter((product) => products.has(product));
    removeUnknown(shopper.seen);
  }
  for (const day of [looks?.today, looks?.yesterday]) if (day) removeUnknown(day.lists, groups);
  if (looks) removeUnknown(looks.places, groups);
  if (town) removeUnknown(town.prices, departments);
  if (arrivals) arrivals.plan = arrivals.plan.filter(({ kind }) => kinds.has(kind));
}

function fitOrders({ state: { orders }, back }: Fitting): void {
  const isLine = (line: string) => lines.has(line);
  if (!orders.open.every(isLine)) orders.open = orders.open.filter(isLine);
  if (!orders.offered.every(isLine)) orders.offered = orders.offered.filter(isLine);
  removeUnknown(orders.form);
  removeUnknown(orders.last);
  for (const order of orders.underway) {
    for (const { product, units, cost } of order.lines) {
      if (products.has(product)) continue;
      // Paid for, and never to come.
      order.cost -= cost;
      back.cents += cost;
      back.units += units;
    }
    if (order.lines.some(({ product }) => !products.has(product))) order.lines = order.lines.filter(({ product }) => products.has(product));
  }
  if (orders.underway.some((order) => order.lines.length === 0)) orders.underway = orders.underway.filter((order) => order.lines.length > 0);
}

/** Old pages stay, but without names that nobody can look up. */
function fitBooks({ state: { money, stats } }: Fitting): void {
  const ofGoods = new Set<string>(['sales', 'goods', 'spoiled', 'thrown_away', 'stolen', 'broken']);
  for (const line of [...money.books, money.book].flatMap((book) => book.lines)) {
    if (line.about === null) continue;
    const isGone = ofGoods.has(line.category) ? !products.has(line.about) : line.category === 'furniture' && !furniture.has(line.about);
    if (isGone) line.about = null;
  }
  for (const day of [...stats.days, stats.today]) removeUnknown(day.products);
}

function fitChanges({ state }: Fitting): void {
  // A shop from before anybody kept count of them gets this branch when it is loaded.
  const { changes = null } = state as Partial<Pick<WorldState, 'changes'>>;
  if (!changes) return;
  const isKnown = (product: ProductId) => products.has(product);
  removeUnknown(changes.stood);
  changes.priced = changes.priced.filter(isKnown);
  for (const { hours, made } of changes.days) {
    made.splice(0, made.length, ...made.filter(({ product }) => isKnown(product)));
    for (const hour of hours) {
      removeUnknown(hour.goods);
      hour.out = hour.out.filter(isKnown);
    }
  }
}

function fitPrices({ state: { prices } }: Fitting): void {
  removeUnknown(prices.market);
  removeUnknown(prices.tags);
  removeUnknown(prices.rules, departments);
}

function removeUnknown(rows: Record<string, unknown>, known: { has(id: string): boolean } = products): void {
  for (const id of Object.keys(rows)) if (!known.has(id)) delete rows[id];
}
