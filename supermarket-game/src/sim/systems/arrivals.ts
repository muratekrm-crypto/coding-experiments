/** Who comes today, and when. The day is planned when the sign on the door is turned; chance only decides on the faces. */
import { arrivals as rules, name as nameRules } from '../../data/minds';
import { kinds, type Kind, type KindId } from '../../data/kinds';
import { wants } from '../../data/wants';
import { HOUR, WEEKDAYS, weekdayOf } from '../../shared/calendar';
import * as exact from '../../shared/exact';
import { int, random, type Rng } from '../../shared/rng';
import { windowPull } from '../look/pull';
import { shelvesOf } from '../look/shelves';
import type { World } from '../look/heights';
import { bringEarlyOnes, earlyOnes, letIn, whoPays } from '../mind/early';
import { rangeOf } from '../mind/person';
import { keepGoing, wayOf, withRhythm, type Planned } from '../mind/rhythm';
import { slotAt } from '../state/displays';
import type { Exit } from '../state/walking';
import type { SimContext, SimSystem, WorldState } from '../types';
import { sendPerson } from './minds';

export interface ArrivalsState {
  /** Those who will still come today, the next one first. */
  plan: Arrival[];
  /** How many come, compared with the usual number; 0 keeps everybody away. */
  visitors: number;
}

/** One party. */
export interface Arrival {
  /** When they turn into the street, in seconds since midnight. */
  time: number;
  kind: KindId;
  /** Of everybody in it who has not come yet. */
  luck: number[];
  from: Exit;
  /** Number of the first of them, once that one is there. */
  party?: number;
}

declare module '../types' {
  interface WorldState {
    arrivals: ArrivalsState;
  }
  interface NewGame {
    /** How many people come, compared with the usual number: 0 to keep everybody away. 1 unless given. */
    visitors?: number;
  }
}

/** Ticks between two of the same party. */
const APART = 7;

/** Products that stand on the shelves now, sold out or not. */
function productsOnShelves(world: World): number {
  const all = new Set<string>();
  for (const { place } of shelvesOf(world).all) {
    const product = slotAt(world.state.shop, place)?.product;
    if (product) all.add(product);
  }
  return all.size;
}

/** People who will come on a day like this. */
export function visitorsFor(world: World): number {
  const { clock, town, arrivals: { visitors } } = world.state;
  // Nobody knows yet what there is to be had. They come because the lamp is on again.
  if (clock.day === 1) return rules.firstDay.people * visitors;
  const weekday = rules.weekdays[WEEKDAYS.indexOf(weekdayOf(clock.day))] as number;
  const range = exact.pow((productsOnShelves(world) + rules.nextDoor) / (100 + rules.nextDoor), rules.products);
  const name = exact.pow(town.reputation / nameRules.usual, rules.reputation);
  return Math.min(rules.most, rules.visitors * range * name * weekday * windowPull(world) * visitors);
}

/** How much a kind of people finds here of what it likes, 0 to 1. */
function interestOf(world: World, kind: Kind): number {
  let here = 0;
  for (const group of rangeOf(world)) here += ((wants[group]?.need ?? 0) + (wants[group]?.whim ?? 0)) * (kind.liking[group] ?? kind.others);
  return Math.min(1, here / rules.enough);
}

/**
 * Spreads so many people over the day: in every hour as many as the kinds would like, evenly within it, and each kind
 * with its share. Then the day gets its rhythm: src/sim/mind/rhythm.ts. Two days with the same shop differ in their faces
 * and not in their numbers. Those who wait outside already are the first of them.
 */
function planDay(c: SimContext): Arrival[] {
  const { clock } = c.state;
  const isFirst = clock.day === 1;
  const opens = Math.max(clock.time, clock.opens);
  const closes = Math.min(clock.closes - rules.last, isFirst ? rules.firstDay.to * HOUR : Infinity);
  const weekday = WEEKDAYS.indexOf(weekdayOf(clock.day));
  const mean = ({ party: [least, most] }: Kind) => (least + most) / 2;

  /** Parties of each kind in each hour from 8 on, in any measure. */
  const parties = kinds.all.map((kind) => {
    const all = kind.hours.reduce((sum, weight) => sum + weight, 0);
    const share = (kind.share * (kind.weekdays[weekday] as number) * interestOf(c, kind)) / mean(kind) / all;
    return kind.hours.map((weight, i) => share * weight * Math.max(0, Math.min((9 + i) * HOUR, closes) - Math.max((8 + i) * HOUR, opens)));
  });
  const perHour = parties.reduce((sums, hours) => sums.map((sum, i) => sum + (hours[i] as number)), Array.from({ length: 11 }, () => 0));
  const whole = perHour.reduce((sum, weight) => sum + weight, 0);
  const people = parties.reduce((sum, hours, k) => sum + hours.reduce((all, weight) => all + weight, 0) * mean(kinds.all[k] as Kind), 0);
  const waiting = earlyOnes(c);
  if (whole <= 0) return [];

  const dice = c.rng();
  const step = people / visitorsFor(c);
  /** What each kind has to its credit. The one with the most sends the next party. */
  const credit = kinds.all.map(() => random(dice) * 0.5);
  const list: Planned[] = [];
  let along = random(dice) * step;
  perHour.forEach((weight, i) => {
    for (; along < weight; along += step) {
      kinds.all.forEach((_, k) => (credit[k] = (credit[k] as number) + (parties[k]?.[i] ?? 0) / weight));
      const k = credit.indexOf(Math.max(...credit));
      credit[k] = (credit[k] as number) - 1;
      const kind = kinds.all[k] as Kind;
      const hour = 8 + i + along / weight + (random(dice) - 0.5) * rules.jitter;
      list.push({
        door: Math.min(closes, Math.max(opens, hour * HOUR)), kind: kind.id,
        luck: Array.from({ length: int(dice, ...kind.party) }, () => int(dice, 1, 2_147_483_647)),
        from: random(dice) < rules.fromLeft ? 'left' : 'right',
      });
    }
    along -= weight;
  });
  list.sort((a, b) => a.door - b.door);
  for (const { kind } of waiting) {
    const same = list.findIndex((party) => party.kind === kind && party.luck.length === 1);
    list.splice(Math.max(0, same >= 0 ? same : list.findIndex(({ luck }) => luck.length === 1)), 1);
  }
  if (isFirst) letThemPay(list, dice);
  // Those who wait come in at once, and count for the pauses.
  const here = waiting.map(({ kind, luck, from }): Planned => ({ door: opens, kind, luck: [luck], from }));
  const day = withRhythm(c, [...here, ...list], dice, {
    hours: isFirst ? rules.wave.hoursOfFirst : rules.wave.hours, weights: perHour, ...(isFirst && { first: rules.firstDay.first }),
  });
  const lucks = new Set(waiting.map(({ luck }) => luck));
  return day.flatMap(({ door, ...party }) => (party.luck.some((one) => lucks.has(one)) ? [] : [{ time: Math.round(door - wayOf(party) * clock.pace * 10), ...party }])).toSorted((a, b) => a.time - b.time);
}

/** The first morning is for learning the till: the first has it right, and stands outside already; the second comes alone and needs change. */
function letThemPay(list: Planned[], dice: Rng): void {
  rules.firstDay.pays.slice(1).forEach((way, i) => {
    const isFit = ({ kind, luck }: Planned) => luck.length === 1 && (kinds.get(kind).pays[way] ?? 0) > 0;
    const [here, other] = [list[i], list.find((party, k) => k >= i && isFit(party))];
    if (!here || !other) return;
    const { kind } = other;
    Object.assign(other, { kind: here.kind, luck: here.luck });
    Object.assign(here, { kind, luck: [whoPays(dice, way, kind).luck] });
  });
}

export const arrivals: SimSystem = {
  id: 'arrivals',
  part: 'arrivals',

  init(c, { visitors = 1 }) {
    c.state.arrivals = { plan: [], visitors };
  },

  tick(c) {
    const { clock, arrivals: now } = c.state;
    if (clock.phase === 'morning' && now.visitors > 0 && Object.keys(c.state.shoppers).length === 0) bringEarlyOnes(c);
    if (clock.phase !== 'open') return;
    keepGoing(c);
    const [next] = now.plan;
    if (!next || next.time > clock.time) return;
    if (c.state.tick % APART !== 0) return;
    const [luck, ...others] = next.luck;
    if (luck === undefined) {
      now.plan.shift();
      return;
    }
    const { id } = sendPerson(c, { kind: next.kind, luck, from: next.from, ...(next.party ? { party: next.party } : {}) });
    if (others.length === 0) now.plan.shift();
    else Object.assign(next, { luck: others, party: next.party ?? id });
  },

  on: {
    'phase.changed'(c, { from, to }) {
      const { arrivals: now } = c.state;
      if (to === 'open' && from === 'morning') {
        if (now.visitors > 0 && earlyOnes(c).length === 0) bringEarlyOnes(c);
        now.plan = now.visitors > 0 ? planDay(c) : [];
        for (const shopper of earlyOnes(c)) letIn(c, shopper);
      }
      if (to !== 'open') now.plan = [];
    },
  },
};

/** Nobody will come any more today: everybody who wanted to has been here, and has gone. */
export function wasLastGuest({ clock, arrivals: { plan }, shoppers, stats: { today } }: WorldState): boolean {
  return clock.phase === 'open' && plan.length === 0 && today.visitors > 0 && !Object.values(shoppers).some(({ doing }) => doing !== 'away');
}
