// What the prompt says by the last sprinkle (docs/SPEC.md, "The last sprinkle":
// "the player plucks it with the tweezers"). From the moment the protected
// sprinkle is the only one left until it is plucked, every other tool passes
// over it, so a player near it (within the tweezers' reach of it) or with the
// reticle on it is told how it goes: with the tweezers in hand, pluck it; with
// anything else, the key that takes the tweezers in hand. No DOM: the heads-up
// display shows it, and tests/rules/finale.test.ts checks it against the rules.

import { TOOL_TUNING, TOOL_TWEEZERS } from '../content/tools.ts';
import { lastSprinkleAt } from '../sim/endgame.ts';
import { EYE_HEIGHT, castAim, surfDist } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';

/** Near the last one: within the tweezers' reach of it (where they can take it), metres over the glaze. */
export const LAST_NEAR = TOOL_TUNING.tweezersReach;
/** The reticle is on the last one when its ray meets the glaze this close to it, metres... */
export const LAST_AIM = 0.5;
/** ... no further along the ray than the tools aim, metres. */
const AIM_FAR = TOOL_TUNING.aimMaxDist;

/** 'pluck' with the tweezers in hand; 'switch' with anything else (the prompt names the tweezers' key); or nothing. */
export type LastPrompt = 'pluck' | 'switch' | null;

const _hit = new Float64Array(2);

/** What the prompt says about the last one, for a player aiming along (aimYaw, aimPitch). */
export function lastPrompt(sim: Sim, aimYaw: number, aimPitch: number): LastPrompt {
  const s = sim.s;
  if (s.remaining !== 1 || s.lastOne < 0) return null;
  const p = s.p;
  const at = lastSprinkleAt(sim.world);
  // near it; or the tweezers' own aim is on it (the rules found it under the reticle); or the reticle's ray is
  let on = surfDist(p.u, p.v, at.u, at.v) <= LAST_NEAR || (p.tool === TOOL_TWEEZERS && sim.aim.ok && sim.aim.n > 0);
  if (!on) {
    const t = castAim(p.u, p.v, EYE_HEIGHT + p.hop, aimYaw, aimPitch, AIM_FAR, _hit);
    on = t >= 0 && surfDist(_hit[0], _hit[1], at.u, at.v) <= LAST_AIM;
  }
  if (!on) return null;
  return p.tool === TOOL_TWEEZERS ? 'pluck' : 'switch';
}
