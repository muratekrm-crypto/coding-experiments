// The Fan Remote (docs/SPEC.md, "Tools"): point, and the diner's ceiling fan
// sends a gust that scours a long swath from there. A cooldown, not a
// resource.
//
// Where it lands: the reticle's point on the glaze, no further than gustReach
// from the player's feet, is where the gust touches down; from there it
// scours a swath gustLength long and gustWidth wide, straight on away from the
// player (along the line from the player's feet through the point; for a
// point at the feet, the way the player faces). Pointed at the glaze just
// ahead, it runs down the way ahead; pointed off to the side of the Glazier,
// it runs out across the glaze beside the lanes being driven. Its front runs
// the swath in gustTravel seconds and takes everything it passes, paid at once
// at the tool value, like a popping-candy chain: a gust's forty thousand
// sprinkles would not fit any pouch, and a fan that stopped at a full pouch
// would be a chore. It is the player's own work (SRC_FAN): it uncovers finds
// and lights the popping candy it passes. Like everything else it stops at the
// border of an uncertified zone and leaves the last sprinkle alone. At the
// frosting's edge it dies away, or, with the fanBounce perk, comes back once.
// A point beyond reach, off the frosting or in an uncertified zone, or no
// point at all, is refused with a reason and costs nothing. The cooldown
// starts when the gust is called.
//
// It is called with the gust key whatever is in hand, and with the use button
// with the remote in hand or from the Glazier's seat (the hands are on the
// wheel and have nothing else to do); held, the use button calls the next gust
// the moment the fan is cool, wherever the reticle then points.
//
// The front moves along a line of constant heading on the unrolled frosting
// (the frame the player walks in), a slab of the swath a tick: what the front
// crossed this tick, step metres deep and the gust's width across, judged in
// the local frame at the slab's middle, as the Glazier's deck is.

import { TOOL_FAN, TOOL_RIDE, TOOL_TUNING } from '../content/tools.ts';
import { datan2, dcos, dsin, wrapPi, wrapTau } from './dmath.ts';
import { CELL_H, DU, DV, EYE_HEIGHT, GU_MASK, GU_SHIFT, GV, ROW_V, R_TUBE, V_MAX, castAim, ringAt, slotHash, slotU, slotV, tileAt, tileOfCell } from './geom.ts';
import { pay, removeBitsFx } from './removal.ts';
import { BTN_GUST, BTN_USE, DT, SRC_FAN, TICK_HZ, type Gust, type InputFrame, type Sim } from './state.ts';

/** Largest cell half-diagonal on the glaze, metres (as in tools.ts). */
const CELL_HALF_DIAG = 0.21;
/** Each slab reaches this far back over the last one, so that no sprinkle falls between two slabs. */
const OVERLAP = 0.02;
/** The reticle's ray is followed this many times the reach, so that a point too far away can be told from none at all. */
const AIM_FAR = 3;
/** A point closer to the feet than this (metres) has no clear way away from the player: the gust runs the way the player faces. */
const AT_FEET = 1;
/** The swath is walked from its point in steps of this many metres to find where the gust will stop (for the footprint). */
const PLAN_STEP = 0.5;

/**
 * What a gust called now would do (planGust): why it would be refused ('' when
 * it would not), the point it touches down at (tu, tv), the way it runs from
 * there, how far it will run (its length, or less where it will die at the
 * frosting's edge or an uncertified zone), and its width.
 */
export interface GustPlan {
  why: '' | 'aim' | 'far' | 'edge' | 'cert';
  tu: number;
  tv: number;
  yaw: number;
  len: number;
  wid: number;
}

export function newGustPlan(): GustPlan {
  return { why: 'aim', tu: 0, tv: 0, yaw: 0, len: 0, wid: 0 };
}

const _plan = newGustPlan();
const _hit = new Float64Array(2);

/** Height over the glaze the fan is aimed from: the seat's on the Glazier, else the eye's. */
export function fanEye(sim: Sim): number {
  const p = sim.s.p;
  return p.tool === TOOL_RIDE ? TOOL_TUNING.seatEye : EYE_HEIGHT + p.hop;
}

/** The way the player faces: the Glazier's heading from its seat, else the way the player looks and walks. */
export function gustHeading(sim: Sim): number {
  const p = sim.s.p;
  return wrapPi(p.tool === TOOL_RIDE ? p.rideYaw : p.yaw);
}

function gustGround(sim: Sim, u: number, v: number): boolean {
  return v > -V_MAX && v < V_MAX && sim.s.zoneCert[sim.world.tileZone[tileAt(u, v)]] === 1;
}

/**
 * Where a gust called along this aim would land, written into `out`; false,
 * with the reason in out.why, when it could not be called there: the ray meets
 * no glaze ('aim'), or planGustAt refuses the point it meets. It changes
 * nothing: the footprint on the glaze reads it too.
 */
export function planGust(sim: Sim, aimYaw: number, aimPitch: number, out: GustPlan): boolean {
  const p = sim.s.p;
  out.wid = sim.d.gustWidth;
  out.len = 0;
  out.why = 'aim';
  if (castAim(p.u, p.v, fanEye(sim), aimYaw, aimPitch, AIM_FAR * TOOL_TUNING.gustReach, _hit) < 0) return false;
  return planGustAt(sim, _hit[0], _hit[1], out);
}

/**
 * The swath of a gust touching down at (tu, tv), written into `out`; false,
 * with the reason in out.why, when the point is beyond gustReach of the
 * player's feet ('far'), off the frosting ('edge') or in an uncertified zone
 * ('cert'). It runs from the point straight on away from the player, to its
 * length or to where it will die first (the frosting's edge or a border).
 */
export function planGustAt(sim: Sim, tu: number, tv: number, out: GustPlan): boolean {
  const p = sim.s.p;
  out.wid = sim.d.gustWidth;
  out.len = 0;
  out.tu = tu;
  out.tv = tv;
  // the way away from the player through the point, on the unrolled frosting
  const dx = wrapPi(tu - p.u) * ringAt(0.5 * (p.v + tv));
  const dy = (tv - p.v) * R_TUBE;
  const dist = Math.sqrt(dx * dx + dy * dy);
  out.yaw = dist < AT_FEET ? gustHeading(sim) : datan2(dy, dx);
  if (dist > TOOL_TUNING.gustReach) {
    out.why = 'far';
    return false;
  }
  if (tv <= -V_MAX || tv >= V_MAX) {
    out.why = 'edge';
    return false;
  }
  if (!gustGround(sim, tu, tv)) {
    out.why = 'cert';
    return false;
  }
  // on from the point, to where the front will die (for the footprint: the gust itself finds out as it goes)
  const L = sim.d.gustLength;
  const cy = dcos(out.yaw);
  const sy = dsin(out.yaw);
  let u = tu;
  let v = tv;
  while (out.len < L) {
    const st = Math.min(PLAN_STEP, L - out.len);
    const nu = wrapTau(u + (st * cy) / ringAt(v));
    const nv = v + (st * sy) / R_TUBE;
    if (!gustGround(sim, nu, nv)) break;
    u = nu;
    v = nv;
    out.len += st;
  }
  out.why = '';
  return true;
}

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

function blocked(sim: Sim, why: 'cert' | 'edge' | 'cooldown' | 'last' | 'far' | 'aim'): void {
  if (sim.blockCd <= 0) {
    sim.ev.push({ t: 'blocked', why });
    sim.blockCd = 0.6;
  }
}

/**
 * Call a gust at the reticle's point (planGust). Refused, with a 'blocked'
 * event, while the fan cools down or when there is nowhere for it to land
 * (nothing is spent then). Once the last sprinkle is the only one left
 * everything else has stopped (endgame.ts): a press then says that only the
 * tweezers take it.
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
  const plan = _plan;
  if (!planGust(sim, p.aimYaw, p.aimPitch, plan)) {
    if (pressed && plan.why !== '') blocked(sim, plan.why);
    return false;
  }
  const g: Gust = {
    u: plan.tu,
    v: plan.tv,
    yaw: plan.yaw,
    // its whole length: it finds the edge or a border on the way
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
  sim.ev.push({ t: 'gust', u: g.u, v: g.v, yaw: g.yaw, len: g.left, wid: g.wid, run: plan.len });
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
