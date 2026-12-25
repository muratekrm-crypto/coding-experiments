/**
 * What there is to know about a person. `Character` is how somebody is and never changes; it comes
 * from `src/content/people`. `PersonState` is what has become of them and you, and is saved.
 *
 * Shares and qualities run from 0 to 1 unless a comment says otherwise, money is in lira.
 */
import type { DriverId, KindId } from '../car/types.ts';
import type { Page } from './notes.ts';
import type { SignKind } from './notice.ts';
import type { Left, Past } from './thanks.ts';

export type PersonId = string;

/** How somebody haggles. What each of these does is in `tune.ts`. */
export type Manner = 'soft' | 'fair' | 'sport' | 'stone' | 'hurried';

/** Where you can read somebody while your hands are locked. */
export type Limb = 'grip' | 'brows' | 'shoulders' | 'feet';

/** `true` says what is, `act` puts on a show of leaving, `still` gives nothing away. */
export type Candour = 'true' | 'act' | 'still';

export interface Tells {
  /** `soft`: they could live with your number. `slipping`: about to pull away. */
  grip: 'firm' | 'soft' | 'slipping';
  /** `up`: your number is far off. `down`: they don't believe a word of it. */
  brows: 'level' | 'up' | 'down';
  shoulders: 'level' | 'dropped' | 'high';
  /** Where they point. */
  feet: 'you' | 'car' | 'street';
}

/** Things you can put in front of somebody. `box`: out of the box of broken parts. */
export type Proof = 'part' | 'strip' | 'rag' | 'rod' | 'box';

/** What somebody hopes for who has to come back. `heart`: nothing at all, they are simply sad. */
export type Want = 'fix' | 'money' | 'sorry' | 'heart';

/** How well they describe a noise. */
export interface Witness {
  /** What sort of noise. Below 0.8 they take it for a neighbour, below 0.4 for anything. */
  kind: number;
  /** Its beat. */
  rhythm: number;
  /** Under what conditions. From 0.8 with the place they had got to. */
  when: number;
  /** How sure they sound, which is another matter. */
  sure: number;
}

export interface Character {
  name: string;
  /** Has a stall in this street, or brings a car to it. */
  from: 'street' | 'town';
  /** What their shoes cost: 0 rubber boots, 1 patent leather. */
  shoes: number;

  /** How much they know about cars, and about what things cost. */
  cars: number;
  /** What they notice: about a car somebody has worked on, and about somebody who isn't telling the truth. */
  nose: { car: number; you: number };
  /** Keeps to themselves what they have noticed. */
  poker?: boolean;
  /** Wants it quiet and doesn't ask how. No patch is a lie to somebody like that, as long as it holds. */
  winks?: boolean;
  /** How readily they tell what they or others did to the car. */
  honest: number;
  /** How much bigger everything gets when they tell it. */
  drama: number;
  /** Has things to do. They pay for it, and they leave because of it. */
  hurry: number;
  /** Shakes of the hand before they have had enough. */
  patience: number;
  /** What they have on them. */
  purse: number;
  manner: Manner;
  body: Record<Limb, Candour>;

  /** What they think of you before they know you. */
  hands: number;
  word: number;

  witness: Witness;
  /** Comes for company as much as for the car. */
  lonely?: boolean;
  /** Somebody at home knows better, and it is always the same part. */
  cousin?: KindId;
  /** Lets slip a technical word nobody would know who knows nothing about cars. */
  expert?: boolean;
  /** Afraid of this person, and leaves out what they wouldn't like. */
  boss?: PersonId;
  /** Somebody else drives it as well, or has a hand in it, so they can't swear to what was done to it. */
  shares?: boolean;
  /** Can't say when it does that, but what they were doing the day it began. */
  dates?: true;
  /**
   * Gets married on the day on which they come, and what the car is needed for is that. In minutes: when they have to
   * go, whatever state it is in, and when everybody comes past, hooting.
   */
  marries?: { goes: number; past: number };
  /** Somebody else sits in the car, and can hear what is said. */
  brings?: PersonId;
  /** Has white gloves on, that day. */
  gloves?: true;
  /** What they need the car for, one for each week and then from the beginning. Without any: every day. */
  needs?: readonly Need[];

  /** How much each kind of proof does with them. 1 is what it does with most people. */
  believes: Record<Proof, number>;
  /** Who they tell things, and after how many days. */
  talks: Record<PersonId, number>;
  /** How much others believe of it. */
  credit: number;
  /** What they want when you lied to them, and when it was an honest failure. */
  wants: { cheated: Want; failed: Want };
  /** Pays part of it like this. */
  pays?: { with: string; share: number };
  /** Brings you this one day, if you've deserved it. */
  gift?: string;
  /** How they let you know that it went well, the likeliest first. Without any it is up to chance. */
  thanks?: readonly Way[];
  /** What lies at your door when it is their way to leave something. */
  leaves?: string;
  /** Has the time to walk over and tell you what somebody else has said. */
  drops?: true;

  /** How they drive, by the name of a driver. Null for those who don't. */
  driver: DriverId | null;
  /** What they pass on the way from home, with the minutes it takes. */
  way: readonly (readonly [minutes: number, place: string])[];
}

/**
 * What a story is about. `denied`: you stood there and said it wasn't you. From `held` on they are good,
 * and `praise` is only what somebody says who is content so far. It moves nobody's trust; that it held does.
 */
export type StoryKind = 'lie' | 'danger' | 'denied' | 'insult' | 'dear' | 'failed' | 'held' | 'free' | 'amends' | 'praise' | 'unfound';

/** Something about you that goes from mouth to mouth. */
export interface Story {
  id: number;
  kind: StoryKind;
  /** Whom it happened to, and with which job. */
  whom: PersonId;
  job: number;
  /** When it began to be told. */
  day: number;
  /** You have made good, and that is part of it now. */
  settled: boolean;
  /** They had thanked you for it, and you had nodded. */
  thanked?: true;
  /** How many have told it to your face. */
  yours?: number;
}

/** A story as one person has it. */
export interface Hearsay {
  story: number;
  /** Null: they were there. */
  from: PersonId | null;
  day: number;
  /** 1: all of it. What is missing below that is in `TUNE.talk`. */
  detail: number;
  /** They have told you that they've heard. Nobody says it twice. */
  said?: true;
}

/** How somebody lets you know. The last three without a word. */
export type Way =
  /** Comes over the street while you have your arms in another car. */
  | 'crosses'
  /** Is here about something else, and mentions it. */
  | 'visit'
  /** Has told a friend, and the friend tells you. */
  | 'friend'
  | 'hoots'
  /** Something lies at the door in the morning. */
  | 'leaves'
  /** Says nothing at all. Only the car goes past. */
  | 'passes';

export interface PersonState {
  /** What they think of you from what they lived through themselves. For all of it, `trust`. */
  hands: number;
  word: number;
  /** -1 furious or in tears, 0 as always, 1 glad to see you. */
  mood: number;
  /** By job: the most your word can be worth to them the day you make good, now that the truth about it is out. */
  most: Record<number, number>;
  heard: Hearsay[];
  /** The day you were given something. */
  gave: number | null;
  /** The day they got married. */
  feast?: number;
  /** Only for people who aren't in the content: passers-by. */
  character?: Character;
}

export interface PeopleState {
  people: Record<PersonId, PersonState>;
  talk: {
    stories: Story[];
    /** Somebody threw it, over these jobs. It lies there until you have made good. */
    shoe: { day: number; by: PersonId; jobs: number[] } | null;
  };
  echo: Echo;
}

/** What has come back to you of what you did, and what is still on its way. */
export interface Echo {
  /** The working day this is about. */
  number: number;
  /** Cars that have left and of which you haven't heard. */
  out: Left[];
  /** What has got to you in the last days. */
  lately: Past[];
  /** Who means to let you know today, and from which minute on. */
  next: { job: number; way: Way; by: PersonId; at: number }[];
  /** Somebody has come in and hasn't finished saying what the car does. After that they may have something else to say. */
  door: number | null;
  /** Whoever stands there and has thanked you, waiting for a word. `until`: the minute they go on. Null: when the job they are here about is over. */
  here: { job: number; who: PersonId; until: number | null } | null;
  /** Thanks you have taken. */
  nodded: number[];
  /** What Şeref will tell you in the morning, and what is waiting for the morning after. `waited`: it has, and won't again. */
  tea: { story: Story; from: PersonId; detail: number; waited: boolean }[];
  /** What a car was like for its owner when it left, for the moment between that and the handshake. */
  felt: { job: number; gone: SignKind | null; worse: boolean } | null;
  /** What those have written down who are here and write everything down (`notes.ts`). */
  pages: Page[];
}

/** What is known about people nobody knows. Everything else about them is mixed from the others. */
export interface Strangers {
  /** For those whose name says it already, and for all the others by lot. */
  needs: Readonly<Record<PersonId, Need>>;
  any: readonly Need[];
  /** How they let you know, one of these, and what they leave. */
  thanks: readonly (readonly Way[])[];
  leaves: readonly string[];
}

export interface PeopleContent {
  people: Record<PersonId, Character>;
  strangers?: Strangers;
}

/** What you can ask them. `what`: what it does, and what has brought them back. */
export type Ask = 'what' | 'when' | 'since' | 'who' | 'smell' | 'did' | 'why';

/** What somebody needs their car for. `daily` is the only one that never ends. */
export type Need = 'daily' | 'wedding' | 'trip' | 'sale';
