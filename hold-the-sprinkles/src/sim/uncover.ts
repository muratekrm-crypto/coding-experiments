// Finds, part one: uncovering. A find lies under the 3 x 3 cells around its
// cell (worldgen.ts); it is uncovered the moment the last sprinkle over it
// goes, whoever takes it. removal.ts calls this after every removal in a tile
// that a find's cover touches, so nothing can clear a cover unseen. Crew do not
// report what they uncover (the crewReports perk marks it on the map at once).
// This file removes nothing, so removal.ts can call it without an import cycle.

import { FINDS } from '../content/finds.ts';
import { GU_MASK, GU_SHIFT } from './geom.ts';
import { FIND_BURIED, FIND_OUT, MARK_NONE, MARK_REPORTED, isPlayerSource, type Sim } from './state.ts';

/** Half the side of the square of cells over a find (the world generator's cover). */
export const COVER = 1;

/** Is every sprinkle over this find's cell gone? */
export function coverClear(sim: Sim, cell: number): boolean {
  return coverClearIn(sim.s.rem, cell);
}

/** As coverClear, on a mask of remaining sprinkles (a save being loaded). */
export function coverClearIn(rem: Uint16Array, cell: number): boolean {
  const ci = cell & GU_MASK;
  const cj = cell >>> GU_SHIFT;
  for (let dj = -COVER; dj <= COVER; dj++) {
    for (let di = -COVER; di <= COVER; di++) {
      if (rem[((cj + dj) << GU_SHIFT) | ((ci + di) & GU_MASK)] !== 0) return false;
    }
  }
  return true;
}

/** Sprinkles were just removed from `tile` by `src`: uncover any find whose cover is now clear. */
export function checkUncover(sim: Sim, tile: number, src: number): void {
  const mask = sim.world.tileFinds[tile];
  if (mask === 0) return;
  const s = sim.s;
  const placed = sim.world.finds;
  for (let k = 0; k < placed.length; k++) {
    if (((mask >>> k) & 1) === 0 || s.finds[k] !== FIND_BURIED) continue;
    if (!coverClear(sim, placed[k].cell)) continue;
    s.finds[k] = FIND_OUT;
    sim.ev.push({ t: 'findUncovered', find: k, src });
    if (sim.d.crewReports >= 1 && !isPlayerSource(src) && !FINDS[k].hair && s.findMark[k] === MARK_NONE) {
      s.findMark[k] = MARK_REPORTED;
      sim.ev.push({ t: 'findMarked', find: k, why: 'reported' });
    }
  }
}
