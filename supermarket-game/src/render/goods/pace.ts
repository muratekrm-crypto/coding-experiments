/**
 * How long goods take. What is seen and what is heard read the same numbers, so that a tin touches the board when it
 * clicks: src/audio/map reads them too. Seconds of real time.
 */

/** Units that leave the hands each second once a stream runs: quick enough to be one, slow enough to count. */
export const POUR_PER_SECOND = 12;
/** It gathers speed first: from its first unit to the second, from there to the third, and so on. */
const GATHERS = [0.16, 0.13, 0.11, 0.095, 0.088] as const;
/** From the nth unit of a stream to the next one. The first is number 0. */
export const apart = (n: number): number => GATHERS[n] ?? 1 / POUR_PER_SECOND;
/** From the first unit of a stream to the nth. */
export function startOf(n: number): number {
  let seconds = Math.max(0, n - GATHERS.length) / POUR_PER_SECOND;
  for (let i = 0; i < Math.min(n, GATHERS.length); i++) seconds += apart(i);
  return seconds;
}
/**
 * A unit rises out of the carton in the picture in which it is asked for, so nothing leaves any more once the button is up.
 * Until it touches the board, and until it is heard; the hand has caught up with it after the first of these moments.
 */
export const CATCHES = 0.05;
export const POURS = 0.2;
/** A hand has reached into the shelf before anything leaves that. */
export const REACHES = 0.12;
/** From the hand to the board, for one that is put back. */
export const LANDS = 0.2;
/** The end of that way: it slides in from the front and pushes what stands behind it. */
export const PUSH = 0.07;
/** Giving way a little, right after landing. */
export const SETTLE = 0.12;
/** A board gives way under a thump and comes back. */
export const KNOCKS = 0.16;
/** Out of the shelf and into the hand or the basket. */
export const TAKE = 0.22;
/** From one unit to the next when several are taken at once. */
export const TAKE_APART = 0.14;
/** A whole slot into a tray: all of them have set off after this time, however many they are. */
export const SWEEP = 0.34;
export const sweptAt = (n: number, count: number): number => n * Math.min(1 / POUR_PER_SECOND, SWEEP / count);
/** And out of a tray that is tipped: a few slide first and take the others with them. Never more than half a second. */
const TIPS = 0.5;
const SLIDES_FIRST = 14;
export const tippedAt = (n: number): number => TIPS * (1 - Math.exp(-n / SLIDES_FIRST));
/** From this one on, trays that are tipped one after the other, none of them so many tenths of a second after the last, take this part of their time. */
export const IN_A_ROW = { from: 3, ticks: 200, quick: 0.5 } as const;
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
/** The heel of a hand hits an empty carton, it is flat, and it is under the arm: one movement. */
export const STAMPS = 0.1;
export const FOLD = 0.2;
export const TUCK = 0.36;
/** How flat it is by then, from 0 to 1. The blow does most of it. */
export const flatAt = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, (t - STAMPS) / (FOLD - STAMPS)))) ** 2;
/** From under the arm into the cage. */
export const TOSS = 0.38;

/** A price tag turns over: with a jerk, and softly at the end. */
export const FLIP = 0.24;
