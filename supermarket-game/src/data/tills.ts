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
    /**
     * From the point for the customer, and from the head of the queue, for the next one. With something beside the counter
     * the line begins a little to the side, in steps of 12.5 cm: three that way and two this way still count.
     */
    customer: 0.46,
    /** Metres per second: whoever is quicker does not unpack yet. */
    still: 0.1,
    /** So close to their point the hand with the money goes to the tray together with the last step. */
    lastStep: 0.13,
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
    /** From the total to the money on the tray, and the last part of that: the hand goes there. Whoever steps up to the counter first has found it on the way. */
    secondsToPay: { round: 0.6, exact: 1.2, small: 2, card: 0.5 },
    secondsToLay: 0.4,
    /** How often somebody who pays in round notes adds coins so that the change comes out even. */
    easesChange: 0.25,
    /** From the lever until the name stands there. The hand sets out for the pen a little later than that is pulled. */
    secondsToSign: 1.1,
    signsAfter: 0.2,
    /** Whoever was served so well, 0 to 1, is pleased: gets a stamp and nods. */
    pleasedFrom: 0.6,
    /** After paying: until the bag is taken. Change comes first, out of the same hand; so does, after a card, a stamp out of the one that has torn the slip. */
    secondsToBag: 0.5,
    secondsForChange: 0.4,
    secondsForStamp: 0.5,
    /** From then on until the customer turns to leave, sooner with somebody next to them who has unpacked already, and what it takes longer until money that was too much is back on the tray. */
    secondsToGo: { alone: 1, inLine: 0.5 },
    secondsToGiveBack: 0.7,
    /** Pointing at something they do not want after all, and a shake of the head at a mistake. */
    secondsToPoint: 1.6,
    secondsToShake: 0.9,
    /** And tells what something costs. */
    secondsToAnswer: 1.1,
    /** What the face makes of it, where −1 has had enough and 1 is delighted: a mistake, each sign of impatience, going without anything; change in as few pieces as can be, and being pleased. */
    moods: { mistake: -0.4, waits: -0.25, gone: -0.5, neat: 0.2, pleased: 0.4 },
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

  /** What loose goods weigh whose size says nothing, in grams, and how much more or less each of them has than it should. */
  scale: { grams: 500, off: 0.06 },

  /** People who are not honest remember a price that much cheaper, in whole steps of so many cents. */
  memory: { cheaper: 0.8, step: 5 },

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
