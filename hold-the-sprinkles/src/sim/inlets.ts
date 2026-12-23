// Tube inlets: where sprinkles become money. The Pass has one; the player
// places more. Money arrives as the pouch pours; there is no separate "sell".
// An inlet's intake is never a cap on a pour: it multiplies the funnel's rate
// (D107), so it is only an early friction, cheap to raise, and every level of
// either is felt. While a pour takes a while the heads-up display says that the
// intake is taking all it can (src/ui/pourdata.ts).

import { passProp } from '../content/pass.ts';
import { PLACE_TUNING } from '../content/place.ts';
import { TOOL_RIDE, TOOL_TUNING } from '../content/tools.ts';
import { surfDist } from './geom.ts';
import { pay } from './removal.ts';
import { BTN_POUR, DT, type InputFrame, type Sim } from './state.ts';

/** How close the player must stand to pour into an inlet of this kind (before any perk). */
export function inletRange(kind: number): number {
  return kind === 0 ? passProp('chute').range : PLACE_TUNING.inletRange;
}

/** How close the player must stand to pour into an inlet of this kind now (the wide-chute perk doubles it). */
export function pourRange(sim: Sim, kind: number): number {
  return inletRange(kind) * sim.d.inletReach;
}

/** How far the hookup reaches now (0 before it is bought). */
export function hookupReach(sim: Sim): number {
  return sim.d.hookupUnlocked >= 1 ? sim.d.hookupRange * sim.d.inletReach : 0;
}

/** Index of the inlet the player is standing at, or -1. */
export function inletInReach(sim: Sim): number {
  const s = sim.s;
  const p = s.p;
  let best = -1;
  let bestD = 1e9;
  for (let i = 0; i < s.inlets.length; i++) {
    const inl = s.inlets[i];
    const d = surfDist(p.u, p.v, inl.u, inl.v);
    if (d <= pourRange(sim, inl.kind) && d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Hookup: the nearest inlet within hookup range of the player, or -1 (also -1
 * before the hookup is bought). Whatever the player's tools collect goes
 * straight down it, paid at once, and the pouch drains into it as at an inlet.
 */
export function hookupInlet(sim: Sim): number {
  if (sim.d.hookupUnlocked < 1) return -1;
  const s = sim.s;
  const p = s.p;
  let best = -1;
  let bestD = hookupReach(sim);
  for (let i = 0; i < s.inlets.length; i++) {
    const inl = s.inlets[i];
    const d = surfDist(p.u, p.v, inl.u, inl.v);
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Sprinkles a second the player can pour right now (Infinity with instant deposit). */
export function pourSpeed(sim: Sim): number {
  const d = sim.d;
  if (d.instantDeposit >= 1) return Infinity;
  return d.pourRate * d.inletIntake;
}

export function endPour(sim: Sim): void {
  const s = sim.s;
  if (s.pourInlet >= 0) {
    sim.ev.push({ t: 'pourEnd', inlet: s.pourInlet, n: s.pourRunN, mc: s.pourRunMc });
    s.pourInlet = -1;
    s.pourRunN = 0;
    s.pourRunMc = 0;
    s.pourAcc = 0;
  }
}

export function updatePour(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  if (s.pouchN <= 0 || (inp.buttons & BTN_POUR) === 0) {
    endPour(sim);
    return;
  }
  const near = inletInReach(sim);
  const idx = near >= 0 ? near : sim.hooked;
  if (idx < 0) {
    endPour(sim);
    return;
  }
  if (s.pourInlet !== idx) {
    endPour(sim);
    s.pourInlet = idx;
    sim.ev.push({ t: 'pourStart', inlet: idx });
  }
  const speed = pourSpeed(sim);
  let k: number;
  if (speed === Infinity) {
    k = s.pouchN;
  } else {
    s.pourAcc += speed * DT;
    k = Math.floor(s.pourAcc);
    if (k > s.pouchN) k = s.pouchN;
    s.pourAcc -= k;
  }
  if (k > 0) {
    const mc = k === s.pouchN ? s.pouchMc : Math.floor((s.pouchMc * k) / s.pouchN);
    s.pouchN -= k;
    s.pouchMc -= mc;
    s.poured += k;
    s.pourRunN += k;
    s.pourRunMc += mc;
    pay(sim, mc);
  }
  if (s.pouchN === 0) endPour(sim);
}

/**
 * Where the Glazier unloads: the inlet it is hooked up to, else the nearest one
 * within its unloading range of the seat, or -1.
 */
export function unloadTarget(sim: Sim): number {
  if (sim.hooked >= 0) return sim.hooked;
  const s = sim.s;
  const p = s.p;
  let best = -1;
  let bestD: number = TOOL_TUNING.rideUnloadRange;
  for (let i = 0; i < s.inlets.length; i++) {
    const inl = s.inlets[i];
    const d = surfDist(p.u, p.v, inl.u, inl.v);
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function endUnload(sim: Sim): void {
  const s = sim.s;
  if (s.unloadInlet >= 0) {
    sim.ev.push({ t: 'unloadEnd', inlet: s.unloadInlet, n: s.unloadRunN, mc: s.unloadRunMc });
    s.unloadInlet = -1;
    s.unloadRunN = 0;
    s.unloadRunMc = 0;
    s.unloadAcc = 0;
  }
}

/**
 * The Glazier unloads itself while it is driven near an inlet (or hooked up to
 * one), at its own rate, paid as it goes. Nobody has to press anything.
 */
export function updateHopper(sim: Sim): void {
  const s = sim.s;
  if (s.p.tool !== TOOL_RIDE || s.hopperN <= 0) {
    endUnload(sim);
    return;
  }
  const idx = unloadTarget(sim);
  if (idx < 0) {
    endUnload(sim);
    return;
  }
  if (s.unloadInlet !== idx) {
    endUnload(sim);
    s.unloadInlet = idx;
    sim.ev.push({ t: 'unloadStart', inlet: idx });
  }
  let k: number;
  if (sim.d.rideOnPour >= 1) {
    // the perk: the whole hopper at once, without slowing down
    k = s.hopperN;
    s.unloadAcc = 0;
  } else {
    s.unloadAcc += TOOL_TUNING.rideUnloadRate * DT;
    k = Math.floor(s.unloadAcc);
    if (k > s.hopperN) k = s.hopperN;
    s.unloadAcc -= k;
  }
  if (k > 0) {
    const mc = k === s.hopperN ? s.hopperMc : Math.floor((s.hopperMc * k) / s.hopperN);
    s.hopperN -= k;
    s.hopperMc -= mc;
    s.poured += k;
    s.unloadRunN += k;
    s.unloadRunMc += mc;
    pay(sim, mc);
  }
  if (s.hopperN === 0) endUnload(sim);
}
