/** What Dot writes beside the day sheet: the first thing that is true, in the order of what is worth most to know. */
import { groups, products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import { inShort } from '../../data/text/daysheet';
import { called, onMisses, remarks } from '../../data/text/dot.slice';
import { capitalise } from '../../shared/text';
import type { World } from '../../sim/look/heights';
import type { Missed } from '../../sim/look/report';
import type { DaySheet } from '../../sim/state/daysheet';
import { weekOf } from '../../sim/state/money';
import type { SmallChange, What } from '../../sim/systems/changes';

/** So many have to go without a thing before Dot takes up her pen, and so large a part of all. */
const WORTH_A_WORD = { people: 2, share: 0.1 };
/** So large a part of all who came is hardly anybody less than all. */
const NEARLY_ALL = 0.9;
/** Of fewer people nobody says "all of them". */
const A_FEW = 8;
/** So many people have to take both before it is a pair. */
const PAIR_FROM = 2;
/** So many looks for nothing are no chance any more. */
export const MANY_LOOKS = 4;
/** And with so many one begins to wonder. */
const A_RIDDLE = 9;
/** So many people are a crowd. */
const A_CROWD = 40;
/** Of an ordinary day of eleven hours eight are a whole one, and of a short Sunday as large a part. */
const WHOLE = 8 / 11;

export const nameOf = (product: ProductId) => products.get(product).name;
export const saidOf = (product: ProductId) => called[product] ?? nameOf(product).toLowerCase();
export const groupName = (group: GroupId) => inShort[group] ?? groups.get(group).name.toLowerCase();
export const isPair = ({ what, to, after }: SmallChange) => what.includes('paired') && to.beside !== null && after.paired >= PAIR_FROM;

/** What stands on the sheet, for whoever writes beside it: nothing else is worth a word. */
export interface OnSheet {
  sheet: DaySheet;
  changes: readonly SmallChange[];
  misses: readonly Missed[];
  /** So many found all they came for. */
  found: number;
  ignored: { product: ProductId; looks: number } | null;
  dark: ProductId | null;
}

type Said = [list: readonly string[], goods?: string, partner?: string];

/** Everything that is true on this evening for the same reason: from day to day they take turns. */
export function remarksOn(world: World, on: OnSheet): string[] {
  const [list, goods = '', partner = ''] = whatToSay(world, on);
  return list.map((text) => capitalise(text.replace('{goods}', goods).replace('{partner}', partner)));
}

function whatToSay(world: World, { sheet, changes, misses, found, ignored, dark }: OnSheet): Said {
  const { state } = world;
  const { day, visitors, buyers } = sheet;
  if (weekOf(day) === 1 && sheet.costs.some(({ category }) => category === 'rent')) return [sheet.cashAfter < 0 ? remarks.rentShort : remarks.rent];
  if (visitors === 0) return [remarks.shut];
  if (buyers === 0) return [remarks.empty];
  if (state.clock.time - state.clock.opens < WHOLE * (state.clock.closes - state.clock.opens)) return [state.stats.days.length <= 1 ? remarks.firstShort : remarks.short];

  if (visitors >= A_FEW && found >= NEARLY_ALL * visitors) return [remarks.allFound];
  // The first time in weeks that there were so many: that is what one talks about upstairs.
  if (visitors >= A_CROWD && state.stats.days.every((one) => one.day === day || one.visitors < Math.min(A_CROWD, visitors))) return [remarks.busy];

  const find = (wanted: (change: SmallChange) => boolean) => changes.find(wanted);
  const pair = find(isPair);
  if (pair) return [remarks.paired, saidOf(pair.products[0] as ProductId), groupName(pair.to.beside as GroupId)];
  // What sold better comes before what was only seen more.
  const praised = changes.filter((change) => praise(change) !== null);
  const good = praised.find(({ sold }) => sold === 'more') ?? praised.find(({ looks, sold }) => looks === 'more' && sold === 'same');
  if (good) return [praise(good) ?? [], saidOf(good.products[0] as ProductId)];
  const bad = find((change) => change.sold === 'fewer' || (change.looks === 'fewer' && change.sold === 'same' && !hasSoldMore(change)));
  if (bad) return [blame(bad), saidOf(bad.products[0] as ProductId)];

  if (state.stats.days.length <= 1) return [remarks.first];
  if (misses.some(({ why }) => why === 'waited')) return [remarks.waited];
  if (ignored && ignored.looks >= A_RIDDLE) return [remarks.ignored, saidOf(ignored.product)];
  const none = find(isTheSame);
  if (none) return [isAMove(none.what) ? remarks.nothing : remarks.noMatter, saidOf(none.products[0] as ProductId)];
  for (const { why, count, group } of misses) {
    const list = onMisses[why];
    if (list && count >= Math.max(WORTH_A_WORD.people, WORTH_A_WORD.share * visitors)) return [list, groupName(group)];
  }
  if (dark) return [remarks.dark, saidOf(dark)];
  if (changes.length > 0) return [remarks.early];
  return [remarks.usual];
}

/** Whoever could still put it back where it was. */
const isAMove = (what: readonly What[]) => what.some((one) => ['up', 'down', 'moved', 'shelf'].includes(one));

/** Both numbers stayed as they were, and not only by the measure of chance: the sheet says so in the same words. */
const isTheSame = ({ before, after, looks, sold }: SmallChange) =>
  looks === 'same' && sold === 'same' && before !== null && Math.abs(after.looks - (before.looks * after.people) / before.people) < 3 && Math.abs(after.sold - (before.sold * after.people) / before.people) < 2;

/** Perhaps by chance, but nobody calls that harm. */
const hasSoldMore = ({ before, after }: SmallChange) => before !== null && after.sold * before.people > before.sold * after.people;

/** null: it did well, and nobody knows why. */
function praise({ what, from, to, looks, after }: SmallChange): readonly string[] | null {
  if (what[0] === 'up' && from && (from.height === 'floor' || from.height === 'knees') && (to.height === 'hands' || to.height === 'eyes')) {
    return what.includes('dearer') || what.includes('cheaper') ? remarks.up.slice(0, 1) : remarks.up;
  }
  // "The whole town notices" is for what more people have noticed.
  if (isAMove(what)) return looks === 'more' ? remarks.moved : remarks.moved.slice(1);
  if (what.includes('dearer')) return after.sold > 0 ? remarks.dearer : remarks.tooDear;
  if (what.includes('cheaper')) return remarks.cheaper;
  if (what.includes('lighter')) return remarks.lighter;
  if (what.includes('wider')) return remarks.wider;
  return what.includes('narrower') ? remarks.narrower : null;
}

function blame({ what, sold }: SmallChange): readonly string[] {
  if (what.includes('dearer') && sold === 'fewer') return remarks.tooDear;
  if (isAMove(what)) return remarks.harm;
  return what.includes('narrower') ? remarks.crowdedOut : remarks.harm.slice(1);
}
