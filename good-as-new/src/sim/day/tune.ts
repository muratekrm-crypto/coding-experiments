/** Every number about days that is worth turning. Who comes and what it costs is in `src/content/days.ts`. */
export const DAYS = {
  /** After six nobody else comes. */
  lastCall: 18 * 60,
  /** Cars in the shop at once. */
  jobs: 2,
  /** Fewer visits than this and somebody unknown turns up. */
  least: 2,
  /** When somebody comes who means to come in the morning, and so on, how far off they are, and how far apart two of them. */
  at: { morning: 8 * 60 + 30, noon: 11 * 60 + 30, afternoon: 14 * 60 + 30, evening: 16 * 60 + 40 },
  off: 25,
  apart: 45,
  /** How likely somebody puts it off until tomorrow, as people do. */
  dawdles: 0.3,
  /** Minutes on a stool: everybody, somebody with all the time in the world, somebody who thinks the world of you. */
  sits: { any: 15, calm: 90, trust: 60 },
  /** Who can be put off until tomorrow: what they think of you, less what their hurry takes away. */
  later: { from: 0.12, hurry: 0.25 },
  /** How likely something you left loose falls off before they are out of the street, and after how many minutes they are back. */
  rattles: { chance: 0.6, after: 50 },
  /** From here on somebody lets you make it good on a Sunday instead of crossing the street. */
  likes: 0.5,
  /** And only if there is so much in the tin. */
  sunday: 200,
  /** So many stories wait through the weeks for you, and how much each night makes one less urgent. */
  waits: 2,
  cools: 0.04,
  /** And how much each lira paid for a lie makes it more. */
  grudge: 0.003,
  /** Between the weeks a sound car is watched one day in so many, and every day from so many before you open again. Less damage than this in every part is sound. */
  watched: { every: 7, last: 3 },
  whole: 0.25,
  /** A part somebody has fitted and that has no more wear than this doesn't break because the plan says so. */
  fresh: 0.15,
  /** A car that doesn't move isn't left standing longer than this many days. */
  stands: 9,
  /** Whoever has had to stop and wait on so many of the last days doesn't drive any more. */
  steams: { times: 3, days: 7 },
  /** Whoever has been cheated like this comes on the hook when it rains, though it would still roll. Only the very quiet ones drive. */
  hook: { mood: -0.7, drama: 0.2, rain: 0.3 },
  /** From this mood down somebody has slept badly because of you. */
  badly: -0.2,
  /**
   * What people think of you on average: below the first they stop coming and he sends you his oil changes,
   * from the second on they send their friends, and from the third on as many as they ever will. In twenty
   * days nobody gets much further than that, since half the street has never been to your shop.
   */
  street: { sent: 0.36, heard: 0.47, famous: 0.56 },
  /** How likely a day with room for a third has somebody who has heard of you, when you are that well known. */
  heard: 0.65,
  /** And how likely it has somebody who was only driving past. */
  past: 0.22,
  /** On the last evening the street puts its money together for somebody whose word is worth this. */
  envelope: 0.5,
  /** What has to stay in the tin before an old debt is taken out of it: a belt, and tomorrow's bread. */
  misses: 60,
  /**
   * A wedding: minutes to the town hall and the pace and the revs of it, minutes of waiting, and then the minutes at
   * walking pace, in metres a second. `corner`: seconds from one stop to the next, and `stands` how long each takes.
   */
  convoy: { there: { minutes: 6, speed: 8, revs: 0.4 }, waits: 60, minutes: 30, speed: 1.7, revs: 0.4, step: 15, corner: 240, stands: 45 },
  /** Minutes a crate of bolts takes. */
  bolts: 240,
} as const;
