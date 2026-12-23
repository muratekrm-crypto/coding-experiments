/** What a line of dialogue is made of. How to add one is in docs/words.md. */
import type { Facts, Impression, LineId, Sentence } from '../../sim/people/lines.ts';
import type { PersonId } from '../../sim/people/types.ts';

export type Weather = 'sun' | 'grey' | 'rain' | 'snow';

/** What a line may know besides its own facts. */
export interface About {
  names: Readonly<Record<PersonId, string>>;
  /** 1 is a Monday. */
  day: number;
  /** Since midnight. */
  minute: number;
  weather: Weather;
  /** What the car is called. */
  car: string;
  /** Nobody else has paid you anything today. */
  siftah: boolean;
  /** They are here about something you did, or didn't. */
  back: boolean;
  /** Your last words to them when they drove off, and whether there had been tea. */
  last: { say: Sentence; tea: boolean } | null;
}

/**
 * What was said lately, so nobody repeats themselves. Plain JSON, saved by whoever calls. Under a line
 * stands what was said, the latest last; keys with a `#` or `~` are notes on when and how.
 */
export interface Told {
  [line: string]: number[];
}

export type Mood = 'plain' | 'warm' | 'cross' | 'sad' | 'sly' | 'loud' | 'quiet';

export interface Spoken {
  /** Empty: they say nothing, and the hand and the face do the talking. */
  bubbles: string[];
  mood: Mood;
}

/** Everything a condition can ask for: the facts of the line, what the noise is like, and what is known besides. */
export type Known<L extends LineId> = Facts[L] & Partial<Impression> & {
  weather?: Weather;
  siftah?: boolean;
  /**
   * They have come back about something. If a line has any groups for that, only those count: nobody tells
   * the funny version to the one it was the fault of.
   */
  back?: boolean;
  /** What you said when they last drove off. */
  lastSay?: Sentence;
  lastTea?: boolean;
  /** For `shake.offers`: whether their number is another one than a moment ago. */
  moved?: boolean;
  /** For gossip: it happened to whoever is telling it. */
  own?: boolean;
};

/** This value, one of these, a number between two others, or `'known'`: anything but null. */
export type Wanted<T> = T | readonly T[] | { readonly min?: number; readonly max?: number } | 'known';

/** Lines that need the same circumstances. */
export interface Group<L extends LineId> {
  readonly if?: { readonly [K in keyof Known<L>]?: Wanted<Known<L>[K]> };
  readonly mood?: Mood;
  readonly say: readonly string[];
}

/** What somebody keeps coming back to. A thing that was mentioned today waits until tomorrow, if there is anything else to say. */
export const MOTIFS = ['wife', 'baker', 'notebook', 'maps', 'school', 'car', 'passenger', 'rank', 'family', 'seeds'] as const;
/** `once` is said once and then not for weeks. `joke` is anything that ends on a wink: two of those, and a plain line is due. */
export const TAGS = [...MOTIFS, 'joke', 'once'] as const;
export type Tag = (typeof TAGS)[number];

/**
 * One string is one thing to say. ` | ` begins the second bubble, and there is never a third. Tags
 * stand at the end: `One sugar. … #joke #wife`.
 */
export type Stock = { readonly [L in LineId]?: readonly (string | Group<L>)[] };
