import type { Refusal } from '../commands.ts';
import { judge } from '../breath.ts';
import { PARCEL } from '../content.ts';
import { ACT4, CITY, DISTRICTS, ENDING, EVERYBODY, JAM, type District } from '../data/act4.ts';
import type { Rules } from '../effects.ts';
import { earn } from '../fares.ts';
import { countHeads, news } from '../goals.ts';
import { refill } from '../queue.ts';
import type { Rulebook } from '../rulebook.ts';
import { flag, int, list, maybe, num, oneOf, table, object, type Shape } from '../save/shape.ts';
import { clearWall } from '../shop.ts';
import type { Push } from '../shove.ts';
import type { Bus, Party } from '../state.ts';
import { calm, chargeOf, strainOf } from '../strain.ts';
import { enter } from '../trip.ts';
import type { World } from '../world.ts';
import type { Act } from './act.ts';
import {
  biteOf, bountyOf, CITY_EFFECTS, cityOf, comeAgain, districtOf, flatnessOf, foldFloor, giantAt, goesDone, heldAt, hereOf, levelsWith, oiledOf, outside, peopleIn, rulesAt, rulesOf,
  shouted, spaceOf, spared, stamp, takeOff, unitOf, type CityEffect, type Gesture, type RuleGlance, type RuleId,
} from './cityrules.ts';
import { inside } from './inside.ts';
import { districtAt, districtsOf, nightOf } from './nightplaces.ts';
import { insideOf } from './insiderules.ts';

/*
 * Act IV, The City. From here on the load stays on board. In every district something huge and soft waits at the stop: a ferry, a stadium, a block of
 * flats. The hand shoves it in bit by bit, by the rule of the place; whatever is not in when the bus leaves stays stuck in the door. When all of a giant is
 * in, the apprentices fold it, and there is room for the next one. A burst spits out the people of this district, and nobody else.
 *
 * There are exactly 1,000,000 people, and each of them is somewhere: aboard, in the queue or the hand, in the doorway, on the way back, or at home.
 * Which giant is at the door, and how far it is in, follows from these counts. The last one of all is the driver.
 */

export type CityCommand =
  /** Points at a district on the map: that one comes next. At any time. */
  | { type: 'go'; district: string }
  /** The stamp comes down on the office block at the door, there. */
  | { type: 'stamp'; u: number; v: number }
  /** Folds the next floor of the tower at the door. */
  | { type: 'fold' };

/** `level` is the bus that it is about, as in all events. */
export type CityEvent =
  /** The next stop is in this district. Told as it comes into sight: right after `emptied`, or as soon as somebody has said where to go. */
  | { type: 'district'; district: string; people: number }
  /** On the road: nobody lives there any more, the bus has got away with all of them. `left`: districts that are not empty yet. */
  | { type: 'emptied'; district: string; people: number; left: number }
  | { type: 'planned'; district: string }
  /** The rule of another district is in force here as well from now on: see `rules` of the glance. */
  | { type: 'guest'; district: string; rule: RuleId }
  /** A giant is all in, or as much of it as the apprentices can fold in one go (`go` of `goes`). `whole`: all of it. `clean`: they will fold it at once. `last`: nobody of the district is left outside. `coins` = the bonus. */
  | { type: 'swallowed'; level: number; kind: string; index: number; go: number; goes: number; whole: boolean; clean: boolean; last: boolean; coins: number }
  /** And now it is a parcel in the belly. `room`: share of the bus that has become free, `size` 0..1 how large the parcel is. */
  | { type: 'packed'; level: number; parcel: Party; room: number; size: number }
  /** The apprentices call you down: nothing is folded until somebody has driven one load in there. `crooked`: the last shove was a bad one. */
  | { type: 'jam'; level: number; crooked: boolean }
  /** It goes on again. `by`: you have done it, or the small bus has burst and that was good enough, or the bus has left and the road has shaken it loose. */
  | { type: 'unjammed'; level: number; by: 'you' | 'bang' | 'road' }
  /** A giant, a district or a part does something. */
  | { type: 'gesture'; level: number; what: Gesture; n: number; people?: number }
  /** The stamp has come down there. `on`: on the beat, so it counted twice. `ready`: how many there are now. */
  | { type: 'stamped'; level: number; u: number; v: number; on: boolean; ready: number }
  /** After a burst: so many of the district are outside again, and so many of them come back by themselves; and now they are back. */
  | { type: 'spatOut'; level: number; people: number; back: number }
  | { type: 'walkedBack'; level: number; people: number }
  /** The end of the game, step by step: see `Stage`. `seconds` until the next one, 0 = until something happens. */
  | { type: 'ending'; stage: Stage; seconds: number };

/** work: as always. empty: the door is open, and there is nobody left. walk: the driver climbs down. queue: the driver waits like everybody. over: 1,000,000. */
export const STAGES = ['work', 'empty', 'walk', 'queue', 'over'] as const;
export type Stage = (typeof STAGES)[number];

export interface City {
  stage: Stage;
  /** Seconds of this stage, while the door is open. */
  since: number;
  /** Districts that are empty, in order; where the bus is; and where the player wants to go next. */
  done: string[];
  at: string | null;
  next: string | null;
  /** On the road, between two of them: seconds until the bus goes on by itself, if nobody says where to. */
  choosing: number | null;
  /** Aboard for good: those from before, and all districts that are empty. */
  kept: number;
  /** Aboard of this district, from earlier trips. */
  settled: number;
  /** Of this district: still at home; in the doorway, until the whistle blows; and on their way back after a burst. */
  rest: number;
  stack: number;
  back: number;
  /** The bus is still on its way out of the district before: whoever rides is from there. */
  leaving: boolean;
  /** Which giant is at the door, and how often the apprentices have folded something here: now, and the most so far. */
  index: number;
  goes: number;
  paid: number;
  /** Bursts since the last giant that is in. */
  worn: number;
  /** Seconds until they have folded what is in. */
  folding: number | null;
  /** Something has jammed. The number of loads folded by hand until then, plus one. */
  jam: number;
  /** What went well since the last jam. */
  clean: number;
  /** The memory of the rules. */
  memo: Record<string, number>;
}

const count = int(0, EVERYBODY);
const sum = (parties: readonly Party[]): number => parties.reduce((n, p) => n + p.people, 0);
const isGiant = (p: Party): boolean => DISTRICTS.some((d) => d.kind === p.kind);
const DRIVER = 'driver';
const onStreet = (bus: Bus): boolean => bus.level === 0;

/** Of the district: who is not at home, in the queue, in the hand or in the doorway. */
export function aboardOf(s: City, bus: Bus): number {
  const d = districtAt(s);
  if (!d) return 0;
  return peopleIn(d) - s.rest - s.stack - (outside(bus)?.people ?? 0);
}

const open = (s: City): readonly District[] => {
  const night = nightOf(s);
  return night ? (s.at === null ? districtsOf(s).filter((d) => night.offers.includes(d.id)) : []) : DISTRICTS.filter((d) => d.after <= s.done.length && !s.done.includes(d.id) && d.id !== s.at);
};

/** Something from a district that is aboard already goes on at this one, too. */
function welcome(w: World, s: City): void {
  w.touch(w.state.bus);
  const night = nightOf(s);
  for (const rule of rulesAt(s).slice(1)) if (news(w, 'guest', night ? `${night.leg}.${s.index}.${rule}` : `${s.at}.${rule}`)) w.emit({ type: 'guest', district: s.at!, rule });
}

/** On the road: was that all of them? Only now, as nobody can fall out any more. */
function lookBack(w: World, s: City, bus: Bus): void {
  const here = districtOf(s.at);
  if (!here || aboardOf(s, bus) < peopleIn(here)) return;
  s.done.push(here.id);
  s.kept += s.settled;
  Object.assign(s, { at: null, next: isOpen(s, s.next) ? s.next : null, settled: 0, leaving: true, rest: 0, index: -1, goes: 0, paid: 0, worn: 0, memo: {} } satisfies Partial<City>);
  // Whoever was in a hurry to get away has not seen the map yet.
  if (s.next === null && open(s).length > 1) [s.choosing, bus.rush] = [CITY.road, false];
  w.touch(bus);
  w.emit({ type: 'emptied', district: here.id, people: peopleIn(here), left: DISTRICTS.length - s.done.length });
  news(w, 'emptied', here.id);
}

/** The first stop in another district comes into sight. */
function moveOn(w: World, s: City, bus: Bus): void {
  if (s.stage !== 'work' || s.at !== null) return;
  // Whoever was inside while the bus grew into all this comes up to see it.
  if (insideOf(w)?.depth) goUp(w);
  const next = open(s).find((d) => d.id === s.next) ?? open(s)[0];
  Object.assign(s, { at: next?.id ?? null, next: null, rest: next ? peopleIn(next) : 0 } satisfies Partial<City>);
  w.touch(bus);
  if (next) {
    w.emit({ type: 'district', district: next.id, people: s.rest });
    news(w, 'district', next.id);
  } else enterStage(w, s, 'empty');
}

function enterStage(w: World, s: City, stage: Stage): void {
  if (stage === 'over' && news(w, 'done', city.id)) w.emit({ type: 'actDone', act: city.id });
  [s.stage, s.since] = [stage, 0];
  w.touch(w.state.bus);
  w.emit({ type: 'ending', stage, seconds: stage === 'empty' ? ENDING.empty : stage === 'walk' ? ENDING.walk : 0 });
  // Whoever closes the window now has done it all the same.
  if (stage === 'over') w.emit({ type: 'save', why: 'act' });
}

/** A shove, or something else, has got some of them in: is a giant complete? */
function progress(w: World, s: City, bus: Bus, crooked: boolean): void {
  const d = districtAt(s);
  if (!d) return;
  const now = aboardOf(s, bus);
  const goes = goesDone(d, now);
  if (goes <= s.goes) return;
  const { giant, from } = giantAt(d, now - 1)!;
  const of = giant.goes ?? 1;
  const whole = now === from + giant.people;
  const each = giant.people / of;
  const fresh = Math.max(0, goes - Math.max(s.goes, s.paid));
  [s.goes, s.paid, s.worn] = [goes, Math.max(s.paid, goes), 0];
  const coins = Math.round(fresh * each * bountyOf(w) * w.live(bus).sheet.fare);
  earn(w, coins);
  if (whole && fresh > 0) w.state.stats.giants++;
  welcome(w, s);
  // It has to be worth the way down.
  // Nobody jams at night: there is no time to go down.
  const may = !nightOf(s) && s.jam === 0 && s.folding === null && loose(bus) >= w.live(bus).unit * 4;
  s.clean++;
  const stuck = may && (crooked || s.clean >= JAM.every * oiledOf(w));
  const clean = s.jam === 0 && !stuck;
  const { effects } = w.live(bus);
  w.emit({
    type: 'swallowed', level: 0, kind: d.kind, index: d.giants.indexOf(giant), go: Math.floor((now - from) / each + 1e-9), goes: of, whole, clean, last: now === peopleIn(d), coins,
  });
  news(w, 'giant', `${d.id}.${d.giants.indexOf(giant)}`);
  if (whole) for (const { effect, n } of effects) {
    if (effect.type !== 'salute') continue;
    w.state.breath.sigh = Math.max(w.state.breath.sigh, 1 + n * (effect.longer - 1));
    calm(bus, 1 - (1 - effect.calm) ** n);
  }
  if (clean) s.folding = CITY.fold;
  if (!stuck) return;
  [s.jam, s.clean] = [w.state.stats.folds + 1, 0];
  w.touch(bus);
  w.emit({ type: 'jam', level: 0, crooked });
  news(w, 'first', 'jam');
}

const loose = (bus: Bus): number => sum(bus.riders.filter((p) => p.kind !== PARCEL));

/** All who stand about are one parcel now, and everybody sighs. */
function pack(w: World, s: City, bus: Bus): void {
  s.folding = null;
  const crowd = bus.riders.filter((p) => p.kind !== PARCEL);
  if (crowd.length === 0) return;
  const { sheet } = w.live(bus);
  const load = crowd.reduce((n, p) => n + p.load, 0);
  const parcel: Party = { id: w.state.nextId++, kind: PARCEL, people: sum(crowd), load: load * flatnessOf(w), fare: crowd.reduce((n, p) => n + p.fare, 0), season: false };
  // At the bottom, as always: whatever falls out at the back, it is not they.
  bus.riders = [...bus.riders.filter((p) => p.kind === PARCEL), parcel];
  w.touch(bus);
  calm(bus, CITY.sigh);
  w.emit({ type: 'packed', level: 0, parcel, room: (load - parcel.load) / sheet.room, size: Math.min(1, load / sheet.room / 0.7) });
  const { scream } = bus;
  if (scream === null) return;
  // Just in time?
  bus.scream = null;
  if (strainOf(w, bus) >= CITY.relief) return void (bus.scream = scream);
  bus.trip.cause = null;
  w.touch(bus);
  w.emit({ type: 'rescued', level: 0, part: city.id });
}

function unjam(w: World, s: City, by: 'you' | 'bang' | 'road'): void {
  s.jam = 0;
  // Time to come up and look: out here one can see what it was good for.
  s.folding = by === 'road' ? null : insideOf(w)!.depth > 0 ? JAM.after : CITY.fold;
  w.touch();
  w.emit({ type: 'unjammed', level: 0, by });
}

const goUp = (w: World): void => void inside.command!(w, insideOf(w)!, { type: 'dive', to: 0 });

const isOpen = (s: City, id: string | null): boolean => open(s).some((d) => d.id === id);

export const city: Act<City> = {
  id: 'city',
  content: ACT4,
  rules: { ...CITY_EFFECTS, district: { ...CITY_EFFECTS.district, comes: (_e, _own, w, bus) => moveOn(w, cityOf(w)!, bus) } } satisfies Rules<CityEffect>,

  begin(w) {
    clearWall(w);
    // Whoever was still on the pavement in a parcel is one of the fifty thousand.
    const deep = insideOf(w);
    if (deep) deep.saved = [];
    return {
      stage: 'work', since: 0, done: [], at: null, next: null, choosing: null, kept: CITY.start, settled: 0, rest: 0, stack: 0, back: 0, leaving: false, index: -1, goes: 0, paid: 0, worn: 0, folding: null, jam: 0,
      clean: JAM.every - JAM.first, memo: {},
    };
  },

  shape(_book: Rulebook): Shape<City> {
    const place: Shape<string> = oneOf(DISTRICTS.map((d): string => d.id));
    return object<City>({
      stage: oneOf(STAGES), since: num(0, 1e9), done: list(place, DISTRICTS.length), at: maybe(place), next: maybe(place), choosing: maybe(num(0, 60)), kept: count, settled: count, rest: count, stack: count, back: count, leaving: flag,
      index: int(-1, 99), goes: int(0, 99), paid: int(0, 99), worn: count, folding: maybe(num(0, 10)), jam: int(0, Number.MAX_SAFE_INTEGER), clean: int(0, 99), memo: table(num(0, 1e9), () => true),
    });
  },

  faults(w, s) {
    const found: string[] = [];
    const need = (ok: boolean, what: string): void => void (ok || found.push(what));
    const { bus } = w.state;
    need(new Set([...s.done, s.at]).size === s.done.length + 1, 'the districts');
    need(s.choosing === null || (s.at === null && bus.phase === 'ride' && open(s).length > 1), 'a choice');
    need(s.stage === 'work' || (s.at === null && s.done.length === DISTRICTS.length), 'an end before the end');
    need(s.memo['floors'] === undefined || s.memo['floors'] <= 7, 'the floors');
    need(s.memo['laps'] === undefined || s.memo['laps'] <= 4, 'the wave');
    need(bus.queue.filter(isGiant).length + (bus.hand && isGiant(bus.hand.party) ? 1 : 0) <= 1, 'two giants at one door');
    need([...bus.queue, ...(bus.hand ? [bus.hand.party] : [])].every((p) => p.kind === DRIVER || p.kind === districtAt(s)?.kind), 'somebody who does not live here');
    const n = census(w, s);
    need(n === EVERYBODY, `${n} people in the city`);
    return found;
  },

  done: (_w, s) => s.stage === 'over',

  limits: (w, s, bus) =>
    onStreet(bus)
      ? { openings: ['door'], mutes: ['crew', 'drill', 'overtime', 'apprentice', 'belt', 'bell', 'tube'], unit: unitOf(w, s, bus), tired: CITY.tired }
      : null,

  numbers(w, s, bus, t) {
    if (!onStreet(bus)) return void t.times('work', JAM.work);
    t.fix('room', spaceOf(w, bus) * (1 + CITY.kept));
    t.fix('hands', 1);
    t.fix('bundle', 1);
    t.fix('reach', 1);
    const h = hereOf(w, s, bus);
    for (const rule of rulesOf(s)) rule.numbers?.(h, t);
  },

  aboard: (w, s, bus) => (onStreet(bus) ? { people: s.kept + s.settled, load: CITY.kept * spaceOf(w, bus) } : null),

  effects: (w, s, bus) =>
    onStreet(bus)
      ? [w.book.tie(city.id, { type: 'district', on: 'pfft' } satisfies CityEffect), w.book.tie(city.id, { type: 'folders', jam: s.jam > 0, pays: JAM.pays } satisfies CityEffect)]
      : [],

  strain(w, s, bus) {
    if (!onStreet(bus)) return 0;
    const h = hereOf(w, s, bus);
    return rulesOf(s).reduce((n, rule) => n + (rule.strain?.(h) ?? 0), 0);
  },

  fetch: (w, s, bus, _heads, walksOn) => {
    if (!onStreet(bus)) return undefined;
    // Nobody walks on by themselves any more. A ferry cannot.
    if (walksOn) return null;
    if (s.stage === 'queue') return isAboutTheDriver(bus) ? null : { id: w.state.nextId++, kind: DRIVER, people: 1, load: 1, fare: 0, season: false };
    const d = districtAt(s);
    if (!d || s.rest === 0 || outside(bus)) return null;
    const all = peopleIn(d);
    const at = giantAt(d, all - s.rest)!;
    // What stands in the doorway is still a part of the one before.
    if (s.stack > 0 && all - s.rest === at.from) return null;
    if (at.index !== s.index) {
      const again = s.index >= 0;
      s.index = at.index;
      for (const rule of rulesOf(s)) rule.begins?.(hereOf(w, s, bus), at.index);
      if (again && bus.phase === 'board') bus.next = Math.max(bus.next, CITY.roll);
      welcome(w, s);
    }
    const people = at.from + at.giant.people - (all - s.rest);
    s.rest -= people;
    return { id: w.state.nextId++, kind: d.kind, people, load: people, fare: people, season: false };
  },

  bite(w, s, bus, push: Push) {
    if (!onStreet(bus) || !s.at) return undefined;
    return biteOf(hereOf(w, s, bus), push, push.parties[0]!.people);
  },

  bounced(w, s, bus, push) {
    if (onStreet(bus)) for (const rule of rulesOf(s)) rule.bounced?.(hereOf(w, s, bus), push);
  },

  shoved(w, s, bus, shove) {
    if (!onStreet(bus)) return;
    if (shove.parties.some((p) => p.kind === DRIVER)) {
      enterStage(w, s, 'over');
      return;
    }
    const h = hereOf(w, s, bus);
    for (const rule of rulesOf(s)) rule.shoved?.(h, shove);
    progress(w, s, bus, shove.by === 'you' && shove.grade === 'dull');
  },

  roams: (w, s, bus) => {
    if (!onStreet(bus)) return false;
    lookBack(w, s, bus);
    return s.choosing !== null;
  },

  holds: (_w, s, bus) => onStreet(bus) && s.stage !== 'work',

  leaves(w, s, bus, why) {
    if (!onStreet(bus)) {
      if (why === 'burst' && s.jam > 0) unjam(w, s, 'bang');
      return;
    }
    // Whoever stands in the doorway takes the cord for the whistle, and half of them get a grip.
    const hang = why === 'away' ? Math.ceil(s.stack / 2) : 0;
    if (hang > 0) bus.riders.push({ id: w.state.nextId++, kind: districtAt(s)!.kind, people: hang, load: hang, fare: hang, season: false });
    s.rest += s.stack - hang;
    [s.stack, s.folding] = [0, null];
    w.touch(bus);
    countHeads(w, bus);
    if (s.jam > 0) unjam(w, s, 'road');
  },

  settle(w, s, bus, _receipt, why) {
    if (onStreet(bus) && why === 'burst' && s.at) {
      const lost = sum(bus.riders);
      const all = s.settled + lost;
      // At night nothing is settled, and the clock is dear enough.
      const held = nightOf(s) ? all : heldAt(districtOf(s.at)!, all);
      w.emit({ type: 'spatOut', level: 0, people: all, back: Math.min(held, s.settled + comeBack(w, lost)) });
      // The people of this trip follow in a moment, see `gone`.
      [s.back, s.settled, s.memo[HELD]] = [s.settled, 0, held];
      hold(s);
      s.worn++;
      w.touch(bus);
    }
    return false;
  },

  gone(w, s, bus, parties, why) {
    if (!onStreet(bus)) return;
    const theirs = parties.filter((p) => p.kind !== DRIVER);
    const n = sum(theirs);
    if (theirs.length < parties.length) enterStage(w, s, 'queue');
    if (why === 'arrived') {
      if (s.leaving) s.kept += n;
      else s.settled += n;
    } else {
      const again = why === 'burst' ? comeBack(w, n) : 0;
      s.back += again;
      s.rest += n - again;
      hold(s);
    }
    w.touch(bus);
  },

  stands(w, s, bus) {
    if (!onStreet(bus)) return;
    s.leaving = false;
    if (bus.phase === 'recover') {
      if (s.at) comeAgain(s, bus);
      if (s.back > 0) w.emit({ type: 'walkedBack', level: 0, people: s.back });
      s.settled += s.back;
      s.back = 0;
      delete s.memo[HELD];
    } else tow(w, s, bus);
    const d = districtAt(s);
    if (d) s.goes = goesDone(d, aboardOf(s, bus));
    w.touch(bus);
    countHeads(w, bus);
  },

  command(w, s, c): Refusal | null | undefined {
    const { bus } = w.state;
    if (c.type === 'stamp') return stamp(hereOf(w, s, bus), c.u, c.v);
    if (c.type === 'fold') return foldFloor(hereOf(w, s, bus));
    if (c.type !== 'go') return undefined;
    if (s.stage !== 'work' || !isOpen(s, c.district)) return 'not-now';
    if (s.next !== c.district) {
      s.next = c.district;
      w.emit({ type: 'planned', district: c.district });
    }
    return null;
  },

  touched: (w, s, c) => void (c.type === 'use' && shouted(w, s, c.part)),

  step(w, s, dt) {
    const { bus } = w.state;
    // Whoever says where to go, or cannot wait, is on the way.
    if (s.choosing !== null && (s.next !== null || bus.rush || (s.choosing -= dt) <= 0)) {
      s.choosing = null;
      enter(w, bus, 'ride');
    }
    if (bus.phase !== 'board') return;
    if (s.folding !== null && insideOf(w)!.depth === 0 && (s.folding -= dt) <= 0) pack(w, s, bus);
    // One load folded by hand, and the others go on by themselves.
    if (s.jam > 0 && w.state.stats.folds >= s.jam) unjam(w, s, 'you');
    // Nothing is left to do in there.
    if (s.jam === 0 && insideOf(w)!.depth > 0 && w.focus.phase !== 'burst') goUp(w);
    if (s.stage === 'work') return;
    s.since += dt;
    if (s.stage === 'empty' && s.since >= ENDING.empty) enterStage(w, s, 'walk');
    else if (s.stage === 'walk' && s.since >= ENDING.walk) {
      enterStage(w, s, 'queue');
      refill(w, bus);
    }
  },
};

/** Of so many who a burst has thrown out, those who come back by themselves. */
const comeBack = (w: World, n: number): number => Math.floor(n * Math.min(1, CITY.back + levelsWith(w, 'returns').reduce((sum, x) => sum + x.n * x.effect.share, 0)));

/** Where a burst has torn it open, as long as they are out there: see `heldAt`. */
const HELD = 'held';
/** More than that do not come back by themselves. */
function hold(s: City): void {
  const over = s.back - (s.memo[HELD] ?? Infinity);
  if (over > 0) [s.back, s.rest] = [s.back - over, s.rest + over];
}

const isAboutTheDriver = (bus: Bus): boolean => [...bus.riders, ...bus.queue, ...(bus.hand ? [bus.hand.party] : [])].some((p) => p.kind === DRIVER);

/** What was stuck in the door has come along, and the road has shaken some of it in. */
function tow(w: World, s: City, bus: Bus): void {
  const share = levelsWith(w, 'tow').reduce((n, x) => n + x.effect.share * x.n, 0);
  const giant = outside(bus);
  const d = districtOf(s.at);
  const now = aboardOf(s, bus);
  if (share === 0 || !giant || !d || giantAt(d, now)?.from === now) return;
  const piece = takeOff(w, bus, Math.min(share * spaceOf(w, bus), 0.6 * giant.people, giant.people - spared(w, s, bus)));
  if (!piece) return;
  s.settled += piece.people;
  w.emit({ type: 'gesture', level: 0, what: 'tows', n: 0, people: piece.people });
}

/** Everybody, wherever they are. It is the same number at every moment. */
export function census(w: World, s: City): number {
  const { bus } = w.state;
  const deep = insideOf(w);
  const parties = [
    ...bus.riders, ...bus.queue, ...(bus.hand ? [bus.hand.party] : []), ...(deep?.saved ?? []),
    ...(deep?.decks ?? []).flatMap((d) => [...d.bus.riders, ...d.bus.queue, ...(d.bus.hand ? [d.bus.hand.party] : [])]),
  ];
  const elsewhere = DISTRICTS.filter((d) => d.id !== s.at && !s.done.includes(d.id)).reduce((n, d) => n + peopleIn(d), 0);
  const driver = isAboutTheDriver(bus) ? 0 : 1;
  return s.kept + s.settled + s.rest + s.stack + s.back + elsewhere + driver + sum(parties);
}

// What there is to see

/** What the view, the sound and a player see of all this. Null before Act IV. */
export interface CityGlance {
  stage: Stage;
  /** Seconds in this stage of the end, with the bus at its last stop. */
  since: number;
  /** Where the bus is, and where the player wants to go next. Null at the end. */
  district: string | null;
  next: string | null;
  /** The bus is on the road and waits for a word: seconds until it goes on by itself, to the first place that is open. Else null. */
  choosing: number | null;
  giant: GiantGlance | null;
  /** The rule of the place, and that of the guest if there is one. */
  rules: readonly RuleId[];
  rule: RuleGlance;
  /** Letting go now would get so many in, and that is so many ordinary bites. Without anybody in the hand: if somebody were in it. */
  bite: number;
  gain: number;
  /** Nothing is folded in there: somebody has to go down and drive one load. */
  jam: boolean;
  /** Something is in, and they are folding it: in a moment there is room. */
  folding: boolean;
  /** All districts, in the order of the map. */
  map: readonly Place[];
  /** After a burst: so many climb in again by themselves before the door opens. Nobody has lost them. */
  back: number;
  /** Everybody else who is not aboard, the driver included. */
  outside: number;
}

/** What is at the door. */
export interface GiantGlance {
  kind: string;
  name: string;
  /** The how manieth it is here, from 0, and of how many. */
  index: number;
  of: number;
  people: number;
  /** Still outside, those in the doorway included; and the share that is in, 0..1. */
  left: number;
  door: number;
  /** The apprentices fold it in so many goes; so many are done, and so many people are left until the next. */
  goes: number;
  gone: number;
  more: number;
}

export interface Place {
  id: string;
  name: string;
  kind: string;
  people: number;
  /** Of these so many are aboard. */
  aboard: number;
  /** locked: not on the map yet; `after` so many empty districts it is. open: one can go there. here: the bus is there. empty: nobody is left. */
  state: 'locked' | 'open' | 'here' | 'empty';
  after: number;
  /** The part that hangs in the garage once it is empty. */
  part: string | null;
}

const PART_OF = new Map<string, string>(ACT4.parts.flatMap((p) => ('shown' in p && 'empty' in p.shown ? [[p.shown.empty, p.id] as const] : [])));

export function glanceAtCity(w: World): CityGlance | null {
  const s = cityOf(w);
  if (!s) return null;
  const { bus } = w.state;
  const h = hereOf(w, s, bus);
  const d = districtAt(s);
  const night = nightOf(s);
  const going = open(s);
  const all = d ? peopleIn(d) : 0;
  const now = aboardOf(s, bus);
  const at = d ? giantAt(d, now) : null;
  const theirs = outside(bus);
  let bite = 0;
  if (d && theirs) {
    const { phase } = w.state.breath;
    const push = { by: 'you', parties: [theirs], opening: 'door', phase, charge: bus.hand ? chargeOf(w, bus) : 1, held: bus.hand?.held ?? 0, rough: 1, ...judge(phase, w.live(bus).sheet.window * w.state.options.window) };
    bite = biteOf(h, push, theirs.people);
  }
  const goes = at?.giant.goes ?? 1;
  const each = at ? at.giant.people / goes : 1;
  const done = at ? now - at.from : 0;
  return {
    stage: s.stage, since: s.since, district: s.at, next: s.next, choosing: s.choosing, rules: rulesAt(s), rule: Object.assign({}, ...rulesOf(s).reverse().map((rule) => rule.tell(h))) as RuleGlance,
    giant: at && {
      kind: d!.kind, name: at.giant.name, index: at.index, of: d!.giants.length, people: at.giant.people, left: at.giant.people - done, door: done / at.giant.people, goes, gone: Math.floor(done / each + 1e-9),
      more: Math.ceil(each * (Math.floor(done / each + 1e-9) + 1) - done - 1e-9),
    },
    bite, gain: d ? bite / unitOf(w, s, bus) : 0, jam: s.jam > 0, folding: s.folding !== null,
    map: districtsOf(s).map((x) => ({
      id: x.id, name: x.name, kind: x.kind, people: peopleIn(x), aboard: s.done.includes(x.id) ? peopleIn(x) : x.id === s.at ? all - s.rest - s.stack - (theirs?.people ?? 0) - s.back : 0,
      state: s.done.includes(x.id) ? 'empty' : x.id === s.at ? 'here' : (night ? going.includes(x) : x.after <= s.done.length) ? 'open' : 'locked', after: night ? 0 : x.after, part: night ? null : (PART_OF.get(x.id) ?? null),
    })),
    // At night those who are home are not out there any more.
    outside: EVERYBODY - (night?.home ?? 0) - w.live(bus).people - s.back,
    back: s.back,
  };
}
