// Placing, moving and picking up what the player puts on the donut: tube
// inlets (one per permit), ant colonies (one per colony level), suction posts
// (one per post level; a post is also a tube inlet) and the swarm's flag (one,
// with flag training: the swarm parks on it until it is picked up). Moving is
// free, and so is picking something up: its permit can be used again at once.
// Placement is checked here, so the map, the world and the bots all follow the
// same rules.

import { PLACE_TUNING } from '../content/place.ts';
import { colonyCap, postCap } from './catalog.ts';
import { wrapTau } from './dmath.ts';
import { R_TUBE, V_MAX, surfDist } from './geom.ts';
import { endPour, endUnload } from './inlets.ts';
import type { RefuseReason, Sim } from './state.ts';

export type PlaceKind = 'inlet' | 'colony' | 'post' | 'flag';

/** The inlet kind a placed thing is stored as (colonies and the flag are not inlets). */
const INLET_KIND: Record<PlaceKind, number> = { inlet: 1, colony: -1, post: 2, flag: -1 };

/** Placed things of an inlet kind (the Pass chute is not one of them). */
function countKind(sim: Sim, kind: number): number {
  let n = 0;
  for (const i of sim.s.inlets) if (i.kind === kind) n++;
  return n;
}

/** Placed tube inlets (the Pass chute and suction posts are not counted). */
export function placedInlets(sim: Sim): number {
  return countKind(sim, 1);
}

/** Placed suction posts. */
export function placedPosts(sim: Sim): number {
  return countKind(sim, 2);
}

/** How many more of a kind may be placed. */
export function freeToPlace(sim: Sim, kind: PlaceKind): number {
  if (kind === 'inlet') return Math.round(sim.d.inletPermits) - placedInlets(sim);
  if (kind === 'post') return postCap(sim.d) - placedPosts(sim);
  if (kind === 'flag') return sim.d.fliesUnlocked >= 1 && sim.d.flyFlag >= 1 && sim.s.flag === null ? 1 : 0;
  return colonyCap(sim.d) - sim.s.colonies.length;
}

/**
 * Why (u, v) is not a good spot for a new one (or for moving one there, when
 * `self` names the one being moved, which does not crowd itself), or null when
 * it is. Posts are inlets: they keep the inlets' spacing from every inlet.
 */
export function spotRefusal(sim: Sim, kind: PlaceKind, u: number, v: number, self = -1): RefuseReason | null {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return 'spot';
  if (self < 0 && freeToPlace(sim, kind) <= 0) return 'noPermit';
  if (Math.abs(v) > V_MAX - PLACE_TUNING.edgeClear / R_TUBE) return 'edge';
  if (surfDist(u, v, 0, 0) < PLACE_TUNING.padClear) return 'pad';
  const s = sim.s;
  if (kind === 'flag') return null; // the only one of its kind
  if (kind === 'colony') {
    for (let k = 0; k < s.colonies.length; k++) {
      if (k !== self && surfDist(u, v, s.colonies[k].u, s.colonies[k].v) < PLACE_TUNING.colonySpacing) return 'crowded';
    }
  } else {
    for (let k = 0; k < s.inlets.length; k++) {
      if (k !== self && surfDist(u, v, s.inlets[k].u, s.inlets[k].v) < PLACE_TUNING.inletSpacing) return 'crowded';
    }
  }
  return null;
}

/** True for the kinds there are: a command read from a log or a file may say anything. */
function placeable(kind: unknown): kind is PlaceKind {
  return kind === 'inlet' || kind === 'colony' || kind === 'post' || kind === 'flag';
}

export function place(sim: Sim, kind: PlaceKind, u: number, v: number): boolean {
  if (!placeable(kind)) {
    sim.ev.push({ t: 'refused', why: 'unknown' });
    return false;
  }
  const why = spotRefusal(sim, kind, u, v);
  if (why) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  const s = sim.s;
  const uu = wrapTau(u);
  if (kind === 'flag') {
    // the swarm parks on it: what it carried while following is let go
    s.flag = { u: uu, v, acc: 0 };
    s.swarmAcc = 0;
    sim.flagTarget = -1;
    sim.ev.push({ t: 'place', kind, index: 0 });
  } else if (kind === 'colony') {
    s.colonies.push({ u: uu, v, acc: 0 });
    sim.ev.push({ t: 'place', kind, index: s.colonies.length - 1 });
  } else {
    s.inlets.push({ u: uu, v, kind: INLET_KIND[kind], acc: 0 });
    sim.ev.push({ t: 'place', kind, index: s.inlets.length - 1 });
  }
  return true;
}

/** True when `index` names a placed thing of this kind. */
function isKind(sim: Sim, kind: PlaceKind, index: number): boolean {
  if (!placeable(kind) || !Number.isInteger(index)) return false;
  if (kind === 'flag') return index === 0 && sim.s.flag !== null;
  if (kind === 'colony') return sim.s.colonies[index] !== undefined;
  const inl = sim.s.inlets[index];
  return inl !== undefined && inl.kind === INLET_KIND[kind];
}

/**
 * Pick up a placed inlet, colony, post or the flag, for free; its permit can be used again at once. It leaves
 * its list, and each one after it moves down a place: the event names the place it had, so that what the
 * presentation keeps by place can follow.
 */
export function pickup(sim: Sim, kind: PlaceKind, index: number): boolean {
  const s = sim.s;
  if (!isKind(sim, kind, index)) {
    sim.ev.push({ t: 'refused', why: 'unknown' });
    return false;
  }
  if (kind === 'flag') {
    // the swarm comes back to the player
    s.flag = null;
    sim.flagReach = undefined;
    sim.flagTarget = -1;
  } else if (kind === 'colony') {
    s.colonies.splice(index, 1);
    sim.colonyReach.splice(index, 1);
    // what each colony is working moves down with it, and the last place is empty now
    sim.colonyTarget.copyWithin(index, index + 1);
    sim.colonyTarget[s.colonies.length] = -1;
  } else {
    if (s.pourInlet === index) endPour(sim);
    if (s.unloadInlet === index) endUnload(sim);
    s.inlets.splice(index, 1);
    sim.postReach.splice(index, 1);
    if (s.pourInlet > index) s.pourInlet--;
    if (s.unloadInlet > index) s.unloadInlet--;
    // the hookup is worked out again next tick; until then it must not point at the wrong inlet
    if (sim.hooked === index) sim.hooked = -1;
    else if (sim.hooked > index) sim.hooked--;
    sim.inletTarget.copyWithin(index, index + 1);
    sim.inletTarget[s.inlets.length] = -1;
  }
  sim.ev.push({ t: 'pickup', kind, index });
  return true;
}

/**
 * Move a placed inlet, colony or post to (u, v) in one go (from the map, say):
 * the same rules as placing, without needing a free permit, and every index
 * stays as it was. A pour or an unload into a moved inlet ends.
 */
export function move(sim: Sim, kind: PlaceKind, index: number, u: number, v: number): boolean {
  const s = sim.s;
  if (!isKind(sim, kind, index)) {
    sim.ev.push({ t: 'refused', why: 'unknown' });
    return false;
  }
  const why = spotRefusal(sim, kind, u, v, index);
  if (why) {
    sim.ev.push({ t: 'refused', why });
    return false;
  }
  const uu = wrapTau(u);
  if (kind === 'flag') {
    const f = s.flag!;
    f.u = uu;
    f.v = v;
    f.acc = 0;
    sim.flagTarget = -1;
  } else if (kind === 'colony') {
    const c = s.colonies[index];
    c.u = uu;
    c.v = v;
    c.acc = 0;
    // the tile it was working is back where it was: nothing until the ants find one from here
    sim.colonyTarget[index] = -1;
  } else {
    if (s.pourInlet === index) endPour(sim);
    if (s.unloadInlet === index) endUnload(sim);
    const inl = s.inlets[index];
    inl.u = uu;
    inl.v = v;
    inl.acc = 0;
    sim.inletTarget[index] = -1;
  }
  sim.ev.push({ t: 'move', kind, index });
  return true;
}
