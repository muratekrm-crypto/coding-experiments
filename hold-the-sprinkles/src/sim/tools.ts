// What the player's hands do. One function per verb; all of them remove
// sprinkles through removal.ts.

import { TOPPINGS } from '../content/toppings.ts';
import { TOOL_TUNING, TOOL_TWEEZERS, TOOLS } from '../content/tools.ts';
import { ZONES } from '../content/zones.ts';
import { wrapPi } from './dmath.ts';
import {
  CELL_H,
  DU,
  DV,
  EYE_HEIGHT,
  GU_MASK,
  GU_SHIFT,
  GV,
  R_TUBE,
  V_MAX,
  castAim,
  ringAt,
  slotHash,
  slotRoll,
  slotU,
  slotV,
  surfDist,
  tileOfCell,
  variantOfRoll,
} from './geom.ts';
import { pay, removeBits, removeLastSprinkle } from './removal.ts';
import { BTN_USE, DT, SRC_TWEEZERS, type InputFrame, type Sim } from './state.ts';

const _hit = new Float64Array(2);
const _d2 = new Float64Array(8);

/** Which variant (colour) a given sprinkle is. */
export function variantAt(sim: Sim, cell: number, slot: number): number {
  const zone = sim.world.tileZone[tileOfCell(cell)];
  const n = TOPPINGS[ZONES[zone - 1].topping].variants.length;
  return variantOfRoll(slotRoll(slotHash(cell, slot)), n);
}

/**
 * Find up to k sprinkles within `radius` of the surface point (au, av), nearest
 * first, into sim.aim. Sprinkles in uncertified zones and the protected last
 * sprinkle are skipped. Returns how many candidates were skipped for lack of a
 * certificate (so the caller can say why nothing happened).
 */
export function findPluckTargets(sim: Sim, au: number, av: number, radius: number, k: number): number {
  const s = sim.s;
  const w = sim.world;
  const aim = sim.aim;
  aim.n = 0;
  if (k > aim.cells.length) k = aim.cells.length;
  const ring = ringAt(av);
  const cw = ring * DU;
  const ri = Math.ceil(radius / cw) + 1;
  const rj = Math.ceil(radius / CELL_H) + 1;
  const ci = Math.floor(au / DU);
  const cj = Math.floor((av + V_MAX) / DV);
  const r2 = radius * radius;
  let blocked = 0;
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -ri; di <= ri; di++) {
      const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      let m = s.rem[cell];
      if (m === 0) continue;
      const certified = s.zoneCert[w.tileZone[tileOfCell(cell)]] === 1;
      if (cell === w.lastCell && s.remaining !== 1) m &= ~(1 << w.lastSlot);
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - au) * ring;
        const dy = (slotV(cell, slot, h) - av) * R_TUBE;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        if (!certified) {
          blocked++;
          continue;
        }
        // insertion into the k nearest
        let pos = aim.n < k ? aim.n : k - 1;
        if (aim.n >= k && d2 >= _d2[k - 1]) continue;
        while (pos > 0 && _d2[pos - 1] > d2) {
          _d2[pos] = _d2[pos - 1];
          aim.cells[pos] = aim.cells[pos - 1];
          aim.slots[pos] = aim.slots[pos - 1];
          pos--;
        }
        _d2[pos] = d2;
        aim.cells[pos] = cell;
        aim.slots[pos] = slot;
        if (aim.n < k) aim.n++;
      }
    }
  }
  return blocked;
}

/** Where is the reticle on the surface, and is that within the tool's reach? */
export function updateAim(sim: Sim, inp: InputFrame): void {
  const p = sim.s.p;
  const aim = sim.aim;
  aim.ok = false;
  aim.n = 0;
  if (p.tool !== TOOL_TWEEZERS) return;
  const t = castAim(p.u, p.v, EYE_HEIGHT + p.hop, inp.aimYaw, inp.aimPitch, TOOL_TUNING.aimMaxDist, _hit);
  if (t < 0) return;
  aim.u = _hit[0];
  aim.v = _hit[1];
  aim.reach = surfDist(p.u, p.v, aim.u, aim.v);
  aim.ok = aim.reach <= TOOL_TUNING.tweezersReach;
}

function blockedEvent(sim: Sim, why: 'full' | 'cert' | 'last'): void {
  if (sim.blockCd <= 0) {
    sim.ev.push({ t: 'blocked', why });
    sim.blockCd = 0.6;
  }
}

/** Put freshly removed sprinkles in the pouch (or straight down a tube, later). */
export function collect(sim: Sim, n: number, zone: number, src: number, hand: boolean): void {
  const s = sim.s;
  const mc = (hand ? sim.valHand[zone] : sim.valTool[zone]) * n;
  s.valueBy[src] += mc;
  s.pouchN += n;
  s.pouchMc += mc;
  if (s.pouchN >= sim.d.pouchCap) sim.ev.push({ t: 'pouchFull' });
}

function useTweezers(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  const p = s.p;
  const d = sim.d;
  const aim = sim.aim;
  const held = (inp.buttons & BTN_USE) !== 0;
  const pressed = held && (p.prevButtons & BTN_USE) === 0;
  if (!aim.ok) return;
  const k = Math.max(1, Math.round(d.multiPluck));
  const radius = k > 1 ? d.snapRadius + TOOL_TUNING.multiPluckExtra : d.snapRadius;
  const certBlocked = findPluckTargets(sim, aim.u, aim.v, radius, k);
  if (!held || p.cd > 0) return;

  // The very last sprinkle: by hand, with the tweezers, when it is the only one left.
  if (s.remaining === 1 && s.lastAlive === 1 && aim.n > 0 && aim.cells[0] === sim.world.lastCell && aim.slots[0] === sim.world.lastSlot) {
    const cell = aim.cells[0];
    const slot = aim.slots[0];
    if (removeLastSprinkle(sim, SRC_TWEEZERS)) {
      const h = slotHash(cell, slot);
      const mc = sim.valHand[1];
      s.valueBy[SRC_TWEEZERS] += mc;
      pay(sim, mc);
      sim.ev.push({ t: 'pluck', cell, slot, u: slotU(cell, slot, h), v: slotV(cell, slot, h), zone: 1, variant: 0, index: 0, toPouch: false });
      p.cd = 1 / d.pluckRate;
    }
    return;
  }

  if (aim.n === 0) {
    if (pressed && certBlocked > 0) blockedEvent(sim, 'cert');
    return;
  }
  const room = d.pouchCap - s.pouchN;
  if (room <= 0) {
    blockedEvent(sim, 'full');
    return;
  }
  const take = aim.n < room ? aim.n : room;
  let done = 0;
  for (let i = 0; i < take; i++) {
    const cell = aim.cells[i];
    const slot = aim.slots[i];
    if (removeBits(sim, cell, 1 << slot, SRC_TWEEZERS) === 1) {
      const zone = sim.world.tileZone[tileOfCell(cell)];
      const h = slotHash(cell, slot);
      const variant = variantOfRoll(slotRoll(h), TOPPINGS[ZONES[zone - 1].topping].variants.length);
      sim.ev.push({ t: 'pluck', cell, slot, u: slotU(cell, slot, h), v: slotV(cell, slot, h), zone, variant, index: done, toPouch: true });
      collect(sim, 1, zone, SRC_TWEEZERS, true);
      done++;
    }
  }
  if (done > 0) {
    p.cd = 1 / d.pluckRate;
    aim.n = 0;
  }
}

export function useTool(sim: Sim, inp: InputFrame): void {
  const p = sim.s.p;
  if (p.cd > 0) p.cd -= DT;
  if (sim.blockCd > 0) sim.blockCd -= DT;
  switch (p.tool) {
    case TOOL_TWEEZERS:
      useTweezers(sim, inp);
      break;
    default:
      break;
  }
}

/** Switch tools, if the tool has been unlocked. */
export function selectTool(sim: Sim, tool: number): boolean {
  if (tool < 0 || tool >= TOOLS.length || !Number.isInteger(tool)) return false;
  const unlock = TOOLS[tool].unlock;
  if (unlock !== null && sim.d[unlock] < 1) return false;
  if (sim.s.p.tool !== tool) {
    sim.s.p.tool = tool;
    sim.s.p.cd = 0.15;
    sim.ev.push({ t: 'tool', tool });
  }
  return true;
}
