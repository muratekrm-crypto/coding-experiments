import { emptyBus, lookAhead } from '../boarding.ts';
import type { Refusal } from '../commands.ts';
import { PARCEL, REGULAR } from '../content.ts';
import { join, MOST_PARTIES } from '../crowd.ts';
import { judge } from '../breath.ts';
import { ACT3, AROUND, BY_THE_LOAD, CALLS, CREW3, DIVE, FOLD, HELPER, KIT, STREET, TRICK, type TrickId } from '../data/act3.ts';
import { BASE, FEEL } from '../data/feel.ts';
import type { Effect, InForce } from '../effects.ts';
import { earn, type Receipt } from '../fares.ts';
import { comes, news } from '../goals.ts';
import { pickKind, refill } from '../queue.ts';
import type { Rulebook } from '../rulebook.ts';
import { busShape, partyShape } from '../save/state-shape.ts';
import { flag, int, list, maybe, num, object, table, text, type Shape } from '../save/shape.ts';
import { clearWall, haggle } from '../shop.ts';
import { putBack } from '../shove.ts';
import type { Bus, Party, Turn } from '../state.ts';
import { lot } from '../stops.ts';
import { bump, calm, strainOf } from '../strain.ts';
import { enter } from '../trip.ts';
import type { World } from '../world.ts';
import type { Act } from './act.ts';
import { givesAt } from './air.ts';
import { doughOf } from './doughrules.ts';
import { flatten, INSIDE_RULES, insideOf, partsWith, timesOf, type InsideEffect } from './insiderules.ts';

/*
 * Act III, The Bus Inside the Bus. Outside it fills by itself; inside one makes room. In the belly there is a street with a stop, and there a small
 * bus takes loose people away, by the rules of Act I. As it pulls away its load is folded: a parcel takes a fraction of the room, and pays more the
 * tighter it was packed. The small bus lives on the crowd that it finds: where many stand about its loads are rich, in an empty belly they are poor.
 * So it is right to be outside while there is room, and inside when there is none; and whoever comes late has no time left to pack well.
 *
 * Later there are three tricks (`TRICK`), and each of them is about both places at once. Up on the roof a parcel takes no room and pays more, until
 * the bus screams: then one slides off. Two buses that leave on one breath make one parcel, folded twice: so a full one is left standing down there. And
 * a parcel that ticks pays most of all, if the big bus has left before it rings.
 *
 * Everybody is somewhere: loose in a bus, in a parcel, or in the queue, the hand and the rows of a bus inside. The sum is the number aboard, always.
 */

export type InsideCommand =
  /** To the street in the bus of the level above (1, 2), or out again (0). Whoever is in the hand goes back to the queue. */
  | { type: 'dive'; to: number }
  /** A parcel from the pile in the street bus, up on the roof. While they breathe in it goes easily, and against a breath out it knocks. */
  | { type: 'hoist'; parcel: number };

/** `level` is the bus that it is about, as in all events. Sizes are 0..1 for eye and ear. */
export type InsideEvent =
  /** Somebody inside waits for a bus: this level can be reached. `first`: for the first time. */
  | { type: 'calls'; level: number; first: boolean }
  /** The hand is on another bus from now on, and has somebody to hold after so many seconds. `by`: the player, or a burst that has thrown them out. */
  | { type: 'dived'; from: number; to: number; seconds: number; by: 'you' | 'burst' }
  /** A bus inside pulls away, and its load will be a parcel in so many seconds. The receipt says how tight it was; its tips are paid now, the fares by the parcel. */
  | { type: 'folding'; level: number; seconds: number; receipt: Receipt; by: string }
  /** It is one now, on the pile in the bus around it. `room`: share of that bus that has become free, `size` 0..1 how large the parcel is. `coins`: postage. */
  | { type: 'folded'; level: number; parcel: Party; room: number; size: number; flat: number; coins: number; /** The bus inside it has gone along: folded twice. */ twice: boolean }
  /** A bus inside has burst, and the one around it feels it. */
  | { type: 'shaken'; level: number; shock: number }
  /** The belly has burst. So many parcels are whole and are carried back in, and so many are not. */
  | { type: 'rescuedParcels'; parcels: readonly Party[]; lost: number }
  /** The apprentice has watched you. What he can do now, and what he could learn. */
  | { type: 'learnt'; deck: number; skill: number; can: number }
  /** The doorbell rings: it gets tight outside, and the conductors wait. */
  | { type: 'bell'; bars: number }
  /** The driver outside has heard you, and pulls away. */
  | { type: 'tube'; level: number; from: string }
  /** What a newcomer should do next has changed. */
  | { type: 'guide'; step: Guide | null }
  // The tricks
  /** One can do this now, for the first time. What to do is `inside.trick`, until it has worked once. */
  | { type: 'trick'; id: TrickId; /** It is an old one, but there is more of it: one more place on the roof. */ more: boolean }
  /** A parcel is up on the roof, the how manieth (`high`), and there is so much more `room` below. `well`: they were breathing in; else it has knocked. */
  | { type: 'hoisted'; level: number; parcel: Party; high: number; room: number; well: boolean }
  /** It has slid off the roof, with all who were in it: the bus has screamed, or it has rung up there. They walk. */
  | { type: 'slid'; level: number; parcel: Party; why: 'scream' | 'rings' }
  /** The cord in there was pulled with a packed bus standing in the bus. `well`: as they breathed out, and both have left; else the rope has slipped, and that load is loose again. */
  | { type: 'roped'; level: number; people: number; well: boolean }
  /** A parcel ticks, so many bars to go: when it lands, and on every bar after that. `of`: from how many. */
  | { type: 'ticks'; level: number; parcel: number; left: number; of: number }
  /** The clock in it has rung, and it has sprung open among all the others. */
  | { type: 'rings'; level: number; parcel: Party; shock: number }
  /** The bus has left with it in time. `coins`: what it brings for that, in the fares that are paid now. */
  | { type: 'express'; level: number; parcel: number; coins: number };

/** The first time inside: somebody calls; go in; shove; pull away in there; and come out again to see what it was good for. */
export type Guide = 'dive' | 'shove' | 'leave' | 'watch' | 'surface';
const STEPS: readonly (Guide | null)[] = ['dive', 'shove', 'leave', 'watch', 'surface', null];

export interface Inside {
  /** Where the hand is: 0 = in the street outside, 1 = at the bus in that one … */
  depth: number;
  /** The buses inside, level 1 first. */
  decks: Deck[];
  /** Whole parties of each kind that have gone from the street bus into one of them, on this trip: they are still aboard. */
  kinds: Record<string, number>;
  /** Parcels that a burst has left whole, until they are back in the bus. */
  saved: Party[];
  /** The scream outside has begun while the hand was inside: it lasts longer. */
  far: boolean;
  /** How far the newcomer is: a place in `STEPS`. */
  guide: number;
  /** The conductors wait. `until`: the bar, if the bell has told them; and whether it has rung since the last dive. */
  resting: boolean;
  until: number;
  rung: boolean;
  /** Stops outside since the hand was last inside. */
  idle: number;
  /** What the apprentices have learnt, 0..1, by deck. */
  skill: number[];
  turn: Turn;
  /** Parcels on the roof of the street bus, the lowest first, and the room that each of them took below. They are among its riders like all the others. */
  roof: { id: number; load: number }[];
  /** This parcel ticks, and rings at the beginning of that bar. */
  clock: { id: number; until: number } | null;
  /** How far one is with each trick: it can be done, or it has worked. */
  tricks: Record<string, number>;
}

export interface Deck {
  bus: Bus;
  /** People behind each place, on this trip of theirs. */
  size: number;
  /** Nobody drives it: it waits round the corner, empty. */
  away: boolean;
  /** Its load is being folded: seconds left, the squeeze, and how many times the plain fare it is worth to them. */
  fold: { left: number; cram: number; pays: number } | null;
  /** The bus in it has left on the same breath, and its load is in this one. */
  twice: boolean;
  kinds: Record<string, number>;
}

const LAST = STEPS.length - 1;
const QUIET: Turn = { last: null, wait: 1 };

// Who is where

const busAt = (w: World, s: Inside, level: number): Bus => (level === 0 ? w.state.bus : s.decks[level - 1]!.bus);
const sizeAt = (s: Inside, level: number): number => (level === 0 ? 1 : s.decks[level - 1]!.size);
const kindsAt = (s: Inside, level: number): Record<string, number> => (level === 0 ? s.kinds : s.decks[level - 1]!.kinds);
const everybody = (bus: Bus): Party[] => [...bus.riders, ...bus.queue, ...(bus.hand ? [bus.hand.party] : [])];
const isParcel = (p: Party): boolean => p.kind === PARCEL;
/** Room in the street bus. Unfolded people take one place each, whatever they hold on to in there. */
const bulk = (s: Inside, level: number, p: Party): number => (isParcel(p) ? p.load * sizeAt(s, level) : p.people);
const people = (parties: readonly Party[]): number => parties.reduce((n, p) => n + p.people, 0);

/** People who stand about in this bus: neither in a parcel nor in the bus inside. */
export const looseIn = (bus: { readonly riders: readonly { kind: string; people: number }[] }): number => bus.riders.reduce((n, p) => n + (p.kind === PARCEL ? 0 : p.people), 0);

/** Takes so many out of the loose crowd of a bus, those first who have been in there for longest. */
function take(w: World, s: Inside, level: number, heads: number): { people: number; fare: number } {
  const bus = busAt(w, s, level);
  const kinds = kindsAt(s, level);
  let [n, fare] = [0, 0];
  const stay: Party[] = [];
  for (const p of bus.riders) {
    const k = isParcel(p) ? 0 : Math.min(p.people, heads - n);
    if (k === 0) {
      stay.push(p);
      continue;
    }
    const share = k / p.people;
    n += k;
    fare += p.fare * share;
    if (k < p.people) stay.push({ ...p, people: p.people - k, load: p.load * (1 - share), fare: p.fare * (1 - share) });
    else if (p.kind !== REGULAR) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
  }
  bus.riders = stay;
  w.touch(bus);
  return { people: n, fare };
}

/** And they are back: as ordinary people, all in a heap. A parcel stays one. */
function giveBack(w: World, s: Inside, from: number, parties: readonly Party[]): void {
  const bus = busAt(w, s, from - 1);
  const size = sizeAt(s, from - 1);
  for (const p of parties) if (isParcel(p)) addParcel(bus, { ...p, load: bulk(s, from, p) / size, fare: (p.fare * sizeAt(s, from)) / size });
  const n = people(parties.filter((p) => !isParcel(p)));
  if (n > 0) join(bus.riders, { id: w.state.nextId++, kind: REGULAR, people: n, load: n / size, fare: n / size, season: false });
  w.touch(bus);
}

/** They lie at the bottom: whatever falls out at the back, it is not they. */
function addParcel(bus: Bus, parcel: Party): void {
  bus.riders.splice(bus.riders.findLastIndex(isParcel) + 1, 0, parcel);
}

/** All its riders, with those who are in buses inside it, in the order in which they lie: parcels, those from inside, loose ones. */
function together(w: World, s: Inside, bus: Bus): Party[] | null {
  const K = bus.level;
  const size = sizeAt(s, K);
  const inside = s.decks.slice(K).flatMap((d) => {
    // A load that has just left its stop is a parcel already.
    const parcel = parcelOf(w, s, d);
    const parties = parcel ? [parcel, ...d.bus.queue] : everybody(d.bus);
    return parties.map((p) => (p === parcel ? { ...p, load: (p.load * sizeAt(s, d.bus.level - 1)) / size, fare: (p.fare * sizeAt(s, d.bus.level - 1)) / size } : { ...p, load: bulk(s, d.bus.level, p) / size, fare: (p.fare * d.size) / size }));
  });
  if (inside.length === 0) return K === 0 && s.clock ? inTime(s, bus.riders) : null;
  const loose = inside.filter((p) => !isParcel(p));
  const crowd = loose.length === 0 ? [] : [{ ...loose[0]!, kind: REGULAR, people: people(loose), load: loose.reduce((n, p) => n + p.load, 0), fare: loose.reduce((n, p) => n + p.fare, 0), season: false }];
  const all = [...bus.riders.filter(isParcel), ...inside.filter(isParcel), ...crowd, ...bus.riders.filter((p) => !isParcel(p))];
  return K === 0 ? inTime(s, all) : all;
}

/** If the street bus leaves now, whoever ticks is in time. */
const inTime = (s: Inside, riders: readonly Party[]): Party[] => riders.map((p) => (p.id === s.clock?.id ? { ...p, fare: p.fare * TRICK.clock.pays } : p));

// The buses inside

function empty(w: World, deck: Deck): void {
  const { bus } = deck;
  putBack(w, bus);
  Object.assign(bus, { riders: [], queue: [], scream: null, shock: {}, sore: {}, hit: null, next: 0, rush: false });
  bus.trip.mood = null;
  [deck.fold, deck.twice, deck.kinds] = [null, false, {}];
}

/** Round the corner with it, until somebody wants to drive. */
function park(w: World, s: Inside, deck: Deck): void {
  if (deck.away) return;
  for (const inner of s.decks.slice(deck.bus.level)) park(w, s, inner);
  const all = everybody(deck.bus);
  giveBack(w, s, deck.bus.level, all);
  drivesOff(w, deck);
}

function drivesOff(w: World, deck: Deck): void {
  if (deck.away) return;
  empty(w, deck);
  deck.away = true;
  [deck.bus.phase, deck.bus.since] = ['ride', 0];
  w.touch(deck.bus);
  w.emit({ type: 'phase', level: deck.bus.level, phase: 'ride', seconds: 0 });
}

/** How many people one place stands for, with this crowd. */
function gather(w: World, s: Inside, deck: Deck): void {
  const { level } = deck.bus;
  const share = KIT.decks[level - 1]!.share * timesOf(w, 'more');
  deck.size = Math.max(1, Math.round((looseIn(busAt(w, s, level - 1)) * share) / w.live(deck.bus).sheet.room));
  w.touch(deck.bus);
}

/** It comes round the corner, to a stop with new people. */
function pullIn(w: World, s: Inside, deck: Deck, seconds: number): void {
  const { bus } = deck;
  deck.away = false;
  gather(w, s, deck);
  lookAhead(w, bus, bus.place + 1);
  enter(w, bus, 'arrive', Math.max(0, FEEL.time.arrive - seconds));
}

/** Whoever has a place in there pays for as many as they are. */
const plainFare = (w: World, s: Inside, level: number): number => (w.live(busAt(w, s, level - 1)).sheet.fare * sizeAt(s, level)) / sizeAt(s, level - 1);
const isOpen = (bus: Bus): boolean => bus.phase === 'board';
const foldersIn = (w: World): Extract<Effect, { type: 'folders' }> | undefined => partsWith(w, 'folders')[0]?.effect;
const helper = (w: World, s: Inside, level: number): { skill: number; can: number } | null => {
  const x = partsWith(w, 'apprentice').find((y) => y.effect.deck === level);
  if (!x) return null;
  const can = x.effect.can[Math.min(x.n, x.effect.can.length) - 1]!;
  return { can, skill: Math.min(can, s.skill[level - 1] ?? HELPER.first) };
};

/** What owned parts can do, for when the numbers of the street, in which they are in force, are only being worked out. */
const bought = (w: World, type: InsideEffect['type']): InForce[] => Object.keys(w.state.parts).flatMap((id) => w.book.effects.get(id)!.filter((x) => x.effect.type === type));

const slide = (w: World): number => timesOf(w, 'slide');
/** What presses in on this bus from the one around it. */
const pressOn = (w: World, s: Inside, level: number): number => (level === 0 ? 0 : AROUND.press * Math.max(0, Math.min(1, strainOf(w, busAt(w, s, level - 1))) - AROUND.from));

function goTo(w: World, s: Inside, to: number, by: 'you' | 'burst'): void {
  const from = s.depth;
  if (by === 'you') putBack(w, w.focus);
  const palm = doughOf(w);
  if (palm) palm.palm = null;
  const seconds = by === 'burst' ? 0 : (to > from ? DIVE.down : DIVE.up) * slide(w);
  s.depth = to;
  // Whoever comes to a bus that nobody has shoved anybody into finds a new one, and the crowd as it is now.
  const deck = s.decks[to - 1];
  if (deck && !deck.away && isOpen(deck.bus) && deck.bus.trip.last === null) park(w, s, deck);
  w.touch();
  const bus = w.focus;
  bus.next = Math.max(bus.next, seconds);
  if (to > from) {
    w.state.stats.dives++;
    [s.idle, s.rung] = [0, false];
    news(w, 'first', 'dive');
  }
  w.emit({ type: 'dived', from, to, seconds, by });
  if (to > 0 && STEPS[s.guide] === 'dive') {
    s.until = w.state.breath.bar + DIVE.mind;
    learn(w, s, 'shove');
  }
  if (to === 0 && s.guide > 0 && s.guide < LAST) {
    s.until = 0;
    learn(w, s, STEPS[s.guide] === 'surface' ? null : 'dive');
  }
}

function learn(w: World, s: Inside, step: Guide | null): void {
  s.guide = STEPS.indexOf(step);
  w.emit({ type: 'guide', step });
}

// Folding

/** What the load of this bus will be when it is folded, as it lies in the bus around it. null = it is not being folded. */
function parcelOf(w: World, s: Inside, { bus: { level, riders }, size, fold: f, twice }: Deck): Party | null {
  if (!f || people(riders) === 0) return null;
  const outer = sizeAt(s, level - 1);
  const tight = (f.cram - 1) / (FEEL.fare.cram - 1);
  const press = partsWith(w, 'press').reduce((n, x) => n * (1 - (1 - x.effect.times ** x.n) * tight), 1);
  const free = level === 1 && busAt(w, s, 0).riders.filter(isParcel).length < partsWith(w, 'cellar').reduce((n, x) => n + x.n, 0);
  const flat = free ? 0 : (FOLD.loose + (FOLD.tight - FOLD.loose) * tight) * press * timesOf(w, 'tie') * (twice ? TRICK.rope.flat : 1);
  const all = partsWith(w, 'tickets').length > 0;
  const sum = (of: (p: Party) => number): number => riders.reduce((n, p) => n + of(p), 0);
  return {
    id: riders[0]!.id, kind: PARCEL, people: people(riders), load: (sum((p) => bulk(s, level, p)) / outer) * flat, fare: (sum((p) => p.fare * (p.season && !all ? 1 : f.pays)) * size) / outer, season: false,
  };
}

/** The load of this bus is a parcel now. */
function fold(w: World, s: Inside, deck: Deck): void {
  const { bus } = deck;
  const { level } = bus;
  const around = busAt(w, s, level - 1);
  const parcel = parcelOf(w, s, deck);
  const room = bus.riders.reduce((n, p) => n + bulk(s, level, p), 0) / sizeAt(s, level - 1);
  const { twice } = deck;
  [deck.fold, deck.twice] = [null, false];
  bus.riders = [];
  w.touch(around);
  if (!parcel) return;
  parcel.id = w.state.nextId++;
  if (level === 1) flatten(w, timesOf(w, 'pile'));
  addParcel(around, parcel);
  w.touch(around);
  calm(around, FOLD.sigh);
  w.state.stats.folds++;
  haggle(w, 1);
  const { sheet } = w.live(around);
  const coins = level > 1 ? 0 : Math.round(partsWith(w, 'postage').reduce((n, x) => n + x.effect.share * x.n, 0) * parcel.fare * sheet.fare);
  if (coins > 0) earn(w, coins);
  w.emit({ type: 'folded', level, parcel, room: (room - parcel.load) / sheet.room, size: Math.min(1, room / sheet.room / 0.4), flat: parcel.load / room, coins, twice });
  news(w, 'first', 'fold');
  relieve(w, s, around);
  if (STEPS[s.guide] === 'watch') learn(w, s, 'surface');
  if (twice) worked(s, 'rope');
  if (level === 1) mayTick(w, s, parcel);
}

/** Just in time: the bus around was screaming, and now there is room. */
function relieve(w: World, s: Inside, around: Bus): void {
  const { scream } = around;
  if (scream === null) return;
  around.scream = null;
  if (strainOf(w, around) >= FOLD.relief) {
    around.scream = scream;
    return;
  }
  around.trip.cause = null;
  if (around.level === 0) s.far = false;
  w.touch(around);
  w.emit({ type: 'rescued', level: around.level, part: inside.id });
}

// The act

const deckShape = (book: Rulebook): Shape<Deck> => object<Deck>({
  bus: busShape(book), size: int(1, 1e9), away: flag, fold: maybe(object<NonNullable<Deck['fold']>>({ left: num(0, 10), cram: num(1, 10), pays: num(1, 1000) })),
  twice: flag, kinds: table(int(0, 1e6), (id) => book.kinds.has(id)),
});

const newDeck = (level: number): Deck => ({ bus: { ...emptyBus(level), phase: 'ride' }, size: 1, away: true, fold: null, twice: false, kinds: {} });

// The tricks

/** In the city there are other things to do. */
const allowed = (w: World, id: TrickId): boolean => TRICK.on && w.act.id === inside.id && (known(insideOf(w)!, id) || comes(w, TRICK[id].at));
const known = (s: Inside, id: TrickId): boolean => (s.tricks[id] ?? 0) > 0;
const worked = (s: Inside, id: TrickId): void => void (s.tricks[id] = 2);

function shows(w: World, s: Inside, id: TrickId): void {
  if (known(s, id)) return;
  s.tricks[id] = 1;
  news(w, 'trick', id);
  w.emit({ type: 'trick', id, more: false });
}

/** Parcels in the street bus that somebody could lift: what lies under the false floor stays there. */
const liftable = (w: World, s: Inside): Party[] => w.state.bus.riders.filter((p) => isParcel(p) && p.load > 0 && !s.roof.some((r) => r.id === p.id));

const placesUp = (w: World): number => TRICK.roof.most + (w.state.best >= TRICK.roof.more ? 1 : 0);

/** From the pile to the roof. */
function hoist(w: World, s: Inside, id: number): Refusal | null {
  const { bus } = w.state;
  const { roof } = TRICK;
  if (!allowed(w, 'roof') || !known(s, 'roof') || s.depth > 0 || !isOpen(bus)) return 'not-now';
  if (bus.hand) return 'hand-full';
  const parcel = liftable(w, s).find((p) => p.id === id);
  if (!parcel) return 'nothing-to-use';
  if (s.roof.length >= placesUp(w)) return 'used-up';
  const palm = doughOf(w);
  if (palm) palm.palm = null;
  s.roof.push({ id, load: parcel.load });
  const up: Party = { ...parcel, load: 0, fare: parcel.fare * roof.pays };
  bus.riders = bus.riders.map((p) => (p === parcel ? up : p));
  bus.next = Math.max(bus.next, roof.takes);
  w.touch(bus);
  const well = givesAt(w.state.breath.phase) > 0.6;
  if (!well) bump(w, bus, 'roof', roof.knock * (0.4 + w.live(bus).fill));
  w.emit({ type: 'hoisted', level: 0, parcel: up, high: s.roof.length, room: parcel.load / w.live(bus).sheet.room, well });
  worked(s, 'roof');
  relieve(w, s, bus);
  return null;
}

/** Off it goes, into the street, and everybody in it. */
function slides(w: World, s: Inside, id: number, why: 'scream' | 'rings'): void {
  const { bus } = w.state;
  const parcel = bus.riders.find((p) => p.id === id);
  s.roof = s.roof.filter((r) => r.id !== id);
  if (s.clock?.id === id) s.clock = null;
  if (!parcel) return;
  bus.riders = bus.riders.filter((p) => p !== parcel);
  w.touch(bus);
  w.emit({ type: 'slid', level: 0, parcel, why });
}

/** Thrown off or carried back in: it takes its room again. */
function offTheRoof(s: Inside, riders: Party[]): Party[] {
  const back = riders.map((p) => {
    const r = s.roof.find((x) => x.id === p.id);
    return r ? { ...p, load: r.load, fare: p.fare / TRICK.roof.pays } : p;
  });
  s.roof = [];
  return back;
}

/** The full bus that stands in the one where the hand is, and would go along if this one left now. */
function towed(w: World, s: Inside): Deck | null {
  const deck = s.decks[1];
  if (!deck || s.depth !== 1 || !allowed(w, 'rope') || deck.fold || deck.away || !isOpen(deck.bus) || deck.bus.scream !== null || deck.bus.trip.last === null) return null;
  return w.live(deck.bus).fill >= TRICK.rope.fill ? deck : null;
}
const onTheBreath = (w: World): number => judge(w.state.breath.phase, w.focus.level > 0 ? w.live(w.focus).sheet.window * w.state.options.window : 1).quality;

/** Somebody in there has packed an alarm clock. */
function mayTick(w: World, s: Inside, parcel: Party): void {
  if (!allowed(w, 'clock') || s.clock || !isOpen(w.state.bus)) return;
  if (known(s, 'clock') && lot(w, w.state.bus, `clock ${w.state.stats.folds}`) >= TRICK.clock.often) return;
  const { bars } = TRICK.clock;
  s.clock = { id: parcel.id, until: w.state.breath.bar + bars };
  shows(w, s, 'clock');
  w.emit({ type: 'ticks', level: 0, parcel: parcel.id, left: bars, of: bars });
}

function rings(w: World, s: Inside, id: number): void {
  const { bus } = w.state;
  if (s.roof.some((r) => r.id === id)) return slides(w, s, id, 'rings');
  s.clock = null;
  const parcel = bus.riders.find((p) => p.id === id);
  if (!parcel) return;
  const open: Party = { ...parcel, load: Math.min(parcel.people, parcel.load * TRICK.clock.opens) };
  bus.riders = bus.riders.map((p) => (p === parcel ? open : p));
  w.touch(bus);
  const shock = TRICK.clock.shock;
  bump(w, bus, 'clock', shock);
  w.emit({ type: 'rings', level: 0, parcel: open, shock });
}

/** All that goes on with them by itself. */
function watchTricks(w: World, s: Inside): void {
  const { bus, bus: { trip: { used } } } = w.state;
  if (!isOpen(bus)) return;
  if (bus.scream === null) delete used[SHED];
  else if (!used[SHED]) {
    // One for each scream, the topmost.
    used[SHED] = 1;
    const top = s.roof.at(-1);
    if (top) slides(w, s, top.id, 'scream');
  }
  if (s.clock) {
    const left = s.clock.until - w.state.breath.bar;
    if (left <= 0) rings(w, s, s.clock.id);
    else if (left < (used[TICKED] ?? Infinity)) {
      if (left < (used[TICKED] ?? TRICK.clock.bars)) w.emit({ type: 'ticks', level: 0, parcel: s.clock.id, left, of: TRICK.clock.bars });
      used[TICKED] = left;
    }
  } else delete used[TICKED];
  if (bus.scream !== null) return;
  if (!known(s, 'roof') && s.depth === 0 && allowed(w, 'roof') && liftable(w, s).length > 0) shows(w, s, 'roof');
  if (known(s, 'roof') && w.act.id === inside.id && placesUp(w) > TRICK.roof.most && news(w, 'trick', 'roof.more')) w.emit({ type: 'trick', id: 'roof', more: true });
  if (!known(s, 'rope') && s.depth === 1 && s.decks.length > 1 && allowed(w, 'rope') && isOpen(w.focus) && w.live(w.focus).fill >= CALLS.thirdFill) shows(w, s, 'rope');
}
const SHED = 'inside.shed';
const TICKED = 'inside.ticked';

export const inside: Act<Inside> = {
  id: 'inside',
  content: ACT3,
  rules: INSIDE_RULES,

  begin(w) {
    clearWall(w);
    return { depth: 0, decks: [], kinds: {}, saved: [], far: false, guide: 0, resting: false, until: 0, rung: false, idle: 0, skill: [], turn: { ...QUIET }, roof: [], clock: null, tricks: {} };
  },

  shape(book) {
    return object<Inside>({
      depth: int(0, KIT.decks.length), decks: list(deckShape(book), KIT.decks.length), kinds: table(int(0, 1e6), (id) => book.kinds.has(id)), saved: list(partyShape(book), MOST_PARTIES),
      far: flag, guide: int(0, LAST), resting: flag, until: int(0, Number.MAX_SAFE_INTEGER), rung: flag, idle: int(0, Number.MAX_SAFE_INTEGER), skill: list(num(0, 1), KIT.decks.length),
      turn: object<Turn>({ last: maybe(text()), wait: int(0, 99) }),
      roof: list(object<Inside['roof'][number]>({ id: int(1, Number.MAX_SAFE_INTEGER), load: num(0, 1e9) }), 9), clock: maybe(object<NonNullable<Inside['clock']>>({ id: int(1, Number.MAX_SAFE_INTEGER), until: int(0, Number.MAX_SAFE_INTEGER) })),
      tricks: table(int(0, 2), (id) => id === 'roof' || id === 'rope' || id === 'clock'),
    });
  },

  faults(w, s) {
    const found: string[] = [];
    const need = (ok: boolean, what: string): void => void (ok || found.push(what));
    need(s.depth <= s.decks.length, 'a hand where there is no bus');
    need(s.decks.every((d, i) => d.bus.level === i + 1), 'the order of the buses inside');
    for (const [i, d] of s.decks.entries()) {
      need(!d.away || (everybody(d.bus).length === 0 && d.bus.phase === 'ride' && !d.fold), `people in bus ${i + 1}, which is not there`);
      need(d.away || (isOpen(w.state.bus) && (i === 0 || isOpen(s.decks[i - 1]!.bus))), `bus ${i + 1} at a stop that is not there`);
      need(![...d.bus.queue, ...(d.bus.hand ? [d.bus.hand.party] : [])].some(isParcel), `a parcel in the queue of bus ${i + 1}`);
      need(!d.fold || d.bus.phase === 'pull' || d.bus.phase === 'ride', `the load of bus ${i + 1}`);
    }
    need(!w.state.bus.queue.some(isParcel) && !(w.state.bus.hand && isParcel(w.state.bus.hand.party)), 'a parcel at the stop');
    const { riders } = w.state.bus;
    need(new Set(s.roof.map((r) => r.id)).size === s.roof.length && s.roof.every((r) => riders.some((p) => p.id === r.id && isParcel(p) && p.load === 0)), 'the roof');
    need(!s.clock || riders.some((p) => p.id === s.clock!.id && isParcel(p)), 'the parcel that ticks');
    const ids = new Set([w.state.bus, ...s.decks.map((d) => d.bus)].flatMap((bus) => everybody(bus).map((p) => p.id)));
    for (const p of s.saved) {
      need(isParcel(p) && !ids.has(p.id) && p.id < w.state.nextId, `parcel ${p.id}`);
      ids.add(p.id);
    }
    return found;
  },

  buses: (s) => s.decks.filter((d) => !d.away).map((d) => d.bus),
  focus: (s) => s.decks[s.depth - 1]?.bus ?? null,
  turn: (_w, s, bus) => (bus.level === s.depth ? s.turn : null),

  kit(w, s, bus) {
    const { level } = bus;
    const { base, parts } = KIT.decks[level - 1]!;
    return { base: { ...base, fare: plainFare(w, s, level) }, openings: KIT.openings, parts };
  },

  kinds: (_w, s, bus) => kindsAt(s, bus.level),

  effects(w, s, bus) {
    if (bus.level === 0) return [w.book.tie(inside.id, { type: 'overtime', ...CREW3, rest: s.resting } satisfies InsideEffect)];
    const list: InForce[] = [];
    list.push(...bought(w, 'tube'));
    const { skill } = helper(w, s, bus.level) ?? {};
    if (skill !== undefined && s.depth !== bus.level) list.push(w.book.tie('apprentice', { type: 'drives', skill, waits: s.depth > bus.level } satisfies InsideEffect));
    return list;
  },

  numbers(w, s, bus, t) {
    if (bus.level > 0) {
      for (const { effect: e, n } of partsWith(w, 'inner')) {
        if (e.deck !== undefined && e.deck !== bus.level) continue;
        if (e.add !== undefined) t.add(e.stat, e.add * n);
        if (e.times !== undefined) t.times(e.stat, e.times ** n);
      }
      return;
    }
    t.times('room', STREET);
    t.follow('bundle', BY_THE_LOAD);
    t.follow('groups', BY_THE_LOAD);
    if (s.depth > 0 || s.far) t.times('scream', DIVE.far + bought(w, 'periscope').reduce((n, x) => n + (x.effect.type === 'periscope' ? x.effect.longer : 0), 0) / BASE.scream);
  },

  aboard(_w, s, bus) {
    const inner = s.decks.slice(bus.level);
    if (inner.length === 0) return null;
    let [n, load] = [0, 0];
    for (const d of inner) for (const p of everybody(d.bus)) {
      n += p.people;
      load += bulk(s, d.bus.level, p);
    }
    return { people: n, load: load / sizeAt(s, bus.level) };
  },

  // The first time: whoever is still looking for the window, or has just gone through it, must find a bus in there, and that needs this one to stand.
  waits: (w, s, bus) => bus.level === 0 && STEPS[s.guide] !== null && (s.depth > 0 ? s.resting : w.state.breath.bar < (bus.trip.used[CALLED] ?? -DIVE.mind) + DIVE.mind),

  // Whoever waits at the other end of the rope holds their breath: there is nobody who could do anything for them.
  strain: (w, s, bus) => (bus.level === 2 && towed(w, s) ? 0 : pressOn(w, s, bus.level)),

  fetch: (w, s, bus, heads, walksOn) => {
    if (bus.level === 0) return undefined;
    const deck = s.decks[bus.level - 1]!;
    // Those who will wait at the next stop are the ones who are left when the load is out.
    if (deck.fold) return null;
    const single = w.state.met.filter((id) => !w.book.kinds.get(id)?.whole);
    const kind = w.book.kinds.get(walksOn ? REGULAR : pickKind(w, bus, single))!;
    const party = (n: number, fare: number): Party => ({ id: w.state.nextId++, kind: kind.id, people: n, load: ((kind.room ?? 1) * n) / deck.size, fare: (kind.fare ?? 1) * fare, season: false });
    // The cat comes from nowhere.
    if (kind.people === 0) return party(0, 0);
    const took = take(w, s, bus.level - 1, heads * deck.size);
    return took.people === 0 ? null : party(took.people, (took.fare * sizeAt(s, bus.level - 1)) / deck.size);
  },

  command(w, s, c) {
    if (c.type === 'hoist') return hoist(w, s, c.parcel);
    if (c.type !== 'dive') return undefined;
    const { to } = c;
    const { phase } = w.state.bus;
    const folders = foldersIn(w);
    if (folders && to > (folders.jam ? 1 : 0)) return 'not-now';
    if (!Number.isInteger(to) || to < 0 || to > s.decks.length || to === s.depth || (to > s.depth && (phase === 'burst' || phase === 'change'))) return 'not-now';
    goTo(w, s, to, 'you');
    return null;
  },

  within: (w, s, bus) => together(w, s, bus),

  leaves(w, s, bus, why) {
    if (bus.level === 0 && why === 'burst') [bus.riders, s.clock] = [offTheRoof(s, bus.riders), null];
    const tow = bus.level === 1 && why === 'away' ? towed(w, s) : null;
    if (tow) {
      const well = onTheBreath(w) >= 0.5;
      s.decks[0]!.twice = well;
      w.emit({ type: 'roped', level: 1, people: w.live(tow.bus).people, well });
    }
    const ticks = bus.level === 0 ? bus.riders.find((p) => p.id === s.clock?.id) : undefined;
    bus.riders = together(w, s, bus) ?? bus.riders;
    if (ticks) {
      w.emit({ type: 'express', level: 0, parcel: ticks.id, coins: Math.round(ticks.fare * (TRICK.clock.pays - 1) * w.live(bus).sheet.fare) });
      worked(s, 'clock');
      s.clock = null;
    }
    for (const d of s.decks.slice(bus.level).reverse()) drivesOff(w, d);
    if (why === 'burst' && bus.level === 0) {
      const parcels = bus.riders.filter(isParcel);
      const whole = partsWith(w, 'wax').reduce<number>((n, x) => Math.max(n, x.effect.whole), FOLD.whole);
      s.saved = parcels.slice(0, Math.ceil(parcels.length * whole));
      bus.riders = bus.riders.filter((p) => !s.saved.includes(p));
      if (parcels.length > 0) w.emit({ type: 'rescuedParcels', parcels: s.saved, lost: parcels.length - s.saved.length });
    }
    if (why === 'burst' && s.depth > bus.level) goTo(w, s, bus.level, 'burst');
    w.touch(bus);
  },

  settle(w, s, bus, receipt, why) {
    if (bus.level === 0) return false;
    const { level } = bus;
    const deck = s.decks[level - 1]!;
    const around = busAt(w, s, level - 1);
    if (why === 'burst') {
      const { room } = w.live(around).sheet;
      const share = bus.riders.reduce((n, p) => n + bulk(s, level, p), 0) / sizeAt(s, level - 1) / room;
      const shock = (AROUND.shock + AROUND.more * Math.min(0.5, share)) * partsWith(w, 'mattress').reduce((n, x) => n * x.effect.share, 1);
      bump(w, around, inside.id, shock);
      w.emit({ type: 'shaken', level: around.level, shock });
      return true;
    }
    const yours = s.depth === level;
    // Whoever plays or brings good humour in there does it for all of them.
    const mood = w.live(bus).sheet.fare / plainFare(w, s, level);
    // The apprentice ties his by the book: neither neat nor crumpled.
    const neat = 1 - FOLD.untidy * (1 - (yours ? bus.trip.perfect / Math.max(1, bus.trip.shoves) : FOLD.byTheBook));
    const cram = 1 + (receipt.cram - 1) * neat;
    if (bus.riders.length > 0) deck.fold = { left: FOLD.pop, cram, pays: (KIT.decks[level - 1]!.pays + KIT.decks[level - 1]!.squeeze * (cram - 1)) * Math.max(1, mood) * (foldersIn(w)?.pays ?? 1) * (deck.twice ? TRICK.rope.pays : 1) };
    earn(w, receipt.tips);
    w.emit({ type: 'folding', level, seconds: FOLD.pop, receipt, by: yours ? 'you' : 'apprentice' });
    if (yours) teach(w, s, level, (receipt.cram - 1) / (FEEL.fare.cram - 1));
    if (yours && s.guide > 0 && s.guide < STEPS.indexOf('watch')) learn(w, s, 'watch');
    return true;
  },

  gone(w, s, bus, parties, why) {
    if (bus.level === 0) {
      // Whoever is out is not on the roof either.
      s.roof = s.roof.filter((r) => bus.riders.some((p) => p.id === r.id));
      if (s.clock && !bus.riders.some((p) => p.id === s.clock!.id)) s.clock = null;
      return;
    }
    const deck = s.decks[bus.level - 1]!;
    if (why !== 'arrived') return giveBack(w, s, bus.level, parties);
    // It was in such a hurry that the straps are still loose.
    bus.riders = [...parties];
    fold(w, s, deck);
    gather(w, s, deck);
  },

  stands(w, s, bus) {
    if (bus.level > 0) {
      s.decks[bus.level - 1]!.kinds = {};
      return;
    }
    bus.riders = [...s.saved, ...bus.riders];
    [s.saved, s.kinds, s.far, s.rung, s.idle] = [[], {}, false, false, s.idle + 1];
    w.touch(bus);
  },

  shoved(w, s, bus, shove) {
    if (bus.level > 0 && shove.by === 'you' && STEPS[s.guide] === 'shove' && bus.trip.shoves >= 5) learn(w, s, 'leave');
  },

  step(w, s, dt) {
    const street = w.state.bus;
    if (s.depth > 0 && street.scream !== null && !s.far) {
      s.far = true;
      // It is not the last armful, it is that nobody was there.
      if (street.trip.cause && street.trip.cause.tip !== inside.id) street.trip.cause.tip = 'away';
    }
    for (const { bus: { trip: { cause } } } of s.decks) if (cause?.tip === inside.id) cause.tip = 'walls';
    if (street.scream === null && s.far) {
      s.far = false;
      w.touch(street);
    }
    const hurry = timesOf(w, 'shuttle');
    for (const deck of s.decks) {
      const { bus, bus: { level } } = deck;
      // Whoever is further in needs the bus around theirs: without it nothing would ever come to them again.
      const driver = s.depth >= level || helper(w, s, level) !== null;
      if (deck.away) {
        if (driver && isOpen(busAt(w, s, level - 1))) pullIn(w, s, deck, s.depth === level ? DIVE.down * slide(w) : FEEL.time.arrive);
        continue;
      }
      if (hurry > 1 && !bus.rush && (bus.phase === 'pull' || bus.phase === 'ride')) bus.since += dt * (hurry - 1);
      if (deck.fold && (deck.fold.left -= dt) <= 0) {
        fold(w, s, deck);
        gather(w, s, deck);
        refill(w, bus);
      }
      if (!driver && !deck.fold && (bus.phase === 'ride' || (isOpen(bus) && bus.trip.last === null))) park(w, s, deck);
    }
    listen(w, s);
    watchTricks(w, s);
  },
};

/** Your trip is over, and the one who will drive when you are away has looked at your hands. */
function teach(w: World, s: Inside, level: number, tight: number): void {
  const h = helper(w, s, level);
  if (!h || h.skill >= h.can) return;
  while (s.skill.length < level) s.skill.push(HELPER.first);
  s.skill[level - 1] = Math.min(h.can, h.skill + HELPER.learns * tight);
  w.touch();
  w.emit({ type: 'learnt', deck: level, skill: s.skill[level - 1]!, can: h.can });
}

/** Voices from inside, the doorbell, and whether the conductors wait. */
function listen(w: World, s: Inside): void {
  const { bus, breath } = w.state;
  const folders = foldersIn(w);
  if (folders) {
    // In the city the apprentices do all this, and say themselves when they need you.
    if (folders.jam && s.decks.length === 0) {
      s.decks.push(newDeck(1));
      w.touch();
    }
  } else if (isOpen(bus) && bus.scream === null) {
    const { fill } = w.live(bus);
    const calls = (level: number, first: boolean): void => w.emit({ type: 'calls', level, first });
    if (s.decks.length === 0) {
      if (fill >= CALLS.first && bus.trip.last !== null) {
        s.decks.push(newDeck(1));
        w.touch();
        calls(1, true);
        w.emit({ type: 'guide', step: 'dive' });
        bus.trip.used[CALLED] = breath.bar + 1;
      }
    } else if (s.depth === 0 && !bus.trip.used[CALLED] && fill >= CALLS.again && (s.guide === 0 || s.idle >= CALLS.after)) {
      bus.trip.used[CALLED] = breath.bar + 1;
      calls(1, false);
    }
    const small = s.decks[0];
    if (s.decks.length === 1 && comes(w, CALLS.third) && !small!.away && isOpen(small!.bus) && w.live(small!.bus).fill >= CALLS.thirdFill) {
      s.decks.push(newDeck(2));
      w.touch();
      news(w, 'level', '2');
      calls(2, true);
    }
    const [bell] = partsWith(w, 'bell');
    if (bell && s.depth > 0 && !s.rung && strainOf(w, bus) >= bell.effect.at) {
      [s.rung, s.until] = [true, breath.bar + bell.effect.bars];
      w.emit({ type: 'bell', bars: bell.effect.bars });
    }
  }
  const resting = breath.bar < s.until;
  if (resting !== s.resting) {
    s.resting = resting;
    w.touch(bus);
  }
}
/** The bar after the one in which somebody has called on this trip. */
const CALLED = 'inside.called';

/** What the view shows and a player sees of all this. Null before Act III. */
export interface Insight {
  /** Where the hand is, and how deep one can go now. */
  depth: number;
  deepest: number;
  /** What a newcomer should do next. */
  guide: Guide | null;
  buses: Glimpse[];
  /** The conductors outside wait. */
  resting: boolean;
  /** What to do next about a trick that one can do and that has never worked yet; null = nothing now. */
  trick: { id: TrickId; step: TrickStep } | null;
  /** Null until parcels can go up there. `wobble` 0..1: at 1 the bus screams, and the topmost slides off. `pile`: those that could go up now, by id; `gives`: they breathe in, and it goes easily. */
  roof: { parcels: { id: number; people: number; /** Room that it took below, as a share. */ share: number }[]; most: number; wobble: number; pile: number[]; gives: boolean } | null;
  /** The rope from the cord of the first bus to the one in it: null while there is none. `full` 0..1 = that one is packed well enough; `taut` = it goes along if this cord is pulled now, and `now` 0..1 how good this moment is for it. */
  rope: { full: number; taut: boolean; now: number } | null;
  /** The parcel that ticks, bars until it rings, from how many, and whether it is up on the roof. */
  clock: { parcel: number; left: number; of: number; roof: boolean } | null;
}

/** For the hand: a parcel to the roof; into the smallest bus, out of it with the load still in there, the cord on the breath out; leave before it rings. */
export type TrickStep = 'hoist' | 'pack' | 'up' | 'pull' | 'leave';

/** One of the buses inside. For everything else ask with `bus`: `game.live(bus)`, `game.strain(bus)`. */
export interface Glimpse {
  level: number;
  bus: Bus;
  /** Round the corner: at its stop people only wait. */
  away: boolean;
  driver: 'you' | 'apprentice' | null;
  /** People for whom each figure stands. */
  size: number;
  /** Its load is being folded: 0..1, and the parcel is there at 1. */
  folding: number | null;
  /** The crowd around it: people who stand about, and their share of the room of that bus. Dense = rich loads. */
  loose: number;
  dense: number;
  /** Parcels that lie in the bus around it, and their share of its room. */
  parcels: number;
  pile: number;
  /** The strain of the bus around it, 0..1: 1 = that one screams. And how much of that presses through: strain in here. */
  sky: number;
  press: number;
  /** What whoever drives it while you are away can do, and could learn by now. */
  helper: { skill: number; can: number } | null;
}

export function insightOf(w: World): Insight | null {
  const s = insideOf(w);
  if (!s) return null;
  return {
    depth: s.depth, deepest: s.decks.length, guide: s.decks.length > 0 ? STEPS[s.guide]! : null, resting: s.resting, ...tricksOf(w, s),
    buses: s.decks.map((d) => {
      const { bus, bus: { level } } = d;
      const around = busAt(w, s, level - 1);
      const { room } = w.live(around).sheet;
      const loose = looseIn(around);
      const parcels = around.riders.filter(isParcel);
      const h = helper(w, s, level);
      return {
        level, bus, away: d.away, driver: s.depth === level ? 'you' : h ? 'apprentice' : null, size: d.size, folding: d.fold && 1 - d.fold.left / FOLD.pop,
        loose, dense: loose / sizeAt(s, level - 1) / room, parcels: parcels.length, pile: parcels.reduce((n, p) => n + p.load, 0) / room, sky: Math.min(1, strainOf(w, around)), press: pressOn(w, s, level), helper: h,
      };
    }),
  };
}

function tricksOf(w: World, s: Inside): Pick<Insight, 'trick' | 'roof' | 'rope' | 'clock'> {
  const { bus, breath } = w.state;
  const { room } = w.live(bus).sheet;
  const open = isOpen(bus);
  const roof: Insight['roof'] = !known(s, 'roof') || !allowed(w, 'roof') ? null : {
    parcels: s.roof.map((r) => ({ id: r.id, people: bus.riders.find((p) => p.id === r.id)?.people ?? 0, share: r.load / room })), most: placesUp(w),
    wobble: s.roof.length === 0 || !open ? 0 : Math.min(1, Math.max(0, (strainOf(w, bus) - TRICK.roof.wobbles) / (1 - TRICK.roof.wobbles))),
    pile: open && s.depth === 0 && s.roof.length < placesUp(w) ? liftable(w, s).map((p) => p.id) : [], gives: givesAt(breath.phase) > 0.6,
  };
  const last = s.decks[1];
  const rope: Insight['rope'] = !known(s, 'rope') || !allowed(w, 'rope') || !last ? null : {
    // Those who walked in by themselves are not enough: a bus that nobody was shoved into does not wait.
    full: last.away || last.fold || !isOpen(last.bus) ? 0 : Math.min(last.bus.trip.last === null ? 0.9 : 1, w.live(last.bus).fill / TRICK.rope.fill), taut: towed(w, s) !== null, now: onTheBreath(w),
  };
  const clock: Insight['clock'] = s.clock && { parcel: s.clock.id, left: Math.max(0, s.clock.until - breath.bar - breath.phase), of: TRICK.clock.bars, roof: s.roof.some((r) => r.id === s.clock!.id) };
  const fresh = (id: TrickId): boolean => s.tricks[id] === 1;
  let trick: Insight['trick'] = null;
  if (roof && fresh('roof') && roof.pile.length > 0) trick = { id: 'roof', step: 'hoist' };
  else if (clock && fresh('clock')) trick = { id: 'clock', step: 'leave' };
  else if (rope && fresh('rope') && s.depth > 0 && isOpen(w.focus)) trick = s.depth === 1 ? { id: 'rope', step: rope.taut ? 'pull' : 'pack' } : rope.full >= 1 ? { id: 'rope', step: 'up' } : null;
  return { trick, roof, rope, clock };
}
