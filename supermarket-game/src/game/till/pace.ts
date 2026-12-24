/**
 * When something at the counter is seen to arrive, in seconds. What is heard hangs on the same numbers: src/audio/map/till.ts.
 * Nothing but numbers here. Those of the hands are in src/render/hands/timing.ts.
 */
import { tillRules } from '../../data/tills';
import { fallOf, hurry, REACHES, secondsTo } from '../../render/hands/timing';
import { secondsToBag, type Payer } from '../../sim/state/tills';

/** As fast as the hands have to be if the last thing was rung up so many seconds ago: 1 as they like it, less in a hurry. */
export const quickAfter = (seconds: number): number => hurry(seconds / (secondsTo('scan', 'passes') + 0.06));
/** What is put into the bag lies as it should there so much later. */
export const SETTLES = 0.07;
/** What nobody wants is dropped into the basket on the floor, and is in there so long after a hand has let go of it. */
export const DROPPED = fallOf(0.92 - REACHES);
/**
 * Goods on the scale. After the key they stay in the pan until the hand that has pressed it is back there, and follow each
 * other; and that is how long they are on their way into it if somebody else serves.
 */
export const WEIGHED = { leaves: secondsTo('press', 'hits') + 0.04, apart: 0.05, lands: 0.32, lies: 0.07 };
/** Seconds from the key until the first of them leaves the pan. */
export const weighedAfter = (isMine: boolean): number => (isMine ? WEIGHED.leaves : WEIGHED.lands + WEIGHED.lies);
/** One line of the receipt comes out of the till. */
export const PRINTS = 0.055;

/** From the hand onto the tray. */
export const FALLS = 0.1;
/** From one coin to the next, as somebody lays them down one after the other, and as they slide out of a hand all together; no more than so long for all of them. */
export const LAID = 0.085;
export const POURED = 0.04;
const ALL_POURED = 0.16;
/** With a payment in coins the last ones are laid down faster, so that nobody waits: no more than so many are told apart. */
export const MOST_COINS = 9;
/** The drawer springs open so soon after the first coin lies on the tray. */
export const DRAWER = 0.15;
/** After the money, the card for good visits: it leaves the hand, and falls beside the tray. */
export const FRIEND = { leaves: 0.22, falls: 0.14 };

/** Seconds after the first piece at which the one at `place` of `count` lies there. */
export const laidAfter = (place: number, count: number): number => (Math.min(MOST_COINS, count) / Math.max(1, count)) * place * LAID;
/** The same for those that slide out of a hand. */
export const pouredAfter = (place: number, count: number): number => place * Math.min(POURED, ALL_POURED / Math.max(1, count));

/* ------------------------------------------------------------------ once it is paid */

/** The first coin of the change, and the receipt, leave the palm. */
export const GIVEN = secondsTo('give', 'lands');
/** From money that was too much and is back on the tray to the first piece they get in its place. */
const INSTEAD = 0.55;
/** A tip jumps out of the open hand that has just got the change, before that goes into the pocket, and lies beside the tray. */
export const TIP = { leaves: 0.42, falls: 0.2 };
/** Between two chores of the same hand; from the stamp until the card goes into the bag, and until it is in there. */
const REST = 0.03;
const DRIES = 0.1;
export const DROPS_IN = 0.17;
/** The bag is held out so long before the customer has it. */
const HELD_OUT = 0.04;

export interface Goodbye {
  /** The stamp comes down on the card of the customer; null if the visit was nothing to remember. */
  stamp: number | null;
  /** That card goes into the bag. */
  card: number | null;
  /** The bag is over the counter, and the next one stands in its place. */
  bag: number;
  bagAgain: number;
  /** The first piece of what was too much lies on the tray again, and the first one they get in place of it. */
  returned: number;
  instead: number;
  /** The money from the tray is in the drawer, and that is shut. null without money. */
  sweep: number | null;
  shut: number | null;
}

/**
 * The left hand is on the side of the money and the bag: change, bag, tray, drawer, one after the other. The right one tears
 * the slip and stamps, and is free for the next customer. The bag is there when the simulation says so: `secondsToBag` in
 * src/sim/state/tills.ts.
 */
export function goodbyeOf({ way, isPleased, returned, instead }: Pick<Payer, 'way'> & { isPleased: boolean; returned: number; instead: number }): Goodbye {
  const isCard = way === 'card';
  const taken = secondsToBag({ way }, isPleased);
  const stamp = isPleased ? (isCard ? secondsTo('tear', 'lands') + REST : 0) + secondsTo('stamp', 'hits') : null;
  const bag = taken - HELD_OUT;
  const back = taken + tillRules.customer.secondsToGiveBack;
  let free = bag;
  const takes = (seconds: number) => (free += REST + seconds);
  if (returned > 0) free = Math.max(free, back + laidAfter(returned, returned));
  if (instead > 0) free = back + INSTEAD + pouredAfter(instead, instead);
  const sweep = isCard ? null : takes(secondsTo('gather', 'lands'));
  const shut = isCard ? null : takes(secondsTo('shut', 'lands'));
  return { stamp, card: stamp === null ? null : stamp + DRIES, bag, bagAgain: bag + 0.12, returned: back, instead: back + INSTEAD, sweep, shut };
}
