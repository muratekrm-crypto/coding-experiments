// Getting around: a tube ride from the inlet the player stands at to any
// other (with the tube pass), and the zipline across the hole. A trip takes a
// fixed time, during which the player does nothing and the crew work on; the
// Glazier, if the player is driving it, comes along. Where the trip ends is
// fixed when it starts, so moving or picking up an inlet on the way changes
// nothing.

import { SPAWN } from '../content/pass.ts';
import { TRAVEL } from '../content/travel.ts';
import { DEG, wrapPi, wrapTau } from './dmath.ts';
import { R_MAJOR, R_TUBE, surfDist } from './geom.ts';
import { endPour, endUnload, inletRange } from './inlets.ts';
import { pushOutOfProps } from './player.ts';
import type { RefuseReason, Sim } from './state.ts';

/** True while the player is in a tube or on the zipline. */
export function travelling(sim: Sim): boolean {
  return sim.s.p.travelT > 0;
}

/** The inlet the player can board a tube at (the nearest in boarding range), or -1. */
export function boardingInlet(sim: Sim): number {
  const s = sim.s;
  const p = s.p;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < s.inlets.length; i++) {
    const inl = s.inlets[i];
    const d = surfDist(p.u, p.v, inl.u, inl.v);
    if (d <= Math.max(TRAVEL.boardRange, inletRange(inl.kind)) && d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

const ANCHORS: readonly Readonly<{ u: number; v: number }>[] = TRAVEL.zipAnchors.map((a) => ({ u: wrapTau(a.uDeg * DEG), v: a.vDeg * DEG }));

/** The zipline's anchors on the glaze, u and v in radians. */
export function zipAnchor(k: number): Readonly<{ u: number; v: number }> {
  return ANCHORS[k];
}

/** The zipline anchor the player stands at (0 or 1), or -1. */
export function zipAnchorInReach(sim: Sim): number {
  const p = sim.s.p;
  for (let k = 0; k < TRAVEL.zipAnchors.length; k++) {
    const a = zipAnchor(k);
    if (surfDist(p.u, p.v, a.u, a.v) <= TRAVEL.zipRange) return k;
  }
  return -1;
}

/**
 * Where a tube ride to inlet `to` ends: beside it, a step toward the crest, out
 * of the way of the furniture; at the Pass, where a shift starts.
 */
function arrival(sim: Sim, to: number): { u: number; v: number } {
  const inl = sim.s.inlets[to];
  if (inl.kind === 0) return { u: wrapTau(SPAWN.x / R_MAJOR), v: SPAWN.y / R_TUBE };
  const dv = TRAVEL.arriveOffset / R_TUBE;
  let u = inl.u;
  let v = inl.v > 0 ? inl.v - dv : inl.v + dv;
  const px = wrapPi(u) * R_MAJOR;
  const py = v * R_TUBE;
  if (px * px + py * py < 49) {
    const [x, y] = pushOutOfProps(px, py);
    u = wrapTau(x / R_MAJOR);
    v = y / R_TUBE;
  }
  return { u, v };
}

function refuse(sim: Sim, why: RefuseReason): false {
  sim.ev.push({ t: 'refused', why });
  return false;
}

export function depart(sim: Sim, kind: 'tube' | 'zip', ticks: number, to: { u: number; v: number }): void {
  const p = sim.s.p;
  endPour(sim);
  endUnload(sim);
  sim.ev.push({ t: 'travelStart', kind, fromU: p.u, fromV: p.v, toU: to.u, toV: to.v, ticks });
  p.travelT = ticks;
  p.travelU = to.u;
  p.travelV = to.v;
  p.travelKind = kind === 'tube' ? 0 : 1;
  p.ve = 0;
  p.vs = 0;
  p.rideV = 0;
  p.hop = 0;
  p.hopVel = 0;
}

/** Ride the tubes from the inlet the player stands at to inlet `to`. */
export function rideTube(sim: Sim, to: number): boolean {
  if (sim.d.tubePass < 1) return refuse(sim, 'locked');
  if (travelling(sim)) return refuse(sim, 'travelling');
  const from = boardingInlet(sim);
  if (from < 0) return refuse(sim, 'notAtInlet');
  if (!Number.isInteger(to) || to < 0 || to >= sim.s.inlets.length || to === from) return refuse(sim, 'unknown');
  depart(sim, 'tube', TRAVEL.tubeTicks, arrival(sim, to));
  return true;
}

/** Take the zipline from the anchor the player stands at to the other one. */
export function rideZip(sim: Sim): boolean {
  if (sim.d.zipline < 1) return refuse(sim, 'locked');
  if (travelling(sim)) return refuse(sim, 'travelling');
  const k = zipAnchorInReach(sim);
  if (k < 0) return refuse(sim, 'notAtZip');
  depart(sim, 'zip', TRAVEL.zipTicks, zipAnchor(1 - k));
  return true;
}

/** One tick of a trip; at its end the player steps out where it was going. */
export function updateTravel(sim: Sim): void {
  const p = sim.s.p;
  if (p.travelT <= 0) return;
  p.travelT--;
  if (p.travelT === 0) {
    p.u = p.travelU;
    p.v = p.travelV;
    p.stepE = 0;
    p.stepS = 0;
    sim.ev.push({ t: 'travelEnd', kind: p.travelKind === 0 ? 'tube' : 'zip' });
  }
}
