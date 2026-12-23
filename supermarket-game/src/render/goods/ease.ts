/** How things begin and end to move. All of them go from 0 to 1 and stay there. */

export const held = (t: number) => Math.min(1, Math.max(0, t));

/** Sets off at once and comes to rest softly. */
export function arrive(t: number): number {
  const rest = 1 - held(t);
  return 1 - rest * rest;
}

/** Begins and ends softly. */
export function glide(t: number): number {
  const at = held(t);
  return at * at * (3 - 2 * at);
}

/** A bump that begins and ends at 0 and is highest early on: how far something gives way. */
export function give(t: number): number {
  const at = held(t);
  return Math.sin(Math.PI * Math.sqrt(at)) * (1 - at);
}
