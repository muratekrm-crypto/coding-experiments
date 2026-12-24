import { emptyBus, lookAhead } from '../boarding.ts';
import type { Refusal } from '../commands.ts';
import { PARCEL, REGULAR } from '../content.ts';
import { join, MOST_PARTIES } from '../crowd.ts';
import { ACT3, AROUND, BY_THE_LOAD, CALLS, CREW3, DIVE, FOLD, HELPER, KIT, STREET } from '../data/act3.ts';
import { BASE, FEEL } from '../data/feel.ts';
import type { Effect, InForce } from '../effects.ts';
import { earn, type Receipt } from '../fares.ts';
import { news } from '../goals.ts';
import { pickKind, refill } from '../queue.ts';
import type { Rulebook } from '../rulebook.ts';
import { busShape, partyShape } from '../save/state-shape.ts';
import { flag, int, list, maybe, num, object, table, text, type Shape } from '../save/shape.ts';
import { clearWall, haggle } from '../shop.ts';
import { putBack } from '../shove.ts';
import type { Bus, Party, Turn } from '../state.ts';
import { bump, calm, strainOf } from '../strain.ts';
import { enter } from '../trip.ts';
import type { World } from '../world.ts';
import type { Act } from './act.ts';
import { doughOf } from './doughrules.ts';
import { flatten, INSIDE_RULES, insideOf, partsWith, timesOf, type InsideEffect } from './insiderules.ts';

/*
 * Act III, The Bus Inside the Bus. Outside it fills by itself; inside one makes room. In the belly there is a street with a stop, and there a small
 * bus takes loose people away, by the rules of Act I. As it pulls away its load is folded: a parcel takes a fraction of the room, and pays more the
 * tighter it was packed. The small bus lives on the crowd that it finds: where many stand about its loads are rich, in an empty belly they are poor.
 * So it is right to be outside while there is room, and inside when there is none; and whoever comes late has no time left to pack well.
 *
 * Everybody is somewhere: loose in a bus, in a parcel, or in the queue, the hand and the rows of a bus inside. The sum is the number aboard, always.
 */

export type InsideCommand =
  /** To the street in the bus of the level above (1, 2), or out again (0). Whoever is in the hand goes back to the queue. */
  { type: 'dive'; to: number };

/** `level` is the bus that it is about, as in all events. Sizes are 0..1 for eye and ear. */
export type InsideEvent =
  /** Somebody inside waits for a bus: this level can be reached. `first`: for the first time. */
  | { type: 'calls'; level: number; first: boolean }
  /** The hand is on another bus from now on, and has somebody to hold after so many seconds. `by`: the player, or a burst that has thrown them out. */
  | { type: 'dived'; from: number; to: number; seconds: number; by: 'you' | 'burst' }
  /** A bus inside pulls away, and its load will be a parcel in so many seconds. The receipt says how tight it was; its tips are paid now, the fares by the parcel. */
  | { type: 'folding'; level: number; seconds: number; receipt: Receipt; by: string }
  /** It is one now, on the pile in the bus around it. `room`: share of that bus that has become free, `size` 0..1 how large the parcel is. `coins`: postage. */
  | { type: 'folded'; level: number; parcel: Party; room: number; size: number; flat: number; coins: number }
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
  | { type: 'guide'; step: Guide | null };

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
}

export interface Deck {
  bus: Bus;
  /** People behind each place, on this trip of theirs. */
  size: number;
  /** Nobody drives it: it waits round the corner, empty. */
  away: boolean;
  /** Its load is being folded: seconds left, the squeeze, and how many times the plain fare it is worth to them. */
  fold: { left: number; cram: number; pays: number } | null;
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
  if (inside.length === 0) return null;
  const loose = inside.filter((p) => !isParcel(p));
  const crowd = loose.length === 0 ? [] : [{ ...loose[0]!, kind: REGULAR, people: people(loose), load: loose.reduce((n, p) => n + p.load, 0), fare: loose.reduce((n, p) => n + p.fare, 0), season: false }];
  return [...bus.riders.filter(isParcel), ...inside.filter(isParcel), ...crowd, ...bus.riders.filter((p) => !isParcel(p))];
}

// The buses inside

function empty(w: World, deck: Deck): void {
  const { bus } = deck;
  putBack(w, bus);
  Object.assign(bus, { riders: [], queue: [], scream: null, shock: {}, sore: {}, hit: null, next: 0, rush: false });
  bus.trip.mood = null;
  [deck.fold, deck.kinds] = [null, {}];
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
function parcelOf(w: World, s: Inside, { bus: { level, riders }, size, fold: f }: Deck): Party | null {
  if (!f || people(riders) === 0) return null;
  const outer = sizeAt(s, level - 1);
  const tight = (f.cram - 1) / (FEEL.fare.cram - 1);
  const press = partsWith(w, 'press').reduce((n, x) => n * (1 - (1 - x.effect.times) * tight), 1);
  const free = level === 1 && busAt(w, s, 0).riders.filter(isParcel).length < partsWith(w, 'cellar').reduce((n, x) => n + x.n, 0);
  const flat = free ? 0 : (FOLD.loose + (FOLD.tight - FOLD.loose) * tight) * press * timesOf(w, 'tie');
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
  deck.fold = null;
  bus.riders = [];
  w.touch(around);
  if (!parcel) return;
  parcel.id = w.state.nextId++;
  if (level === 1) flatten(w, timesOf(w, 'pile'));
  addParcel(around, parcel);
  w.touch(around);
  calm(around, FOLD.sigh);
  w.state.stats.folds++;
  haggle(w, 3);
  const { sheet } = w.live(around);
  const coins = level > 1 ? 0 : Math.round(partsWith(w, 'postage').reduce((n, x) => n + x.effect.share, 0) * parcel.fare * sheet.fare);
  if (coins > 0) earn(w, coins);
  w.emit({ type: 'folded', level, parcel, room: (room - parcel.load) / sheet.room, size: Math.min(1, room / sheet.room / 0.4), flat: parcel.load / room, coins });
  news(w, 'first', 'fold');
  relieve(w, s, around);
  if (STEPS[s.guide] === 'watch') learn(w, s, 'surface');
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
  kinds: table(int(0, 1e6), (id) => book.kinds.has(id)),
});

const newDeck = (level: number): Deck => ({ bus: { ...emptyBus(level), phase: 'ride' }, size: 1, away: true, fold: null, kinds: {} });

export const inside: Act<Inside> = {
  id: 'inside',
  content: ACT3,
  rules: INSIDE_RULES,

  begin(w) {
    clearWall(w);
    return { depth: 0, decks: [], kinds: {}, saved: [], far: false, guide: 0, resting: false, until: 0, rung: false, idle: 0, skill: [], turn: { ...QUIET } };
  },

  shape(book) {
    return object<Inside>({
      depth: int(0, KIT.decks.length), decks: list(deckShape(book), KIT.decks.length), kinds: table(int(0, 1e6), (id) => book.kinds.has(id)), saved: list(partyShape(book), MOST_PARTIES),
      far: flag, guide: int(0, LAST), resting: flag, until: int(0, Number.MAX_SAFE_INTEGER), rung: flag, idle: int(0, Number.MAX_SAFE_INTEGER), skill: list(num(0, 1), KIT.decks.length),
      turn: object<Turn>({ last: maybe(text()), wait: int(0, 99) }),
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

  strain: (w, s, bus) => pressOn(w, s, bus.level),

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
    bus.riders = together(w, s, bus) ?? bus.riders;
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
    if (bus.riders.length > 0) deck.fold = { left: FOLD.pop, cram: receipt.cram, pays: (KIT.decks[level - 1]!.pays + KIT.decks[level - 1]!.squeeze * (receipt.cram - 1)) * Math.max(1, mood) * (foldersIn(w)?.pays ?? 1) };
    earn(w, receipt.tips);
    w.emit({ type: 'folding', level, seconds: FOLD.pop, receipt, by: yours ? 'you' : 'apprentice' });
    if (yours) teach(w, s, level, (receipt.cram - 1) / (FEEL.fare.cram - 1));
    if (yours && s.guide > 0 && s.guide < STEPS.indexOf('watch')) learn(w, s, 'watch');
    return true;
  },

  gone(w, s, bus, parties, why) {
    if (bus.level === 0) return;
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
      const driver = s.depth === level || helper(w, s, level) !== null;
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
  const { bus, breath, best } = w.state;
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
        bus.trip.used[CALLED] = 1;
      }
    } else if (s.depth === 0 && !bus.trip.used[CALLED] && fill >= CALLS.again && (s.guide === 0 || s.idle >= CALLS.after)) {
      bus.trip.used[CALLED] = 1;
      calls(1, false);
    }
    const small = s.decks[0];
    if (s.decks.length === 1 && best >= CALLS.third && !small!.away && isOpen(small!.bus) && w.live(small!.bus).fill >= CALLS.thirdFill) {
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
}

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
    depth: s.depth, deepest: s.decks.length, guide: s.decks.length > 0 ? STEPS[s.guide]! : null, resting: s.resting,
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
