// The Fan Remote (docs/SPEC.md, "Tools"): point, and the diner's ceiling fan
// sends a gust that scours a long swath. A cooldown, not a resource.
//
// A gust is called along the aim's heading, on foot or from the Glazier's
// seat: with the remote in hand the use button calls it, from the seat the use
// button calls it too (the hands are on the wheel and have nothing else to
// do), and the gust key calls it whatever is in hand. Its swath starts
// gustStart metres ahead of the player and is gustWidth wide; its front runs
// gustLength metres in gustTravel seconds and takes everything it passes,
// paid at once at the tool value, like a popping-candy chain: a gust's forty
// thousand sprinkles would not fit any pouch, and a fan that stopped at a full
// pouch would be a chore. It is the player's own work (SRC_FAN): it uncovers
// finds and lights the popping candy it passes. Like everything else it stops
// at the border of an uncertified zone and leaves the last sprinkle alone. At
// the frosting's edge it dies away, or, with the fanBounce perk, comes back
// once. The cooldown starts when the gust is called.
//
// The front moves along a line of constant heading on the unrolled frosting
// (the frame the player walks in), a slab of the swath a tick: what the front
// crossed this tick, step metres deep and the gust's width across, judged in
// the local frame at the slab's middle, as the Glazier's deck is.

import { TOOL_FAN, TOOL_RIDE, TOOL_TUNING } from '../content/tools.ts';
import { dcos, dsin, wrapPi, wrapTau } from './dmath.ts';
import { CELL_H, DU, DV, GU_MASK, GU_SHIFT, GV, ROW_V, R_TUBE, V_MAX, ringAt, slotHash, slotU, slotV, tileAt, tileOfCell } from './geom.ts';
import { pay, removeBitsFx } from './removal.ts';
import { BTN_GUST, BTN_USE, DT, SRC_FAN, TICK_HZ, type Gust, type InputFrame, type Sim } from './state.ts';

/** Largest cell half-diagonal on the glaze, metres (as in tools.ts). */
const CELL_HALF_DIAG = 0.21;
/** Each slab reaches this far back over the last one, so that no sprinkle falls between two slabs. */
const OVERLAP = 0.02;

/** Can a gust be called now (the remote owned, no gust on its way, the cooldown over)? */
export function fanReady(sim: Sim): boolean {
  const s = sim.s;
  return sim.d.fanUnlocked >= 1 && s.gust === null && s.fanCd <= 0 && s.lastOne < 0;
}

/**
 * Does this tick's input ask for a gust? The gust key, pressed; or the use
 * button, held, with the remote in hand on foot or from the Glazier's seat
 * (held, it calls the next gust as soon as the cooldown is over).
 */
export function gustAsked(sim: Sim, inp: InputFrame): boolean {
  const p = sim.s.p;
  if ((inp.buttons & BTN_GUST) !== 0 && (p.prevButtons & BTN_GUST) === 0) return true;
  return (inp.buttons & BTN_USE) !== 0 && (p.tool === TOOL_FAN || p.tool === TOOL_RIDE);
}

function blocked(sim: Sim, why: 'cert' | 'edge' | 'cooldown' | 'last'): void {
  if (sim.blockCd <= 0) {
    sim.ev.push({ t: 'blocked', why });
    sim.blockCd = 0.6;
  }
}

/**
 * Call a gust along the player's aim. Refused, with a 'blocked' event, while
 * the fan cools down or when the swath would start off the frosting or on
 * uncertified ground (nothing is spent then). Once the last sprinkle is the
 * only one left everything else has stopped (endgame.ts): a press then says
 * that only the tweezers take it.
 */
export function callGust(sim: Sim, pressed: boolean): boolean {
  const s = sim.s;
  const d = sim.d;
  if (d.fanUnlocked < 1) return false;
  if (s.lastOne >= 0) {
    if (pressed && s.remaining === 1) blocked(sim, 'last');
    return false;
  }
  if (s.gust !== null || s.fanCd > 0) {
    if (pressed) blocked(sim, 'cooldown');
    return false;
  }
  const p = s.p;
  const yaw = p.aimYaw;
  const start = TOOL_TUNING.gustStart;
  const u = wrapTau(p.u + (start * dcos(yaw)) / ringAt(p.v));
  const v = p.v + (start * dsin(yaw)) / R_TUBE;
  if (v <= -V_MAX || v >= V_MAX) {
    if (pressed) blocked(sim, 'edge');
    return false;
  }
  if (s.zoneCert[sim.world.tileZone[tileAt(u, v)]] !== 1) {
    if (pressed) blocked(sim, 'cert');
    return false;
  }
  const g: Gust = {
    u,
    v,
    yaw,
    left: d.gustLength,
    wid: d.gustWidth,
    step: d.gustLength / (TOOL_TUNING.gustTravel * TICK_HZ),
    bounced: 0,
    n: 0,
    mc: 0,
  };
  s.gust = g;
  s.fanCd = d.fanCooldown;
  s.gusts++;
  sim.ev.push({ t: 'gust', u, v, yaw, len: g.left, wid: g.wid });
  return true;
}

/**
 * The fan's part of a tick: the cooldown runs down, a gust asked for is
 * called, and the gust on its way moves on. Called every tick, travelling or
 * not (a gust already called blows on while its caller rides a tube), with
 * `inp` null while the player cannot call one.
 */
export function updateFan(sim: Sim, inp: InputFrame | null): void {
  const s = sim.s;
  if (s.fanCd > 0) {
    s.fanCd -= DT;
    if (s.fanCd < 1e-9) s.fanCd = 0;
  }
  if (inp !== null && sim.d.fanUnlocked >= 1 && gustAsked(sim, inp)) {
    const pressed = ((inp.buttons & BTN_GUST) !== 0 && (s.p.prevButtons & BTN_GUST) === 0) || ((inp.buttons & BTN_USE) !== 0 && (s.p.prevButtons & BTN_USE) === 0);
    if (s.gust === null && s.fanCd <= 0) callGust(sim, pressed);
    else if (pressed) blocked(sim, 'cooldown');
  }
  if (s.gust !== null) moveGust(sim, s.gust);
}

/** The front moves on by a step: the slab it crosses is cleared, then it ends, bounces or goes on. */
function moveGust(sim: Sim, g: Gust): void {
  const s = sim.s;
  const step = Math.min(g.step, g.left);
  const cy = dcos(g.yaw);
  const sy = dsin(g.yaw);
  // the middle of the slab the front crosses this tick
  const mu = wrapTau(g.u + (0.5 * step * cy) / ringAt(g.v));
  const mv = g.v + (0.5 * step * sy) / R_TUBE;
  if (mv <= -V_MAX || mv >= V_MAX) {
    if (!bounce(sim, g)) endGust(sim, 'edge');
    return;
  }
  if (s.zoneCert[sim.world.tileZone[tileAt(mu, mv)]] !== 1) {
    endGust(sim, 'border');
    return;
  }
  blowSlab(sim, g, mu, mv, 0.5 * step);
  g.u = wrapTau(g.u + (step * cy) / ringAt(mv));
  g.v += (step * sy) / R_TUBE;
  g.left -= step;
  if (g.left <= 1e-9) endGust(sim, 'done');
  else if ((g.v <= -V_MAX || g.v >= V_MAX) && !bounce(sim, g)) endGust(sim, 'edge');
}

/** With the fanBounce perk a gust that reaches the frosting's edge comes back once, mirrored across the edge. */
function bounce(sim: Sim, g: Gust): boolean {
  if (sim.d.fanBounce < 1 || g.bounced !== 0) return false;
  g.bounced = 1;
  g.yaw = -g.yaw;
  // back on the frosting, a hair inside the edge
  const lim = V_MAX - 1e-6;
  if (g.v > lim) g.v = lim;
  else if (g.v < -lim) g.v = -lim;
  sim.ev.push({ t: 'gustBounce', u: g.u, v: g.v, yaw: g.yaw });
  return true;
}

function endGust(sim: Sim, why: 'done' | 'edge' | 'border'): void {
  const g = sim.s.gust;
  if (g === null) return;
  sim.s.gust = null;
  sim.ev.push({ t: 'gustEnd', n: g.n, mc: g.mc, why });
}

/**
 * Clear the slab of the swath around (cu, cv): `hd` metres to either side
 * along the gust's heading, half its width across. Uncertified cells are left;
 * everything else in the slab goes, paid at once.
 */
function blowSlab(sim: Sim, g: Gust, cu: number, cv: number, hd: number): void {
  const s = sim.s;
  const w = sim.world;
  const cy = dcos(g.yaw);
  const sy = dsin(g.yaw);
  const ring = ringAt(cv);
  const hw = 0.5 * g.wid;
  const back = hd + OVERLAP;
  const reach = Math.sqrt(back * back + hw * hw) + CELL_HALF_DIAG;
  const ri = Math.ceil(reach / (ring * DU)) + 1;
  const rj = Math.ceil(reach / CELL_H) + 1;
  const ci = Math.floor(cu / DU);
  const cj = Math.floor((cv + V_MAX) / DV);
  const gw = hw + CELL_HALF_DIAG;
  const gd = back + CELL_HALF_DIAG;
  // the gust's tally counts what Clean Sweep finished for it too (credited to it, paid at once)
  const n0 = s.removedBy[SRC_FAN];
  const v0 = s.valueBy[SRC_FAN];
  let mc = 0;
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    const dyc = (ROW_V[j] - cv) * R_TUBE;
    for (let di = -ri; di <= ri; di++) {
      const i = ci + di;
      const cell = (j << GU_SHIFT) | (i & GU_MASK);
      let m = s.rem[cell];
      if (m === 0) continue;
      const dxc = ((i + 0.5) * DU - cu) * ring;
      const ac = dxc * cy + dyc * sy;
      if (ac > gd || ac < -gd) continue;
      const bc = -dxc * sy + dyc * cy;
      if (bc > gw || bc < -gw) continue;
      const zone = w.tileZone[tileOfCell(cell)];
      if (s.zoneCert[zone] !== 1) continue;
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      let bits = 0;
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - cu) * ring;
        const dy = (slotV(cell, slot, h) - cv) * R_TUBE;
        const a = dx * cy + dy * sy;
        if (a < -back || a > hd) continue;
        const b = -dx * sy + dy * cy;
        if (b < -hw || b > hw) continue;
        bits |= bit;
      }
      if (bits === 0) continue;
      const took = removeBitsFx(sim, cell, bits, SRC_FAN);
      if (took > 0) mc += sim.valTool[zone] * took;
    }
  }
  if (mc > 0) {
    s.valueBy[SRC_FAN] += mc;
    pay(sim, mc);
  }
  g.n += s.removedBy[SRC_FAN] - n0;
  g.mc += s.valueBy[SRC_FAN] - v0;
}
