// Placing and picking up what the player puts on the donut: tube inlets (one
// per permit) and ant colonies (one per colony level). Moving is free: picking
// something up gives its permit back in full. Placement is checked here, so the
// map, the world and the bots all follow the same rules.

import { PLACE_TUNING } from '../content/place.ts';
import { colonyCap } from './catalog.ts';
import { wrapTau } from './dmath.ts';
import { R_TUBE, V_MAX, surfDist } from './geom.ts';
import { endPour, endUnload } from './inlets.ts';
import type { RefuseReason, Sim } from './state.ts';

export type PlaceKind = 'inlet' | 'colony';

/** Placed tube inlets (the Pass chute is not one of them). */
export function placedInlets(sim: Sim): number {
  let n = 0;
  for (const i of sim.s.inlets) if (i.kind === 1) n++;
  return n;
}

/** How many more of a kind may be placed. */
export function freeToPlace(sim: Sim, kind: PlaceKind): number {
  if (kind === 'inlet') return Math.round(sim.d.inletPermits) - placedInlets(sim);
  return colonyCap(sim.d) - sim.s.colonies.length;
}

/** Why (u, v) is not a good spot for a new one, or null when it is. */
export function spotRefusal(sim: Sim, kind: PlaceKind, u: number, v: number): RefuseReason | null {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return 'spot';
  if (freeToPlace(sim, kind) <= 0) return 'noPermit';
  if (Math.abs(v) > V_MAX - PLACE_TUNING.edgeClear / R_TUBE) return 'edge';
  if (surfDist(u, v, 0, 0) < PLACE_TUNING.padClear) return 'pad';
  const s = sim.s;
  if (kind === 'inlet') {
    for (const i of s.inlets) if (surfDist(u, v, i.u, i.v) < PLACE_TUNING.inletSpacing) return 'crowded';
  } else {
    for (const c of s.colonies) if (surfDist(u, v, c.u, c.v) < PLACE_TUNING.colonySpacing) return 'crowded';
  }
  return null;
}

export function place(sim: Sim, kind: PlaceKind, u: number, v: number): boolean {
  const why = spotRefusal(sim, kind, u, v);
  if (why) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  const s = sim.s;
  const uu = wrapTau(u);
  if (kind === 'inlet') {
    s.inlets.push({ u: uu, v, kind: 1, load: 0 });
    sim.ev.push({ t: 'place', kind, index: s.inlets.length - 1 });
  } else {
    s.colonies.push({ u: uu, v, acc: 0 });
    sim.ev.push({ t: 'place', kind, index: s.colonies.length - 1 });
  }
  return true;
}

/** Pick up a placed inlet or colony, for free; its permit can be used again at once. */
export function pickup(sim: Sim, kind: PlaceKind, index: number): boolean {
  const s = sim.s;
  if (kind === 'inlet') {
    const inl = s.inlets[index];
    if (!inl || inl.kind !== 1) {
      sim.ev.push({ t: 'refused', why: 'unknown' });
      return false;
    }
    if (s.pourInlet === index) endPour(sim);
    if (s.unloadInlet === index) endUnload(sim);
    s.inlets.splice(index, 1);
    if (s.pourInlet > index) s.pourInlet--;
    if (s.unloadInlet > index) s.unloadInlet--;
    // the hookup is worked out again next tick; until then it must not point at the wrong inlet
    if (sim.hooked === index) sim.hooked = -1;
    else if (sim.hooked > index) sim.hooked--;
  } else {
    if (!s.colonies[index]) {
      sim.ev.push({ t: 'refused', why: 'unknown' });
      return false;
    }
    s.colonies.splice(index, 1);
    sim.colonyTiles.splice(index, 1);
    sim.colonyKey.splice(index, 1);
  }
  sim.ev.push({ t: 'pickup', kind });
  return true;
}
