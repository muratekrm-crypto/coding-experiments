// Tube inlets: where sprinkles become money. The Pass has one; the player
// places more. Money arrives as the pouch pours; there is no separate "sell".

import { passProp } from '../content/pass.ts';
import { surfDist } from './geom.ts';
import { pay } from './removal.ts';
import { BTN_POUR, DT, type InputFrame, type Sim } from './state.ts';

const PLACED_INLET_RANGE = 1.7;

/** Index of the inlet the player is standing at, or -1. */
export function inletInReach(sim: Sim): number {
  const s = sim.s;
  const p = s.p;
  let best = -1;
  let bestD = 1e9;
  for (let i = 0; i < s.inlets.length; i++) {
    const inl = s.inlets[i];
    const range = inl.kind === 0 ? passProp('chute').range : PLACED_INLET_RANGE;
    const d = surfDist(p.u, p.v, inl.u, inl.v);
    if (d <= range && d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function endRun(sim: Sim): void {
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
    endRun(sim);
    return;
  }
  const idx = inletInReach(sim);
  if (idx < 0) {
    endRun(sim);
    return;
  }
  if (s.pourInlet !== idx) {
    endRun(sim);
    s.pourInlet = idx;
    sim.ev.push({ t: 'pourStart', inlet: idx });
  }
  let k: number;
  if (sim.d.instantDeposit >= 1) {
    k = s.pouchN;
  } else {
    s.pourAcc += sim.d.pourRate * DT;
    k = Math.floor(s.pourAcc);
    if (k > s.pouchN) k = s.pouchN;
    s.pourAcc -= k;
  }
  if (k > 0) {
    const mc = k === s.pouchN ? s.pouchMc : Math.floor((s.pouchMc * k) / s.pouchN);
    s.pouchN -= k;
    s.pouchMc -= mc;
    s.pourRunN += k;
    s.pourRunMc += mc;
    pay(sim, mc);
  }
  if (s.pouchN === 0) endRun(sim);
}
