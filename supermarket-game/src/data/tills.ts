/** Every number of the till that one may want to tune. Seconds are real seconds; the rules are in src/sim/till. */

/**
 * How well somebody serves who does it by themselves: staff, or a script. A clerk makes every mistake a player can make
 * and has to put it right in the same way.
 */
export interface Clerk {
  /** From one thing on the belt to the next. */
  secondsPerUnit: number;
  /** For each coin and each step with a card. */
  secondsPerPiece: number;
  /** Chance of a mistake with each thing that is not simply scanned, and with each change. */
  mistakes: number;
  /** Chance that the change has no piece too many. */
  neat: number;
}

/** Somebody who has done it for a week or two. */
export const usualClerk: Clerk = { secondsPerUnit: 1.1, secondsPerPiece: 0.5, mistakes: 0.04, neat: 0.8 };

export const tillRules = {
  /** Metres one may stand away from the points of the counter. */
  reach: {
    /** To step behind the counter, and until one counts as gone from there. */
    stepsIn: 1.2,
    stepsOut: 1.6,
    /** From the point for the customer, and from the head of the queue, for the next one. */
    customer: 0.45,
    /** Metres per second: whoever is quicker does not unpack yet. */
    still: 0.1,
  },

  /** Its length, width and speed are in specs/furniture, because its model needs them too. */
  belt: {
    /** Between two things, and in front of and behind the divider. */
    gap: 0.015,
    divider: 0.04,
    /** Metres from the scanner at which who is served lays goods down if there is room, and how much nearer to it than straight ahead the next one does. */
    laidAt: 0.12,
    nextAhead: 0.15,
  },

  customer: {
    /** From one thing out of the basket to the next, on average: they come by the handful. */
    secondsPerUnit: 0.4,
    /** What goes onto the belt in one movement. */
    handful: {
      /** Up to three small things, two others, and one that is wider (metres) or bigger (litres) than this. A last small one comes along. */
      small: { most: 3, height: 0.2, litres: 1.15 },
      usual: { most: 2, width: 0.16, litres: 2.5 },
      /**
       * A movement to the belt and back takes as long as this many units on average, whether there is one in the hand or
       * three, and after this part of it the hand is down.
       */
      lasts: 2,
      down: 0.5,
      /** Seconds from the sound of one to that of the next. */
      apart: 0.15,
    },
    /** From the total to the money on the tray. */
    secondsToPay: { round: 0.6, exact: 1.2, small: 2, card: 0.5 },
    /** How often somebody who pays in round notes adds coins so that the change comes out even. */
    easesChange: 0.25,
    secondsToSign: 0.8,
    /** After paying: until the bag is taken, until the customer turns to leave. */
    secondsToBag: 0.5,
    secondsToGo: 1.1,
    /** What strangers have on them, in cents, if nobody said so. */
    purseCents: [2000, 6000],
  },

  patience: {
    /** Seconds without service until they have had enough, if nobody said so. */
    seconds: [25, 90],
    /** So long after every useful move of whoever serves nobody grows impatient, */
    calmSeconds: 2,
    /** except the next one in line, a little. */
    nextPart: 0.4,
    /** Parts that are left when one can see it: shifts weight, sighs, looks at the door. */
    signs: [0.5, 0.25, 0.1],
    /** What a mistake costs. */
    mistakeSeconds: 3,
  },

  oddities: {
    /** For each thing: its bars are torn, so that the price has to be typed. */
    torn: 0.008,
    /** For each thing: "Actually, not that one." It is said within so many seconds. */
    secondThoughts: 0.006,
    secondThoughtsAfter: [1, 4],
  },

  /** Units rung up one after the other in no more than so many seconds each belong to one streak. */
  streakSeconds: 1.6,
  /** Coins and notes that find room in the hand that gives change. */
  mostPieces: 40,

  tips: {
    /** Chance of a tip for a faultless, quick service with neat change, from somebody who is as generous as can be. */
    chance: 0.6,
    /** No more than this part of the sum, and no more than so many cents. */
    part: 0.08,
    mostCents: 100,
    leastCents: 5,
  },
} as const;
