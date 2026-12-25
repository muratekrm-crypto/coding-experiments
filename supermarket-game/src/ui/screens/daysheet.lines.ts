/** What stands on the day sheet, line by line, and what Dot writes beside it. Nothing here draws. */
import { lightWords } from '../../data/attention';
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import { aheadWords, categoryWords, changeWords, dayNames, outcomes, outcomeWords, sheetWords as words } from '../../data/text/daysheet';
import { reasons } from '../../data/text/reasons';
import { capitalise, plural } from '../../shared/text';
import { clockText, dayOfSeason, seasonOf, weekdayOf, yearOf } from '../../shared/calendar';
import type { World } from '../../sim/look/heights';
import { darkestCorner, isForChildren, mainMisses, mostLookedAtNeverBought, type Missed } from '../../sim/look/report';
import { shelvesOf } from '../../sim/look/shelves';
import { slotAt } from '../../sim/state/displays';
import type { Miss } from '../../sim/state/looks';
import { daySheet, type DaySheet } from '../../sim/state/daysheet';
import { smallChanges, type SmallChange } from '../../sim/systems/changes';
import { florins } from '../money';
import { aheadOf, type AheadLine } from './daysheet.ahead';
import { groupName, isPair, MANY_LOOKS, nameOf, remarksOn, saidOf } from './daysheet.remark';

export type SheetLine =
  | { kind: 'head'; shop: string }
  /** `till`: cents in the till once this line is counted. */
  | { kind: 'entry'; name: string; value: string; strong?: boolean; till?: number }
  /** A few numbers side by side. */
  | { kind: 'count'; of: { name: string; value: number }[] }
  /** "tea (7)": so many went without it, "too low": and why. */
  | { kind: 'miss'; goods: string; why: string }
  | { kind: 'rule'; weight: 'hair' | 'line' | 'double' }
  | { kind: 'title'; text: string }
  | ChangeLine
  | AheadLine
  | { kind: 'say'; text: string };

export interface ChangeLine {
  kind: 'change';
  /** "Breakfast Tea" */
  name: string;
  /** "to eye level, next to the biscuits" */
  how: string;
  /** Before and now; without `before` there was no day to compare with. */
  looks: { before: number | null; now: number };
  sold: { before: number | null; now: number };
  /** null: there was no day to compare with. */
  outcome: string | null;
  /** Two that belong together were found: "tea + biscuits". */
  pair: string | null;
}

export interface Sheet {
  day: number;
  lines: SheetLine[];
  /** What Dot has to say about it. */
  remark: string;
  /** All she might have said tonight for the same reason. They take turns. */
  remarks: string[];
  /** Cents earned, and the name of the day. */
  profit: number;
  weekday: string;
}

const MOST_CHANGES = 3;
const MOST_MISSES = 4;

/** The sheet of the last finished day. null as long as there is none. */
export function sheetOf(world: World, day: number): Sheet | null {
  const sheet = daySheet(world.state, day);
  if (!sheet?.isClosed) return null;
  const changes = smallChanges(world.state, day).slice(0, MOST_CHANGES);
  const misses = missesOn(world, changes);
  const hints = hintsOn(world, misses, changes);
  const ahead = aheadOf(world.state, day);
  const lines: SheetLine[] = [
    { kind: 'head', shop: words.shop },
    { kind: 'entry', name: dateOf(day), value: clockText(world.state.clock.time) },
    { kind: 'rule', weight: 'line' },
    ...moneyOf(sheet),
    { kind: 'rule', weight: 'hair' },
    ...peopleOf(world, sheet, misses),
    { kind: 'rule', weight: 'double' },
    ...changesOf(world, changes),
    ...hintLines(hints),
    ...(ahead.length > 0 ? [{ kind: 'rule', weight: 'double' } as const, { kind: 'title', text: aheadWords.title } as const, ...ahead] : []),
  ];
  const remarks = remarksOn(world, { sheet, changes, misses, found: foundAll(world), ...hints });
  return { day, lines, remark: remarks[day % remarks.length] ?? '', remarks, profit: sheet.profit, weekday: dayNames[weekdayOf(day)] };
}

function dateOf(day: number): string {
  const year = yearOf(day) > 1 ? `, year ${yearOf(day)}` : '';
  return `${dayNames[weekdayOf(day)]}, ${capitalise(seasonOf(day))} ${dayOfSeason(day)}${year}`;
}

/** From the money of the morning to that of the evening: it adds up. */
function moneyOf(sheet: DaySheet): SheetLine[] {
  const { cashBefore, cashAfter, takings, otherIncome, costs, spentOnGoods, invested, profit } = sheet;
  const moves: [name: string, cents: number][] = [
    [words.sales, takings],
    ...otherIncome.map(({ category, cents }): [string, number] => [categoryWords[category] ?? capitalise(category), cents]),
    [words.goods, -spentOnGoods],
    [words.invested, -invested],
    ...costs.map(({ category, cents }): [string, number] => [categoryWords[category] ?? capitalise(category), -cents]),
  ];
  moves.push([words.other, cashAfter - cashBefore - moves.reduce((sum, [, cents]) => sum + cents, 0)]);
  const entry = (name: string, cents: number, strong = false): Extract<SheetLine, { kind: 'entry' }> => ({ kind: 'entry', name, value: florins(cents), ...(strong && { strong }) });
  let till = cashBefore;
  return [
    { ...entry(words.morning, cashBefore), till },
    ...moves.filter(([name, cents]) => cents !== 0 || name === words.sales).map(([name, cents]) => ({ ...entry(name, cents), till: (till += cents) })),
    entry(words.evening, cashAfter, true),
    entry(words.earned, profit),
  ];
}

function peopleOf(world: World, { visitors, buyers }: DaySheet, misses: readonly Missed[]): SheetLine[] {
  return [
    { kind: 'count', of: [{ name: words.people, value: visitors }, { name: words.bought, value: buyers }, { name: words.found, value: foundAll(world) }] },
    ...(misses.length > 0 ? [{ kind: 'say', text: words.vain } as const] : []),
    ...misses.map(({ group, why, count }): SheetLine => ({ kind: 'miss', goods: `${groupName(group)} (${count})`, why: reasons[why] })),
  ];
}

/** So many went home with all they came for. */
function foundAll({ state: { looks: { yesterday } } }: World): number {
  return yesterday ? yesterday.visits.count - yesterday.visits.without : 0;
}

/* ------------------------------------------------------------------ what people went without */

/** One line for each thing, the most frequent first. */
function missesOn(world: World, changes: readonly SmallChange[]): Missed[] {
  return mainMisses(world, (missed) => changes.some((change) => isSettledBy(change, missed))).slice(0, MOST_MISSES);
}

/** The morning may have been otherwise, but now it stands where most people see it, or in the light, and the sheet says so two lines below. */
function isSettledBy({ products: goods, what, to }: SmallChange, { group, why }: Missed): boolean {
  if (!goods.some((product) => products.get(product).group === group)) return false;
  const isHeight = why === 'too_low' || (why === 'too_high' && !isForChildren(group));
  if (isHeight) return to.height === 'eyes' && (what.includes('up') || what.includes('down'));
  return why === 'dark' && what.includes('lighter') && to.light >= lightWords.lit;
}

/** For these reasons nobody has seen the goods, so they are not the ones that everybody looked at. */
const UNSEEN: ReadonlySet<Miss> = new Set(['too_high', 'too_low', 'dark', 'untidy', 'few', 'misplaced', 'overlooked', 'not_passed']);

interface Hints {
  ignored: { product: ProductId; looks: number } | null;
  /** What stands in the darkest corner. */
  dark: ProductId | null;
}

/** The last two lines, in keeping with those above them. */
function hintsOn(world: World, misses: readonly Missed[], changes: readonly SmallChange[]): Hints {
  const inDark = new Set(misses.filter(({ why }) => why === 'dark').map(({ group }) => group));
  const corner = darkestCorner(world);
  const goods = corner?.isDark ? corner.products : [];
  // By day it may have been darker than it is tonight: then it is the place where something was missed.
  const elsewhere = products.all.filter(({ id, group }) => inDark.has(group) && world.state.stats.days.at(-1)?.products[id]).map(({ id }) => id);
  const [dark = null] = [...goods.filter((product) => inDark.has(products.get(product).group)), ...goods, ...elsewhere];
  const ignored = mostLookedAtNeverBought(world, misses.filter(({ why }) => UNSEEN.has(why)).map(({ group }) => group));
  // What was changed has its numbers above, of the hours that can be compared: a second one would contradict them.
  const isAbove = changes.some(({ from, products: about }) => from !== null && about.includes(ignored?.product ?? ''));
  return { ignored: ignored && !isAbove && ignored.looks >= MANY_LOOKS ? ignored : null, dark };
}

/** Only what there is something to say about. */
function hintLines({ ignored, dark }: Hints): SheetLine[] {
  if (!ignored && !dark) return [];
  return [
    { kind: 'rule', weight: 'hair' },
    ...(ignored ? [{ kind: 'entry', name: words.ignored, value: `${nameOf(ignored.product)}, ${plural(ignored.looks, 'look')}` } as const] : []),
    ...(dark ? [{ kind: 'entry', name: words.dark, value: `by the ${nameOf(dark)}` } as const] : []),
  ];
}

/* ------------------------------------------------------------------ small changes */

function changesOf(world: World, changes: readonly SmallChange[]): SheetLine[] {
  const title: SheetLine = { kind: 'title', text: words.changes };
  if (changes.length === 0) return [title, { kind: 'say', text: words.untouched }];
  // What is only new has nothing to compare, and gives way to what has.
  const isPlain = ({ from }: SmallChange) => from === null;
  const plain = changes.filter(isPlain).map(({ products: [product = ''], after: { looks, sold } }): SheetLine => ({ kind: 'entry', name: changeWords.freshly(nameOf(product)), value: `${plural(looks, 'look')}, ${sold} ${words.sold}` }));
  return [title, ...changes.filter((change) => !isPlain(change)).map((change) => lineOf(world, change)), ...plain, ...(changes.every(({ before }) => !before) ? [{ kind: 'say', text: words.tomorrow } as const] : [])];
}

function lineOf(world: World, change: SmallChange): ChangeLine {
  const { products: goods, before, after } = change;
  const [first = ''] = goods;
  return {
    kind: 'change',
    name: goods.length > 1 ? changeWords.more(nameOf(first), goods.length - 1) : nameOf(first),
    how: howOf(world, change),
    looks: { before: before?.looks ?? null, now: after.looks },
    sold: { before: before?.sold ?? null, now: after.sold },
    outcome: outcomeOf(change),
    pair: isPair(change) ? `${saidOf(first)} + ${groupName(change.to.beside as GroupId)}` : null,
  };
}

/** Whether both stand on one board of one piece with nothing between them; otherwise they are only near each other. */
function isBeside(world: World, { products: [product], to: { piece, level, beside } }: SmallChange): boolean {
  const { shop } = world.state;
  const rows = shelvesOf(world).all.filter(({ place }) => place.piece === piece && place.level === level).map(({ row }) => row);
  return [...new Set(rows)].some(({ shelves }) => {
    // What is sold out keeps its place, and whatever has one stands between them.
    const row = shelves.filter(({ place }) => place.piece === piece).flatMap(({ place }) => slotAt(shop, place)?.product ?? []);
    return row.some((one, i) => one === product && [row[i - 1], row[i + 1]].some((next) => next !== undefined && products.get(next).group === beside));
  });
}

/** Two things at most: where it went, and what stands there. */
function howOf(world: World, change: SmallChange): string {
  const { what, from, to } = change;
  if (!from) return changeWords.fresh;
  const said = what.map((one) => {
    if (one === 'up' || one === 'down') return changeWords[one](to.height);
    if (one === 'dearer' || one === 'cheaper') return changeWords[one](florins(from.price), florins(to.price));
    if (one === 'paired') return changeWords[isBeside(world, change) ? 'beside' : 'near'](groupName(to.beside as GroupId));
    return changeWords[one];
  });
  // What belongs together is worth more words than the light above it.
  const [first = '', ...others] = said;
  const second = what.includes('paired') ? said[what.indexOf('paired')] : others[0];
  return second && second !== first ? `${first}, ${second}` : first;
}

function outcomeOf(change: SmallChange): string | null {
  const { before, after, looks, sold } = change;
  if (!before) return null;
  if (looks === null || sold === null) return outcomeWords.early;
  if (isPair(change)) return outcomeWords.paired(after.paired);
  if (looks === 'more' && sold === 'more') {
    if (before.looks === 0) return outcomeWords.found;
    // Never more than the numbers beside it say, nor more than there were people for.
    const times = Math.floor(after.looks / before.looks / Math.max(1, after.people / before.people));
    if (times >= 2) return outcomeWords.many(times);
  }
  if (sold === 'same') {
    // The numbers stand beside it: nobody should read "the same" next to two that are not.
    const share = after.people / before.people;
    const sells = Math.abs(after.sold - before.sold * share) >= 2;
    if (looks !== 'same') return sells ? outcomeWords.unsure[looks] : outcomes[looks][sold];
    if (sells || Math.abs(after.looks - before.looks * share) >= 3) return outcomeWords.chance;
  }
  return outcomes[looks][sold];
}

