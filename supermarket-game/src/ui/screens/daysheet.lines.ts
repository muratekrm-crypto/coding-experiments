/** What stands on the day sheet, line by line, and what Dot writes beside it. Nothing here draws. */
import { lightWords } from '../../data/attention';
import { groups, products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import { categoryWords, changeWords, dotOnMisses, dotOnNone, dotOnSmallOnes, dotTooEarly, inShort, outcomes, outcomeWords, sheetWords as words } from '../../data/text/daysheet';
import { called, remarks } from '../../data/text/dot.slice';
import { reasons } from '../../data/text/reasons';
import { capitalise, plural } from '../../shared/text';
import { clockText, dayOfSeason, seasonOf, weekdayOf, yearOf } from '../../shared/calendar';
import type { World } from '../../sim/look/heights';
import { darkestCorner, isForChildren, mainMisses, mostLookedAtNeverBought, type Missed } from '../../sim/look/report';
import type { Miss } from '../../sim/state/looks';
import { daySheet, type DaySheet } from '../../sim/state/daysheet';
import { smallChanges, type SmallChange } from '../../sim/systems/changes';
import { florins } from '../money';

export type SheetLine =
  | { kind: 'head'; shop: string; street: string }
  /** `till`: cents in the till once this line is counted. */
  | { kind: 'entry'; name: string; value: string; strong?: boolean; till?: number }
  /** "tea (7)": so many went without it, "too low": and why. */
  | { kind: 'miss'; goods: string; why: string }
  | { kind: 'rule'; weight: 'hair' | 'line' | 'double' }
  | { kind: 'title'; text: string }
  | ChangeLine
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
  /** Cents earned, and the name of the day. */
  profit: number;
  weekday: string;
}

const MOST_CHANGES = 3;
const MOST_MISSES = 4;
/** So many have to go without a thing before Dot takes up her pen. */
const WORTH_A_WORD = 2;
/** So many people have to take both before it is a pair. */
const PAIR_FROM = 2;
const DAYS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

const nameOf = (product: ProductId) => products.get(product).name;
const saidOf = (product: ProductId) => called[product] ?? nameOf(product).toLowerCase();
const groupName = (group: GroupId) => inShort[group] ?? groups.get(group).name.toLowerCase();

/** The sheet of the last finished day. null as long as there is none. */
export function sheetOf(world: World, day: number): Sheet | null {
  const sheet = daySheet(world.state, day);
  if (!sheet?.isClosed) return null;
  const changes = smallChanges(world.state, day).slice(0, MOST_CHANGES);
  const misses = missesOn(world, changes);
  const hints = hintsOn(world, misses);
  const lines: SheetLine[] = [
    { kind: 'head', shop: words.shop, street: words.street },
    { kind: 'entry', name: dateOf(day), value: clockText(world.state.clock.time) },
    { kind: 'rule', weight: 'line' },
    ...moneyOf(sheet),
    { kind: 'rule', weight: 'hair' },
    ...peopleOf(world, sheet, misses),
    { kind: 'rule', weight: 'double' },
    ...changesOf(changes),
    { kind: 'rule', weight: 'hair' },
    { kind: 'entry', name: words.ignored, value: hints.ignored ? `${nameOf(hints.ignored.product)}, ${plural(hints.ignored.looks, 'look')}` : words.noIgnored },
    { kind: 'entry', name: words.dark, value: hints.dark ? `by the ${nameOf(hints.dark)}` : words.noDark },
  ];
  return { day, lines, remark: remarkOn(world, sheet, changes, misses, hints), profit: sheet.profit, weekday: DAYS[weekdayOf(day)] };
}

function dateOf(day: number): string {
  const year = yearOf(day) > 1 ? `, year ${yearOf(day)}` : '';
  return `${DAYS[weekdayOf(day)]}, ${capitalise(seasonOf(day))} ${dayOfSeason(day)}${year}`;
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
    { kind: 'entry', name: words.people, value: String(visitors) },
    { kind: 'entry', name: words.bought, value: String(buyers) },
    { kind: 'entry', name: words.found, value: String(foundAll(world)) },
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
function hintsOn(world: World, misses: readonly Missed[]): Hints {
  const inDark = new Set(misses.filter(({ why }) => why === 'dark').map(({ group }) => group));
  const corner = darkestCorner(world);
  const goods = corner?.isDark ? corner.products : [];
  // By day it may have been darker than it is tonight: then it is the place where something was missed.
  const elsewhere = products.all.filter(({ id, group }) => inDark.has(group) && world.state.stats.days.at(-1)?.products[id]).map(({ id }) => id);
  const [dark = null] = [...goods.filter((product) => inDark.has(products.get(product).group)), ...goods, ...elsewhere];
  return {
    ignored: mostLookedAtNeverBought(world, misses.filter(({ why }) => UNSEEN.has(why)).map(({ group }) => group)),
    dark,
  };
}

/* ------------------------------------------------------------------ small changes */

function changesOf(changes: readonly SmallChange[]): SheetLine[] {
  const title: SheetLine = { kind: 'title', text: words.changes };
  if (changes.length === 0) return [title, { kind: 'say', text: words.untouched }];
  return [title, ...changes.map(lineOf), ...(changes.every(({ before }) => !before) ? [{ kind: 'say', text: words.tomorrow } as const] : [])];
}

function lineOf(change: SmallChange): ChangeLine {
  const { products: goods, before, after } = change;
  const [first = ''] = goods;
  return {
    kind: 'change',
    name: goods.length > 1 ? changeWords.more(nameOf(first), goods.length - 1) : nameOf(first),
    how: howOf(change),
    looks: { before: before?.looks ?? null, now: after.looks },
    sold: { before: before?.sold ?? null, now: after.sold },
    outcome: outcomeOf(change),
    pair: isPair(change) ? `${saidOf(first)} + ${groupName(change.to.beside as GroupId)}` : null,
  };
}

const isPair = ({ what, to, after }: SmallChange) => what.includes('paired') && to.beside !== null && after.paired >= PAIR_FROM;

/** Two things at most: where it went, and what stands there. */
function howOf({ what, from, to }: SmallChange): string {
  if (!from) return changeWords.fresh;
  const said = what.map((one) => {
    if (one === 'up' || one === 'down') return changeWords[one](to.height);
    if (one === 'dearer' || one === 'cheaper') return changeWords[one](florins(from.price), florins(to.price));
    if (one === 'paired') return changeWords.paired(groupName(to.beside as GroupId));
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

/* ------------------------------------------------------------------ Dot */

/** The first that is true, in the order of what is worth most to know. Whatever she writes about stands on the sheet. */
function remarkOn(world: World, { day, visitors, buyers }: DaySheet, changes: readonly SmallChange[], misses: readonly Missed[], { ignored, dark }: Hints): string {
  const { state } = world;
  const find = (wanted: (change: SmallChange) => boolean) => changes.find(wanted);
  const pair = find(isPair);
  // What sold better comes before what was only seen more.
  const good = find(({ sold }) => sold === 'more') ?? find(({ looks: seen, sold }) => seen === 'more' && sold === 'same');
  const bad = find(({ sold, looks: seen }) => sold === 'fewer' || (seen === 'fewer' && sold !== 'more'));
  const none = find(({ sold, looks: seen }) => sold === 'same' && seen === 'same');
  const say = (list: readonly string[], goods = '', partner = '') => capitalise((list[day % list.length] ?? list[0] ?? '').replace('{goods}', goods).replace('{partner}', partner));
  if (visitors === 0) return say(remarks.shut);
  if (buyers === 0) return say(remarks.empty);
  if (pair) return say(remarks.paired, saidOf(pair.products[0] as ProductId), groupName(pair.to.beside as GroupId));
  if (good) return say(good.what[0] === 'up' ? remarks.up : good.what[0] === 'dearer' ? remarks.dearer : remarks.worked, saidOf(good.products[0] as ProductId));
  if (bad) return say(bad.what[0] === 'dearer' ? remarks.tooDear : remarks.harm, saidOf(bad.products[0] as ProductId));
  if (state.stats.days.length <= 1) return say(remarks.first);
  if (foundAll(world) >= visitors) return say(dotOnNone);
  if (misses.some(({ why }) => why === 'waited')) return say(remarks.waited);
  if (none) return say(remarks.nothing);
  const [first] = misses;
  if (first && first.count >= WORTH_A_WORD) {
    const isForSmallOnes = first.why === 'too_high' && isForChildren(first.group);
    return say(first.why === 'sold_out' ? remarks.soldOut : isForSmallOnes ? dotOnSmallOnes : (dotOnMisses[first.why] ?? remarks.usual), groupName(first.group));
  }
  if (dark) return say(remarks.dark, saidOf(dark));
  if (ignored && ignored.looks >= 4) return say(remarks.ignored, saidOf(ignored.product));
  if (changes.length > 0) return say(dotTooEarly);
  return say(visitors >= 25 ? remarks.busy : remarks.usual);
}
