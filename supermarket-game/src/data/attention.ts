/**
 * What catches a shopper's eye: every number of the big idea. Twice a second each shopper looks round, and whatever
 * is in sight gets points: all the factors below multiplied with each other. The points add up until the shopper
 * notices the goods. Then they think about them, and buy or walk on. The rules are in src/sim/look.
 */
import type { FurnitureKind, GroupId } from './types';

export const eyes = {
  /** Metres. Goods further away are only colours. */
  far: 4.5,
  /** Nobody sees what is more than 60° to the side of where they face. This is the cosine of that angle. */
  wide: 0.5,
  /** Whoever looks for something turns the head to the shelves they pass or stand at, by up to so many degrees. */
  turns: 45,
  /** Ticks from one look to the next: half a second. */
  every: 5,
  /** Some see at once what others walk past. From the worst to the best pair of eyes, for each group of goods anew. */
  keen: [0.76, 1.32] as [number, number],
};

/**
 * Height, 0.35 to 1. People see best what stands a little below their eyes: for most adults that is the fourth board
 * from the floor, for a child the bottom one. How far below the eyes is up to the person, see `looksDown` in kinds.ts.
 */
export const height = {
  least: 0.35,
  /** Metres above and below the best height from which on only the least is left. Looking up is harder than looking down. */
  above: 0.71,
  below: 0.84,
  /** Middle of the goods above their board. */
  goods: 0.12,
};

/** Facings, 0.5 to 1.6: one package alone is easily missed. Twice as many side by side always add the same again. */
export const facings = { one: 0.5, doubled: 0.275, most: 1.6 };

/** Distance and angle, 0.25 to 1: near and straight ahead beats far and sideways. */
export const nearness = {
  least: 0.25,
  /** Metres at which goods count half as much as right in front of the nose. */
  half: 3.2,
  /** What is left of a shelf that one sees along its front, as when walking past, compared with standing before it. */
  along: 0.4,
};

/** Light, 0.4 to 1.25: from pitch dark through a lamp nearby to a lamp right above. Level of light, and what it does. */
export const lightSteps: [level: number, factor: number][] = [[0, 0.4], [0.3, 0.45], [0.7, 1], [1.1, 1.25]];

/** Where the light comes from. 1 is what an ordinary lamp gives right below it. */
export const lightSources = {
  /** What walls and ceiling throw into the darkest corner. */
  everywhere: 0.12,
  /** Daylight at a window of 4 m at noon, right behind the glass. */
  window: 0.9,
  /** Metres from the window at which half of it is left. */
  windowHalf: 2.2,
  /** A lamp over a shelf lights its goods, even if it hangs this far behind their front. From further behind only a part of it gets round. */
  over: 0.5,
  behind: 0.45,
  /** White ceilings throw light back: shadows fall as if every lamp hung this high. */
  shadowsFrom: 3,
  /** From when to when the sun is up, in hours, in spring, summer, autumn and winter. It takes `dusk` hours to rise and to set. */
  sun: [[6.5, 20], [5.5, 21.5], [7, 18.5], [8, 16.5]] as [number, number][],
  dusk: 1.75,
};

/** From here on people call a place light or dark. */
export const lightWords = { lit: 0.7, dark: 0.25 };

/** Order, 0.3 to 1: gaps and goods that have moved to the back look sad. Facing up brings all of it back. */
export const order = {
  least: 0.3,
  /** What it costs if only a crumb of the front is still filled, */
  gaps: 0.45,
  /** if the first two rows are gone and one looks into a dark board, */
  pulled: 0.65,
  rows: 2,
  /** and if the shelf is nearly sold out. From this part of a full slot on it looks full enough. */
  scarce: 0.3,
  full: 0.12,
};

/** Display, 1 to 2: some furniture is made to be looked at. Everything that is not named counts 1. */
export const displays: Partial<Record<FurnitureKind, number>> = {
  aisle_end: 1.6,
};

/**
 * The doorway: people see almost nothing before they have arrived. Nor does anybody like to stop there, in everybody's
 * way: they rather look along another shelf if it is no more than so many metres further.
 */
export const doorway = { metres: 2, factor: 0.15, stops: 3 };

/** Appetite, 0.2 to 3: how much somebody would like to have it. */
export const appetite = {
  least: 0.2,
  most: 3,
  /**
   * It is on their list, and they have not got it yet. In a jumble they find it harder: every other kind of goods on
   * the same shelf that has nothing to do with it (see `aisles` in wants.ts, and the pairs below) takes this part away,
   * down to the least that is left.
   */
  wanted: 3,
  jumble: 0.09,
  atLeast: 0.35,
  /** They have seen today where it stands, and are on their way. */
  located: 1.2,
  /** They have some of it in the basket. */
  had: 0.2,
  /** How different people are: the least and the most hungry for the same thing, compared with the average. */
  tastes: [0.4, 2.3] as [number, number],
};

/**
 * Points. What somebody has seen fades while new points come in. So goods in a weak place are not noticed by most
 * people, however long they stand in front of them, and goods in a strong place are noticed in passing.
 */
export const points = {
  /** From here on it counts as a look: it was in the eye for a moment. */
  look: 3.4,
  /** From here on it is noticed: the head turns, the step slows. */
  notice: 5.8,
  /** What is left of the points after half a second, */
  fade: 0.72,
  /** and below this they are forgotten. */
  forget: 0.5,
  /**
   * For somebody who stands there and looks for just this nothing fades, but only so many looks add up: whatever they
   * have not found by then they do not find by staring at it.
   */
  sought: 3,
  /**
   * They see so many times as much of it as somebody who walks past. They need no long row of it, and no more light than
   * an ordinary lamp gives: only these powers of what facings and light do are left.
   */
  closer: { times: 1.66, row: 0.25, lamp: 0.95 },
};

/**
 * How much more goods draw the eye of somebody who has or wants what they go with. Appetite grows by as much, up to its
 * limit: whoever reaches for the tea cannot help seeing the biscuits beside it, and then wants them, too.
 */
export const pairing = {
  /** The other one is in the basket. */
  had: 1.25,
  /** Both are in sight at once, */
  inSight: 1.6,
  /** or even side by side, no more than so many metres apart. */
  beside: 3.5,
  metres: 1.2,
};

/** Goods that make people think of each other. For now the six that the first suppliers can form. */
export const pairs: [GroupId, GroupId][] = [
  ['tea', 'biscuits'],
  ['spreads', 'baking'],
  ['pasta', 'sauces'],
  ['soups', 'rice_and_grains'],
  ['coffee_and_cocoa', 'chocolate'],
  ['tinned_fish', 'crisps_and_nuts'],
];
