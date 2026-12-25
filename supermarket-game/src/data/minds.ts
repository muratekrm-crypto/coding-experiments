/** How people decide, how long things take them, what they think of a visit, and how many come. The rules are in src/sim/mind. */

/**
 * Prices. Everybody has a limit: a price compared with the fair one above which they do not buy. Half of all people have
 * theirs above `middle`; the smaller `width`, the more alike they are.
 */
export const willing = {
  /** For what is on the list. */
  list: { middle: 1.35, width: 0.1 },
  /** For what one just happened to see. */
  whim: { middle: 1.14, width: 0.06 },
  /** How much thrift moves the middle: down by this for somebody who counts every cent, up for somebody who does not. */
  thrift: 0.12,
  /** How much more they give for something because it goes with what they have or want. */
  company: 0.12,
};

/**
 * Shopping lists. How many things somebody wants if there is little to be had is in kinds.ts. A shop that has everything
 * gets longer lists, but above all fuller baskets: people do their shopping for the week there instead of popping in.
 * With long lists alone they would be on their feet for half the day.
 */
export const lists = {
  /** The list grows by this much for every group of goods the shop has beyond the first five, and never gets longer than `longest`. */
  grows: 1 / 40,
  after: 5,
  longest: 8,
  /** For every group beyond the first five so many more people take one more of a thing. */
  fuller: 1 / 45,
  /** How many people want something the shop does not have, too, and how ordinary it is at least: see `need` in wants.ts. */
  elsewhere: 0.1,
  ordinary: 0.5,
  /** How much fuller the purse is on the day the money comes. */
  rich: 1.3,
  /** How many people take one more of a thing on their list if the tag says that it is a bargain. */
  stocksUp: 0.4,
};

/** Goods that were noticed and are not on the list. */
export const whims = {
  /** How likely somebody goes up to them, for each point of appetite, and at most: things that go with what they have or want leave nobody cold. */
  chance: 0.62,
  most: 0.9,
  /** and how much likelier for every tenth of the fair price that the tag is lower. If it is higher, it is less likely by as much. */
  perTenth: 1.2,
  /** Metres within which they are worth the way. */
  way: 4,
  /** How many of them somebody keeps in mind while going for something else, and how far they come back for them. */
  inMind: 3,
  back: 6,
};

/** Which one of several that would do. */
export const choice = {
  /** Metres to either side in which people compare. */
  within: 2.2,
  /** How much a good product counts for somebody who does not look at prices, and a plain one for somebody who does. */
  quality: 0.5,
  /** What a price 10 % above the fair one costs. */
  price: 0.3,
  /** What one has seen before the others is ahead by this much. */
  first: 0.35,
  taste: 0.6,
  /** How often somebody takes a thing into the hand to see that it is too dear, instead of only shaking the head. */
  weighs: 0.7,
};

/** Where to look next for something they do not see. Everything is measured in metres of way it is worth, or costs. */
export const searching = {
  /** From so far one can tell what a shelf is for, if one sees its front. */
  tells: 8,
  /**
   * Whoever looks for tea walks on at a shelf of soap, and does not see the one box of tea on it: a shelf is taken for
   * something else if a smaller part of it than this is of the kind they look for. Some are quicker to judge than others.
   */
  few: [0.02, 0.2] as [number, number],
  /**
   * All of it is of that kind, or it is where that kind stood yesterday, as far as they know; or it was taken for
   * something else, and is only looked at when there is nothing better.
   */
  kindred: 8,
  other: 12,
  /** To turn away on the way there, because one sees what it is, costs this often as much of the patience as a look along it does, and otherwise nothing. */
  passing: 0.5,
  /** Everybody who stands there already. */
  crowd: 1,
  /** Turning back. */
  back: 0.7,
  /** Everybody goes round a little differently. */
  whim: 1.6,
  /** A place they do not like to stand in: see src/sim/mind/places.ts. */
  dark: 1.5,
};

/** Real seconds. */
export const seconds = {
  /** Between noticing and deciding, while the step slows to this part of the pace. */
  ponder: 0.7,
  slower: 0.55,
  /**
   * Has fetched something from a shelf and looks on for the rest, so long at least: once more over all of its boards.
   * As many looks as add up (`points.sought`), two in a second. With one less they left a glance before finding it.
   */
  looksOn: 1.5,
  /** In front of the goods, before the arm goes out. */
  compare: 0.7,
  /** From there until the hand is on them, or has put them back: without stretching or bending, on tiptoe, and on one knee. See `arms`. */
  reach: 0.7,
  stretch: 0.9,
  kneel: 1.2,
  /** Into the basket, or under the arm. Getting up from the knee takes longer, and with the second one of the same people are quicker. */
  stow: 0.6,
  rise: 1,
  another: 0.4,
  /** With the thing in the hand and the eyes on the tag, before it goes back. */
  weigh: 1,
  /** Shrugs at the price, and leaves it. */
  shrug: 1.7,
  /** So long they go after somebody who does not stand still. */
  follows: 8,
  /** From asking to knowing. */
  listen: 1.6,
  /** Away from a shelf where others stand, before trying again. */
  comeBack: 6,
  /** Beside a line that has no room for one more. */
  lingers: 4,
  /** Without a clue where it could be: scratches the head before giving up. */
  giveUp: 2.6,
};

/** Metres above the floor. What stands lower than this needs a knee on the floor, and what stands higher a long arm. */
export const arms = { low: 0.6, high: 1.5 };

/**
 * After the closing hour: shelves at which people who have nothing yet still look for something, and metres that anybody
 * still goes on to what they were on the way to.
 */
export const lastSearches = 1;
export const lastWay = 1.5;

/** People who have not found something ask, if somebody of the shop is so near. In metres. */
export const askWithin = 3;
/** So close they come to talk. Across a counter that is near enough. */
export const talksWithin = 1.7;

/** How often others may stand in somebody's way before they go for something else first. */
export const blockedAtMost = 3;

/** Waiting in line. */
export const lines = {
  /**
   * What one sees of it when this part of the patience is left, and for how many seconds. After the last sign they put
   * everything down and go.
   */
  signs: [
    { left: 0.6, gesture: 'watch', seconds: 2.4 },
    { left: 0.35, gesture: 'fold', seconds: 6 },
    { left: 0.12, gesture: 'sigh', seconds: 1.7 },
  ] as { left: number; gesture: 'watch' | 'fold' | 'sigh'; seconds: number }[],
  /** What a second counts in a line that moves. In one that does not it counts whole. */
  moving: 0.35,
  /** So many seconds after the last thing was rung up a line does not move any more. */
  stands: 4,
  /** Seconds that somebody expects for each person in front of them. */
  perPerson: 11,
};

/** How it was, 0 to 100. */
export const score = {
  found: 40,
  price: 20,
  waiting: 15,
  service: 10,
  shop: 15,
  good: 80,
  bad: 35,
  /** Fair prices are worth this part of the points, prices as low as `lovely` all of them, and prices as high as `awful` none. */
  fairPart: 0.85,
  lovely: 0.85,
  awful: 1.3,
  /** What part of the points for the state of the shop each of these costs. */
  flaws: { dark: 0.3, dirty: 0.4, crowded: 0.2, narrow: 0.35 },
};

/** What people say out loud. */
export const remarks = {
  /** One and the same person, in seconds, and how often at most. */
  pause: 6,
  most: 3,
  /** Anybody in the shop, and the same thing about the same goods. */
  pauseInShop: 2.5,
  pauseSame: 40,
};

export const arrivals = {
  /** Visitors of an average day with a hundred products and an average name, and how strongly both count. */
  visitors: 70,
  products: 0.8,
  reputation: 0.81,
  /** The people from next door come even if there is next to nothing: as if there were so many products more. */
  nextDoor: 6,
  /** A kind of people comes in full number if the shop has this much of what it likes. */
  enough: 12,
  /**
   * What the window does: from a shop into which one looks and sees nothing to one that tempts everybody who passes.
   * `things`: so many are taken in at a glance. `enough`: seeing this much brings two thirds of it.
   */
  window: { least: 0.9, most: 1.12, things: 3, enough: 1.2 },
  /** Monday to Sunday. Sunday has only four hours. */
  weekdays: [1.05, 0.88, 1, 1.05, 1.12, 1.15, 0.5],
  /**
   * On the first day so many come, the last of them through the door by the hour `to`. The first is there when the sign is
   * turned; the second comes so many seconds of ours, `first`, after that, or as soon as the first has gone. That is how one
   * learns the till: one has it right, one needs change, and nobody watches.
   */
  firstDay: { people: 10, to: 15.5, first: 62, pays: ['exact', 'round'] as const },
  /**
   * Somebody is there before the sign is turned. From the good name `one` on they stand at our window, from `two` on two of
   * them; before that one is close by, looking into the window next door. `comes`: seconds of ours after which the first and
   * the second come up to ours; on the first morning it is `comesFirst`. The hour at which they are up decides on the kind.
   */
  early: {
    one: 50, two: 56, comes: [[6, 26], [14, 50]] as const, comesFirst: [24, 34] as const, kinds: ['commuter', 'pensioner'] as const,
    /** Where one stands before the window next door: the first that is free. Where one stands at ours, from the door on. */
    beside: [[10.4, 1.05], [11.4, 1.05], [9.7, 1.05], [10.4, 2.6], [12.4, 1.05], [12.4, 2.6]] as const,
    window: { x: [4.5, 3.7, 2.9, 2.1, 1.3], z: 0.95 },
    /** So far apart from each other and from the player, in metres. */
    apart: 0.75,
    /** Every so many seconds they do something else. */
    turns: 5,
    /** They are at the door `within` so many seconds, or walk faster, but not faster than `most`. */
    hurries: { within: 5.5, most: 1.4 },
  },
  /**
   * No dead quarter of an hour. The day is planned so that nobody is in the shop for `planned` seconds at most; and whenever
   * the last ones inside are about to be done, the next one sets out so that it is empty for about `gap`. `stays`: seconds
   * that a short visit takes: nine of ten take longer, and half of them longer than 55, 78, 82 and 44. `left`: how much
   * of it is still to come for somebody who has goods in the basket, is in line, at the counter, on the way out; whoever
   * has found nothing may be gone after `least`, and at any time after `nothing` more.
   */
  quiet: {
    planned: 22, gap: [16, 25] as const, stays: { commuter: 40, pensioner: 54, parent: 58, schoolchild: 32 },
    left: { goods: 35, queues: 21, pays: 13, leaves: 4, nothing: 6 }, least: 22,
  },
  /**
   * People come in waves. On every day so many parties come one right after the other, `apart` seconds between them, between
   * these hours and most likely when most people are about. With more people it happens by itself as well.
   */
  wave: { parties: 3, apart: [3, 6.5] as const, hours: [9.5, 17.4] as const, hoursOfFirst: [11, 13.6] as const },
  /** Never more than so many in one day. */
  most: 260,
  /**
   * The last ones turn into the street so many seconds of the clock before closing time: that leaves them forty of
   * ours, and the shop empties by itself.
   */
  last: 3600,
  /** Hours by which somebody comes earlier or later than evenly spread. */
  jitter: 0.4,
  /** Most people live at the left end of the street. */
  fromLeft: 0.55,
  /**
   * With less free floor than this for everybody inside the shop is packed: whoever comes looks in from the pavement,
   * waits so many seconds for somebody to come out, and walks on.
   */
  full: { metres: 2.2, waits: 14 },
  /**
   * First let the others out. Metres from a door: `minds`, one looks who is there; `far`, one gets in line, and `next`
   * earlier for everybody who stands there already; `near`, one is in the door; `inside`, others are about to come out.
   * Seconds: after `waits` whoever stands there longest no longer waits for a single one of them, after every `more` not for
   * one more either; after `most` people walk on, and also if they did not get through the door in so many `tries`. Everybody
   * who wants through a door before takes `each` seconds, and nobody goes to the other door to save less than `inertia`.
   */
  letsOut: {
    minds: 9, far: 2.6, next: 0.65, near: 1.2, inside: 2.4, waits: 4, more: 15, most: 40, tries: 5, each: 1.8, inertia: 4,
    /** The line stands along the house: metres from the edge of the door and from the wall, between two people, and what is near enough. */
    line: { door: 0.45, wall: 0.7, apart: 0.2, near: 0.35 },
  },
  /** Whoever wants out, does not get through, and is this near to a door does not turn round for another one, in metres. */
  keepsAt: 6,
  /**
   * Whoever does not get past somebody who is so `close`, between their shoulders, goes back so many metres. Whoever has
   * been held up so often on the way out `folds` the pram, and takes no more room than others `onFoot`; and after so many
   * times `squeezes` past `sideways`, even past a player who stands in the door.
   */
  makesWay: { close: 0.3, metres: 1.25, folds: 2, onFoot: 0.28, squeezes: 8, sideways: 0.14 },
};

/** What the town thinks of the shop, 0 to 100, and of its prices. */
export const name = {
  /** An average shop. */
  usual: 50,
  /** On the first morning: everybody liked Dot, but the shop was closed for a year. */
  first: 45,
  /** How far it moves in a day towards the average score of the visits, and how many visits it takes for that. */
  perDay: 0.024,
  visits: 12,
  /** What one visit does to the picture people have of the prices of a department. */
  prices: 0.04,
};
