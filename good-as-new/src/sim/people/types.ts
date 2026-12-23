/**
 * What there is to know about a person. `Character` is how somebody is and never changes; it comes
 * from `src/content/people`. `PersonState` is what has become of them and you, and is saved.
 *
 * Shares and qualities run from 0 to 1 unless a comment says otherwise, money is in lira.
 */
import type { DriverId, KindId } from '../car/types.ts';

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

  /** How they drive, by the name of a driver. Null for those who don't. */
  driver: DriverId | null;
  /** What they pass on the way from home, with the minutes it takes. */
  way: readonly (readonly [minutes: number, place: string])[];
}

/** What a story is about. The later ones are good. */
export type StoryKind = 'lie' | 'danger' | 'insult' | 'dear' | 'failed' | 'held' | 'free' | 'amends';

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
}

/** A story as one person has it. */
export interface Hearsay {
  story: number;
  /** Null: they were there. */
  from: PersonId | null;
  day: number;
  /** 1: all of it. What is missing below that is in `TUNE.talk`. */
  detail: number;
}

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
}

export interface PeopleContent {
  people: Record<PersonId, Character>;
}

/** What you can ask them. */
export type Ask = 'when' | 'since' | 'who' | 'smell' | 'did';
