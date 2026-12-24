/**
 * The light of evening, night and morning. The clock of the simulation stands still in all three, as long as the player
 * likes; the sky does not. Everything here is in hours of the day and seconds since something began.
 */

type Key = readonly [seconds: number, hour: number];

function along(keys: readonly Key[], seconds: number): number {
  const after = keys.findIndex(([at]) => at > seconds);
  if (after < 0) return keys.at(-1)?.[1] ?? 0;
  const [from, to] = [keys[Math.max(0, after - 1)] as Key, keys[after] as Key];
  if (from === to) return to[1];
  const t = (seconds - from[0]) / (to[0] - from[0]);
  return from[1] + (to[1] - from[1]) * t * t * (3 - 2 * t);
}

/** The last customer is gone: the sun goes down behind the roofs, the lamps come on, and then it stays a late evening. */
const DUSK: readonly Key[] = [[7, 19.5], [16, 20.05], [45, 20.5], [150, 21]];
/** Seconds after which the till begins to print: the light is orange by then, and the first lamps are on. */
export const QUIET = 7;

/** Whoever shuts early sees the whole afternoon go by before that. If the last one stayed for long, it goes on from there: it never gets lighter again. */
export const duskAt = (closed: number, seconds: number): number => Math.max(closed, along([[0, Math.min(closed, 19.5)], ...DUSK], seconds));
/** How late it is once one has been about for a while; also where an evening goes on that was saved. */
export const lateAt = (closed: number): number => Math.max(closed, 20.5);

/** Dawn stands still until somebody turns the sign; then the hour catches up with the clock. */
/** The sun has just come over the roofs opposite: long shadows on the pavement, and the first light on the wall behind the window. */
const WAKES = 7.25;
const CATCHES_UP = 3;
export function morningAt(seconds: number, clock: number, opened: number | null): number {
  const early = along([[0, WAKES], [100, Math.max(WAKES, clock - 0.2)]], seconds);
  if (opened === null) return early;
  return opened >= CATCHES_UP ? clock : along([[0, early], [CATCHES_UP, clock]], opened);
}

/* ------------------------------------------------------------------ one night, seen from across the street */

export const NIGHT = {
  /** The lamp upstairs goes out. */
  dark: 2,
  /** The first light in the sky. */
  dawns: 4,
  /** Somebody has come down and put the lamps of the shop on again. */
  lit: 5.6,
  /** Over. */
  ends: 6.4,
};

export function nightAt(seconds: number): { hour: number; lamps: number } {
  return {
    // There is no light between 23 and 5, so nobody sees the hours that are left out.
    hour: seconds < NIGHT.dawns ? 22.6 : along([[NIGHT.dawns, 5], [6.4, 6.6]], seconds),
    lamps: seconds < NIGHT.dark ? 1 : 0,
  };
}
