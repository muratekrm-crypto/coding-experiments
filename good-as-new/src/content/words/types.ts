/** What a line of dialogue is made of. How to add one is in docs/words.md. */
import type { Gap } from '../../sim/job/types.ts';
import type { Facts, Impression, LineId, Sentence } from '../../sim/people/lines.ts';
import type { When } from '../../sim/people/notice.ts';
import type { PersonId } from '../../sim/people/types.ts';

export type Weather = 'sun' | 'grey' | 'rain' | 'snow';

/** What a line may know besides its own facts. */
export interface About {
  /** Of the game: two people who start on the same day don't hear the same. */
  seed: number;
  names: Readonly<Record<PersonId, string>>;
  /** 1 is a Monday. */
  day: number;
  /** Since midnight. */
  minute: number;
  weather: Weather;
  /** What the car is called. */
  car: string;
  /** The job they are here about, so that a visit can be told from the next one. Null between visits. */
  visit: number | null;
  /** Nobody else has paid you anything today. */
  siftah: boolean;
  /** They are here about something you did, or didn't. */
  back: boolean;
  /** Your last words to them when they drove off, whether there had been tea, whether you have made it good since, and whether they got married that day. */
  last: { say: Sentence; tea: boolean; settled: boolean; feast?: boolean } | null;
  /** Their car has come here today, and not on the hook, and nobody has pushed it. */
  drove: boolean;
  /** For so many days it has been like that. */
  since: number;
  around: Around;
}

/** What one sees in the shop, and what has happened in it today. A scene that takes any of it for granted asks for it. */
export interface Around {
  /** A customer's car stands in here, over the pit or beside it. */
  car: boolean;
  /** Theirs does, whoever it is about. */
  theirs: boolean;
  degrees: number;
  /** Somebody stands at the gate, or sits there. */
  waits: boolean;
  /** Somebody comes on the hook today. */
  towed: boolean;
  /** The tea house has been over. */
  tea: boolean;
  /** Who has been here today, and has left again. */
  gone: readonly PersonId[];
  /** Who has paid more for it today than it is worth. */
  dear: readonly PersonId[];
  /** Your last words of today, to whoever they were. */
  said: readonly Sentence[];
  /** You have said "Good as new" today, and what was in there all the same. */
  untrue: readonly Gap[];
  /** Something old has been made good today. */
  amends: boolean;
  /** It is the day on which they get married. */
  feast: boolean;
}

/**
 * What was said lately, so nobody repeats themselves. Plain JSON, saved by whoever calls. Under a line
 * stands what was said, the latest last; keys with a `#` or `~` are notes on when and how.
 */
export interface Told {
  [line: string]: number[];
}

/** Before everything else, after it, with one hand on the car door, or not at all. */
export type LampAt = 'first' | 'after' | 'last' | 'never';

export type Mood = 'plain' | 'warm' | 'cross' | 'sad' | 'sly' | 'loud' | 'quiet';

export interface Spoken {
  /** Empty: they say nothing, and the hand and the face do the talking, or what is `seen`. */
  bubbles: string[];
  mood: Mood;
  /** What one sees with it, where the words alone would leave somebody lost. */
  seen?: string;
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
  /** There was something, and you have made it good. */
  lastSettled?: boolean;
  /** They got married that day. */
  lastFeast?: boolean;
  /** For `shake.offers`: whether they say a number now that they haven't said before. */
  moved?: boolean;
  /** For `shake.deal`: they have shaken on far more than the last number they said themselves. */
  far?: boolean;
  /** For `shake.offers`: it is the third number or a later one, so something has to happen with it. */
  event?: boolean;
  /** For `shake.offers`: your number is so far from theirs that a bare one could be heard wrongly. */
  gap?: boolean;
  /** For the first money of the day: they have told you already why it falls on the floor. */
  taught?: boolean;
  /** For `telling`: nothing else about the car has been said in this visit. */
  first?: boolean;
  /** For the red lamp as something they mention as well: when it comes to them. */
  lamp?: LampAt;
  /** For gossip: it happened to whoever is telling it. */
  own?: boolean;
  /** Today they get married. What is written for that is then all they say, and on other days nobody says it. */
  feast?: boolean;
};

/** This value, one of these, a number between two others, or `'known'`: anything but null. */
export type Wanted<T> = T | readonly T[] | { readonly min?: number; readonly max?: number } | 'known';

/** All that "That was me" can turn out to be, for a condition, but for nothing at all. */
export const TOLD = ['danger', 'patch', 'unchanged', 'used', 'broken', 'needless', 'waved off', 'invented', 'loose', 'tool', 'dear'] as const satisfies readonly Gap[];

/** Lines that need the same circumstances. */
export interface Group<L extends LineId> {
  readonly if?: { readonly [K in keyof Known<L>]?: Wanted<Known<L>[K]> };
  readonly mood?: Mood;
  readonly seen?: string;
  readonly say: readonly string[];
}

/** What somebody keeps coming back to. A thing that was mentioned today, or in this visit, waits, if there is anything else to say. */
export const MOTIFS = ['wife', 'baker', 'notebook', 'maps', 'school', 'car', 'passenger', 'rank', 'family', 'seeds'] as const;
/** Ways of bending a sentence that wear out faster than any joke: once a visit. And a custom is explained once and never again. */
export const TURNS = ['undercut', 'tail', 'remark', 'custom'] as const;
/**
 * `joke` is anything with a wink: a twist, an afterthought, a comic image, a dry kicker. There are only so
 * many in a visit (`wit.ts`). `undercut` is a statement and then a tiny sentence that takes it back or
 * tops it, `tail` a comic afterthought behind the last comma, `remark` a number, a comma and something
 * about it. `once` is said once and then not for weeks. `best` has two chances where others have one.
 * `runner` is what somebody is supposed to say or do every time. `beats` is a plain sentence, a pause and
 * a shorter one that quietly turns it: Sabri Usta has only so many of those in him, and the others fewer.
 * `custom` says why the first money of the day goes on the floor.
 */
/**
 * What a sentence takes for granted besides what it is about, and only then is it said. `drove`: they have come
 * in this car today, by themselves. `long`: it has been like that for some days. `cool`, `sunny`: outside. `tray`: the
 * tea house has been over today, so whoever carries it is somebody one has seen come in.
 */
export const GRANTED = ['drove', 'long', 'cool', 'sunny', 'tray'] as const;
export const TAGS = [...MOTIFS, ...TURNS, ...GRANTED, 'joke', 'once', 'best', 'runner', 'beats'] as const;
export type Tag = (typeof TAGS)[number];

/**
 * One string is one thing to say. ` | ` begins the second bubble, and there is never a third. What one
 * sees with it stands in brackets in front, and may be all there is. Tags stand at the end:
 * `One sugar. … #joke #wife`, `(He counts it.) Here.`
 */
export type Stock = { readonly [L in LineId]?: readonly (string | Group<L>)[] };

type Pair = readonly [string, string];
/**
 * How somebody says when a car does something, and where it was. Two people who say it in the same words
 * are one person. There are two of each, because nobody answers with what they have just said.
 */
export interface Phrases {
  readonly when: Readonly<Record<When | 'sometimes', Pair>>;
  readonly where: Readonly<Record<When | 'sometimes', Pair>>;
  /** For whoever knows as far as which street. */
  readonly place?: Readonly<Record<'until' | 'from' | 'before' | 'past', Pair>>;
}
