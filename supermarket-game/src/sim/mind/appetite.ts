/** How much somebody would like to have something: 0.2 to 3 for every group of goods. */
import { appetite as rules, eyes, pairing, pairs } from '../../data/attention';
import { groups, products } from '../../data/index';
import { kinds } from '../../data/kinds';
import type { GroupId } from '../../data/types';
import { wants } from '../../data/wants';
import { HOUR, SEASONS, seasonOf } from '../../shared/calendar';
import * as exact from '../../shared/exact';
import type { World } from '../look/heights';
import { groupNumber, type Shelf } from '../look/shelves';
import { openNeeds, type Shopper } from '../state/shoppers';
import { inHandsOf } from '../state/stats';
import type { WorldState } from '../types';
import { between, luckOf } from './luck';

/**
 * What makes everybody want more or less of a group, as a factor. Weather, headlines, smells and clashes get a line of
 * their own here.
 */
const moods: ((state: WorldState, group: GroupId) => number)[] = [inThisSeason, atThisHour];

function inThisSeason({ clock }: WorldState, group: GroupId): number {
  return wants[group]?.seasons?.[SEASONS.indexOf(seasonOf(clock.day))] ?? 1;
}

function atThisHour({ clock }: WorldState, group: GroupId): number {
  return wants[group]?.hours?.[partOfDay(clock.time)] ?? 1;
}

/** Before 11, until 14, until 17, later. */
function partOfDay(time: number): number {
  const hour = time / HOUR;
  return hour < 11 ? 0 : hour < 14 ? 1 : hour < 17 ? 2 : 3;
}

export function moodFor(state: WorldState, group: GroupId): number {
  return moods.reduce((product, mood) => product * mood(state, group), 1);
}

/** How tempting each group is today at this hour, in the order of the list: the same for everybody, so worked out once. */
interface Today {
  day: number;
  part: number;
  whims: Float64Array;
}

const todays = new WeakMap<object, Today>();

function whimsToday(state: WorldState): Float64Array {
  const { day, time } = state.clock;
  const part = partOfDay(time);
  const known = todays.get(state);
  if (known && known.day === day && known.part === part) return known.whims;
  const whims = Float64Array.from(groups.all, ({ id }) => (wants[id]?.whim ?? 0) * moodFor(state, id));
  todays.set(state, { day, part, whims });
  return whims;
}

const partners = new Map<GroupId, GroupId[]>();
for (const [a, b] of pairs) {
  partners.set(a, [...(partners.get(a) ?? []), b]);
  partners.set(b, [...(partners.get(b) ?? []), a]);
}

function partnersOf(group: GroupId): readonly GroupId[] {
  return partners.get(group) ?? [];
}

/** For every group in the order of the list: what its own eyes want, and those of its child. */
export interface Appetites {
  own: Float64Array;
  child: Float64Array | null;
  /** How good its eyes are for each group. They do not make it want anything. */
  keen: Float64Array;
  /** 1 for those on its list that it has not found yet. */
  looksFor: Uint8Array;
  /** What goes with something it has or wants: with which groups, and whether one of those is in the basket. */
  drawn: (Company | null)[];
  /** 1 for those it has or wants that something else goes with. */
  drawing: Uint8Array;
}

export interface Company {
  by: number[];
  isHad: boolean;
}

interface Known {
  /** What it was worked out for. */
  turn: number;
  now: Appetites;
}

/** What stays the same for a person all their life: their taste in every group, and their eyes for it. */
interface Nature {
  luck: number;
  tastes: Float64Array;
  keen: Float64Array;
}

/** What they would like at this hour if they had nothing and wanted nothing in particular. */
interface Wishful {
  day: number;
  part: number;
  own: Float64Array;
  child: Float64Array | null;
}

const kept = new WeakMap<Shopper, Known>();
const natures = new WeakMap<Shopper, Nature>();
const wishful = new WeakMap<Shopper, Wishful>();

function natureOf(shopper: Shopper): Nature {
  let nature = natures.get(shopper);
  if (!nature || nature.luck !== shopper.luck) {
    const [worst, best] = eyes.keen;
    nature = {
      luck: shopper.luck,
      tastes: Float64Array.from(groups.all, ({ id }) => between(shopper, `taste ${id}`, rules.tastes)),
      keen: Float64Array.from(groups.all, ({ id }) => worst * exact.pow(best / worst, luckOf(shopper, `eyes ${id}`))),
    };
    natures.set(shopper, nature);
  }
  return nature;
}

const within = (value: number) => Math.min(rules.most, Math.max(rules.least, value));

function wishesNow(state: WorldState, shopper: Shopper): Wishful {
  const { day, time } = state.clock;
  const part = partOfDay(time);
  const known = wishful.get(shopper);
  if (known && known.day === day && known.part === part) return known;
  const { liking, others, child } = kinds.get(shopper.kind);
  const { tastes } = natureOf(shopper);
  const general = whimsToday(state).map((whim, i) => whim * (tastes[i] as number));
  const now = {
    day, part,
    own: Float64Array.from(groups.all, ({ id }, i) => within((general[i] as number) * (liking[id] ?? others))),
    child: child ? Float64Array.from(groups.all, ({ id }, i) => within((general[i] as number) * (child.liking[id] ?? child.others))) : null,
  };
  wishful.set(shopper, now);
  // So that it is worked out again.
  kept.delete(shopper);
  return now;
}

/** Worked out again only when something has changed: another hour, something in the basket, something crossed off. */
export function appetitesOf({ state }: World, shopper: Shopper): Appetites {
  const wishes = wishesNow(state, shopper);
  const known = kept.get(shopper);
  if (known && known.turn === shopper.turn) return known.now;
  const now = workOut(state, shopper, wishes);
  kept.set(shopper, { turn: shopper.turn, now });
  return now;
}

function workOut(state: WorldState, shopper: Shopper, wishes: Wishful): Appetites {
  const own = wishes.own.slice();
  const child = wishes.child?.slice() ?? null;
  const had = new Set(inHandsOf(state.bodies[shopper.id]?.hands ?? { left: null, right: null }).map((product) => products.get(product).group));
  for (const group of had) {
    own[groupNumber(group)] = rules.had;
    if (child) child[groupNumber(group)] = rules.had;
  }
  // What they have found already needs no more looking for.
  const looksFor = new Uint8Array(groups.all.length);
  for (const { group, sure } of openNeeds(shopper)) {
    own[groupNumber(group)] = sure ? rules.located : rules.wanted;
    if (!sure) looksFor[groupNumber(group)] = 1;
  }
  return { own, child, keen: natureOf(shopper).keen, looksFor, ...companyFor(shopper, had) };
}

/** What goes with the things somebody has or wants. They look for what is on their list anyway. */
function companyFor(shopper: Shopper, had: ReadonlySet<GroupId>): Pick<Appetites, 'drawn' | 'drawing'> {
  const { thought, aim, wishes } = shopper;
  const listed = new Set(openNeeds(shopper).map(({ group }) => group));
  const wished = [thought, aim, ...wishes].flatMap((one) => (one ? [products.get(one.product).group] : []));
  const drawn = Array.from({ length: groups.all.length }, (): Company | null => null);
  const drawing = new Uint8Array(groups.all.length);
  for (const group of new Set([...had, ...listed, ...wished])) {
    for (const partner of partnersOf(group)) {
      if (had.has(partner) || listed.has(partner)) continue;
      const company = (drawn[groupNumber(partner)] ??= { by: [], isHad: false });
      company.by.push(groupNumber(group));
      company.isHad ||= had.has(group);
      drawing[groupNumber(group)] = 1;
    }
  }
  return { drawn, drawing };
}

/** How much more tempting goods are in this company, and the group that does it: `inSight` has the shelves one sees at the same time. */
export function liftOf({ by, isHad }: Company, shelf: Shelf, inSight: ReadonlyMap<number, readonly Shelf[]>): { factor: number; because: number | null } {
  let factor = isHad ? pairing.had : 1;
  let because = isHad ? (by[0] ?? null) : null;
  for (const group of by) {
    for (const other of inSight.get(group) ?? []) {
      const now = exact.length(other.x - shelf.x, other.z - shelf.z) < pairing.metres ? pairing.beside : pairing.inSight;
      if (now > factor) [factor, because] = [now, group];
    }
  }
  return { factor, because };
}
