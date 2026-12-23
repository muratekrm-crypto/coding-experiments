/** What stands on the day sheet, line by line, and what Dot writes beside it. Nothing here draws. */
import { groups, products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import { categoryWords, changeWords, inShort, outcomes, outcomeWords, sheetWords as words } from '../../data/text/daysheet';
import { called, remarks, type Remark } from '../../data/text/dot.slice';
import { capitalise, plural } from '../../shared/text';
import { clockText, dayOfSeason, seasonOf, weekdayOf, yearOf } from '../../shared/calendar';
import type { World } from '../../sim/look/heights';
import { darkestCorner, missedGoods, mostLookedAtNeverBought } from '../../sim/look/report';
import { daySheet, type DaySheet } from '../../sim/state/daysheet';
import { smallChanges, type SmallChange } from '../../sim/systems/changes';
import { florins } from '../money';

export type SheetLine =
  | { kind: 'head'; shop: string; street: string }
  /** `till`: cents in the till once this line is counted. */
  | { kind: 'entry'; name: string; value: string; strong?: boolean; till?: number }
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
/** So many people have to take both before it is a pair. */
const PAIR_FROM = 2;
const DAYS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

const nameOf = (product: ProductId) => products.get(product).name;
const groupName = (group: GroupId) => inShort[group] ?? groups.get(group).name.toLowerCase();

/** The sheet of the last finished day. null as long as there is none. */
export function sheetOf(world: World, day: number): Sheet | null {
  const sheet = daySheet(world.state, day);
  if (!sheet?.isClosed) return null;
  const changes = smallChanges(world.state, day).slice(0, MOST_CHANGES);
  const lines: SheetLine[] = [
    { kind: 'head', shop: words.shop, street: words.street },
    { kind: 'entry', name: dateOf(day), value: clockText(world.state.clock.time) },
    { kind: 'rule', weight: 'line' },
    ...moneyOf(sheet),
    { kind: 'rule', weight: 'hair' },
    ...peopleOf(world, sheet),
    { kind: 'rule', weight: 'double' },
    ...changesOf(changes),
    { kind: 'rule', weight: 'hair' },
    ...hintsOf(world),
  ];
  return { day, lines, remark: remarkOn(world, sheet, changes), profit: sheet.profit, weekday: DAYS[weekdayOf(day)] };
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

function peopleOf(world: World, { visitors, buyers }: DaySheet): SheetLine[] {
  const { without } = world.state.looks.yesterday?.visits ?? { without: 0 };
  const lines: SheetLine[] = [
    { kind: 'entry', name: words.people, value: String(visitors) },
    { kind: 'entry', name: words.bought, value: String(buyers) },
    { kind: 'entry', name: words.without, value: without === 0 ? words.nobody : String(without) },
  ];
  const list = (isLacking: boolean): string => {
    const counts = new Map<GroupId, number>();
    for (const { group, why, count } of missedGoods(world)) {
      if ((why === 'not_carried' || why === 'sold_out') === isLacking) counts.set(group, (counts.get(group) ?? 0) + count);
    }
    return [...counts].toSorted((a, b) => b[1] - a[1]).slice(0, 3).map(([group, count]) => `${groupName(group)} (${count})`).join(', ');
  };
  for (const [name, value] of [[words.missed, list(false)], [words.lacked, list(true)]] as const) if (value) lines.push({ kind: 'entry', name, value });
  return lines;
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
    pair: isPair(change) ? `${called[first] ?? nameOf(first).toLowerCase()} + ${groupName(change.to.beside as GroupId)}` : null,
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

function hintsOf(world: World): SheetLine[] {
  const ignored = mostLookedAtNeverBought(world);
  const corner = darkestCorner(world);
  const [dark] = corner?.isDark ? corner.products : [];
  return [
    { kind: 'entry', name: words.ignored, value: ignored ? `${nameOf(ignored.product)}, ${plural(ignored.looks, 'look')}` : words.noIgnored },
    { kind: 'entry', name: words.dark, value: dark ? `by the ${nameOf(dark)}` : words.noDark },
  ];
}

/* ------------------------------------------------------------------ Dot */

/** The first that is true, in the order of what is worth most to know. */
function remarkOn(world: World, { day, visitors, buyers }: DaySheet, changes: readonly SmallChange[]): string {
  const { stats, looks } = world.state;
  const find = (wanted: (change: SmallChange) => boolean) => changes.find(wanted);
  const visits = looks.yesterday?.visits;
  const pair = find(isPair);
  const good = find(({ looks: seen, sold }) => sold === 'more' || (seen === 'more' && sold === 'same'));
  const bad = find(({ sold, looks: seen }) => sold === 'fewer' || (seen === 'fewer' && sold !== 'more'));
  const none = find(({ sold, looks: seen }) => sold === 'same' && seen === 'same');
  const corner = darkestCorner(world);
  const ignored = mostLookedAtNeverBought(world);
  const say = (kind: Remark, goods?: ProductId, partner?: GroupId | null): string => {
    const list = remarks[kind];
    const text = (list[day % list.length] ?? list[0])
      .replace('{goods}', goods ? (called[goods] ?? nameOf(goods).toLowerCase()) : '')
      .replace('{partner}', partner ? groupName(partner) : '');
    return capitalise(text);
  };
  if (visitors === 0) return say('shut');
  if (buyers === 0) return say('empty');
  if (pair) return say('paired', pair.products[0], pair.to.beside);
  if (good) return say(good.what[0] === 'up' ? 'up' : good.what[0] === 'dearer' ? 'dearer' : 'worked', good.products[0]);
  if (bad) return say(bad.what[0] === 'dearer' ? 'tooDear' : 'harm', bad.products[0]);
  if (stats.days.length <= 1) return say('first');
  if (visits && visits.count > 0 && visits.waiting / visits.count < 0.4) return say('waited');
  const gone = missedGoods(world).find(({ why, count }) => why === 'sold_out' && count >= 2);
  const goneGoods = gone && products.all.find(({ id, group }) => group === gone.group && stats.days.at(-1)?.products[id]);
  if (goneGoods) return say('soldOut', goneGoods.id);
  if (none) return say('nothing', none.products[0]);
  if (corner?.isDark && corner.products[0]) return say('dark', corner.products[0]);
  if (ignored && ignored.looks >= 4) return say('ignored', ignored.product);
  return say(visitors >= 25 ? 'busy' : 'usual');
}
