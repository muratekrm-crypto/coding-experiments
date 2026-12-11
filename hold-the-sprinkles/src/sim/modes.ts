// The kinds of shift (docs/SPEC.md, "After the ending"). This file imports
// nothing, so that any rule can ask which kind of shift it is in.

/** A first shift, always on the house donut. */
export const MODE_FIRST = 0;
/** A Second Helping: a new seed, the perks kept and the catalog reset. */
export const MODE_SECONDS = 1;
/** A Second Helping with the No Crew modifier: no ants, busbots, suction posts or trained flies. */
export const MODE_NO_CREW = 2;
/** Every mode, in order. */
export const MODES: readonly number[] = [MODE_FIRST, MODE_SECONDS, MODE_NO_CREW];

/** The catalog branch the No Crew modifier closes. */
export const CREW_BRANCH = 'crew';

/** Is this row of the catalog offered on a shift of this mode? (Planned rows are offered on none.) */
export function rowOffered(mode: number, row: { branch: string; planned?: boolean }): boolean {
  return !row.planned && !(mode === MODE_NO_CREW && row.branch === CREW_BRANCH);
}
