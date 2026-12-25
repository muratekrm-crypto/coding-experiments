/**
 * What a scene is written in. Everything here is data that could lie in a JSON file: who does what,
 * where, and which thing in the world lets it go on. How to write one is in docs/story.md; what plays
 * them is `src/story/`.
 */
import type { GameEvent, MaterialId, PersonId, ThingId } from '../../sim/index.ts';
import type { LineId, Sentence } from '../../sim/people/lines.ts';
import type { SceneId, Weather } from '../words/index.ts';
import type { ActId } from './acts.ts';
import type { SpotId } from './places.ts';

/** `owner`: of the car before you. `comer`: whoever set this off, by coming, thanking or leaving. */
export type Role = 'owner' | 'comer';
export type Who = PersonId | Role;

/** What nobody may know, not even whoever writes the scenes: a face that knew it would show it. */
type Hidden = 'job.felt' | 'job.failed' | 'job.sensed' | 'job.held' | 'truth.out' | 'comeback.due' | 'day.mended' | 'day.swapped';

/** What you do that the rules don't hear of. Whoever draws the game, or prints it, says so. */
export type YouEvent =
  /** One pull at the chain of the shutter, or at the shutter itself. */
  | { type: 'you.pulls' }
  /** Out into the street, and back. */
  | { type: 'you.leaves' }
  | { type: 'you.returns' }
  /** Closer than one stands to people. */
  | { type: 'you.crowds'; who: PersonId }
  | { type: 'you.takes'; what: Thing }
  /** Somebody holds something out to you, or a hand, and you don't take it. */
  | { type: 'you.refuses'; what?: Thing }
  | { type: 'you.drinks' }
  | { type: 'you.looks'; at: PersonId | SpotId | Thing }
  | { type: 'you.asks'; who: PersonId }
  /** You have something to say to them. `across`: and there is a car between you, or half the shop. */
  | { type: 'you.tells'; who: PersonId; across: boolean }
  | { type: 'you.nods' }
  /** Two knocks on metal, as Sabri Usta does it. */
  | { type: 'you.raps' }
  /** To another car, or back to it. */
  | { type: 'you.turns'; job: number }
  | { type: 'you.waits' }
  /** The end of the slice: once more from the beginning, or on with it. */
  | { type: 'you.chooses'; what: 'again' | 'on' }
  /** A game has been loaded. */
  | { type: 'you.wakes' };

/** What the director itself can tell: a line is over, or something somebody did. */
export type StageEvent =
  | { type: 'said'; who: PersonId; line: LineId | SceneId }
  | { type: 'does'; who: PersonId; does: ActId }
  /** Whoever the car before you belongs to has gone for a walk, or is back. */
  | { type: 'went'; who: PersonId }
  | { type: 'back'; who: PersonId }
  /** Weeks go by, and somebody you know with them: how that looks from in here. */
  | { type: 'passes'; who: PersonId; how: 'limps' | 'towed' | 'pushed' | 'stands' }
  /** The clock has gone on by so many hours at once. It is this late now. */
  | { type: 'hours'; passed: number; hour: number };

export type StoryEvent = Exclude<GameEvent, { type: Hidden }> | YouEvent | StageEvent;
export type EventName = StoryEvent['type'];

/** What stands about in the shop and gets into hands. Tools and parts have names of their own in the rules. */
export type Thing =
  | 'glass' | 'thermos' | 'hat' | 'notebook' | 'pencil' | 'seeds' | 'shell' | 'wallet' | 'money' | 'key' | 'chalk'
  | 'rag' | 'rod' | 'broom' | 'newspaper' | 'glasses' | 'apple' | 'lamp' | 'spanner' | 'patch' | 'part' | 'shutter key'
  | 'bucket' | 'tray' | 'handkerchief' | 'chair' | 'card' | 'bread' | 'ball' | 'jacket' | 'comb' | 'umbrella'
  | 'bouquet' | 'glove' | 'veil';

/** A value, one of several, or anything between two. For a list: that it is in there. */
export type Wanted<T> = [T] extends [readonly (infer One)[]] ? One | readonly One[]
  : T | readonly T[] | { readonly min?: number; readonly max?: number };
type Shape<E> = { readonly [K in Exclude<keyof E, 'type'>]?: Wanted<E[K]> };
export type On = { [T in EventName]: { readonly on: T; readonly is?: Shape<Extract<StoryEvent, { type: T }>> } }[EventName];

/** One of the four things you can say, over tape or not; more than the street takes; and what you do afterwards. */
export type Deed = Sentence | 'tape' | 'new over tape' | 'dear' | 'own' | 'denied' | 'settled' | 'left' | 'unfound';

/** `wait`: not long enough to say. `eased`: it did something, somebody saw to it, and now it doesn't any more. */
export type Heard = 'none' | 'wait' | 'quiet' | 'chirps' | 'squeals' | 'whines' | 'limps' | 'eased';

/** What anybody in the room could see, hear or smell for themselves. */
export interface Facts {
  /** The shutter is up. */
  open: boolean;
  /** The weeks between are passing. */
  gap: boolean;
  /** Working days so far, this one included. */
  number: number;
  hour: number;
  weather: Weather;
  /** Nobody else is coming today. */
  empty: boolean;
  /** Days that have gone by since the shutter came down. */
  leaves: number;
  /** Pulls at the chain since the shutter was last up, or down. */
  pulls: number;
  /** Who is in here, or stands at the door. */
  here: readonly PersonId[];
  /** Who has come and hasn't been spoken to, and who sits. */
  waiting: readonly PersonId[];

  /** Of the car before you. `none`: there isn't one. */
  stage: 'none' | 'talk' | 'haggle' | 'work' | 'done';
  owner: PersonId | '';
  /** Can see your hands. */
  near: boolean;
  /** Their car stays here tonight, and they have gone home without it. */
  stays: boolean;
  /** Somebody stands in here, or has stood in here, who gets married today. */
  feast: boolean;
  /** What hangs behind their car that isn't the car's. */
  behind: readonly ThingId[];
  /** `due`: they are still going to come past. After that, how they did. */
  convoy: 'due' | 'runs' | 'steams' | 'stands' | '';
  /** The bouquet: thrown at your door as they went by, or in front of it in the morning. */
  flowers: 'now' | 'morning' | '';
  /** They want nothing more from you than their car, and stand there until it can go. */
  only: boolean;
  /** Whose car won't go by itself: it came that way and nobody has got it to run, or the last turn of the key brought nothing. */
  towed: readonly PersonId[];
  pushed: readonly PersonId[];
  back: boolean;
  tea: boolean;
  /** What whoever has come about your work has in their hand. */
  holds: 'patch' | 'part' | 'bolt' | 'thing' | '';
  /** What you have in common so far. */
  price: number;
  say: Sentence | '';
  /** While hands are locked. */
  feet: 'you' | 'car' | 'street' | '';
  grip: 'firm' | 'soft' | 'slipping' | '';
  shakes: number;
  /** The old part: somebody has asked for it, or stands there with an open hand. */
  old: 'asked' | 'waits' | 'cloth' | 'box' | 'gone' | '';
  /** What you have done and said today, for whoever sat there all day with his eyes open. */
  today: readonly Deed[];
  /** Parts that lie about instead of being in there. */
  cloth: number;
  /** What you have mended something with today that wasn't made for it, and what whoever is back has brought back of it. */
  stuff: readonly MaterialId[];

  engine: boolean;
  /** Seconds it has been running. */
  runs: number;
  /** One would have to raise one's voice. */
  loud: boolean;
  scream: boolean;
  steam: boolean;
  /** A beat is missing. */
  limps: boolean;
  /** What somebody makes of it who has heard ten thousand of them, from the noises alone. */
  ear: Heard;
  /** The same for the last time it ran, once it is off. */
  last: Heard;
  /** It has made a noise in this visit, somebody has had their hands in there, and now it doesn't. */
  relief: boolean;
  /** You have done something to it since it last ran. */
  worked: boolean;

  /** Where you are, as far as anybody looks. */
  you: 'engine' | 'wheel' | 'under' | 'bench' | 'door' | 'out' | 'chair' | 'office';
  /** You have listened through the long rod, so nobody has to tell you that there is one. */
  rod: boolean;
  /** Places somebody stands or sits in. */
  taken: readonly SpotId[];
  /** Seconds you haven't touched anything. */
  idle: number;
  /** Seconds nobody has opened their mouth. */
  silent: number;
}

type Is = { [K in keyof Facts]: { readonly is: K; readonly of?: Wanted<Facts[K]> } }[keyof Facts];

/**
 * `on`: has happened since this began to wait for it. `is`: is so now (without `of`: is so at all).
 * `after` and `still` are clocks, seconds since the step began and seconds without anybody speaking or
 * moving. They only ever stand beside something that can happen, in an `any`.
 */
export type Cond =
  | On | Is
  | { readonly any: readonly Cond[] }
  | { readonly all: readonly Cond[] }
  | { readonly not: Cond }
  | { readonly after: number }
  | { readonly still: number }
  /** Has happened, and not so many seconds ago. */
  | { readonly lately: EventName; readonly within: number; readonly where?: { readonly [key: string]: unknown } }
  /** Somebody particular is here. */
  | { readonly here: Who }
  /** Whom this scene is about happens to be this one. */
  | { readonly role: Role; readonly of: PersonId | readonly PersonId[] }
  /** This scene, or this act, has been played: ever, within the last so many seconds, today, or on the last day you worked. */
  | { readonly played: string; readonly within?: number; readonly day?: 'today' | 'before' };

/** One row of the stock, or the first of several that is still fresh. A moment, never a sentence. */
export type Says = SceneId | readonly SceneId[];

export interface Doing {
  readonly who: Who;
  readonly does: ActId;
  /** Without it: where they are. */
  readonly at?: SpotId;
  readonly with?: Thing;
  /** Somebody, something, or a place. `you` by default when they say something. */
  readonly looks?: Who | 'you' | SpotId | Thing | 'car' | 'engine' | 'hands' | 'floor' | 'street' | 'nothing';
  readonly says?: Says;
  /** Only if this is so when the step begins. */
  readonly if?: Cond;
}

/** Something the rules have to be told. The host makes a command of it. */
export type Order = 'open' | 'greet' | 'let go' | 'send off' | 'rest' | 'convoy' | 'close' | 'pass' | 'over';

export interface Meanwhile {
  readonly when: Cond;
  readonly does?: readonly Doing[];
  /** On with this step. Without it everything goes on where it was. */
  readonly go?: string;
}

export interface Step {
  readonly name: string;
  readonly does?: readonly Doing[];
  /** What lets it go on. Without it: when it has been done and said. */
  readonly until?: Cond;
  /** Nobody says a word, whatever they have on their mind. */
  readonly quiet?: true;
  readonly order?: Order;
  readonly meanwhile?: readonly Meanwhile[];
  /** Which step comes next, the first that is so. Without it, or if none is: the next one down. */
  readonly then?: string | readonly { readonly if?: Cond; readonly go: string }[];
}

/** What gives way to what. `street` never takes anybody away from anything. */
export type Rank = 'street' | 'own' | 'visit' | 'start';

export interface Scene {
  readonly id: string;
  /** For whoever reads the list: what it is about, in half a sentence. */
  readonly about: string;
  readonly rank: Rank;
  /** Who can't do anything else meanwhile. Whoever isn't here doesn't hold it up, unless it `needs` them. */
  readonly cast: readonly Who[];
  readonly needs?: readonly Who[];
  /** What sets it off. */
  readonly on?: On | readonly On[];
  /** What has to be so. Without `on` it begins as soon as it is. */
  readonly if?: Cond;
  /** How soon it may come again. Seconds, or once a visit, a day, a game. */
  readonly again: 'never' | 'day' | 'visit' | number;
  /** Seconds it waits for its people to be free before it is too late for it. */
  readonly keeps?: number;
  /** Several scenes may tell the same thing, each in its own way. The first of them that can is enough. */
  readonly tells?: string;
  /** Lines of the rules it says in its own way, so that nobody says them again. */
  readonly instead?: readonly LineId[];
  readonly meanwhile?: readonly Meanwhile[];
  readonly steps: readonly Step[];
}

/** What somebody does when nothing asks anything of them, and why just that. */
export interface Habit {
  readonly who: PersonId | 'anybody';
  readonly does: ActId;
  /** Where one does it. Without it: wherever they are. */
  readonly at?: readonly SpotId[];
  readonly with?: Thing;
  readonly looks?: Doing['looks'];
  /** Why just now. */
  readonly if?: Cond;
  /** Seconds before the same person does it again. */
  readonly rest: number;
  /** How much they feel like it, 1 if nothing is said. What has just happened asks louder: 4 and more. */
  readonly pull?: number;
}

/** Something one says while somebody else is working: about nothing, or nearly. */
export interface Talk {
  readonly says: SceneId;
  readonly if?: Cond;
  readonly does?: ActId;
  readonly at?: SpotId;
  readonly with?: Thing;
  readonly looks?: Doing['looks'];
  /** Seconds after it in which nobody says anything. */
  readonly hush?: number;
}

/** What somebody's body does while they say a line the rules have given them. */
export interface Bearing {
  readonly who: PersonId | 'anybody';
  readonly line: LineId | readonly LineId[];
  readonly if?: Cond;
  readonly does: ActId;
  readonly at?: SpotId;
  readonly with?: Thing;
  readonly looks?: Doing['looks'];
  /** Seconds after it that belong to nobody. */
  readonly hush?: number;
}

/** All there is to play. */
export interface Script {
  readonly scenes: readonly Scene[];
  readonly habits: readonly Habit[];
  readonly talks: readonly Talk[];
  readonly bearings: readonly Bearing[];
}
