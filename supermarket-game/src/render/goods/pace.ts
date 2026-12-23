/**
 * How long goods take. What is seen and what is heard read the same numbers, so that a tin touches the board when it
 * clicks: src/audio/map reads them too. Seconds of real time, nothing but numbers.
 */

/** Units that leave the hands each second: quick enough to be a stream, slow enough to count. */
export const POUR_PER_SECOND = 12;
/** A hand is in the carton before the first unit leaves it: as long as from one unit to the next. */
export const DIPS = 1 / POUR_PER_SECOND;
/** And it has reached into the shelf before anything leaves that. */
export const REACHES = 0.12;
/** From leaving the hand until a unit touches the board, and until it is heard. */
export const LANDS = 0.2;
/** The end of that way: it slides in from the front and pushes what stands behind it. */
export const PUSH = 0.07;
/** Giving way a little, right after landing. */
export const SETTLE = 0.12;
/** Out of the shelf and into the hand or the basket. */
export const TAKE = 0.22;
/** From one unit to the next when several are taken at once. */
export const TAKE_APART = 0.14;
/** A whole slot into a carton: all of them have set off after this time, however many they are. */
export const SWEEP = 0.34;
/** The last column begins to slide this much later than the first when a row is faced up. */
export const WAVE = 0.16;
export const SLIDE = 0.2;
/** Goods that change places with others, one stream after the other. The second is heard this much after the first. */
export const SWAP = 0.11;
/** Until the last of a stream has set off after the first, and from its place to in front of the shelf. */
export const SWAP_ALL = 0.1;
export const SWAP_OUT = 0.08;

/** Cartons: from the hands to where they stand, into a rack, and out of there into the hands. */
export const PUT = 0.13;
export const STORE = 0.24;
/** The tape gives way at once, then the long flaps swing open, then the short ones. */
export const FLAPS = [0.1, 0.27] as const;
export const FLAP = 0.26;
/** An empty carton goes flat, and is under the arm. */
export const FOLD = 0.24;
export const TUCK = 0.42;
/** From under the arm into the cage. */
export const TOSS = 0.38;

/** A price tag turns over. */
export const FLIP = 0.2;
