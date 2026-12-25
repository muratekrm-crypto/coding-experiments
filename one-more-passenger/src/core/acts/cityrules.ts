import { EXHALE, judge, type Moment } from '../breath.ts';
import type { Refusal } from '../commands.ts';
import { CITY, DISTRICTS, RULE, type District, type Giant } from '../data/act4.ts';
import { NIGHT } from '../data/night.ts';
import { PARCEL } from '../content.ts';
import { FEEL } from '../data/feel.ts';
import type { Effect, InForce, Own, Rules } from '../effects.ts';
import type { Tally } from '../sheet.ts';
import { refill } from '../queue.ts';
import { goIn, helpingHand, part, type Push } from '../shove.ts';
import type { Bus, Party, Shove } from '../state.ts';
import { bump, calm } from '../strain.ts';
import type { World } from '../world.ts';
import type { City } from './city.ts';
import { doughOf } from './doughrules.ts';
import { districtAt, nightOf, type NightGiant } from './nightplaces.ts';

/** What the parts of Act IV do. A bite is what an ordinary shove takes. */
export type CityEffect =
  /** Always in force in the street: the rule of the district. */
  | { type: 'district'; on: 'pfft' }
  /** Always in force, too: the apprentices fold whatever is in, and nobody goes into the small bus. Unless something has jammed. */
  | { type: 'folders'; jam: boolean; pays: number }
  /** A trip can take on so many times more. */
  | { type: 'space'; times: number }
  /** Every shove takes a bite that is so many times as big. */
  | { type: 'bite'; times: number }
  /** After each perfect shove this share of it goes in once more, but no more than so many bites; for each level. */
  | { type: 'crane'; share: number; units: number }
  /** So many for each level on this beat of every so many bars, until the bus is this full. */
  | { type: 'ball'; bars: number; beat: number; units: number; upTo: number }
  /** So many as air gets out through a vent, once a bar: more air is no better. */
  | { type: 'mill'; units: number; upTo: number; on: 'pfft' }
  /** The first shoves of a trip, so many for each level, take so many times more. */
  | { type: 'runner'; shoves: number; times: number }
  /** For a giant that is in: a long breath out, longer with each level, and this share of the shocks is gone. */
  | { type: 'salute'; longer: number; calm: number }
  /** What the apprentices fold takes so many times the room. */
  | { type: 'flatter'; times: number }
  /** A giant of which no more than so many bites for each level are left goes on by itself. */
  | { type: 'slips'; units: number }
  /** This share of those who are aboard, for each level, pays the plain fare on every trip. */
  | { type: 'toll'; share: number }
  /** So many more of this trip's people come back after a burst, for each level. */
  | { type: 'returns'; share: number }
  /** The bonus for a giant is so many times as large. */
  | { type: 'bounty'; times: number }
  /** Once a trip, instead of a burst: this share of what stands about pops out again. */
  | { type: 'airbag'; share: number }
  /** On the road so much of the space comes in by itself, for each level. */
  | { type: 'tow'; share: number }
  /** So many times fewer jams. */
  | { type: 'oiled'; times: number };

/** What giants, districts and the parts for them do, for eye and ear. `n` is 0..1 unless it says otherwise. */
export type Gesture =
  // Pier: it sways more (n = how much); a shove against it, and everybody has rolled to the other side
  | 'sways' | 'rolls'
  // Bazaar: the carpet lies there; somebody rides in on it; it was pulled away under somebody
  | 'laid' | 'glides' | 'rug'
  // Stadium: the wave has gone round once more under the hand (n = laps); it goes in with all of them; it breaks
  | 'lap' | 'crest' | 'breaks'
  // Campus: noise (n = how near they are to waking up); they are awake; they are asleep again
  | 'stirs' | 'wakes' | 'dozes'
  // Wedding Street: the band is faster (n); it has lost the beat
  | 'faster' | 'stumbles'
  // Bathhouse: held until the soap let go; slipped (n = how dry it is by now)
  | 'held' | 'slipped'
  // Factory: one more load in the doorway (n = how full it is); there is no more room in it, and `people` have been pushed out again; the whistle blows (n = how many it sends in, 0 = nobody)
  | 'stacks' | 'crowded' | 'whistle'
  // Ministry: pushed without enough stamps, and handed back with those that there are (n); the clerk has stamped one himself (n = how many are ready)
  | 'unstamped' | 'clerk'
  // Airport: nearer to our time, or further from it (n = hours that are left, 0..12)
  | 'nearer' | 'later'
  // High-Rise: a floor is folded (n = how many); it was full of air and has opened again; one too many, and all are open; one opens by itself
  | 'folds' | 'puffs' | 'springs' | 'opens'
  // Parts
  | 'lifts' | 'knocks' | 'winds' | 'slides' | 'tows' | 'pops';

export type RuleId = 'slosh' | 'carpet' | 'wave' | 'asleep' | 'band' | 'soap' | 'whistle' | 'stamps' | 'jetlag' | 'floors';

/** What one sees and hears of a rule. What a rule does not have is left out. */
export interface RuleGlance {
  /** How far the crowd leans, -1 (away) .. 1 (towards the door), and how much it sways by now, 0..1. */
  lean?: number;
  sway?: number;
  /** How long the carpet will still carry somebody, 1..0. Below 0: it is being pulled away. */
  carpet?: number;
  /** Laps of the wave under this hand, and where it is, 0..1 round the ring: at 0 it is at the door. */
  laps?: number;
  wave?: number;
  /** How near they are to waking up, 0..1; whether they are still listening after the last tap, so that another one now would be loud; and for how many more bars they are awake. */
  noise?: number;
  listens?: boolean;
  awake?: number;
  /** How fast the band is, 0..1. */
  band?: number;
  /** How dry they are, 0..1, and whether they would stay in if you let go now. */
  dry?: number;
  sticks?: boolean;
  /** Loads in the doorway, the people in them, and bars until the whistle. */
  stack?: number;
  stacked?: number;
  whistle?: number;
  /** Stamps that are ready, how many it takes at least, and whether the ink is dry. */
  stamps?: number;
  needs?: number;
  ink?: boolean;
  /** Hours behind, 0..12, and the place of the giant in its own breath: that is the one that counts. */
  lag?: number;
  phase?: number;
  /** Floors that are folded, and whether the next one can be: right after a fold there is nothing to get hold of. */
  floors?: number;
  loose?: boolean;
}

export interface CityRule {
  /** Now a tap is as good as a hold. */
  light?(h: Here): boolean;
  /** Times as many as usual that go in if one lets go like this. 0 = nobody. Changes nothing. */
  bite(h: Here, push: Push): number;
  /** Another idea of a good moment than the breath of the bus, and of how hard one has to press. */
  moment?(h: Here, push: Push): Moment & { charge?: number };
  /** Times the shock. */
  rough?(h: Here, push: Push): number;
  numbers?(h: Here, t: Tally): void;
  strain?(h: Here): number;
  beat?(h: Here, beat: number): void;
  step?(h: Here): void;
  shoved?(h: Here, shove: Shove): void;
  bounced?(h: Here, push: Push): void;
  pfft?(h: Here): void;
  /** Somebody has blown the hooter, or used the megaphone. */
  loud?(h: Here): void;
  /** Its giant is at the door for the first time. */
  begins?(h: Here, index: number): void;
  /** A new trip. */
  ready?(h: Here): void;
  tell(h: Here): RuleGlance;
}

/** Everything a rule may look at. `get` and `put`: its memory, numbers from 0 on, for as long as the same giant is at the door. */
export interface Here {
  w: World;
  s: City;
  bus: Bus;
  /** Bars since the beginning, with the phase after the point. */
  now: number;
  phase: number;
  get(what: string): number;
  put(what: string, n: number): number;
  say(what: Gesture, n?: number, people?: number): void;
}

export const cityOf = (w: World): City | undefined => w.state.layers['city'] as City | undefined;

export function hereOf(w: World, s: City, bus: Bus): Here {
  const { bar, phase } = w.state.breath;
  return {
    w, s, bus, now: bar + phase, phase,
    get: (what) => s.memo[what] ?? 0,
    put: (what, n) => (s.memo[what] = Math.max(0, n)),
    say: (what, n = 0, people) => w.emit({ type: 'gesture', level: bus.level, what, n, ...(people !== undefined && { people }) }),
  };
}

// Who lives where

export const districtOf = (id: string | null): District | undefined => DISTRICTS.find((d) => d.id === id);
export const peopleIn = (d: District): number => d.giants.reduce((n, g) => n + g.people, 0);

/** The giant that the next one of this district belongs to, when so many of them are in. null = all of them are. */
export function giantAt(d: District, inside: number): { giant: Giant; index: number; from: number } | null {
  let from = 0;
  for (const [index, giant] of d.giants.entries()) {
    if (inside < from + giant.people) return { giant, index, from };
    from += giant.people;
  }
  return null;
}
/** How often the apprentices have had something to fold when so many are in. */
export function goesDone(d: District, inside: number): number {
  let [n, from] = [0, 0];
  for (const { people, goes = 1 } of d.giants) {
    n += Math.min(goes, Math.max(0, Math.floor(((inside - from) * goes) / people + 1e-9)));
    from += people;
  }
  return n;
}

/** So many of a district are left aboard after a burst, at most: see `CITY.steps`. Whoever is in whole stays in. */
export function heldAt(d: District, inside: number): number {
  const at = giantAt(d, inside);
  if (!at) return inside;
  const steps = Math.max(CITY.steps, at.giant.goes ?? 1);
  const done = ((inside - at.from) * steps) / at.giant.people;
  const held = Math.floor(done + 1e-9);
  return at.from + Math.ceil((Math.max(0, done - held < CITY.slips ? held - 1 : held) * at.giant.people) / steps);
}

/** "Everybody breathe out!", at the door of a whole district. */
export function shouted(w: World, s: City, part: string): void {
  if (s.at && w.focus.level === 0 && w.book.effects.get(part)?.some((x) => x.effect.type === 'shout')) for (const rule of rulesOf(s)) rule.loud?.(hereOf(w, s, w.focus));
}

export const rulesOf = (s: City): CityRule[] => rulesAt(s).map((id, i) => (i > 0 && nightOf(s) ? AS_GUEST[id] : undefined) ?? CITY_RULES[id]);
/** The rule of the district, and that of a guest: a giant that has something of a district that is aboard already. */
export function rulesAt(s: City): RuleId[] {
  const d = districtAt(s);
  if (!d) return [];
  // At night they need no introduction.
  if (nightOf(s)) return [d.rule, ...((d.giants[s.index] as Partial<NightGiant> | undefined)?.guests ?? [])];
  const { guest, from = 0 }: Partial<Giant> = d.giants[s.index] ?? {};
  return guest && s.goes >= from && DISTRICTS.some((other) => other.rule === guest && s.done.includes(other.id)) ? [d.rule, guest] : [d.rule];
}

// Sizes

/** What owned parts can do, for when the numbers of the street are only being worked out. */
const bought = <T extends Effect['type']>(w: World, type: T): (InForce & { effect: Extract<Effect, { type: T }> })[] =>
  Object.keys(w.state.parts).flatMap((id) => w.book.effects.get(id)!.filter((x): x is InForce & { effect: Extract<Effect, { type: T }> } => x.effect.type === type).map((x) => ({ ...x, n: w.state.parts[id]! })));
const times = (w: World, type: 'space' | 'bite' | 'flatter' | 'oiled' | 'bounty'): number => bought(w, type).reduce((n, x) => n * x.effect.times ** x.n, 1);

/** Heads that a trip can take on besides those who stay. */
export const spaceOf = (w: World, bus: Bus): number => {
  const s = cityOf(w);
  return CITY.space * times(w, 'space') * (s && nightOf(s) ? NIGHT.room : 1) * (1 + 0.03 * bus.patches);
};
/** People in an ordinary bite, here. */
export const unitOf = (w: World, s: City, bus: Bus): number => spaceOf(w, bus) * CITY.unit * (districtAt(s)?.size ?? 1) * times(w, 'bite');
export const flatnessOf = (w: World): number => CITY.flat * times(w, 'flatter');
export const oiledOf = (w: World): number => times(w, 'oiled');
export const bountyOf = (w: World): number => CITY.bounty * times(w, 'bounty');
export const levelsWith = bought;

/** How the rules of this place see the moment of a shove. */
export function momentOf(h: Here, push: Push): Moment & { charge?: number } {
  for (const rule of rulesOf(h.s)) if (rule.moment) return rule.moment(h, push);
  return push;
}

const mix = ([a, b]: readonly [number, number], t: number): number => a + (b - a) * t;

/** A guest does not have the last word: it makes a good thing better, and hardly a bad one worse. */
const guestsBite = (h: Here, push: Push): number => {
  const all = rulesOf(h.s).slice(1).reduce((n, rule) => n * Math.max(0.85, rule.bite(h, push)) ** 0.7, 1);
  return nightOf(h.s) ? Math.min(NIGHT.guest, all) : all;
};

/** How many heads go in with this shove, of a giant of which so many are still outside. */
export function biteOf(h: Here, push: Push, left: number): number {
  const { w, s, bus } = h;
  const d = districtAt(s)!;
  let n = unitOf(w, s, bus);
  n *= rulesOf(s)[0]!.bite(h, push) * guestsBite(h, push);
  if (!(n > 0)) return 0;
  const { quality, best, charge = push.charge } = momentOf(h, push);
  const [dull, good, perfect] = CITY.bites;
  if (!rulesOf(s)[0]!.light?.(h)) n *= mix([CITY.tap, 1], firm(push.charge));
  n *= best && charge >= FEEL.hand.perfect ? perfect : mix([dull, good], quality);
  for (const x of bought(w, 'runner')) if (bus.trip.shoves < x.effect.shoves * x.n) n *= x.effect.times;
  n *= 1 + CITY.worn * Math.min(CITY.mostWorn, s.worn);
  n *= mix(CITY.pull, Math.min(1, bus.riders.reduce((sum, p) => sum + p.load, 0) / spaceOf(w, bus)));
  const door = 1 - left / d.giants[s.index]!.people;
  n *= door > 0.85 ? CITY.tail : 1 - CITY.waist * Math.exp(-(((door - 0.5) / 0.15) ** 2));
  n = Math.max(1, Math.round(n));
  return left - n < CITY.crumbs * n ? left : n;
}

/** The part of the giant that is still outside and not in the doorway. */
export const outside = (bus: Bus): Party | undefined => [...(bus.hand ? [bus.hand.party] : []), ...bus.queue].find((p) => DISTRICTS.some((d) => d.kind === p.kind));

/** Takes so many off the giant at the door. If it is in the hand somebody always stays there: nobody pulls it out from under the palm. */
export function takeOff(w: World, bus: Bus, heads: number): Party | null {
  const giant = outside(bus);
  if (!giant) return null;
  const held = bus.hand?.party === giant;
  let n = Math.min(Math.round(heads), giant.people - (held ? 1 : 0));
  if (!held && giant.people - n < CITY.crumbs * n) n = giant.people;
  if (n <= 0) return null;
  const piece = { ...part(giant, n), id: w.state.nextId++ };
  if (n === giant.people) bus.queue = bus.queue.filter((p) => p !== giant);
  else Object.assign(giant, part(giant, giant.people - n));
  return piece;
}

/** The last ones in are out again: this share of all who stand about. */
function popOut(w: World, s: City, bus: Bus, share: number): number {
  const loose = bus.riders.filter((p) => p.kind !== PARCEL);
  let want = Math.round(share * loose.reduce((n, p) => n + p.people, 0));
  // Whoever is in the hand stays the one who is in the hand.
  const held = bus.hand?.party;
  const all = peopleIn(districtAt(s)!);
  if (held) want = Math.min(want, all - s.rest - s.stack - held.people - giantAt(districtAt(s)!, all - s.rest - s.stack - held.people)!.from);
  let out = 0;
  for (const p of loose.reverse()) {
    const n = Math.min(p.people, want - out);
    if (n <= 0) break;
    out += n;
    bus.riders = n === p.people ? bus.riders.filter((q) => q !== p) : bus.riders.map((q) => (q === p ? part(p, p.people - n) : q));
  }
  if (held) Object.assign(held, { people: held.people + out, load: held.load + out, fare: held.fare + out });
  else {
    s.rest += out;
    comeAgain(s, bus);
  }
  s.goes = goesDone(districtAt(s)!, peopleIn(districtAt(s)!) - s.rest - s.stack - (held?.people ?? 0));
  w.touch(bus);
  refill(w, bus);
  return out;
}

/** Whoever waits goes home, and the right ones come for them. */
export function comeAgain(s: City, bus: Bus): void {
  for (const p of bus.queue) s.rest += p.people;
  bus.queue = [];
}

/** The last few of the whole city are for the hand alone: so many of the giant at the door nobody else may take. The end of it all does not happen to somebody who is making tea. */
export function spared(w: World, s: City, bus: Bus): number {
  const d = districtAt(s);
  return !nightOf(s) && d?.id === DISTRICTS.at(-1)!.id && s.index === d.giants.length - 1 ? CITY.yours * unitOf(w, s, bus) : 0;
}

/** Something else than the hand gets so many bites of it in. */
export function nibble(w: World, bus: Bus, by: string, units: number, rough = 0.12): number {
  const s = cityOf(w)!;
  if (!s.at) return 0;
  const piece = takeOff(w, bus, Math.min(unitOf(w, s, bus) * units, (outside(bus)?.people ?? 0) - spared(w, s, bus)));
  if (!piece) return 0;
  helpingHand(w, bus, by, 0.9, { own: piece, rough });
  return piece.people;
}

// The rules of the districts

const R = RULE;
/** Pairs of bars: at the exhale of the first the crowd leans to the door, at that of the second away from it. */
const leanAt = (now: number): number => Math.sin(Math.PI * (now - EXHALE - 0.1 + 0.5));
const yours = (shove: Shove): boolean => shove.by === 'you';
const good = (shove: Shove): boolean => shove.quality >= 0.5;
/** 0 = a tap … 1 = somebody has leant on it. */
const firm = (charge: number): number => Math.min(1, Math.max(0, (charge - CITY.lean[0]) / (CITY.lean[1] - CITY.lean[0])));
/** Where they sleep: a push of no more than this is a tap, and does not wake anybody. It goes in as if somebody had leant on it exactly so much. */
const SOFT = 0.5;
/** On the drum: at the long beat, and not at the quick one after it. */
const drum = (h: Here): boolean => {
  const u = h.phase - EXHALE;
  return u > -0.06 && u < 0.16;
};

/** Laps of the wave if one lets go like this. Just before the beat counts as on it. */
const lapsOf = (h: Here): number => h.get('laps') + (h.phase < EXHALE && h.phase > EXHALE - R.wave.early && h.get('laps') < R.wave.laps.length - 1 ? 1 : 0);

export const CITY_RULES: { readonly [K in RuleId]: CityRule } = {
  slosh: {
    bite(h) {
      const lean = leanAt(h.now);
      return lean > R.slosh.from ? R.slosh.with + R.slosh.more * h.get('sway') : lean < -R.slosh.from ? R.slosh.against : R.slosh.still;
    },
    rough: (h) => (leanAt(h.now) > R.slosh.from ? R.slosh.soft : leanAt(h.now) < -R.slosh.from ? R.slosh.rough : 1),
    shoved(h, shove) {
      if (!yours(shove)) return;
      const lean = leanAt(h.now);
      const { bar } = h.w.state.breath;
      if (lean < -R.slosh.from) {
        if (h.get('sway') > 0) h.say('rolls', h.get('sway') / R.slosh.most);
        h.put('sway', 0);
      } else if (lean > R.slosh.from && good(shove) && h.get('swayed') !== bar + 1) {
        h.put('swayed', bar + 1);
        h.say('sways', h.put('sway', Math.min(R.slosh.most, h.get('sway') + 1)) / R.slosh.most);
      }
    },
    ready: (h) => void h.put('sway', 0),
    tell: (h) => ({ lean: leanAt(h.now) * (0.3 + (0.7 * h.get('sway')) / R.slosh.most), sway: h.get('sway') / R.slosh.most }),
  },

  carpet: {
    light: (h) => onCarpet(h) === 'glides',
    bite: (h) => ({ glides: R.carpet.glide, rug: R.carpet.tangled, plain: R.carpet.plain })[onCarpet(h)],
    rough: (h) => ({ glides: R.carpet.soft, rug: R.carpet.rough, plain: 1 })[onCarpet(h)],
    shoved(h, shove) {
      if (!yours(shove)) return;
      const how = onCarpet(h);
      const lays = how === 'plain' && good(shove) && shove.charge >= FEEL.hand.perfect;
      if (how !== 'plain') h.say(how);
      else if (lays) h.say('laid');
      h.put('laid', lays ? h.now + 1 : 0);
    },
    ready: (h) => void h.put('laid', 0),
    tell(h) {
      const age = h.get('laid') ? h.now + 1 - h.get('laid') : Infinity;
      return { carpet: age <= R.carpet.to ? 1 - age / R.carpet.to : age < R.carpet.gone ? -(age - R.carpet.to) / (R.carpet.gone - R.carpet.to) : 0 };
    },
  },

  wave: {
    bite: (h, push) => (push.quality < 0.5 ? R.wave.broken : R.wave.laps[lapsOf(h)]!),
    numbers: (h, t) => t.times('tempo', 1 + R.wave.tempo * h.get('laps')),
    strain: (h) => R.wave.strain * Math.max(0, h.get('laps') - 1),
    beat(h, beat) {
      const { hand } = h.bus;
      if (beat !== 6 || !hand || !(hand.held > 0) || h.get('laps') >= R.wave.laps.length - 1) return;
      h.say('lap', h.put('laps', h.get('laps') + 1));
      h.w.touch(h.bus);
    },
    step(h) {
      if (h.bus.hand || h.get('laps') === 0) return;
      h.put('laps', 0);
      h.w.touch(h.bus);
    },
    shoved(h, shove) {
      if (!yours(shove)) return;
      const laps = lapsOf(h);
      if (laps > 1) h.say(good(shove) ? 'crest' : 'breaks', laps);
      h.put('laps', 0);
      h.w.touch(h.bus);
    },
    ready: (h) => void h.put('laps', 0),
    tell: (h) => ({ laps: h.get('laps'), wave: (h.phase - EXHALE + 1) % 1 }),
  },

  asleep: {
    // Awake they hold on to their desks: then it wants a real push again.
    light: (h) => !h.get('awake'),
    bite: (h, push) => (h.get('awake') ? R.asleep.awake : push.charge <= SOFT ? R.asleep.soft * mix([0.15, 1], push.quality) : R.asleep.firm),
    moment: (h, push) => ({ quality: push.quality, best: push.best, ...(push.charge <= SOFT && !h.get('awake') && { charge: SOFT }) }),
    rough: (_h, push) => (push.charge <= SOFT ? R.asleep.gently : 1),
    numbers(h, t) {
      const awake = h.get('awake') > 0;
      t.times('exhale', awake ? R.asleep.short : R.asleep.exhale);
      t.times('tempo', awake ? R.asleep.fast : R.asleep.tempo);
    },
    beat(h, beat) {
      if (beat !== 0) return;
      if (h.get('awake')) {
        if (h.put('awake', h.get('awake') - 1) > 0) return;
        h.say('dozes');
        h.w.touch(h.bus);
      } else h.put('noise', h.get('noise') - R.asleep.quiet);
    },
    shoved(h, shove) {
      if (!yours(shove)) return stir(h, R.asleep.others);
      const hurry = listening(h);
      h.put('tapped', h.w.state.time);
      stir(h, shove.charge > SOFT ? (good(shove) ? R.asleep.push : R.asleep.dull) : !good(shove) ? R.asleep.early : hurry ? R.asleep.hurry : R.asleep.tap);
    },
    pfft: (h) => stir(h, R.asleep.air),
    // Everybody breathes out at once, and everybody is awake. It was a megaphone.
    loud: (h) => stir(h, 1),
    ready(h) {
      h.put('noise', 0);
      h.put('awake', 0);
    },
    tell: (h) => ({ noise: h.get('noise'), listens: listening(h), awake: h.get('awake') }),
  },

  band: {
    bite: (h) => R.band.bite + R.band.more * h.get('band'),
    numbers: (h, t) => t.times('tempo', 1 + R.band.tempo * h.get('band')),
    beat(h, beat) {
      if (beat !== 0) return;
      // Whoever rides a wave keeps the beat, too.
      if (h.get('laps') > 0) return faster(h);
      if (h.get('band') === 0 || h.now - h.get('played') < R.band.waits) return;
      h.put('band', h.get('band') - 1);
      h.w.touch(h.bus);
    },
    shoved(h, shove) {
      if (!yours(shove)) return;
      // At its own wedding it wants one on every drum, and nothing in between. As a guest it is glad about everybody.
      const guest = rulesAt(h.s)[0] !== 'band';
      if (good(shove) && (guest || drum(h))) return faster(h);
      h.put('played', h.now);
      if (h.get('band') === 0) return;
      h.say('stumbles', h.get('band') / R.band.most);
      h.put('band', Math.floor(h.get('band') / 2));
      h.w.touch(h.bus);
    },
    // They have played on the road, too, but sitting down.
    ready(h) {
      h.put('band', Math.floor(h.get('band') / 2));
      h.put('played', h.now);
    },
    tell: (h) => ({ band: h.get('band') / R.band.most }),
  },

  soap: {
    bite: (h, push) => (sticks(h, push.held) ? R.soap.bite : mix([R.soap.slip, 1], h.get('dry'))),
    moment(h, push) {
      if (sticks(h, push.held)) return { quality: 1, best: h.phase >= R.soap.best[0] && h.phase <= R.soap.best[1] };
      return { quality: push.quality * 0.45, best: false };
    },
    shoved(h, shove) {
      if (!yours(shove)) return;
      if (good(shove)) h.say('held');
      else h.say('slipped', h.put('dry', Math.min(1, h.get('dry') + R.soap.dries)));
    },
    begins: (h) => void h.put('dry', 0),
    tell: (h) => ({ dry: h.get('dry'), sticks: h.bus.hand !== null && sticks(h, h.bus.hand.held) }),
  },

  whistle: {
    bite: () => 0,
    bounced(h, push) {
      const { w, s, bus } = h;
      if (h.get('loads') >= R.whistle.most) return h.say('crowded', 1, squeezeOut(h));
      const piece = takeOff(w, bus, unitOf(w, s, bus) * R.whistle.each * (1 + R.whistle.press * h.get('loads')) * mix([R.whistle.tap, 1], firm(push.charge)) * guestsBite(h, push) * (1 + CITY.worn * Math.min(CITY.mostWorn, s.worn)));
      if (!piece) return;
      s.stack += piece.people;
      h.say('stacks', h.put('loads', h.get('loads') + 1) / R.whistle.most, piece.people);
    },
    beat(h, beat) {
      const { w, s, bus } = h;
      if (beat !== 6 || w.state.breath.bar % R.whistle.every !== R.whistle.every - 1 || bus.scream !== null) return;
      h.say('whistle', h.get('loads') / R.whistle.most, s.stack);
      if (s.stack > 0) blow(h);
    },
    ready: (h) => void h.put('loads', 0),
    tell(h) {
      const { bar } = h.w.state.breath;
      const bars = R.whistle.every - 1 - (bar % R.whistle.every) + EXHALE - h.phase;
      return { stack: h.get('loads') / R.whistle.most, stacked: h.s.stack, whistle: bars < 0 ? bars + R.whistle.every : bars };
    },
  },

  stamps: {
    // With too few of them it comes back, and the stamps are still on it: nothing is lost.
    bite: (h) => (h.get('ready') >= R.stamps.least ? R.stamps.each * h.get('ready') : 0),
    bounced: (h) => h.say('unstamped', h.get('ready')),
    beat(h, beat) {
      if (beat !== 0) return;
      const lazy = h.put('lazy', h.get('lazy') + 1);
      if (h.get('ready') < R.stamps.most) h.say('clerk', h.put('ready', Math.min(R.stamps.most, h.get('ready') + Math.min(R.stamps.clerk, lazy))));
    },
    shoved: (h, shove) => void (yours(shove) && h.put('ready', 0)),
    ready(h) {
      h.put('ready', 0);
      h.put('lazy', 0);
    },
    tell: (h) => ({ stamps: h.get('ready'), needs: R.stamps.least, ink: h.now - h.get('ink') >= R.stamps.ink }),
  },

  jetlag: {
    begins: (h, index) => void h.put('lag', R.jetlag.hours[index % R.jetlag.hours.length]!),
    moment(h, push) {
      const theirs = clock(h, h.get('lag'));
      // By our own clock it goes, too, if one leans on them. But they do not get any nearer to it.
      const ours = R.jetlag.ours * clock(h, 0).quality * firm(push.charge);
      return theirs.quality >= ours ? theirs : { quality: ours, best: false };
    },
    bite: (h) => R.jetlag.bite + R.jetlag.home * (1 - h.get('lag') / R.jetlag.most),
    shoved(h, shove) {
      if (!yours(shove)) return;
      const before = h.get('lag');
      const { quality, best } = clock(h, before);
      if (quality < 0.5 && good(shove)) return;
      const hours = quality < 0.5 ? R.jetlag.dull : shove.charge < FEEL.hand.perfect ? 0 : best ? -R.jetlag.perfect : -R.jetlag.good;
      const lag = h.put('lag', Math.min(R.jetlag.most, before + hours));
      if (lag !== before) h.say(lag < before ? 'nearer' : 'later', lag);
    },
    tell: (h) => ({ lag: h.get('lag'), phase: (h.phase + h.get('lag') / 24) % 1 }),
  },

  floors: {
    bite: (h) => R.floors.bites[h.get('floors')]!,
    beat(h, beat) {
      if (beat !== 0 || h.get('floors') === 0 || h.bus.hand || h.now - h.get('folded') < R.floors.waits) return;
      h.say('opens', h.put('floors', h.get('floors') - 1));
    },
    shoved: (h, shove) => void (yours(shove) && h.put('floors', 0)),
    ready: (h) => void h.put('floors', 0),
    tell: (h) => ({ floors: h.get('floors'), loose: h.now - h.get('folded') >= R.floors.gap }),
  },
};

/** At night, for rules that ask for something of their own when they come along with another one: as a guest they only give. */
const AS_GUEST: Partial<Record<RuleId, CityRule>> = {
  whistle: {
    bite: (h) => (h.w.state.breath.bar % R.whistle.every === R.whistle.every - 1 && h.phase >= EXHALE - 0.02 && h.phase < EXHALE + 0.2 ? R.whistle.guest : 1),
    beat(h, beat) {
      if (beat === 6 && h.w.state.breath.bar % R.whistle.every === R.whistle.every - 1) h.say('whistle', 0, 0);
    },
    tell: (h) => ({ whistle: CITY_RULES.whistle.tell(h).whistle! }),
  },
};

/** How good this moment is for somebody who is so many hours behind. */
const clock = (h: Here, lag: number): Moment => judge((h.phase + lag / 24) % 1, h.w.live(h.bus).sheet.window * h.w.state.options.window);

/** One more on the beat. */
function faster(h: Here): void {
  h.put('played', h.now);
  const most = rulesAt(h.s)[0] === 'band' ? R.band.most : R.band.guest;
  if (h.get('band') >= most) return;
  h.say('faster', h.put('band', h.get('band') + 1) / R.band.most);
  h.w.touch(h.bus);
}

/** What the carpet does with somebody who comes now. */
function onCarpet(h: Here): 'glides' | 'rug' | 'plain' {
  const age = h.get('laid') ? h.now + 1 - h.get('laid') : Infinity;
  return age < R.carpet.from || age >= R.carpet.gone ? 'plain' : age <= R.carpet.to ? 'glides' : 'rug';
}

const listening = (h: Here): boolean => h.w.state.time - h.get('tapped') < R.asleep.slow;
function stir(h: Here, noise: number): void {
  if (h.get('awake')) return;
  const all = h.put('noise', h.get('noise') + noise);
  if (all < 1) return h.say('stirs', all);
  h.put('noise', 0);
  h.put('awake', R.asleep.bars);
  h.say('wakes', 1);
  h.w.touch(h.bus);
}

/** Pressed all through the breath out, and let go when everybody is full of air again: now they are wedged in. */
const sticks = (h: Here, held: number): boolean =>
  h.phase >= R.soap.from && h.phase <= R.soap.to && held * h.w.state.breath.rate >= h.phase + 1 - EXHALE - R.soap.slack;

/** One more would not fit into the doorway: some of those who stand there are out in the street again. */
function squeezeOut(h: Here): number {
  const { s, bus } = h;
  const giant = outside(bus);
  const loads = h.get('loads');
  if (!giant || loads === 0) return 0;
  const n = Math.round((s.stack * R.whistle.out) / loads);
  s.stack -= n;
  Object.assign(giant, { people: giant.people + n, load: giant.load + n, fare: giant.fare + n });
  h.put('loads', loads - R.whistle.out);
  return n;
}

/** Everybody in the doorway goes in at once. */
function blow(h: Here): void {
  const { w, s, bus } = h;
  const loads = h.get('loads');
  const { kind } = districtAt(s)!;
  const piece: Party = { id: w.state.nextId++, kind, people: s.stack, load: s.stack, fare: s.stack, season: false };
  s.stack = 0;
  h.put('loads', 0);
  const opening = w.live(bus).openings[0]!;
  // As good as can be: everybody goes at the same moment. Only that they are so many.
  goIn(w, bus, { by: 'you', parties: [piece], opening, phase: h.phase, charge: 0.6, held: 0, rough: R.whistle.rough + R.whistle.more * loads, quality: 1, best: true });
  refill(w, bus);
}

/** The player reaches for the stamp. */
export function stamp(h: Here, u: number, v: number): Refusal | null {
  const { w, bus } = h;
  if (!rulesAt(h.s).includes('stamps')) return 'nothing-to-use';
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return 'out-of-reach';
  if (bus.phase !== 'board' || w.focus !== bus || !outside(bus)) return 'not-now';
  if (bus.hand || doughOf(w)?.palm) return 'hand-full';
  if (h.now - h.get('ink') < R.stamps.ink || h.get('ready') >= R.stamps.most) return 'used-up';
  const on = R.stamps.beats.some((b) => {
    const off = Math.abs(h.phase - b / 9);
    return Math.min(off, 1 - off) <= R.stamps.near * w.live(bus).sheet.window * w.state.options.window;
  });
  h.put('ink', h.now);
  h.put('lazy', 0);
  const ready = h.put('ready', Math.min(R.stamps.most, h.get('ready') + (on ? R.stamps.on : 1)));
  w.emit({ type: 'stamped', level: bus.level, u, v, on, ready });
  return null;
}

/** And folds a floor. While they breathe out it stays folded; full of air it does not, and takes another one with it. */
export function foldFloor(h: Here): Refusal | null {
  const { w, bus } = h;
  if (!rulesAt(h.s).includes('floors')) return 'nothing-to-use';
  if (bus.phase !== 'board' || w.focus !== bus || !outside(bus)) return 'not-now';
  if (bus.hand || doughOf(w)?.palm) return 'hand-full';
  if (h.now - h.get('folded') < R.floors.gap) return 'not-now';
  h.put('folded', h.now);
  const floors = h.get('floors');
  if (h.phase < EXHALE - R.floors.early) h.say('puffs', h.put('floors', floors - 1));
  else if (floors + 1 >= R.floors.bites.length) {
    h.put('floors', 0);
    bump(w, bus, 'springs', R.floors.spring);
    h.say('springs', floors);
  } else h.say('folds', h.put('floors', floors + 1));
  return null;
}

// What the parts do

const used = (bus: Bus, own: Own): number => bus.trip.used[own.key] ?? 0;
const say = (w: World, bus: Bus, what: Gesture, people: number): void => void (people > 0 && w.emit({ type: 'gesture', level: bus.level, what, n: 0, people }));
const mayMore = (w: World, bus: Bus, upTo: number): boolean => bus.level === 0 && bus.phase === 'board' && bus.scream === null && w.live(bus).fill < upTo;

export const CITY_EFFECTS: Rules<CityEffect> = {
  district: {
    judge(_e, _own, w, bus, push) {
      const s = cityOf(w)!;
      if (!s.at || push.by !== 'you') return;
      const h = hereOf(w, s, bus);
      // What the whistle sends in is as good as it is.
      if (push.held === 0) return;
      Object.assign(push, momentOf(h, push));
      for (const rule of rulesOf(s)) push.rough *= rule.rough?.(h, push) ?? 1;
    },
    beat(_e, _own, w, bus, beat) {
      const s = cityOf(w)!;
      for (const rule of rulesOf(s)) rule.beat?.(hereOf(w, s, bus), beat);
    },
    step(_e, _own, w, bus) {
      const s = cityOf(w)!;
      for (const rule of rulesOf(s)) rule.step?.(hereOf(w, s, bus));
    },
    happen(_e, _own, w, bus) {
      const s = cityOf(w)!;
      for (const rule of rulesOf(s)) rule.pfft?.(hereOf(w, s, bus));
    },
    ready(_e, _own, w, bus) {
      const s = cityOf(w)!;
      for (const rule of rulesOf(s)) rule.ready?.(hereOf(w, s, bus));
      w.touch(bus);
    },
  },

  // Read where they matter.
  folders: {},
  space: {},
  bite: {},
  runner: {},
  flatter: {},
  returns: {},
  bounty: {},
  tow: {},
  oiled: {},

  crane: {
    shoved(e, own, w, bus, shove) {
      if (yours(shove) && shove.grade === 'perfect' && bus.level === 0) say(w, bus, 'lifts', nibble(w, bus, own.from, own.n * Math.min(e.units, (e.share * shove.parties[0]!.people) / unitOf(w, cityOf(w)!, bus))));
    },
  },

  ball: {
    beat(e, own, w, bus, beat) {
      if (beat === e.beat && w.state.breath.bar % e.bars === 0 && mayMore(w, bus, e.upTo)) say(w, bus, 'knocks', nibble(w, bus, own.from, e.units * own.n));
    },
  },

  mill: {
    happen(e, own, w, bus) {
      const bar = w.state.breath.bar + 1;
      if (used(bus, own) === bar || !mayMore(w, bus, e.upTo)) return;
      bus.trip.used[own.key] = bar;
      say(w, bus, 'winds', nibble(w, bus, own.from, e.units * own.n));
    },
  },

  salute: {},

  slips: {
    shoved(e, own, w, bus, shove) {
      const giant = outside(bus);
      const s = cityOf(w);
      if (!yours(shove) || !giant || !s?.at || bus.hand || spared(w, s, bus) > 0) return;
      if (giant.people <= own.n * e.units * unitOf(w, s, bus)) say(w, bus, 'slides', nibble(w, bus, own.from, giant.people));
    },
  },

  toll: {
    pay(e, own, w, _bus, bill) {
      const s = cityOf(w)!;
      bill.tips += own.n * e.share * (s.kept + s.settled);
    },
  },

  airbag: {
    rescue(e, own, w, bus) {
      const s = cityOf(w)!;
      const d = districtAt(s);
      if (!d || used(bus, own) > 0) return false;
      bus.trip.used[own.key] = 1;
      calm(bus, 1);
      say(w, bus, 'pops', popOut(w, s, bus, e.share));
      return true;
    },
  },
};
