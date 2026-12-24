import { makeReady, leaveBehind } from '../boarding.ts';
import { NIGHT, NIGHT_CONTENT, TITLES, WISHES, type Visitor, type WishDef } from '../data/night.ts';
import type { Rules } from '../effects.ts';
import { earn } from '../fares.ts';
import type { Rulebook } from '../rulebook.ts';
import { int, list, num, object, oneOf, table, text, type Shape } from '../save/shape.ts';
import type { Bus, GameState, Party } from '../state.ts';
import { calm } from '../strain.ts';
import { mayPullAway, pullAway } from '../trip.ts';
import { restock } from '../shop.ts';
import type { World } from '../world.ts';
import { DISTRICTS, EVERYBODY } from '../data/act4.ts';
import type { Act } from './act.ts';
import { nextAct } from './change.ts';
import { aboardOf, city, type City } from './city.ts';
import { comeAgain, giantAt, goesDone, peopleIn, type RuleId } from './cityrules.ts';
import { doughOf } from './doughrules.ts';
import { insideOf } from './insiderules.ts';
import { districtAt, nightOf, offersOf, stopsOf, wishesOf, type Night, type NightGiant, type Wish } from './nightplaces.ts';

/*
 * Night Shift: Act IV after the end of the story, for ten minutes at a time. The million want to go home. It takes the place of the city in a rulebook of
 * its own (`nightshift.ts`), under the same id and with the same state, so that whatever shows the city shows the night: the giants, the rules, the map.
 *
 * What is different: at every stop the rule of the place has a guest; the bus brings home whoever is in, and never comes back for the others; on the road
 * there is a choice of three; three wishes are open; and at six it is over. A burst costs the trip, and the time.
 */

export interface NightCity extends City {
  night: Night;
}

export type NightEffect =
  /** Always in force: counts what the wishes ask for. */
  { type: 'counts'; on: 'press' };

export type NightEvent =
  /** It is one o'clock, two … six. */
  | { type: 'hour'; hour: number }
  /** On the road: one of these is next. `seconds` until the bus takes the first of them. */
  | { type: 'offers'; districts: readonly string[]; seconds: number }
  /** They get off, and are home. `all` = so many are, tonight. */
  | { type: 'homeward'; people: number; all: number }
  /** One of the three has come true, or no longer can. */
  | { type: 'wish'; index: number; id: string; granted: boolean; coins: number }
  /** It is six. Whoever is at a door has so many seconds to finish. */
  | { type: 'dawn'; seconds: number }
  | { type: 'nightOver'; result: NightResult };

/** A night, for the certificate and for the book of nights. */
export interface NightResult {
  seed: number;
  /** All coins that the night has brought, whatever they were spent on. */
  score: number;
  home: number;
  trips: number;
  bursts: number;
  /** Which of the three wishes came true. */
  wishes: readonly boolean[];
  title: string;
  /** The strange ones that were taken along. */
  met: readonly string[];
}

const heads = (parties: readonly Party[]): number => parties.reduce((n, p) => n + p.people, 0);
const street = (bus: Bus): boolean => bus.level === 0;
const giantOf = (s: City): NightGiant | undefined => districtAt(s)?.giants[s.index] as NightGiant | undefined;
const hourOf = (n: Night): number => Math.min(NIGHT.hours, Math.floor(((NIGHT.long - n.left) / NIGHT.long) * NIGHT.hours + 1e-9));
const add = (n: Night, what: string, by = 1): number => (n.tally[what] = (n.tally[what] ?? 0) + by);
const most = (n: Night, what: string, x: number): void => void (n.tally[what] = Math.max(n.tally[what] ?? 0, x));

/** How far a wish has come. What the game counts anyway is not counted twice. */
function countOf(w: World, n: Night, id: string): number {
  const { stats } = w.state;
  switch (id) {
    case 'home': return n.home;
    case 'streak': return stats.longestStreak;
    case 'perfect': return stats.perfect;
    case 'saves': return stats.saves;
    case 'stops': return stats.trips;
    case 'calm': return hourOf(n);
    case 'parts': return NIGHT_CONTENT.parts.reduce((sum, p) => sum + (w.state.parts[p.id] ?? 0), 0);
    default: return n.tally[id] ?? 0;
  }
}
const defOf = (id: string): WishDef => (WISHES as readonly WishDef[]).find((x) => x.id === id)!;

function look(w: World, n: Night): void {
  for (const [index, wish] of n.wishes.entries()) {
    if (wish.state !== 0) continue;
    const lost = defOf(wish.id).counts === 'until' && w.state.stats.bursts > 0;
    if (!lost && countOf(w, n, wish.id) < wish.n) continue;
    wish.state = lost ? -1 : 1;
    if (!lost) earn(w, NIGHT.wish);
    w.emit({ type: 'wish', index, id: wish.id, granted: !lost, coins: lost ? 0 : NIGHT.wish });
  }
}

/** The bus has left. Whoever is still in the door stays there, and the next stop is somewhere else; or it was the last one. */
function closeUp(w: World, s: NightCity, bus: Bus): void {
  const n = s.night;
  leaveBehind(w, bus);
  if (s.at) n.been.push(s.at);
  if (n.been.length >= DISTRICTS.length) n.been = [];
  Object.assign(s, { at: null, next: null, settled: 0, leaving: true, rest: 0, stack: 0, back: 0, index: -1, goes: 0, paid: 0, worn: 0, folding: null, memo: {} } satisfies Partial<City>);
  w.touch(bus);
  if (n.left <= 0) return void (s.stage = 'over');
  n.offers = offersOf(n.seed, n.leg + 1, n.been);
  if (n.offers.length < 2) return;
  [s.choosing, bus.rush] = [NIGHT.road, false];
  w.emit({ type: 'offers', districts: n.offers, seconds: NIGHT.road });
}

/** The next stop comes into sight. */
function moveOn(w: World, s: NightCity, bus: Bus): void {
  const n = s.night;
  if (s.at !== null || s.stage !== 'work') return;
  const next = n.offers.find((id) => id === s.next) ?? n.offers[0]!;
  n.leg++;
  Object.assign(s, { at: next, next: null } satisfies Partial<City>);
  s.rest = peopleIn(districtAt(s)!);
  n.offers = [];
  w.touch(bus);
  w.emit({ type: 'district', district: next, people: s.rest });
}

function finish(w: World, s: NightCity): void {
  const { bus } = w.state;
  // Parcels that a last burst has left whole.
  const left = heads(bus.riders);
  s.night.home += left;
  bus.riders = [];
  if (left > 0) w.emit({ type: 'homeward', people: left, all: s.night.home });
  Object.assign(s, { stage: 'over', at: null, rest: 0, index: -1, goes: 0 } satisfies Partial<City>);
  s.night.grace = NIGHT.grace;
  w.touch(bus);
  w.emit({ type: 'nightOver', result: resultOf(w.state, s) });
  w.emit({ type: 'save', why: 'act' });
}

export function resultOf({ stats }: Pick<GameState, 'stats'>, s: NightCity): NightResult {
  const n = s.night;
  return {
    seed: n.seed, score: stats.earned, home: n.home, trips: stats.trips, bursts: stats.bursts, wishes: n.wishes.map((x) => x.state === 1),
    title: [...TITLES].reverse().find((t) => stats.earned >= t.from)!.name, met: Object.keys(n.tally).filter((k) => k.startsWith('met.')).map((k) => k.slice(4)),
  };
}

const wishShape = object<Wish>({ id: oneOf(WISHES.map((x): string => x.id)), n: int(1, 1e9), state: int(-1, 1) });
const placeShape = oneOf(DISTRICTS.map((d): string => d.id));
const nightShape = object<Night>({
  seed: int(0, 0xffffffff), left: num(-1e9, NIGHT.long), grace: num(0, 1e9), leg: int(-1, 9999), been: list(placeShape, DISTRICTS.length), offers: list(placeShape, NIGHT.offers), home: int(0, 1e12), wishes: list(wishShape, 3),
  tally: table(num(0, 1e12), () => true),
});

export const night: Act<NightCity> = {
  ...(city as unknown as Act<NightCity>),
  content: NIGHT_CONTENT,
  rules: {
    ...city.rules,
    district: { ...(city.rules as Rules<{ type: 'district' }>).district, comes: (_e, _own, w, bus) => moveOn(w, w.state.layers['city'] as NightCity, bus) },
    counts: { happen: (_e, _own, w) => void add(nightOf(w.state.layers['city'] as City)!, 'pfft') },
  } as Act['rules'] & object,

  begin(w) {
    const seed = w.state.seed >>> 0;
    const n: Night = { seed, left: NIGHT.long, grace: 0, leg: -1, been: [], offers: offersOf(seed, 0, []), home: 0, wishes: wishesOf(seed), tally: {} };
    return { ...city.begin(w), kept: 0, clean: 0, night: n };
  },

  shape(book: Rulebook): Shape<NightCity> {
    const cityShape = city.shape(book);
    return (x, at) => ({ ...cityShape(x, at), night: nightShape((x as Partial<NightCity> | null)?.night, `${at}.night`) });
  },

  faults(w, s) {
    const found: string[] = [];
    const need = (ok: boolean, what: string): void => void (ok || found.push(what));
    const { bus } = w.state;
    const n = s.night;
    const there = [...bus.queue, ...(bus.hand ? [bus.hand.party] : [])];
    const d = districtAt(s);
    need(s.stage === 'work' || (s.stage === 'over' && s.at === null), 'the stage of the night');
    need(n.wishes.length === 3 && new Set(n.been).size === n.been.length, 'the wishes, or the places');
    need(s.at !== null || s.stage === 'over' || (bus.phase === 'ride' && s.leaving), 'a bus that is nowhere');
    need(s.choosing === null || (s.at === null && bus.phase === 'ride' && n.offers.length > 1), 'a choice');
    need(s.jam === 0 && s.kept === 0 && s.settled === 0 && s.back === 0, 'somebody who stays');
    need((s.memo['floors'] ?? 0) <= 7 && (s.memo['laps'] ?? 0) <= 4 && s.index < NIGHT.giants && (there.length === 0 || s.index >= 0), 'the rules');
    need(there.length <= 1 && there.every((p) => p.kind === d?.kind), 'somebody who does not live here');
    // Nobody is lost: at home, in the queue, in the doorway or aboard.
    if (d && !s.leaving && bus.phase !== 'burst') need(aboardOf(s, bus) === heads(bus.riders), `${aboardOf(s, bus)} of them aboard, and ${heads(bus.riders)} riders`);
    return found;
  },

  done: () => false,
  holds: (_w, s, bus) => street(bus) && s.stage !== 'work',

  effects: (w, s, bus) => (street(bus) ? [...city.effects!(w, s, bus), w.book.tie('night', { type: 'counts', on: 'press' } satisfies NightEffect)] : []),

  numbers(w, s, bus, t) {
    city.numbers!(w, s, bus, t);
    if (street(bus)) for (const { stat, times } of giantOf(s)?.visitor?.does ?? []) t.times(stat, times);
  },

  fetch: (w, s, bus, n, walksOn) => {
    const p = city.fetch!(w, s, bus, n, walksOn);
    const pays = giantOf(s)?.visitor?.pays;
    if (p && pays && street(bus)) p.fare *= pays;
    return p;
  },

  roams(w, s, bus) {
    if (!street(bus)) return false;
    if (!s.leaving && s.stage === 'work') closeUp(w, s, bus);
    return s.choosing !== null;
  },

  shoved(w, s, bus, shove) {
    city.shoved!(w, s, bus, shove);
    if (street(bus) && shove.by === 'you') most(s.night, 'heap', heads(shove.parties));
  },

  settle(w, s, bus, _receipt, why) {
    if (!street(bus)) return false;
    const n = s.night;
    if (why === 'burst') {
      const people = heads(bus.riders);
      if (people > 0) w.emit({ type: 'spatOut', level: 0, people, back: 0 });
      s.worn++;
      return false;
    }
    const d = districtAt(s);
    if (!d) return false;
    // The fares are paid, so they have been brought home, whatever the road is like.
    const people = heads(bus.riders);
    n.home += people;
    const now = peopleIn(d) - s.rest - heads(bus.queue);
    const whole = goesDone(d, now);
    add(n, 'giants', whole);
    most(n, 'crowd', whole);
    if (whole > 0 && (giantAt(d, now)?.from ?? now) === now) add(n, 'clean');
    for (const g of (d.giants as readonly NightGiant[]).slice(0, whole)) if (g.visitor) [add(n, 'strange'), add(n, `met.${g.visitor.id}`)];
    return false;
  },

  gone(w, s, bus, parties, why) {
    if (!street(bus)) return;
    if (why === 'arrived') w.emit({ type: 'homeward', people: heads(parties), all: s.night.home });
    else if (s.at) s.rest += heads(parties);
    w.touch(bus);
  },

  stands(w, s, bus) {
    if (!street(bus)) return;
    s.leaving = false;
    const d = districtAt(s);
    if (bus.phase === 'recover' && d) {
      comeAgain(s, bus);
      s.goes = goesDone(d, aboardOf(s, bus));
      // Some parcels stay whole and are aboard again; whoever comes after them is at the door.
      s.index = -1;
    }
    w.touch(bus);
    if (s.stage === 'over' || (s.night.left <= 0 && bus.phase === 'recover')) finish(w, s);
  },

  step(w, s, dt) {
    const n = s.night;
    const { bus } = w.state;
    city.step!(w, s, dt);
    if (s.stage !== 'work') return;
    const before = hourOf(n);
    const late = n.left <= 0;
    n.left -= dt;
    const hour = hourOf(n);
    if (hour > before) w.emit({ type: 'hour', hour });
    look(w, n);
    if (n.left > 0) return;
    if (!late) w.emit({ type: 'dawn', seconds: NIGHT.grace });
    if (bus.phase !== 'board') return;
    n.grace += dt;
    if (n.grace < NIGHT.grace) return;
    // The apprentices want to go to bed, too. Whoever is kneading lets go.
    const belly = doughOf(w);
    if (belly) belly.palm = null;
    if (mayPullAway(w, bus)) return void pullAway(w, bus);
    calm(bus, 1);
    leaveBehind(w, bus);
    bus.hand = null;
    finish(w, s);
  },
};

/** The first stop of a night, as the bus comes round the corner: all that Acts I to III have to give is bolted on, and nobody has a coin. */
export function dusk(w: World): void {
  const { state, book } = w;
  state.best = EVERYBODY;
  state.met = [...book.kinds.keys()];
  state.moods.wait = 99;
  state.bus.queue = [];
  while (state.act !== 'city') nextAct(w);
  const layer = w.layer(night);
  Object.assign(state.bus, { phase: 'arrive', since: 0, place: 0, riders: [] } satisfies Partial<Bus>);
  // Nobody has to be shown the way in there: nobody goes.
  const deep = insideOf(w);
  if (deep) deep.guide = 5;
  layer.leaving = false;
  state.news = [];
  w.touch();
  makeReady(w, state.bus, null);
  restock(w);
}

// What there is to see

export interface NightGlance {
  /** Which night. The same number is the same night for everybody. */
  seed: number;
  /** Hours since midnight, 0..6, with the minutes behind the point, and seconds until dawn. */
  clock: number;
  left: number;
  /** After dawn at an open door: seconds until somebody else pulls the cord. Else null. */
  last: number | null;
  /** The how manieth stop. */
  stop: number;
  score: number;
  home: number;
  wishes: readonly { id: string; text: string; now: number; n: number; state: 'open' | 'granted' | 'lost' }[];
  /** On the road: what is waiting at each of the three. Empty at a stop. */
  offers: readonly { district: string; name: string; people: number; guests: readonly RuleId[]; visitors: readonly Visitor[] }[];
  /** At the door: who has come along with the rule of the place, and who it is if it is one of the strange ones. */
  guests: readonly RuleId[];
  visitor: Visitor | null;
  /** When it is over. */
  result: NightResult | null;
}

/** Null in the story. */
export function glanceAtNight(w: World): NightGlance | null {
  const s = w.state.layers['city'] as NightCity | undefined;
  const n = s && nightOf(s);
  if (!s || !n) return null;
  const giant = giantOf(s);
  const ahead = n.offers.length > 0 && s.at === null ? stopsOf(n.seed, n.leg + 1) : [];
  return {
    seed: n.seed, clock: Math.min(NIGHT.hours, ((NIGHT.long - n.left) / NIGHT.long) * NIGHT.hours), left: Math.max(0, n.left), last: s.stage === 'work' && n.left <= 0 ? Math.max(0, NIGHT.grace - n.grace) : null,
    stop: n.leg + 1, score: w.state.stats.earned, home: n.home,
    wishes: n.wishes.map((x) => ({ id: x.id, text: wishText(x), now: Math.min(x.n, countOf(w, n, x.id)), n: x.n, state: x.state === 0 ? 'open' : x.state > 0 ? 'granted' : 'lost' })),
    offers: n.offers.flatMap((id) => ahead.filter((d) => d.id === id)).map((d) => ({
      district: d.id, name: d.name, people: peopleIn(d), guests: d.giants[0]!.guests, visitors: d.giants.flatMap((g) => (g.visitor ? [g.visitor] : [])),
    })),
    guests: giant?.guests ?? [], visitor: giant?.visitor ?? null, result: s.stage === 'over' ? resultOf(w.state, s) : null,
  };
}
export const wishText = ({ id, n }: Pick<Wish, 'id' | 'n'>): string => defOf(id).text.replace('{}', n >= 1000 ? n.toLocaleString('en-US') : `${n}`);
