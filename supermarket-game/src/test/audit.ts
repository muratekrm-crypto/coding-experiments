/**
 * Looks for anything in a world that cannot be: goods out of nowhere, money without a line in the ledger, two cartons
 * in one place. For tests of every system that touches the shop: `expect(audit(sim)).toEqual([])`.
 */
import { slotPacking } from '../data/fitting';
import { furniture, products } from '../data/index';
import type { ProductId } from '../data/types';
import { boxesOverlap } from '../shared/boxes';
import { overlaps } from '../shared/grid';
import { stableStringify } from '../shared/hash';
import type { Stock } from '../sim/state/goods';
import { cashAfter, weekOf } from '../sim/state/money';
import type { Hands } from '../sim/state/people';
import { findRackPlace, insideOf, roomIn, slotId } from '../sim/state/shop';
import { inHandsOf } from '../sim/state/stats';
import { goodsAtTills } from '../sim/state/tills';
import { areaOf, boxOfCarton, hangs, isLying } from '../sim/systems/placing';
import { isAllInReach } from '../sim/systems/ways';
import type { Sim, WorldState } from '../sim/types';

/** One sentence for each mistake. */
export function audit({ state, derived }: Pick<Sim, 'state' | 'derived'>): string[] {
  const mistakes: string[] = [];
  const check = (isRight: boolean, mistake: string) => {
    if (!isRight) mistakes.push(mistake);
  };
  try {
    stableStringify(state);
  } catch (error) {
    mistakes.push(String(error));
  }
  checkGoods(state, check);
  checkMoney(state, check);
  checkSlots(state, check);
  checkCartons(state, check);
  checkHands(state, check);

  const standing = Object.values(state.shop.furniture).filter((piece) => !hangs(piece));
  for (const [i, piece] of standing.entries()) {
    for (const other of standing.slice(0, i)) check(!overlaps(areaOf(piece), areaOf(other)), `${piece.id} stands in ${other.id}`);
  }
  check(isAllInReach(derived.freeFloor, standing, []), 'Some furniture cannot be reached from the door');
  return mistakes;
}

type Check = (isRight: boolean, mistake: string) => void;

/** Whatever came in is there, or was sold, or is lost. */
function checkGoods(state: WorldState, check: Check): void {
  const { shop, bodies, player, stats, money } = state;
  const present = new Map<ProductId, number>();
  const add = (product: ProductId | null, count: number) => product && present.set(product, (present.get(product) ?? 0) + count);
  for (const { slots } of Object.values(shop.furniture)) for (const { product, count } of slots.flat()) add(product, count);
  for (const { product, count } of Object.values(shop.cartons)) add(product, count);
  for (const hands of [player.hands, ...Object.values(bodies).map((body) => body.hands)]) for (const product of inHandsOf(hands)) add(product, 1);
  for (const product of goodsAtTills(state)) add(product, 1);
  for (const product of new Set([...present.keys(), ...Object.keys(stats.ever)])) {
    const { arrived, sold, lost } = stats.ever[product] ?? { arrived: 0, sold: 0, lost: 0 };
    const there = present.get(product) ?? 0;
    check(arrived - sold - lost === there, `${product}: ${arrived} came, ${sold} were sold, ${lost} are lost, but ${there} are there`);
  }

  const lines = [...money.books, money.book].flatMap((book) => book.lines);
  const count = (is: (category: string) => boolean) =>
    lines.reduce((sum, line) => sum + (is(line.category) ? line.count : 0), 0) +
    money.weeks.reduce((sum, { sums }) => sum + Object.entries(sums).reduce((all, [category, { count: many }]) => all + (is(category) ? many : 0), 0), 0);
  const ever = Object.values(stats.ever);
  const sold = count((category) => category === 'sales');
  const lost = count((category) => ['spoiled', 'thrown_away', 'stolen', 'broken'].includes(category));
  check(sold === ever.reduce((sum, row) => sum + row.sold, 0), `${sold} units were sold by the ledger, not by the count`);
  check(lost === ever.reduce((sum, row) => sum + row.lost, 0), `${lost} units are lost by the ledger, not by the count`);
}

/** Every cent is in the ledger, and each book goes on where the last one ended. */
function checkMoney({ money }: WorldState, check: Check): void {
  const books = [...money.books, money.book];
  check(Number.isSafeInteger(money.cash), `The cash is ${money.cash}`);
  check(cashAfter(money.book) === money.cash, `The open book ends with ${cashAfter(money.book)}, but there are ${money.cash}`);
  for (const [i, book] of books.entries()) {
    const next = books[i + 1];
    if (next) check(cashAfter(book) === next.before && book.day < next.day, `The book of day ${next.day} does not go on from day ${book.day}`);
    for (const { category, count, cents, worth } of book.lines) {
      check(count > 0 && Number.isSafeInteger(cents) && Number.isSafeInteger(worth), `The line ${category} of day ${book.day} is wrong`);
    }
  }
  const [first] = books;
  const week = money.weeks.at(-1);
  if (week && first && week.week === weekOf(first.day) - 1) {
    const sums = Object.values(week.sums).reduce((sum, { cents }) => sum + cents, week.before);
    check(sums === first.before, `Week ${week.week} ends with ${sums}, but the next one begins with ${first.before}`);
  }
}

function checkStock(at: string, product: ProductId, { count, batches }: Stock, check: Check): void {
  check(Number.isInteger(count) && count >= 0, `${at} holds ${count}`);
  const goesOff = products.get(product).keeps !== null;
  const inBatches = batches.reduce((sum, batch) => sum + batch.count, 0);
  check(inBatches === (goesOff ? count : 0), `${at} holds ${count}, but ${inBatches} in batches`);
  check(batches.every((batch, i) => batch.count > 0 && batch.best >= (batches[i - 1]?.best ?? 0)), `${at} has its batches in disorder`);
}

function checkSlots({ shop }: WorldState, check: Check): void {
  for (const { id, kind, slots } of Object.values(shop.furniture)) {
    slots.forEach((level, l) => {
      level.forEach((slot, index) => {
        const at = `Slot ${slotId(id, l, index)}`;
        const { product, count, pulled } = slot;
        if (!product) return check(count === 0 && pulled === 0 && slot.batches.length === 0, `${at} holds nothing with a name`);
        checkStock(at, product, slot, check);
        check(products.get(product).storage === furniture.get(kind).storage, `${at} does not suit ${product}`);
        const { capacity } = slotPacking(kind, l, product);
        check(pulled >= 0 && count + pulled <= capacity, `${at} holds ${count} and ${pulled} gone, with room for ${capacity}`);
        check(count > 0 || pulled === 0, `${at} is empty, but not faced up`);
      });
    });
  }
}

function checkCartons({ shop }: WorldState, check: Check): void {
  const all = Object.values(shop.cartons);
  const places = new Set<string>();
  for (const carton of all) {
    const at = `${carton.kind === 'tray' ? 'Tray' : 'Carton'} ${carton.id}`;
    checkStock(at, carton.product, carton, check);
    check(carton.count <= roomIn(carton), `${at} holds ${carton.count}, with room for ${roomIn(carton)}`);
    if (carton.kind === 'tray') check(carton.count > 0 && carton.open, `${at} is empty or closed`);
    if (carton.at.where === 'rack') {
      const place = slotId(carton.at.piece, carton.at.level, carton.at.index);
      check(findRackPlace(shop, place) !== null && !places.has(place), `${at} is in no place of its own`);
      places.add(place);
    }
  }
  const lying = all.filter(isLying);
  for (const carton of lying) {
    const [box, { y }, { h }] = [boxOfCarton(carton), carton.at, insideOf(carton)];
    let bearers = 0;
    for (const other of lying) {
      if (other.id === carton.id || !boxesOverlap(boxOfCarton(other), box)) continue;
      const top = other.at.y + insideOf(other).h;
      if (Math.abs(top - y) < 0.002) bearers++;
      check(top <= y + 0.002 || other.at.y >= y + h - 0.002, `Carton ${carton.id} is inside ${other.id}`);
    }
    check(y === 0 || bearers > 0, `Carton ${carton.id} hangs in the air`);
  }
  for (const [id, cards] of Object.entries(shop.cages)) {
    const piece = shop.furniture[Number(id)];
    const room = piece ? (furniture.get(piece.kind).cards ?? 0) : 0;
    check(cards > 0 && cards <= room, `Cage ${id} holds ${cards} cards, with room for ${room}`);
  }
}

/** Who holds a carton and what the carton says must be the same. */
function checkHands({ shop, bodies, player }: WorldState, check: Check): void {
  const all = new Map<number, Hands>([[0, player.hands], ...Object.values(bodies).map(({ id, hands }): [number, Hands] => [id, hands])]);
  for (const { id, at } of Object.values(shop.cartons)) {
    if (at.where !== 'hands') continue;
    const right = all.get(at.by)?.right;
    check(right?.kind === 'carton' && right.carton === id, `Carton ${id} says that ${at.by} carries it`);
  }
  for (const [by, { left, right }] of all) {
    check(left?.kind !== 'carton' && right?.kind !== 'cards', `${by} holds things in the wrong hand`);
    if (left?.kind === 'cards') check(left.count > 0, `${by} holds ${left.count} cards`);
    if (right?.kind !== 'carton') continue;
    const at = shop.cartons[right.carton]?.at;
    check(at?.where === 'hands' && at.by === by, `${by} carries carton ${right.carton}, which knows nothing about it`);
    check(left === null || left.kind === 'cards', `${by} carries a carton with one hand`);
  }
}
