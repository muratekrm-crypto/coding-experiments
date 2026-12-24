/** Makes a person out of a kind and a number: how they look, what they want, what they can spend. */
import { groups, products } from '../../data/index';
import { kinds, type KindId } from '../../data/kinds';
import { lists } from '../../data/minds';
import type { GroupId } from '../../data/types';
import { wants } from '../../data/wants';
import { fillPurse } from '../../shared/coins';
import { weekdayOf } from '../../shared/calendar';
import * as exact from '../../shared/exact';
import type { World } from '../look/heights';
import { shelvesOf } from '../look/shelves';
import { exitPoint } from '../nav/places';
import { slotAt } from '../state/displays';
import type { Need, Shopper } from '../state/shoppers';
import type { Exit } from '../state/walking';
import { addBody } from '../systems/bodies';
import type { SimContext, WorldState } from '../types';
import { moodFor } from './appetite';
import { between, luckOf, wholeBetween } from './luck';
import { patienceAtFirst, wayOf } from './pay';

/** What makes somebody. Everything but the kind follows from `luck` unless given. */
export interface PersonWish {
  kind: KindId;
  luck: number;
  from: Exit;
  /** Number of whoever came first in the same group. */
  party?: number;
  /** Their list. Regulars bring their own. */
  needs?: Pick<Need, 'group' | 'units'>[] & Partial<Need>[];
  /** Cents they can spend. */
  money?: number;
  /** Where they are already, and which way they look. */
  at?: { x: number; z: number; heading: number };
}

/** The groups that have a place on the shelves, sold out or not: what people expect to find here. */
export function rangeOf(world: World): Set<GroupId> {
  const range = new Set<GroupId>();
  for (const { place } of shelvesOf(world).all) {
    const product = slotAt(world.state.shop, place)?.product;
    if (product && products.has(product)) range.add(products.get(product).group);
  }
  return range;
}

/**
 * A shopping list. Every group has a number of its own for this person, so that one more group in the shop adds
 * something to the lists and leaves the rest as it was.
 */
export function listFor(world: World, who: { kind: KindId; luck: number }): Need[] {
  const { state } = world;
  const kind = kinds.get(who.kind);
  const range = rangeOf(world);
  const isBig = kind.needs[1] > 1;
  const more = Math.max(0, range.size - lists.after) * (isBig ? 1 : 0.3);
  const many = Math.min(lists.longest, wholeBetween(who, 'needs', kind.needs) + Math.floor(more * lists.grows + luckOf(who, 'grows')));
  const unitsOf = (group: GroupId) => wholeBetween(who, `units ${group}`, wants[group]?.units ?? [1, 1]) + (luckOf(who, `one more ${group}`) < more * lists.fuller ? 1 : 0);
  const rank = (group: GroupId) => {
    const weight = (wants[group]?.need ?? 0) * (kind.liking[group] ?? kind.others) * moodFor(state, group);
    return weight <= 0 ? 0 : exact.pow(luckOf(who, `list ${group}`), 1 / weight);
  };
  const ranked = groups.all.map(({ id }) => ({ id, rank: rank(id) })).toSorted((a, b) => b.rank - a.rank || (a.id < b.id ? -1 : 1));
  const chosen = ranked.filter(({ id }) => range.has(id)).slice(0, many);
  const elsewhere = ranked.find(({ id }) => !range.has(id) && (wants[id]?.need ?? 0) >= lists.ordinary);
  if (elsewhere && isBig && luckOf(who, 'elsewhere') < lists.elsewhere) chosen.push(elsewhere);
  return chosen.map(({ id }) => needOf(id, unitsOf(id), whereItStands(state, who, id)));
}

function needOf(group: GroupId, units: number, known: string | null): Need {
  return { group, product: null, units, got: 0, end: null, known, sure: false, gone: null, later: 0 };
}

/** People who have been here lately remember where things stood, if they stood where one sees them. */
function whereItStands({ looks }: WorldState, who: { kind: KindId; luck: number }, group: GroupId): string | null {
  const place = looks.places[group];
  return place && luckOf(who, `knows ${group}`) < kinds.get(who.kind).knows * place.share ? place.slot : null;
}

/** What they come for, as the shop is now, and how long they look for it. For somebody who was here before the shelves were filled. */
export function decideWhatFor(c: SimContext, shopper: Shopper): void {
  shopper.needs = listFor(c, shopper);
  shopper.searches = searchesOf(shopper);
}

const searchesOf = ({ kind: id, luck, needs }: Pick<Shopper, 'kind' | 'luck' | 'needs'>): number => {
  const { searches, needs: usual } = kinds.get(id);
  return wholeBetween({ luck }, 'searches', searches) + Math.max(0, needs.length - usual[1]);
};

/** How fast they walk: metres per second. */
export const paceOf = (who: { kind: KindId; luck: number }): number => Math.round(between(who, 'pace', kinds.get(who.kind).pace) * 100) / 100;

/** Puts somebody at the end of the street, or where the wish says. They do not walk yet. */
export function bringPerson(c: SimContext, wish: PersonWish): Shopper {
  const { state } = c;
  const kind = kinds.get(wish.kind);
  const who = { kind: wish.kind, luck: wish.luck };
  const thrift = Math.round(between(who, 'thrift', kind.thrift) * 100) / 100;
  const isRich = kind.richOn === weekdayOf(state.clock.day);
  const money = wish.money ?? Math.round((between(who, 'purse', kind.purse) * (isRich ? lists.rich : 1)) / 5) * 5;
  const way = wayOf(who as Shopper);
  const height = Math.round(between(who, 'height', kind.height) * 100) / 100;
  const at = exitPoint(wish.from);
  const body = addBody(c, {
    role: 'pedestrian', look: `${wish.kind}-${wish.luck}`, ...at, heading: at.x < 0 ? Math.PI / 2 : -Math.PI / 2, ...wish.at,
    pace: paceOf(who), radius: kind.radius, height, eye: Math.round((height - 0.12) * 100) / 100,
    purse: fillPurse(c.rng('purses'), way === 'card' ? 500 : money, way === 'card' ? 'round' : way),
  });
  const needs = wish.needs ? wish.needs.map((need) => ({ ...needOf(need.group, need.units, null), ...need })) : listFor(c, who);
  const shopper: Shopper = {
    id: body.id, kind: wish.kind, luck: wish.luck, party: wish.party ?? body.id, from: wish.from, thrift, money, treats: Math.round(money * kind.treats),
    needs, doing: 'comes', until: 0, blocked: 0, arrived: false, aim: null, thought: null, wishes: [], gaze: null, seen: {}, passed: [], round: [], skipped: [],
    searches: searchesOf({ ...who, needs }), strolls: wholeBetween(who, 'strolls', kind.strolls), asks: true, helper: null,
    patience: patienceAtFirst(who as Shopper), turn: 0,
    record: { entered: 0, causes: [], prices: 0, priced: 0, light: 0, order: 0, looks: 0, waiting: 1, service: null, units: 0, cents: 0, whims: 0, said: 0, remarks: 0 },
  };
  state.shoppers[body.id] = shopper;
  return shopper;
}
