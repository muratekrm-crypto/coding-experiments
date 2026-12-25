import type { RngState } from '../engine/rng.ts';
import type { Album } from './album.ts';

/**
 * The whole game as plain data: it goes to JSON and back, and nothing is hidden elsewhere. What can be worked out from it
 * (how much room there is, what the strain is, which goal comes next) is not in here but in `live.ts` and its readers.
 */
export interface GameState {
  /** What the game began with. For bug reports. */
  seed: number;
  rng: RngState;
  /** Seconds played. */
  time: number;
  nextId: number;
  /** The act being played. */
  act: string;
  /** What each act that has begun keeps for itself. Layers stay: the city still has air to knead. */
  layers: Record<string, object>;
  breath: Breath;
  /** The bus in the street. */
  bus: Bus;
  /** Whole coins. */
  money: number;
  /** Level of each part that is bolted on. */
  parts: Record<string, number>;
  /** What hangs on the hooks of the garage wall. */
  hooks: (string | null)[];
  /** Breaths in which you have shoved since the last purchase. After many of them the prices come down. */
  waited: number;
  /** Kinds of people seen so far, in order. */
  met: string[];
  /** Stops where something is going on. */
  moods: Moods;
  /** Most people at once. Every goal hangs on it, so nothing that was reached is ever lost. */
  best: number;
  /** Everything that was new to the player, with its time. */
  news: News[];
  stats: Stats;
  options: Options;
  /** The stamps. Nothing else looks at them: see `album.ts`. */
  album: Album;
}

export interface Moods extends Turn {
  /** How often each has been met. */
  seen: Record<string, number>;
}
/** Whose turn it is. The streets inside the bus have one of their own. */
export interface Turn {
  last: string | null;
  /** Plain stops until the next one. */
  wait: number;
}

/** One bar of 9/8 is one breath of the crowd. Music and pictures both follow it. */
export interface Breath {
  bar: number;
  /** Place in the bar, 0..1. Never jumps. */
  phase: number;
  /** Bars per second. Changes only where a half of the breath begins, or when somebody shouts. */
  rate: number;
  /** The next exhale is this many times longer. */
  sigh: number;
}

/** Whoever waits, is shoved and rides as one: a person, the cat, later a family or a ferry. */
export interface Party {
  id: number;
  kind: string;
  /** Heads that count. The cat's does not. */
  people: number;
  /** Room they take. One regular = 1. */
  load: number;
  /** What they pay, in regular fares. */
  fare: number;
  /** Has a season ticket, like everybody who walks on by themselves: pays for the squeeze only. */
  season: boolean;
}

export type Phase =
  /** The door is open: shove. */
  | 'board'
  /** The cord is pulled, the doors shut, fares come forward. */
  | 'pull'
  /** On the way. The next stop, with its queue, comes into sight. */
  | 'ride'
  /** They get off, and the routine people of this stop walk on. */
  | 'arrive'
  | 'burst'
  /** Mended. Routine people walk on again. */
  | 'recover'
  /** One act turns into the next. */
  | 'change';

/** Everything that belongs to one bus, so that Act III can have several. */
export interface Bus {
  /** 0 = in the street, 1 = inside that one, and so on. */
  level: number;
  phase: Phase;
  /** Seconds in this phase. */
  since: number;
  /** Stops reached so far. */
  place: number;
  /** Patches that bursts have left on this body. */
  patches: number;
  /** Aboard, the first ones first. */
  riders: Party[];
  queue: Party[];
  hand: Hand | null;
  /** Seconds until the next one has stepped up to the door. */
  next: number;
  /** Shock by where it came from. All of it fades. */
  shock: Record<string, number>;
  /** The latest shock: who gets the blame if the bus gives way now. */
  hit: { source: string; at: number } | null;
  /** Seconds of the last-chance scream so far. */
  scream: number | null;
  /** The player cannot wait: the ride goes by faster. */
  rush: boolean;
  /** How crowded it still is behind each opening. */
  sore: Record<string, number>;
  trip: Trip;
}

/** The player's hand while it is busy with somebody. */
export interface Hand {
  party: Party;
  /** Where they are pressed in. null = carried through the air. */
  opening: string | null;
  /** Seconds until they are there. */
  reach: number;
  /** Seconds they have been pressed so far. */
  held: number;
  /** The button is still down. After a quick tap the hand goes through the least of a shove by itself. */
  down: boolean;
}

/** What begins anew at every stop. */
export interface Trip {
  /** Routine people of this stop, and how many of them have walked on so far. */
  walkOns: number;
  walked: number;
  /** Share of the room that is comfortable. Fares rise from here. */
  comfort: number;
  shoves: number;
  /** How often the hand went into the dough. */
  strokes: number;
  /** Perfect shoves since the last dull one, and the most of them on this trip. */
  streak: number;
  longest: number;
  /** All perfect shoves of this trip, and the coins that they were applauded with. */
  perfect: number;
  applause: number;
  /** A kind that is here for the first time, and has the stop to itself. */
  debut: string | null;
  /** What is going on at this stop: the id of a mood. */
  mood: string | null;
  last: Shove | null;
  /** Why the bus is screaming, or has burst. */
  cause: Cause | null;
  /** The memory of effects: a number for each that needs one, or a few. */
  used: Record<string, number>;
}

export type Grade = 'perfect' | 'good' | 'dull';

/** One shove, as it went. */
export interface Shove {
  /** 'you', or the part that did it. */
  by: string;
  /** Who went in. Fewer than there are hands: the others bounced back and are still first in line. */
  parties: Party[];
  opening: string;
  grade: Grade;
  /** How good the moment was, 0..1, and where in the bar. */
  quality: number;
  phase: number;
  /** How flat they were pressed, 0..1. */
  charge: number;
  /** The shock it made, and what was left of earlier ones. */
  shock: number;
  before: number;
  /** Perfect ones since the last dull one, this one included. */
  streak: number;
  /** Coins thrown for it. They are paid with the fares. */
  applause: number;
}

export const REASONS = ['full', 'inhale', 'hurry', 'lean', 'jolt', 'air'] as const;
/**
 * full: simply too many. air: they would have fitted without the air among them. inhale: shoved while they were full of air. hurry: before the last shock had faded.
 * lean: pressed too long. jolt: something else shook the bus; `tip` says what.
 */
export type Reason = (typeof REASONS)[number];

/** Why the bus gave way. There is always a reason, never a roll of dice. */
export interface Cause {
  reason: Reason;
  /** What tipped it over: 'breath' (the crowd itself), 'shove', 'lean', 'knead', or the id of a kind, a part, a mood or an act that shook it. In Act III also 'away' (you were inside), 'walls' (it is tight around the small bus). */
  tip: string;
  people: number;
  fill: number;
  strain: StrainParts;
  shove: Shove | null;
}

/** What the strain is made of. Together 1 or more = the bus screams. */
export interface StrainParts {
  /** People against room. */
  crowd: number;
  /** What comes and goes with the breath. */
  breath: number;
  /** The hand on the door. */
  lean: number;
  shock: Record<string, number>;
  /** Strain that an act adds, by its id. 'dough' = the air: what it presses, and the room that it takes. */
  acts: Record<string, number>;
}

export interface News {
  /** Seconds played. */
  at: number;
  /** 'first', 'kind', 'part', 'milestone', 'act' … */
  what: string;
  id: string;
}

export interface Stats {
  trips: number;
  bursts: number;
  /** Bursts since the last trip that ended well. */
  unlucky: number;
  /** Pulled away in the middle of the scream. */
  saves: number;
  /** Your shoves by grade. */
  perfect: number;
  good: number;
  dull: number;
  longestStreak: number;
  /** Strokes in the dough, and pockets of air that got out. */
  strokes: number;
  pffts: number;
  /** The longest of them, in seconds. */
  bestPfft: number;
  /** How often you went in, and loads that were folded in there, whoever has packed them. */
  dives: number;
  folds: number;
  /** Ferries, stadiums and the like that are all in. */
  giants: number;
  /** People who paid, and what. */
  carried: number;
  earned: number;
  bestCram: number;
  bestTrip: number;
  /** Whom you have shoved in, by kind. */
  shoved: Record<string, number>;
  /** What the last few trips brought, the latest last. */
  incomes: number[];
}

/** Comfort settings that touch the rules. */
export interface Options {
  /** 1 = as designed, up to 2 = twice as much time for a good shove. */
  window: number;
}
