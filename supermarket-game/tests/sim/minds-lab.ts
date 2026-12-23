/**
 * Whole days with shoppers and without pictures, for tools/lab-attention.mjs and for tests: a shop whose goods can be
 * put anywhere, a player who serves, and what the day has shown. The same seed brings the same people, whatever
 * stands where, so two layouts can be compared person by person.
 */
import { usualClerk } from '../../src/data/tills';
import type { ProductId, ShopStart, StartPiece } from '../../src/data/types';
import { day1 } from '../../src/data/starts';
import { furniture, products } from '../../src/data/index';
import { createSim, type SimOptions } from '../../src/sim/kernel';
import { slotPacking } from '../../src/data/fitting';
import { nextMove } from '../../src/sim/till/clerk';
import { standAt, type TillState } from '../../src/sim/state/tills';
import type { Score } from '../../src/sim/mind/score';
import type { Miss } from '../../src/sim/state/looks';
import { costOf } from '../../src/sim/state/prices';
import type { NewGame, Sim, SimEvent } from '../../src/sim/types';
import type { KindId } from '../../src/data/kinds';
import { aisles } from '../../src/data/wants';
import { score as scoreRules } from '../../src/data/minds';
import { fullShop } from './full-shop';
import { must } from './shop-helpers';

/** How the player serves: seconds for each thing and each coin, how often they walk off, and for how long. */
export interface Hands {
  perUnit: number;
  perPiece: number;
  awayEvery: number;
  awayFor: number;
}

export const hands = {
  well: { perUnit: 0.6, perPiece: 0.3, awayEvery: 0, awayFor: 0 },
  average: { perUnit: 1.1, perPiece: 0.5, awayEvery: 60, awayFor: 6 },
  badly: { perUnit: 2.2, perPiece: 1.1, awayEvery: 60, awayFor: 30 },
} satisfies Record<string, Hands>;

/** One of these stands at the first till; or a clerk at every one. */
export type Serving = keyof typeof hands | 'clerk';

type Left = Extract<SimEvent, { type: 'shopper.left' }>;

export interface DayReport {
  sim: Sim;
  visitors: number;
  left: Left[];
  remarks: Extract<SimEvent, { type: 'shopper.remarked' }>[];
  events: Record<string, number>;
  /** Seconds after closing time until the last one was out. */
  after: number;
  /** Most people in the shop at once. */
  most: number;
  ticks: number;
}

/** Opens the shop, serves, and lets the day go by until the evening. */
export function playDay(sim: Sim, serving: Serving = 'average', each?: (events: SimEvent[]) => void): DayReport {
  must(sim, { type: 'shop.open' });
  const [till] = Object.values(sim.state.tills);
  const serve = serving === 'clerk' ? hireClerks(sim) : till && startServing(sim, till, serving);
  const report: DayReport = { sim, visitors: 0, left: [], remarks: [], events: {}, after: 0, most: 0, ticks: 0 };
  while (sim.state.clock.phase !== 'evening') {
    if (report.ticks++ > 12_000) throw new Error(`Somebody never leaves: ${Object.values(sim.state.shoppers).map(({ id, doing }) => `${id} ${doing}`).join(', ')}`);
    serve?.();
    sim.tick();
    if (sim.state.clock.phase === 'closing') report.after += 0.1;
    if (report.ticks % 10 === 0) report.most = Math.max(report.most, Object.values(sim.state.bodies).filter(({ role }) => role === 'shopper').length);
    const events = sim.drain();
    each?.(events);
    for (const event of events) {
      report.events[event.type] = (report.events[event.type] ?? 0) + 1;
      if (event.type === 'shopper.entered') report.visitors++;
      if (event.type === 'shopper.left') report.left.push(event);
      if (event.type === 'shopper.remarked') report.remarks.push(event);
    }
  }
  return report;
}

/** Somebody who serves stands at every till from now on. */
export function hireClerks(sim: Sim): null {
  for (const till of Object.values(sim.state.tills)) {
    const piece = sim.state.shop.furniture[till.id];
    if (!piece || till.operator !== null) continue;
    must(sim, { type: 'body.place', body: { role: 'staff', ...standAt(piece, 'operator') } });
    const by = Object.values(sim.state.bodies).findLast(({ role }) => role === 'staff')?.id;
    if (by !== undefined) must(sim, { type: 'till.enter', till: till.id, by, clerk: usualClerk });
  }
  return null;
}

function startServing(sim: Sim, till: TillState, serving: keyof typeof hands): () => void {
  const piece = sim.state.shop.furniture[till.id];
  if (!piece) return () => {};
  const post = standAt(piece, 'operator');
  must(sim, { type: 'player.pose', x: post.x, z: post.z, heading: 0, pitch: 0, crouched: false });
  const { perUnit, perPiece, awayEvery, awayFor } = hands[serving];
  let ready = 0;
  const start = sim.state.tick;
  return () => {
    const { tick } = sim.state;
    const isAway = awayEvery > 0 && ((tick - start) / 10) % awayEvery > awayEvery - awayFor;
    if (isAway && till.operator === 0) sim.do({ type: 'till.leave' });
    if (!isAway && till.operator === null) sim.do({ type: 'till.enter', till: till.id });
    if (till.operator !== 0 || tick < ready) return;
    const move = nextMove(sim.state, till);
    if (!move) return;
    sim.do(move);
    ready = tick + Math.round(10 * ('unit' in move ? perUnit : perPiece));
  };
}

/* ------------------------------------------------------------------ shops */

const [PEAS, CORN, TOMATOES, BEANS] = ['vob_garden_peas', 'vob_sweetcorn', 'vob_chopped_tomatoes', 'vob_butter_beans'];
const [SUGAR, FLOUR, OATS, BAKING_POWDER, SALT] = ['millrace_sugar', 'millrace_plain_flour', 'millrace_rolled_oats', 'millrace_baking_powder', 'millrace_sea_salt'];
const [PLUM_JAM, MARMALADE, HONEY] = ['bramble_end_plum_jam', 'bramble_end_marmalade', 'bramble_end_honey'];
const [CORN_CRUNCH, PUFFED_WHEAT, COFFEE, COCOA] = ['lollops_corn_leaps', 'lollops_puffed_wheat', 'brasko_ground_coffee', 'brasko_drinking_cocoa'];
const [TUNA, SARDINES, MACKEREL] = ['tidewell_tuna_chunks', 'tidewell_sardines_in_oil', 'tidewell_mackerel_in_tomato'];
const [TOMATO_SOUP, PEA_SOUP, BROWN_SAUCE, MUSTARD] = ['ladle_and_co_tomato_soup', 'ladle_and_co_pea_soup', 'ladle_and_co_brown_sauce', 'ladle_and_co_mustard'];
const [SPAGHETTI, MACARONI, PASTA_SAUCE, HERB_SAUCE] = ['ridolina_spaghetti', 'ridolina_macaroni', 'ridolina_tomato_sauce', 'ridolina_herb_sauce'];
const [GINGER_SNAPS, BUTTER_BISCUITS, JAM_RINGS] = ['dunkerby_ginger_snaps', 'dunkerby_butter_biscuits', 'dunkerby_jam_rings'];
const [CHOCOLATE_FINGERS, WAFERS, SHORTBREAD] = ['dunkerby_chocolate_fingers', 'dunkerby_cream_wafers', 'dunkerby_shortbread_tin'];
const [SALTED_CRISPS, VINEGAR_CRISPS, TWISTS, POPCORN, PEANUTS] = [
  'crackle_and_daughters_salted_crisps', 'crackle_and_daughters_vinegar_crisps', 'crackle_and_daughters_paprika_twists', 'crackle_and_daughters_popcorn',
  'crackle_and_daughters_roasted_peanuts',
];
const [MILK_CHOCOLATE, DARK_CHOCOLATE, NUT_BAR, WAFER_BAR] = ['perlman_milk_chocolate', 'perlman_dark_chocolate', 'perlman_nut_bar', 'perlman_wafer_bar'];
/** How full the shelves are in the two layouts that are compared: a day after they were filled. */
const STOCK = 0.7;
/** What adults like, and what children do. */
export const TEA = 'fennimore_breakfast_tea';
export const CHEWS = 'perlman_caramel_chews';

/** What stands where: by number of the shelf in `shelves`, then by 'level:slot'. Everything stands in full rows. */
export type Goods = Record<string, Stand>[];
/** A product; or with the part of the slot that is full, and the part of it that has moved to the back. */
export type Stand = ProductId | [product: ProductId, full: number, pulled?: number];

/** A shop of 48 m² as one has it in the second week: shelves along two walls, one aisle, the counter on the right. */
export const labShelves: Pick<StartPiece, 'kind' | 'x' | 'z' | 'rot'>[] = [
  { kind: 'wall_shelf', x: 0.5, z: -5.75 }, { kind: 'wall_shelf', x: 1.5, z: -5.75 }, { kind: 'wall_shelf', x: 2.5, z: -5.75 },
  { kind: 'wall_shelf', x: 3.5, z: -5.75 }, { kind: 'wall_shelf', x: 4.5, z: -5.75 },
  { kind: 'wall_shelf', x: 0.25, z: -3.5, rot: 1 }, { kind: 'wall_shelf', x: 0.25, z: -2.5, rot: 1 }, { kind: 'wall_shelf', x: 0.25, z: -1.5, rot: 1 },
  { kind: 'low_aisle_shelf', x: 2.25, z: -4, rot: 1 }, { kind: 'low_aisle_shelf', x: 2.25, z: -3, rot: 1 },
  { kind: 'aisle_end', x: 2.25, z: -2.25 },
];
const lamps = [{ x: 1.25, z: -1.75 }, { x: 1.25, z: -4.75 }, { x: 3.75, z: -4.75 }, { x: 3.75, z: -1.75 }, { x: 6.25, z: -2.25 }];
/** The same lamps where the ladder happened to stand: round the counter and the door. The far corner stays dark. */
export const carelessLamps = [{ x: 1.25, z: -1 }, { x: 3.75, z: -1.75 }, { x: 4.75, z: -4 }, { x: 6.25, z: -1.75 }, { x: 6.25, z: -4 }];

export function labShop(goods: Goods, options: { shelves?: typeof labShelves; lamps?: typeof lamps } = {}): ShopStart {
  return {
    rooms: { shop: { use: 'sales', floor: 'old_boards', wall: 'paint_oat' }, back: { use: 'storage', floor: 'old_boards', wall: 'paint_paper' } },
    front: 'as_found',
    furniture: [
      { kind: 'dots_counter', x: 6.25, z: -4 },
      { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 },
      ...(options.shelves ?? labShelves).map((piece, i): StartPiece => ({ ...piece, goods: Object.fromEntries(
        Object.entries(goods[i] ?? {}).map(([place, stand]) => {
          const [product, full, back = 0] = typeof stand === 'string' ? [stand, 1] : stand;
          const { capacity } = slotPacking(piece.kind, Number(place.split(':')[0]), product);
          const count = Math.max(1, Math.round(capacity * full));
          const pulled = Math.min(capacity - count, Math.round(capacity * back));
          return [place, pulled > 0 ? [product, count, pulled] : [product, count]];
        }),
      ) })),
      ...(options.lamps ?? lamps).map((at) => ({ kind: 'pendant_lamp' as const, ...at })),
    ],
    cartons: [],
  };
}

/** A new shop on this day, with the player as a script that needs no legs. */
export function startShop(shop: ShopStart, { seed = 1, day = 9, ...game }: Partial<NewGame> = {}, options?: SimOptions): Sim {
  return createSim({ cash: 50_000, bot: true, ...game, seed, day, shop }, options);
}

/** The same shop with everything in two slots or one, nothing favoured, nothing hidden: for changing one thing at a time. */
export function quietGoods(): Goods {
  const both = (level: number, left: Stand, right: Stand = left) => ({ [`${level}:0`]: left, [`${level}:1`]: right });
  return [
    { ...both(0, PEAS, CORN), ...both(1, PEAS, CORN), ...both(2, TOMATOES, BEANS), ...both(3, TOMATOES, BEANS), ...both(4, TOMATO_SOUP, PEA_SOUP) },
    { ...both(0, SUGAR, FLOUR), ...both(1, SUGAR, FLOUR), ...both(2, SALT, BAKING_POWDER), ...both(3, PLUM_JAM, MARMALADE), ...both(4, HONEY, MARMALADE) },
    { ...both(0, CORN_CRUNCH, PUFFED_WHEAT), ...both(1, CORN_CRUNCH, PUFFED_WHEAT), ...both(2, COFFEE, COCOA), ...both(3, TEA), ...both(4, OATS) },
    { ...both(0, TUNA, SARDINES), ...both(1, TUNA, SARDINES), ...both(2, BROWN_SAUCE, MUSTARD), ...both(3, BROWN_SAUCE, MUSTARD), '4:0': MACKEREL },
    { ...both(0, GINGER_SNAPS, BUTTER_BISCUITS), ...both(1, GINGER_SNAPS, BUTTER_BISCUITS), ...both(2, JAM_RINGS, CHOCOLATE_FINGERS), ...both(3, WAFERS, SHORTBREAD) },
    { ...both(0, SALTED_CRISPS, VINEGAR_CRISPS), ...both(1, SALTED_CRISPS, VINEGAR_CRISPS), ...both(2, POPCORN, PEANUTS), ...both(3, TWISTS, PEANUTS) },
    { ...both(0, CHEWS), ...both(1, MILK_CHOCOLATE, DARK_CHOCOLATE), ...both(2, MILK_CHOCOLATE, DARK_CHOCOLATE), ...both(3, WAFER_BAR, NUT_BAR) },
    { ...both(1, SPAGHETTI, MACARONI), ...both(2, PASTA_SAUCE, HERB_SAUCE), ...both(3, PASTA_SAUCE, HERB_SAUCE) },
    {}, {}, {},
  ];
}

/** Fills whole boards: for each shelf the goods from the floor up, for the low ones in the middle first one side, then the other. */
function byBoards(shelves: (ProductId | null)[][], standOf: (product: ProductId) => Stand): Goods {
  const both = (product: ProductId | null, level: number) => (product === null ? [] : [0, 1].map((index) => [`${level}:${index}`, standOf(product)]));
  return shelves.map((boards) => Object.fromEntries(boards.flatMap(both)));
}

/**
 * As somebody does it who has understood how people look: what tempts grown-ups at the height of their eyes, what tempts
 * children low, what is on every list wherever there is room, partners side by side, and everything faced up.
 */
export function thoughtfulGoods(): Goods {
  return byBoards([
    [null, CORN, PEAS, TOMATOES, BEANS],
    [null, SPAGHETTI, PASTA_SAUCE, TOMATO_SOUP, PEA_SOUP],
    [null, MACARONI, HERB_SAUCE, SUGAR, SALT],
    [null, FLOUR, HONEY, PLUM_JAM, MARMALADE],
    [null, BAKING_POWDER, COCOA, COFFEE, OATS],
    [null, GINGER_SNAPS, WAFERS, TEA, SHORTBREAD],
    [POPCORN, PUFFED_WHEAT, CORN_CRUNCH, SALTED_CRISPS, PEANUTS],
    [TWISTS, TUNA, SARDINES, BROWN_SAUCE, MUSTARD],
    [CHEWS, NUT_BAR, DARK_CHOCOLATE, null, null, VINEGAR_CRISPS],
    [WAFER_BAR, null, MILK_CHOCOLATE, null, MACKEREL, JAM_RINGS],
    [null, BUTTER_BISCUITS, CHOCOLATE_FINGERS],
  ], (product) => [product, STOCK]);
}

/** As somebody does it who puts things where there is room, and never looks at the shelves again. */
export function carelessGoods(): Goods {
  return byBoards([
    [MILK_CHOCOLATE, SALT, SUGAR, FLOUR, TWISTS],
    [TEA, BAKING_POWDER, BEANS, MUSTARD, CHEWS],
    [VINEGAR_CRISPS, MACKEREL, OATS, GINGER_SNAPS, POPCORN],
    [PLUM_JAM, CORN, MACARONI, HERB_SAUCE, WAFER_BAR],
    [SHORTBREAD, PEAS, BROWN_SAUCE, PUFFED_WHEAT, COFFEE],
    [DARK_CHOCOLATE, TUNA, SPAGHETTI, CORN_CRUNCH, JAM_RINGS],
    [BUTTER_BISCUITS, PEA_SOUP, null, SARDINES, COCOA],
    [CHOCOLATE_FINGERS, PASTA_SAUCE, TOMATOES, TOMATO_SOUP, HONEY],
    [PEANUTS, null, null, SALTED_CRISPS, null, null],
    [WAFERS, null, null, NUT_BAR, null, null],
    [MARMALADE, null, null],
  ], (product) => [product, STOCK, 1 - STOCK]);
}

/** The first morning, once the cartons are unpacked: every one of them was poured where there was room and nobody had to bend. The tea stays where Dot had it. */
export function firstMorning(): ShopStart {
  const unpacked: Record<string, NonNullable<StartPiece['goods']>> = {
    '1.5': { '2:1': [CORN, 24], '4:0': [PEAS, 24], '4:1': [TOMATOES, 24] },
    '2.5': { '2:1': [BEANS, 24], '3:0': [BUTTER_BISCUITS, 8], '3:1': [BUTTER_BISCUITS, 8], '4:0': [PLUM_JAM, 5] },
  };
  return {
    ...day1, cartons: [],
    furniture: day1.furniture.map((piece) => (piece.kind === 'wall_shelf' && unpacked[piece.x] ? { ...piece, goods: { ...piece.goods, ...unpacked[piece.x] } } : piece)),
  };
}

/** The same goods on the same three shelves on the first day, by somebody who has looked at where people look. */
export function goodFirstMorning(): ShopStart {
  const good: Record<string, NonNullable<StartPiece['goods']>> = {
    '1.5': { '2:0': [CORN, 14], '2:1': [CORN, 14], '3:0': [PEAS, 17], '3:1': [PEAS, 16] },
    '2.5': { '2:0': [TOMATOES, 15], '2:1': [TOMATOES, 15], '3:0': [BEANS, 12], '3:1': [BEANS, 12] },
    '0.25': { '2:0': [PLUM_JAM, 6], '2:1': [PLUM_JAM, 6], '3:0': [TEA, 4], '3:1': [TEA, 4] },
  };
  const biscuits = { '2:0': [BUTTER_BISCUITS, 4], '2:1': [BUTTER_BISCUITS, 4], '5:0': [BUTTER_BISCUITS, 4], '5:1': [BUTTER_BISCUITS, 4], '1:0': [SUGAR, 5] } satisfies StartPiece['goods'];
  return {
    ...day1, cartons: [],
    furniture: day1.furniture.map((piece): StartPiece => {
      const goods = piece.kind === 'low_aisle_shelf' ? biscuits : good[piece.x];
      return goods ? { ...piece, goods } : piece;
    }),
  };
}

/** Week eight: every room, four tills, some fifty shelves with what belongs together side by side. Big enough for a hundred and fifty people. */
export function busyShop(): ShopStart {
  const pieces = fullShop.furniture.filter(({ kind, x, z }) => !(kind === 'low_aisle_shelf' && (x === 2.5 || z > 0 || (x < 13 && x > 10 && z > -4))));
  const boardsOf = ({ kind }: StartPiece) => (furniture.get(kind).levels ?? []).map(({ slots = 0 }, level) => ({ slots, level })).filter(({ slots }) => slots > 0);
  const places = Object.values(aisles).flat();
  const goods = products.all.toSorted((a, b) => places.indexOf(a.group) - places.indexOf(b.group)).map(({ id }) => id);
  const all = pieces.reduce((sum, piece) => sum + boardsOf(piece).length, 0);
  let next = 0;
  const filled = pieces.map((piece): StartPiece => {
    const boards = boardsOf(piece);
    if (boards.length === 0) return piece;
    return { ...piece, goods: Object.fromEntries(boards.flatMap(({ slots, level }) => {
      const product = goods[Math.floor((next++ * goods.length) / all)] as ProductId;
      const { capacity } = slotPacking(piece.kind, level, product);
      return Array.from({ length: slots }, (_, index): [string, [ProductId, number]] => [`${level}:${index}`, [product, Math.max(1, Math.round(capacity * STOCK))]]);
    })) };
  });
  const lights = [1.25, 3.75, 6.25, 10, 13, 17, 20].flatMap((x) => [-1.75, -4.75, ...(x < 8 ? [-11.5, -13.5] : [-8, -10, -13, -15.5])].map((z) => ({ kind: 'pendant_lamp' as const, x, z })));
  return { ...fullShop, cartons: [], furniture: [...filled, { kind: 'dots_counter', x: 2.75, z: -3 }, { kind: 'dots_counter', x: 12.25, z: -2.5 }, ...lights] };
}

/** Moves whatever stands on one place to the other one, and the other way round. */
export function swapStands(goods: Goods, [i, a]: [number, string], [j, b]: [number, string]): Goods {
  const [from, to] = [goods[i] as Record<string, Stand>, goods[j] as Record<string, Stand>];
  const [one, other] = [from[a], to[b]];
  if (other === undefined) delete from[a];
  else from[a] = other;
  if (one === undefined) delete to[b];
  else to[b] = one;
  return goods;
}

/* ------------------------------------------------------------------ many days */

export interface Sales {
  looks: number;
  noticed: number;
  taken: number;
  /** Units that were taken because they go with something else. */
  paired: number;
  sold: number;
  /** Units bought by grown-ups and by children who came without them, and the cents paid for all of them. */
  adults: number;
  children: number;
  cents: number;
}

export interface VisitSums {
  visits: number;
  buyers: number;
  units: number;
  cents: number;
  /** Cents of it for what was not on the list. */
  whims: number;
  /** Things on lists, and how many of them were found and bought. */
  needs: number;
  got: number;
  seconds: number;
  score: Score;
  good: number;
  bad: number;
}

export interface Totals extends VisitSums {
  days: number;
  kinds: Partial<Record<KindId, VisitSums>>;
  products: Record<ProductId, Sales>;
  /** How often each remark was made: by its key, and by key and reason. */
  remarks: Record<string, number>;
  missed: Partial<Record<Miss, number>>;
  /** What was spent on the goods that were sold. */
  worth: number;
  events: Record<string, number>;
  /** Seconds after closing time until the last one was out, on the worst day; and most people inside at once. */
  after: number;
  most: number;
}

const noVisits = (): VisitSums => ({
  visits: 0, buyers: 0, units: 0, cents: 0, whims: 0, needs: 0, got: 0, seconds: 0, good: 0, bad: 0,
  score: { total: 0, found: 0, price: 0, waiting: 0, service: 0, shop: 0 },
});
const noSales = (): Sales => ({ looks: 0, noticed: 0, taken: 0, paired: 0, sold: 0, adults: 0, children: 0, cents: 0 });

export interface Trial extends Partial<NewGame> {
  days?: number;
  /** The first of the days, as a number for chance. Two trials with the same seeds have the same visitors. */
  seed?: number;
  serving?: Serving;
  /** Changes something in the morning, before the shop opens. */
  before?: (sim: Sim) => void;
}

/**
 * Plays the same shop on so many days, each of them with other people, and adds up what happened. From the second day on
 * some of them remember where things stood on the first one.
 */
export function tryOut(shop: ShopStart, trial: Trial = {}): Totals {
  // Monday to Saturday in turn: a Sunday has only four hours.
  return tryDays((seed, i) => startShop(shop, { day: 8 + (i % 6), ...trial, seed }), trial);
}

/** The same for any shop that can be started with a number for chance. */
export function tryDays(start: (seed: number, i: number) => Sim, { days = 4, seed = 100, serving = 'average', before }: Trial): Totals {
  const all: Totals = { ...noVisits(), days: 0, kinds: {}, products: {}, remarks: {}, missed: {}, worth: 0, events: {}, after: 0, most: 0 };
  let places: Sim['state']['looks']['places'] = {};
  for (let i = 0; i < days; i++) {
    const sim = start(seed + i, i);
    sim.state.looks.places = places;
    before?.(sim);
    const report = playDay(sim, serving, (events) => {
      for (const event of events) {
        if (event.type === 'goods.sold') addSale(all, sim, event);
        if (event.type === 'shopper.paired') (all.products[event.product] ??= noSales()).paired++;
      }
    });
    addDay(all, report);
    // As in the game: in the evening people have learned where things are.
    ({ places } = sim.state.looks);
  }
  return all;
}

function addSale(all: Totals, { state }: Sim, { units, buyer }: Extract<SimEvent, { type: 'goods.sold' }>): void {
  const isChild = buyer !== null && state.shoppers[buyer]?.kind === 'schoolchild';
  for (const { product, price } of units) {
    const sales = (all.products[product] ??= noSales());
    sales[isChild ? 'children' : 'adults']++;
    sales.cents += price;
    all.worth += costOf(state, product);
  }
}

function addDay(all: Totals, { sim, left, remarks, events, after, most }: DayReport): void {
  all.days++;
  all.after = Math.max(all.after, after);
  all.most = Math.max(all.most, most);
  for (const visit of left) for (const sums of [all, (all.kinds[visit.kind] ??= noVisits())]) addVisit(sums, visit);
  for (const { key, reason } of remarks) for (const name of reason ? [key, `${key} ${reason}`] : [key]) all.remarks[name] = (all.remarks[name] ?? 0) + 1;
  for (const [name, count] of Object.entries(events)) all.events[name] = (all.events[name] ?? 0) + count;
  for (const { without } of left) for (const { why } of without) all.missed[why] = (all.missed[why] ?? 0) + 1;
  for (const [product, { looks, noticed, taken, sold }] of Object.entries(sim.state.stats.days.at(-1)?.products ?? {})) {
    const sales = (all.products[product] ??= noSales());
    sales.looks += looks;
    sales.noticed += noticed;
    sales.taken += taken;
    sales.sold += sold;
  }
}

function addVisit(sums: VisitSums, { score, bought, cents, whims, seconds, needs, without }: Left): void {
  sums.visits++;
  if (bought > 0) sums.buyers++;
  sums.units += bought;
  sums.cents += cents;
  sums.whims += whims;
  sums.needs += needs;
  sums.got += needs - without.length;
  sums.seconds += seconds;
  if (score.total >= scoreRules.good) sums.good++;
  if (score.total < scoreRules.bad) sums.bad++;
  for (const part of Object.keys(sums.score) as (keyof Score)[]) sums.score[part] += score[part];
}

export function salesOf({ products: sales }: Totals, ...wanted: ProductId[]): Sales {
  const sum = noSales();
  for (const product of wanted) for (const [key, value] of Object.entries(sales[product] ?? {})) sum[key as keyof Sales] += value;
  return sum;
}
