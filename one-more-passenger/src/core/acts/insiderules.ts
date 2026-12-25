import { PARCEL } from '../content.ts';
import { FOLD, HELPER } from '../data/act3.ts';
import type { Effect, InForce, Own, Rules } from '../effects.ts';
import type { Antic } from '../events.ts';
import type { Stat } from '../sheet.ts';
import { helpingHand } from '../shove.ts';
import type { Bus, Party } from '../state.ts';
import { lot, stake } from '../stops.ts';
import { pullAway } from '../trip.ts';
import type { World } from '../world.ts';
import type { Inside } from './inside.ts';

/** What the parts and the stops of Act III do. */
export type InsideEffect =
  /** Always in force outside: the conductors never stop, with this share of their armfuls, unless they are told to wait. `trip`: shoves that each is good for. */
  | { type: 'overtime'; share: number; rough: number; trip: number; rest: boolean }
  /** Somebody else is at the wheel of this bus. `skill` 0..1; `waits`: the player is in the bus inside it, so it does not leave. */
  | { type: 'drives'; skill: number; waits: boolean }
  /** A number of the buses inside; `deck`: only of this one. */
  | { type: 'inner'; stat: Stat; add?: number; times?: number; deck?: number }
  /** Behind each place in there are so many times more people. */
  | { type: 'more'; times: number }
  /** Every parcel takes so many times the room. */
  | { type: 'tie'; times: number }
  /** So does one from a bus that was as tight as can be; others in proportion. */
  | { type: 'press'; times: number }
  /** And so do all the others each time a new one lands on them, or each time that you shove perfectly outside. */
  | { type: 'pile'; times: number }
  | { type: 'moveUp'; times: number }
  /** The first parcels of a trip, one for each level, take no room. */
  | { type: 'cellar' }
  /** This share of the parcels stays whole in a burst. */
  | { type: 'wax'; whole: number }
  /** Each parcel pays this share of its fare at once. */
  | { type: 'postage'; share: number }
  /** Whoever walks on in there pays for the squeeze like the others. */
  | { type: 'tickets' }
  /** The way in and out takes so many times as long. */
  | { type: 'slide'; times: number }
  /** The ride of the buses inside is so many times faster. */
  | { type: 'shuttle'; times: number }
  /** Rings once each time that you are inside, at this strain outside: the conductors wait for so many bars. */
  | { type: 'bell'; at: number; bars: number }
  /** The scream outside can be heard in there so many seconds longer. */
  | { type: 'periscope'; longer: number }
  /** The player's to use: pulls the cord outside from inside. */
  | { type: 'tube' }
  /** This share of a burst inside gets through to the bus around it. */
  | { type: 'mattress'; share: number }
  /** Drives the bus of this level while the player is elsewhere, and can learn so much, by the level of the part. */
  | { type: 'apprentice'; deck: number; can: readonly number[] }
  /** With each shove of a conductor outside somebody falls into the first bus inside, until it is this full. */
  | { type: 'belt'; upTo: number }
  // Stops
  /** After every so many of your shoves something lies in the door. Whoever picks it up gets a reward; whoever is shoved over it trips, so many times as rough. */
  | { type: 'litter'; every: number; most: number; share: number; rough: number }
  /** She lies in one of the doors, and in another one after so many bars. A shove past her is worth something. A shove through her door wakes her, and half of it is gone. */
  | { type: 'lies'; bars: number; share: number; most: number }
  /** It is dark. A perfect shove is worth something and makes light for so many bars; without light a dull one is so many times as rough. */
  | { type: 'dark'; share: number; most: number; lit: number; rough: number };

export const insideOf = (w: World): Inside | undefined => w.state.layers['inside'] as Inside | undefined;

/** Those that parts have put in force in the street. */
export const partsWith = <T extends Effect['type']>(w: World, type: T): (InForce & { effect: Extract<Effect, { type: T }> })[] =>
  w.live(w.state.bus).effects.filter((x): x is InForce & { effect: Extract<Effect, { type: T }> } => x.effect.type === type);
/** All of them together, for those that say how many times. */
export const timesOf = (w: World, type: 'tie' | 'more' | 'slide' | 'shuttle' | 'pile'): number => partsWith(w, type).reduce((n, x) => n * x.effect.times ** x.n, 1);

/** All parcels in the street bus become this much flatter, as long as there is anything left to press out of them. */
export function flatten(w: World, times: number): void {
  const { bus } = w.state;
  if (times === 1 || !bus.riders.some((p) => p.kind === PARCEL)) return;
  bus.riders = bus.riders.map((p) => (p.kind === PARCEL ? { ...p, load: Math.min(p.load, Math.max(FOLD.least * p.people, p.load * times)) } : p));
  w.touch(bus);
}

const mix = ([a, b]: readonly [number, number], t: number): number => a + (b - a) * t;
const get = (bus: Bus, own: Own, what = ''): number => bus.trip.used[own.key + what] ?? 0;
const set = (bus: Bus, own: Own, what: string, n: number): number => (bus.trip.used[own.key + what] = n);
const antic = (w: World, bus: Bus, own: Own, what: Antic, n = 0, party?: Party): void =>
  w.emit({ type: 'antic', level: bus.level, mood: own.from, what, n, ...(party && { party }) });

/** Another opening than the one where she lies now. The same bar of the same stop is always the same. */
function moves(w: World, bus: Bus, own: Own): void {
  const { openings } = w.live(bus);
  const now = get(bus, own, '.at');
  const step = 1 + Math.floor(lot(w, bus, `cat ${w.state.breath.bar}`) * (openings.length - 1));
  antic(w, bus, own, 'lies', set(bus, own, '.at', (now + step) % openings.length));
}

export const INSIDE_RULES: Rules<InsideEffect> = {
  drives: {
    beat(e, own, w, bus, beat) {
      const { bar } = w.state.breath;
      const [some, all] = HELPER.second;
      if (beat !== 6 && !(beat === 8 && (e.skill >= all || (e.skill >= some && bar % 2 === 0)))) return;
      if (bus.scream === null && w.live(bus).fill < mix(HELPER.leaves, e.skill)) helpingHand(w, bus, own.from, mix(HELPER.quality, e.skill));
    },
    step(e, own, w, bus) {
      // He is not brave.
      if (bus.scream !== null) return void (bus.scream > 0.3 && pullAway(w, bus));
      if (e.waits || bus.trip.last === null || w.live(bus).fill < mix(HELPER.leaves, e.skill)) return void set(bus, own, '.ready', 0);
      // One look back, then the cord.
      if (set(bus, own, '.ready', get(bus, own, '.ready') + 1) > 20) pullAway(w, bus);
    },
  },

  // Read where they matter, in `inside.ts`.
  overtime: {},
  inner: {},
  more: {},
  tie: {},
  press: {},
  pile: {},
  cellar: {},
  wax: {},
  postage: {},
  tickets: {},
  slide: {},
  shuttle: {},
  bell: {},
  periscope: {},
  mattress: {},
  apprentice: {},

  moveUp: {
    shoved(e, own, w, bus, shove) {
      if (bus.level === 0 && shove.by === 'you' && shove.grade === 'perfect') flatten(w, e.times ** own.n);
    },
  },

  belt: {
    shoved(e, own, w, bus, shove) {
      if (bus.level > 0 || shove.by !== 'crew') return;
      const small = insideOf(w)?.decks[0];
      if (small && small.bus.phase === 'board' && small.bus.scream === null && w.live(small.bus).fill < e.upTo) helpingHand(w, small.bus, own.from, 0.8, { rough: 0.3 });
    },
  },

  tube: {
    use(_e, own, w, bus) {
      if (bus.level === 0) return 'nothing-to-use';
      const no = pullAway(w, w.state.bus);
      if (no === null) w.emit({ type: 'tube', level: bus.level, from: own.from });
      return no;
    },
  },

  litter: {
    judge(e, own, _w, bus, push) {
      if (get(bus, own, '.lies')) push.rough *= e.rough;
    },
    shoved(e, own, w, bus, shove) {
      if (get(bus, own, '.lies')) {
        set(bus, own, '.lies', 0);
        antic(w, bus, own, 'trips', get(bus, own) / e.most, shove.parties[0]);
      }
      if (shove.by !== 'you' || bus.trip.shoves % e.every !== 0 || get(bus, own, '.left') >= e.most) return;
      set(bus, own, '.left', get(bus, own, '.left') + 1);
      set(bus, own, '.lies', 1);
      antic(w, bus, own, 'drops', get(bus, own, '.left'), shove.parties[0]);
    },
    use(e, own, w, bus) {
      if (bus.phase !== 'board') return 'not-now';
      if (bus.hand) return 'hand-full';
      if (!get(bus, own, '.lies')) return 'nothing-to-use';
      set(bus, own, '.lies', 0);
      antic(w, bus, own, 'found', set(bus, own, '', get(bus, own) + 1) / e.most);
      return null;
    },
    pay: (e, own, w, bus, bill) => void (bill.tips += e.share * stake(w, bus) * get(bus, own)),
    tell: (e, own, w, bus) => ({ rest: get(bus, own) / e.most, prize: e.share * stake(w, bus), pick: get(bus, own, '.lies') > 0 }),
  },

  lies: {
    ready: (_e, own, w, bus) => moves(w, bus, own),
    beat(e, own, w, bus, beat) {
      if (beat === 0 && w.state.breath.bar % e.bars === 0) moves(w, bus, own);
    },
    shoved(e, own, w, bus, shove) {
      if (shove.by !== 'you') return;
      if (w.live(bus).openings[get(bus, own, '.at')] === shove.opening) {
        antic(w, bus, own, 'wakes', set(bus, own, '', get(bus, own) / 2) / e.most, shove.parties[0]);
        moves(w, bus, own);
      } else antic(w, bus, own, 'purrs', set(bus, own, '', Math.min(e.most, get(bus, own) + e.share)) / e.most);
    },
    pay: (_e, own, w, bus, bill) => void (bill.tips += get(bus, own) * stake(w, bus)),
    tell: (e, own, w, bus) => ({ rest: get(bus, own) / e.most, taken: w.live(bus).openings[get(bus, own, '.at')]! }),
  },

  dark: {
    judge(e, own, w, bus, push) {
      if (push.quality < 0.5 && !lit(w, bus, own)) push.rough *= e.rough;
    },
    shoved(e, own, w, bus, shove) {
      if (shove.by !== 'you' || shove.grade !== 'perfect') return;
      set(bus, own, '', Math.min(e.most, get(bus, own) + e.share));
      set(bus, own, '.until', w.state.breath.bar + w.state.breath.phase + e.lit);
      antic(w, bus, own, 'light', get(bus, own) / e.most, shove.parties[0]);
    },
    pay: (_e, own, w, bus, bill) => void (bill.tips += get(bus, own) * stake(w, bus)),
    tell: (e, own, w, bus) => ({ rest: get(bus, own) / e.most, dark: !lit(w, bus, own) }),
  },
};

const lit = (w: World, bus: Bus, own: Own): boolean => w.state.breath.bar + w.state.breath.phase < get(bus, own, '.until');
