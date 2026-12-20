// What the reticle says it is on (docs/SPEC.md, "Eyes": "Colour is never the only carrier of meaning. ...
// colour orders also name the colour, and the reticle names the variant it is on"; M6-13). With the
// tweezers in hand and a piece in their catch, a short label under the reticle names the piece the next
// pluck takes first: "Red jimmy", "Crushed pistachio", "Popping candy". It is always on, not part of the
// colour-blind option: the brief lists it with the colour orders, which name their colour for everyone, and
// a player who has not found the option (or does not know they need it) is helped too. It keeps out of the
// way while the player plucks: after a pluck it waits NAME_QUIET seconds of no plucking before it comes back,
// so a fast run of plucks is not shadowed by a label changing under it. Read-only: nothing here changes the
// game.

import { ZONES } from '../content/zones.ts';
import { pieceNameKey, type StrKey } from '../i18n/index.ts';
import { tileOfCell } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { variantAt } from '../sim/tools.ts';
import { candySlot, isCandyCell } from '../sim/worldgen.ts';

/** Seconds without a pluck before the name comes back under the reticle. */
export const NAME_QUIET = 0.5;

/** The name of the piece the tweezers would pluck first, or null when they have none in their catch. */
export function reticleNameKey(sim: Sim): StrKey | null {
  const aim = sim.aim;
  if (!aim.ok || aim.n === 0) return null;
  const cell = aim.cells[0];
  const slot = aim.slots[0];
  if (isCandyCell(sim.world, cell) && candySlot(sim.world, cell) === slot) return 'piece.candy';
  const zone = sim.world.tileZone[tileOfCell(cell)];
  return pieceNameKey(ZONES[zone - 1].topping, variantAt(sim, cell, slot));
}
