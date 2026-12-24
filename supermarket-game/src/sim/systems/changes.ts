/**
 * Small changes: what the player moved, priced, lit or paired, and what it did. How every product stands is looked at
 * when the shop opens and then every quarter of an hour, and compared with how people found it before: so only what has
 * changed in the end counts, not every step on the way. For the comparison people, looks and sales are kept hour by
 * hour for a few days. smallChanges() makes the lines of the day sheet from it, and says so when a change did nothing
 * or when it is too early to tell.
 */
import { lightSteps, pairing, pairs } from '../../data/attention';
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import { HOUR } from '../../shared/calendar';
import * as exact from '../../shared/exact';
import type { World } from '../look/heights';
import { lightsNow } from '../look/light';
import { shelvesOf, type Shelf } from '../look/shelves';
import { slotAt } from '../state/displays';
import { departmentOf, priceOf } from '../state/prices';
import { statsOf } from '../state/stats';
import type { SimContext, SimSystem, WorldState } from '../types';

export interface ChangesState {
  /** How each product stood when people last came by. */
  stood: Record<ProductId, Stand>;
  /** Tags the player has written since the last evening. Prices that follow the market are nobody's idea. */
  priced: ProductId[];
  /** The day that runs and those before it that are still needed, the oldest first. */
  days: DayOfTrade[];
}

/** How a product stands: its largest display. */
export interface Stand {
  piece: number;
  /** Where the piece of furniture stands. */
  x: number;
  z: number;
  level: number;
  height: Height;
  /** Slots with it in the whole shop. */
  wide: number;
  /** The light on it at noon: 1 is right below a lamp. */
  light: number;
  price: number;
  /** A group that goes with it and stands so near that people think of both. */
  beside: GroupId | null;
}

/** For most adults the best height is that of the eyes, for children that of the knees and below. */
export type Height = 'floor' | 'knees' | 'hands' | 'eyes' | 'top';

interface DayOfTrade {
  day: number;
  hours: HourOfTrade[];
  made: ChangeMade[];
}

interface HourOfTrade {
  hour: number;
  /** Who came in. */
  people: number;
  goods: Record<ProductId, Count>;
  /** Goods that were not to be had at the beginning or at the end of it. */
  out: ProductId[];
}

type Count = [looks: number, sold: number, paired: number];

interface ChangeMade {
  product: ProductId;
  /** null if it did not stand in the shop. */
  from: Stand | null;
  to: Stand;
  /** From this hour on everybody has found it so. */
  since: number;
}

declare module '../types' {
  interface WorldState {
    changes: ChangesState;
  }
}

/** Seconds on the clock between two looks at the shelves while the shop is open. */
const EVERY = HOUR / 4;
/** Today, yesterday, and the day before a change of yesterday. */
const DAYS_KEPT = 3;

const heights: [below: number, height: Height][] = [[0.35, 'floor'], [0.75, 'knees'], [1.15, 'hands'], [1.5, 'eyes'], [Infinity, 'top']];

/* ------------------------------------------------------------------ how things stand */

const partners = (group: GroupId): GroupId[] => pairs.flatMap(([a, b]) => (a === group ? [b] : b === group ? [a] : []));

function groupBy<T, K>(list: readonly T[], keyOf: (one: T) => K): Map<K, T[]> {
  const found = new Map<K, T[]>();
  for (const one of list) {
    const key = keyOf(one);
    const known = found.get(key);
    if (known) known.push(one);
    else found.set(key, [one]);
  }
  return found;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** Where shoppers find each product. What is sold out keeps its place. */
function standsNow({ state, derived }: World, before: Readonly<Record<ProductId, Stand>>): Record<ProductId, Stand> {
  const { shop, clock } = state;
  // At the same hour every time, or the evening would count as a change of the light.
  const light = lightsNow({ state: { ...state, clock: { ...clock, time: 13 * HOUR } }, derived });
  const byProduct = groupBy(shelvesOf({ state, derived }).all, ({ place }) => slotAt(shop, place)?.product);

  const stands: Record<ProductId, Stand> = {};
  for (const [product, shelves] of byProduct) {
    if (!product || !products.has(product)) continue;
    const main = mainDisplay(shelves, before[product]);
    const piece = shop.furniture[main.place.piece];
    if (!piece) continue;
    const isNear = (other: Shelf) => exact.length(other.x - main.x, other.z - main.z) < pairing.metres;
    stands[product] = {
      piece: piece.id, x: piece.x, z: piece.z, level: main.place.level,
      height: heights.find(([below]) => main.place.front.y < below)?.[1] ?? 'top',
      wide: shelves.length, light: round(light(main)), price: priceOf(state, product),
      beside: partners(products.get(product).group).find((partner) => [...byProduct].some(([other, theirs]) => other && products.has(other) && products.get(other).group === partner && theirs.some(isNear))) ?? null,
    };
  }
  return stands;
}

/** The board with the most slots of it; of equal ones the one where it stood before, then the first. */
function mainDisplay(shelves: readonly Shelf[], before: Stand | undefined): Shelf {
  const boards = groupBy(shelves, ({ place }) => `${place.piece}:${place.level}`);
  const known = before && `${before.piece}:${before.level}`;
  const [, [main]] = [...boards].reduce((best, board) => {
    const more = board[1].length - best[1].length;
    return more > 0 || (more === 0 && board[0] === known) ? board : best;
  }) as [string, [Shelf]];
  return main;
}

/* ------------------------------------------------------------------ what has changed */

export type What =
  /** Another board, */
  | 'up' | 'down'
  /** the same height on another piece of furniture, or the whole piece somewhere else. */
  | 'moved' | 'shelf'
  | 'dearer' | 'cheaper' | 'lighter' | 'darker' | 'wider' | 'narrower'
  /** Goods that go with it stand beside it now. */
  | 'paired';

const lightFactor = (level: number) => {
  const next = lightSteps.findIndex(([at]) => at > level);
  if (next < 0) return lightSteps.at(-1)?.[1] ?? 1;
  const [[low, from], [high, to]] = [lightSteps[next - 1] ?? [0, 1], lightSteps[next] ?? [1, 1]];
  return from + ((to - from) * (level - low)) / (high - low);
};

/** Metres. A shelf that was only nudged stands where it stood. */
const NUDGE = 0.6;
/** So many times as easy to see is worth a word. */
const BRIGHTER = 1.25;

/** What people would call it, the most important first. Nothing for what nobody would notice. */
export function whatChanged(from: Stand, to: Stand): What[] {
  const what: What[] = [];
  const higher = heights.findIndex(([, height]) => height === to.height) - heights.findIndex(([, height]) => height === from.height);
  const isElsewhere = exact.length(to.x - from.x, to.z - from.z) >= NUDGE;
  if (higher !== 0) what.push(higher > 0 ? 'up' : 'down');
  else if (to.piece !== from.piece) what.push('moved');
  else if (isElsewhere) what.push('shelf');
  if (to.price !== from.price) what.push(to.price > from.price ? 'dearer' : 'cheaper');
  const brighter = lightFactor(to.light) / lightFactor(from.light);
  if (brighter >= BRIGHTER) what.push('lighter');
  if (brighter <= 1 / BRIGHTER) what.push('darker');
  if (to.wide >= from.wide * 1.5) what.push('wider');
  if (to.wide <= from.wide / 1.5) what.push('narrower');
  // Whoever puts biscuits beside the tea has moved the biscuits, not the tea.
  if (what.length > 0 && to.beside !== null && to.beside !== from.beside) what.push('paired');
  return what;
}

const today = ({ changes, clock }: WorldState): DayOfTrade => {
  const last = changes.days.at(-1);
  if (last?.day === clock.day) return last;
  const day: DayOfTrade = { day: clock.day, hours: [], made: [] };
  changes.days = [...changes.days.filter((known) => known.day < clock.day), day].slice(-DAYS_KEPT);
  return day;
};

/** Compares how things stand with how people found them last, and with how they were in the morning. */
function takeStock(c: SimContext, since: number): void {
  const { stood, priced } = c.state.changes;
  const { made } = today(c.state);
  for (const [product, to] of Object.entries(standsNow(c, stood))) {
    const at = made.findIndex((change) => change.product === product);
    const known = made[at];
    const last = stood[product];
    if (!priced.includes(product)) for (const stand of [last, known?.from, known?.to]) if (stand) stand.price = to.price;
    if (last && last.beside === to.beside && whatChanged(last, to).length === 0) continue;
    stood[product] = to;
    const from = known ? known.from : (last ?? null);
    const isBack = from !== null && whatChanged(from, to).length === 0;
    if (isBack && known) made.splice(at, 1);
    if (isBack) continue;
    // The state is plain JSON: nothing in it may be the same object twice.
    if (known) Object.assign(known, { to: { ...to }, since });
    else made.push({ product, from, to: { ...to }, since });
  }
}

/* ------------------------------------------------------------------ hour by hour */

/** Goods people have found here before and cannot find now. */
function missing({ shop, changes: { stood } }: WorldState): ProductId[] {
  const there = new Set<ProductId>();
  for (const { slots } of Object.values(shop.furniture)) for (const { product, count } of slots.flat()) if (product && count > 0) there.add(product);
  return Object.keys(stood).filter((product) => !there.has(product));
}

function beginHour({ state }: SimContext, hour: number): void {
  today(state).hours.push({ hour, people: 0, goods: {}, out: missing(state) });
}

/** What the statistics of the day have more than the hours before. */
function endHour({ state }: SimContext): void {
  const { day, hours } = today(state);
  const now = hours.at(-1);
  const stats = statsOf(state, day);
  if (!now || !stats) return;
  const earlier = hours.slice(0, -1);
  now.people = stats.visitors - earlier.reduce((sum, { people }) => sum + people, 0);
  for (const [product, { looks, sold }] of Object.entries(stats.products)) {
    const had = (what: 0 | 1) => earlier.reduce((sum, { goods }) => sum + (goods[product]?.[what] ?? 0), 0);
    const count: Count = [looks - had(0), sold - had(1), now.goods[product]?.[2] ?? 0];
    if (count.some((many) => many !== 0)) now.goods[product] = count;
  }
  now.out = [...new Set([...now.out, ...missing(state)])];
}

const hourNow = ({ clock }: WorldState) => Math.floor(clock.time / HOUR);

export const changes: SimSystem = {
  id: 'changes',
  part: 'statistics',

  init(c) {
    c.state.changes = { stood: {}, priced: [], days: [] };
    c.state.changes.stood = standsNow(c, {});
    // A shop from an older build that is loaded in the middle of the day.
    if (c.state.clock.phase === 'open' || c.state.clock.phase === 'closing') beginHour(c, hourNow(c.state));
  },

  tick(c) {
    const { phase, time, pace } = c.state.clock;
    if (phase === 'open' && Math.floor(time / EVERY) > Math.floor((time - pace) / EVERY)) takeStock(c, hourNow(c.state) + 1);
  },

  on: {
    'phase.changed'(c, { from, to }) {
      if (to === 'open') {
        takeStock(c, hourNow(c.state));
        beginHour(c, hourNow(c.state));
      }
      if (to === 'evening' && (from === 'open' || from === 'closing')) {
        endHour(c);
        c.state.changes.priced = [];
      }
    },
    'hour.struck'(c, { hour }) {
      endHour(c);
      beginHour(c, hour);
    },
    'price.changed'({ state: { changes: { priced } } }, { product, cause }) {
      if (cause === 'hand' && !priced.includes(product)) priced.push(product);
    },
    'price.ruled'({ state: { changes: { priced }, prices } }, { department }) {
      for (const product of Object.keys(prices.tags)) {
        if (!prices.tags[product]?.byHand && products.has(product) && departmentOf(product) === department && !priced.includes(product)) priced.push(product);
      }
    },
    'shopper.paired'({ state }, { product }) {
      const now = today(state).hours.at(-1);
      if (now) (now.goods[product] ??= [0, 0, 0])[2]++;
    },
  },
};

/* ------------------------------------------------------------------ for the day sheet */

export interface SmallChange {
  /** One product, or all on a shelf that was moved or lit as a whole. */
  products: ProductId[];
  /** The day on which it was made. */
  day: number;
  /** Empty for goods that were not in the shop before. */
  what: What[];
  from: Stand | null;
  to: Stand;
  /** The same hours of two days, and those who came in then. No `before` if there is nothing to compare with. */
  before: Figures | null;
  after: Figures;
  hours: { from: number; to: number };
  /** What it did, with as many people on both days: null if there were too few to tell, or nothing to compare with. */
  looks: Effect | null;
  sold: Effect | null;
}

export interface Figures {
  people: number;
  looks: number;
  sold: number;
  /** How often somebody took it because of something else that goes with it. */
  paired: number;
}

export type Effect = 'more' | 'fewer' | 'same';

/** Fewer people than this on one of the two days say nothing. */
const FEW_PEOPLE = 4;
/** A difference has to be so many times as large as chance alone makes it on an ordinary day. One basket holds two of a thing now and then, so sales jump more than looks. */
const CERTAIN = { looks: 1.6, sold: 2 };

/** How sure one can be that two counts differ: 0 if they are the same for each person, below 0 for fewer. */
function difference(before: Figures, after: Figures, what: 'looks' | 'sold'): number {
  const spread = exact.length(Math.sqrt(before[what]) / before.people, Math.sqrt(after[what]) / after.people);
  return spread === 0 ? 0 : (after[what] / after.people - before[what] / before.people) / spread;
}

function effectOf(before: Figures, after: Figures, what: 'looks' | 'sold'): Effect {
  const certain = difference(before, after, what);
  return certain >= CERTAIN[what] ? 'more' : certain <= -CERTAIN[what] ? 'fewer' : 'same';
}

/** Whoever fills an empty slot has given something more room without a thought. It is worth a word only if it did something. */
const isByTheWay = ({ what, looks, sold }: SmallChange): boolean =>
  what.length > 0 && what.every((one) => one === 'wider' || one === 'narrower') && [looks, sold].every((effect) => effect === null || effect === 'same');

/** What was changed on a day or on the day before, and what it did: what is most certain first. */
export function smallChanges({ changes: { days } }: Pick<WorldState, 'changes'>, day: number): SmallChange[] {
  const dayOf = (which: number) => days.find((known) => known.day === which);
  const [now, yesterday, earlier] = [dayOf(day), dayOf(day - 1), dayOf(day - 2)];
  if (!now) return [];
  const isNew = (change: ChangeMade) => !now.made.some(({ product }) => product === change.product);
  const lines = [
    ...together(now.made).map((made) => compare(made, now, yesterday)),
    // Who tried something yesterday wants to know what a whole day of it brings. Goods that were new have nothing to be compared with.
    ...(earlier && yesterday ? together(yesterday.made.filter((change) => isNew(change) && change.from !== null)).map((made) => compare(made, now, earlier, yesterday.day)) : []),
  ];
  const weight = ({ before, looks, sold, after, day: made }: SmallChange) => {
    const own = made === day ? 0.5 : 0;
    if (!before) return after.people < FEW_PEOPLE ? -2 : -1 + Math.min(0.9, after.looks / 100);
    if (looks === null || sold === null) return -3 + own;
    return Math.max(Math.abs(difference(before, after, 'looks')), Math.abs(difference(before, after, 'sold'))) + own;
  };
  return lines.filter((line) => !isByTheWay(line)).toSorted((a, b) => weight(b) - weight(a));
}

/** What was done to a whole shelf at once is one change. */
function together(made: readonly ChangeMade[]): ChangeMade[][] {
  const keyOf = ({ product, from, to, since }: ChangeMade) => {
    const what = from ? whatChanged(from, to) : [];
    const [first] = what;
    const isWhole = from?.piece === to.piece && (first === 'shelf' || ((first === 'lighter' || first === 'darker') && what.length === 1));
    return isWhole ? `${to.piece} ${first} ${since}` : product;
  };
  return [...groupBy(made, keyOf).values()];
}

/** `then` is the day before the change, `now` a day after it: both with it and without it all day long, or for the same part of the day. */
function compare(made: readonly ChangeMade[], now: DayOfTrade, then: DayOfTrade | undefined, day = now.day): SmallChange {
  const [{ from, to, since }] = made as [ChangeMade];
  const goods = made.map(({ product }) => product);
  const hasAll = (hour: HourOfTrade | undefined): hour is HourOfTrade => hour !== undefined && !goods.some((product) => hour.out.includes(product));
  const start = Math.max(day === now.day ? since : 0, ...(then?.made ?? []).filter(({ product }) => goods.includes(product)).map((change) => change.since));
  const isAlone = from === null || !then;
  const earlier = (hour: number) => then?.hours.find((other) => other.hour === hour);
  const nowHours = now.hours.filter((hour) => hour.hour >= start && (isAlone || (hasAll(hour) && hasAll(earlier(hour.hour)))));
  const sum = (hours: readonly HourOfTrade[]): Figures => {
    const all = (of: 0 | 1 | 2) => hours.reduce((total, hour) => total + goods.reduce((many, product) => many + (hour.goods[product]?.[of] ?? 0), 0), 0);
    return { people: hours.reduce((total, { people }) => total + people, 0), looks: all(0), sold: all(1), paired: all(2) };
  };
  const after = sum(nowHours);
  const before = isAlone ? null : sum(nowHours.flatMap(({ hour }) => earlier(hour) ?? []));
  const canTell = before !== null && Math.min(before.people, after.people) >= FEW_PEOPLE;
  const hours = nowHours.map(({ hour }) => hour);
  return {
    products: goods, day, what: from ? whatChanged(from, to) : [], from, to, before, after,
    hours: { from: Math.min(24, ...hours), to: Math.max(0, ...hours) + 1 },
    looks: canTell ? effectOf(before, after, 'looks') : null,
    sold: canTell ? effectOf(before, after, 'sold') : null,
  };
}
