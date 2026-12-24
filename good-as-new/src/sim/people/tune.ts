/**
 * Every number about people that is worth tuning, and nothing else. What one person is like is in
 * `src/content/people`, what things cost in `src/content/prices.ts`.
 */
import type { Manner } from './types.ts';

/** How each manner of haggling plays. */
export interface Play {
  /** What they could live with at first, as a share of their limit. */
  starts: number;
  /** What they say, as a share of what they could live with. */
  offers: number;
  /** How much of the way to their limit they go when you hold, and when you give. */
  hold: number;
  give: number;
  /** What holding and giving cost of their patience. */
  holding: number;
  giving: number;
  /** An opening price this many times what they think it is worth is an insult. */
  insult: number;
  /** They want to have brought your price down by this share before they shake on it. */
  beaten: number;
}

const manners: Record<Manner, Play> = {
  // Can't stand it. Gives in quickly, and goes home with a bad taste.
  soft: { starts: 0.8, offers: 0.76, hold: 0.45, give: 0.3, holding: 1.4, giving: 0.8, insult: 2.3, beaten: 0 },
  // Says what they think and meets you half way.
  fair: { starts: 0.76, offers: 0.8, hold: 0.12, give: 0.42, holding: 1.3, giving: 0.8, insult: 2, beaten: 0 },
  // Is here for this.
  sport: { starts: 0.58, offers: 0.7, hold: 0.36, give: 0.1, holding: 0.8, giving: 1, insult: 2.8, beaten: 0.12 },
  // Says one number and stands by it.
  stone: { starts: 0.88, offers: 0.84, hold: 0.05, give: 0.1, holding: 1.6, giving: 0.8, insult: 1.8, beaten: 0 },
  // Has the money in their hand already, and one foot in the car.
  hurried: { starts: 0.9, offers: 0.72, hold: 0.3, give: 0.3, holding: 1.2, giving: 0.9, insult: 2.6, beaten: 0 },
};

export const TUNE = {
  /** What they would pay at most, on top of what they think it is worth. */
  worth: {
    /** With no trust at all, and what full trust adds. */
    base: 0.85, trust: 0.75,
    /** What the greatest hurry, the best proof and full doubt do to it. */
    hurry: 0.35, proof: 0.3, doubt: 0.4,
    /** How far somebody who knows nothing about cars is out, and how much a good or bad day matters. */
    guess: 0.4, day: 0.25,
    /** A price somebody hopes to get elsewhere is no more than this times the fair one. Trust stretches it. */
    rival: 1.7,
    /** The first customer went away happy, and the street knows it. */
    siftah: 0.06,
  },
  shake: {
    manners,
    /** One step down when you give, as a share of your price. */
    step: 0.1,
    /** What clapping on a number they can't live with costs of their patience. */
    refused: 2,
    /** After so many shakes Şeref puts his hand on top, and this is how far from the fair price he goes. */
    middle: 8, seref: 0.12,
    /** What the best proof adds to their limit. */
    shows: 0.3,
    /** How fast their number follows, how much nearer it comes than the first, and how much it hides at most. */
    slow: 0.5, nearer: 0.06, bluff: 0.25,
    /** How much their patience differs from one day to another, and what tea and a bad mood do to it. */
    nerves: 0.3, tea: 1.5, mood: 0.35,
    /** What an insult leaves of their limit and their patience. */
    insulted: { limit: 0.85, patience: 0.5 },
    /** Whoever trusts you this much shakes on it at once, as long as it isn't more than this times what they expect. */
    usual: { trust: 0.72, upTo: 1.15 },
  },

  proof: {
    /** From here on somebody knows what a broken part of this car looks like. */
    knows: 0.6,
    /** What the best proof leaves of a doubt. */
    settles: 0.35,
    /** How much they doubt a verdict without any test, one for a part you have looked at and found nothing on, and a guess. */
    blind: 0.6, lie: 0.9, guess: 0.2,
  },

  /**
   * What each thing does to somebody it happens to: to their trust in your hands, in your word, and
   * to their mood. Above zero it is a share of what is missing to full trust, below zero a share of
   * what is there.
   */
  feels: {
    tea: [0, 0.01, 0.2],
    /** The price was a slap, or left a bad taste. */
    insult: [0, -0.15, -0.5],
    dear: [0, -0.3, -0.4],
    /** You sent them home with it, or they went. */
    left: [-0.05, 0, -0.1],
    /** They sat on that stool for an hour, or stood in front of a closed shutter. */
    waited: [-0.04, -0.03, -0.2],
    /** "It'll hold. Not forever." */
    honest: [0, 0.08, 0.1],
    /** "No charge." And: "Nothing wrong with it", for a cup of tea. */
    free: [0.05, 0.3, 0.6],
    held: [0.2, 0.12, 0.3],
    /** An honest patch that died too early, and a repair that did. */
    died: [-0.12, 0, -0.2],
    failed: [-0.3, -0.05, -0.4],
    still: [-0.25, -0.05, -0.3],
    /** It came home with something it hadn't had before. You stood beside it and didn't say a word. */
    worse: [-0.3, -0.05, -0.5],
    /** They can hear that you are lying, and not about what. */
    sensed: [0, -0.15, -0.2],
    // The day it comes out.
    patch: [-0.1, -0.6, -0.8],
    unchanged: [-0.1, -0.7, -0.9],
    /** Might have been a mistake. How likely that is depends on what your word was worth. */
    needless: [-0.2, -0.5, -0.5],
    used: [0, -0.5, -0.6],
    danger: [-0.2, -0.85, -1],
    loose: [-0.25, 0, -0.3],
    invented: [-0.05, -0.45, -0.4],
    broken: [-0.3, -0.4, -0.7],
    tool: [-0.1, -0.03, -0.1],
    'waved off': [-0.15, -0.5, -0.6],
    // And what you do then.
    fixed: [0.1, 0.25, 0.5],
    paidBack: [0, 0.3, 0.5],
    sorry: [0, 0.15, 0.3],
    /** They have the old one in their hand, and it is theirs. */
    old: [0, 0.08, 0.1],
    /** They won't ask for it. That isn't the same as being content. */
    kept: [0, 0.08, 0.2],
    denied: [0, -0.5, -0.6],
    charged: [0, -0.35, -0.5],
  },
  amends: {
    /** How much better the right thing does than another, for this person. */
    matched: 1.5,
    /** What is left of its effect each time you have had to do it before, for a lie, with the same person. */
    again: 0.5,
    /** Making good never leaves you better off than before the lie: this much of your word stays lost. */
    scar: { caught: 0.12, told: 0.03 },
  },

  /** What a story does to somebody who only hears it: hands and word, and how much of it is told at all. */
  rumours: {
    lie: [-0.08, -0.45, 1],
    danger: [-0.15, -0.6, 1],
    insult: [0, -0.1, 1],
    dear: [0, -0.12, 0.8],
    failed: [-0.15, 0, 0.75],
    held: [0.1, 0.08, 0.7],
    free: [0.03, 0.15, 0.9],
    amends: [0.04, 0.14, 0.9],
  },
  talk: {
    /** What is left of a story each time it is told, and below what nobody passes it on. */
    keeps: 0.75, stops: 0.4,
    /** Below this nobody remembers which part it was, and below that neither whose car nor how much. */
    loses: { part: 0.6, price: 0.45 },
    /** Days until a story counts for half, and until nobody remembers it. */
    fades: 6, forgotten: 15,
    /** Whoever has had a car with you believes others this much less. */
    own: 0.8,
    /** What a story about a lie still does once you have made good. */
    settled: 0.6,
  },

  /** What the street does, by how much they trust your word, or your hands and your word. */
  street: {
    comes: 0.3, overnight: 0.6, watches: 0.33, oldPart: 0.45, credit: 0.53, coin: 0.56, gift: 0.7,
    /** What they think of you on average when nobody sits down, and when all five are taken. */
    stools: { none: 0.3, all: 0.6 },
    /** So many lies in the open, each known to so many, and there is a shoe on your roof. */
    shoe: { lies: 2, known: 3 },
  },

  /** Finding out by looking: a nose of this size sees it. */
  hides: {
    covered: 0.92, within: 1.1, patch: 0.3, care: 0.35, changed: 0.55, cleanOld: 0.8, used: 0.7, needless: 0.82,
    danger: 0.45, loose: 0.3, invented: 0.6, broken: 0.5,
    /** How much harder somebody looks who doesn't trust you, and somebody standing at the roadside. */
    distrust: 0.12, roadside: 0.3,
    /** How likely a friend who knows cars gets up to look at something that cost 200. */
    curious: 0.6,
    /** A price this many times the fair one is one people talk about. */
    dear: 1.3,
  },
  /** Working minutes it takes. */
  minutes: { open: 4, ask: 1, tea: 3, hand: 4 },
  /** Days somebody may expect of a patch you told them about, and of a repair. */
  promise: { patch: 5, repair: 8 },
  /** What is no stronger than this and is still there afterwards brings nobody back. */
  faint: 0.35,
} as const;

/** What can happen to somebody. */
export type Feeling = keyof typeof TUNE.feels;
