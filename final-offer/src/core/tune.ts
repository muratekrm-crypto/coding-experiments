/** Every number of rules.md that is written in CAPS there, and the thresholds of its sections 7, 8 and 12. */

/** Coin numbers and worth grow by this much every day. */
export const INFLATION = 2.5
/** The runner: the number on each tile. Tile 0 is the counter, the last one the doorstep. */
export const TILES: readonly number[] = [1, 1.2, 1.4, 1.7, 2, 2.5]
/** What lies past the last of `TILES`: this, then one more per tile. */
export const NEXT_TILE = 3
/** Every good carpet is this much better than the one before. */
export const CARPET_STEP = 1
export const STRINGS: readonly number[] = [3, 3, 3, 3]
export const HAND = 5
/** Swallows on every string that take no bead. */
export const FREE_SWALLOWS = 1
/** Farthest tile on which you can take a hand. */
export const REACH = 2

/** Steps back before every shake. */
export const PULL = 1
/** What a shake pays that nobody can lose, and the steps in which pay is rounded. */
export const SAFE = 0.05
export const PAY_STEP = 0.05
/** The most a single shake pays. */
export const SHAKE_CAP = 2

/** The full price after a shout: through the door, and after a broken grip. */
export const DOOR = 3
export const GRIP = 1
export const HALF = 0.5

/** The least a single factor can be: "−50%" doubled is not "everything". */
export const LEAST_FACTOR = 0.1
/** Each extra adds this much to every homecoming. */
export const EXTRA = 15
/** Each onlooker adds this much to every PRICE trick. */
export const ONLOOKER = 5
export const ONLOOKER_ROOM = 20

/** What the landlord wants from the first, second and third customer of each day. Friday is free. */
export const RENT: readonly (readonly number[])[] = [
  [600, 1000, 1800],
  [3500, 6000, 10000],
  [20000, 33000, 55000],
  [110000, 180000, 300000],
  [0, 0, 0],
]
/** From this share of the rent on he eats only so much of a biscuit. */
export const HALF_RENT = 0.5
export const HALF_BISCUIT = 0.5
export const BISCUITS = 3
export const BISCUIT_ROOM = 4
export const STOOLS = 4

/** Favours for a regular who gives up the stool, and for thanking somebody instead of seating them. */
export const FAREWELL = 2
export const THANKS = 1

/** So many tricks may happen within one action; then the customer is dizzy and buys. */
export const DIZZY = 99
/** Prices end here: "everything". */
export const EVERYTHING = 1e300

// ---- the week (rules.md 12)

export const LAST_DAY = 3
export const CUSTOMERS = 3
/** People at an ordinary door, and tricks and ribbons to choose from. */
export const DOOR_ROOM = 2
export const TRICK_CHOICE = 3
export const RIBBON_CHOICE = 3
/** For leaving them all where they are. */
export const SKIPPED = 1
/** Who and what is new today turns up this many times as often as the rest. */
export const NEWS = 3
/** A trick of the four signs turns up this many times as often as one of the base set. */
export const SIGNED = 2
/** How often one of the two at the door is a friend of somebody. */
export const FRIEND = 0.6
/** How likely each rarity is, by day. */
export const RARITY: readonly Readonly<Record<'C' | 'U' | 'R', number>>[] = [
  { C: 0.72, U: 0.25, R: 0.03 },
  { C: 0.6, U: 0.32, R: 0.08 },
  { C: 0.5, U: 0.36, R: 0.14 },
  { C: 0.4, U: 0.4, R: 0.2 },
]

/** The market: how rare its tricks are at least, and what everything costs. */
export const STAND: readonly ('C' | 'U' | 'R')[] = ['C', 'C', 'U', 'R']
export const STAND_RIBBONS = 2
export const TRICK_PRICE: Readonly<Record<'C' | 'U' | 'R', number>> = { C: 3, U: 4, R: 6 }
export const RIBBON_PRICE = 4
export const FORGET_PRICE = 2
export const FORGET_STEP = 1
export const BISCUIT_PRICE = 5
export const BISCUIT_STEP = 2
export const STOOL_PRICE = 8
/** Nobody can make you forget more than down to this. */
export const DECK_LEAST = 5

/** Memories of the last time (content.md 2.4). */
export const DEAR_WORTH = 1.2
export const DEAR_FROM = 25
