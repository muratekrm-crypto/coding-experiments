// What the player's hands do. One function per verb; all of them remove
// sprinkles through removal.ts.
//
// Cooldowns carry over: an action every 1/rate seconds keeps its exact average
// rate even when the rate does not divide into whole ticks, and nothing is
// banked while the button is up.

import { PERK_TUNING } from '../content/perks.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_TWEEZERS, TOOL_VAC, TOOLS } from '../content/tools.ts';
import { ZONES } from '../content/zones.ts';
import { DEG, HALF_PI, PI, dcos, dsin, wrapPi } from './dmath.ts';
import {
  CELL_H,
  DU,
  DV,
  EYE_HEIGHT,
  GU_MASK,
  GU_SHIFT,
  GV,
  ROW_V,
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
import { endUnload } from './inlets.ts';
import { swarmFollow } from './swarm.ts';
import { pay, removeBitsFx, removeBits, removeLastSprinkle } from './removal.ts';
import { BTN_USE, DT, SRC_BRUSH, SRC_RIDE, SRC_SCRAPER, SRC_TWEEZERS, SRC_VAC, type InputFrame, type Sim } from './state.ts';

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

/** How far the current tool reaches, or 0 for tools that do not aim at the ground. */
export function toolReach(tool: number): number {
  if (tool === TOOL_TWEEZERS) return TOOL_TUNING.tweezersReach;
  if (tool === TOOL_BRUSH) return TOOL_TUNING.brushReach;
  return 0;
}

/** Where is the reticle on the surface, and is that within the tool's reach? */
export function updateAim(sim: Sim, inp: InputFrame): void {
  const p = sim.s.p;
  const aim = sim.aim;
  aim.ok = false;
  aim.n = 0;
  const reach = toolReach(p.tool);
  if (reach <= 0) return;
  const t = castAim(p.u, p.v, EYE_HEIGHT + p.hop, inp.aimYaw, inp.aimPitch, TOOL_TUNING.aimMaxDist, _hit);
  if (t < 0) return;
  aim.u = _hit[0];
  aim.v = _hit[1];
  aim.reach = surfDist(p.u, p.v, aim.u, aim.v);
  aim.ok = aim.reach <= reach;
}

function blockedEvent(sim: Sim, why: 'full' | 'cert' | 'last' | 'hopper'): void {
  if (sim.blockCd <= 0) {
    sim.ev.push({ t: 'blocked', why });
    sim.blockCd = 0.6;
  }
}

// --- the last sprinkle under another tool -------------------------------------
//
// From the moment the protected sprinkle is the only one left until it is
// plucked, only the tweezers take it (docs/SPEC.md, "The last sprinkle"): the
// brush, the scraper, the vac and the Glazier pass over it. One of them used on
// it says why ('blocked', 'last'), once per use: a hand tool's use ends when the
// button comes up (useTool), the Glazier's when its deck leaves it (useRide),
// and any use ends with a change of tool. Each test below measures the last
// sprinkle as its tool's gathering measures every other sprinkle; they run only
// while it is the only one left.

const _last = new Float64Array(2);

/** Is the protected sprinkle the only one left? If so, where it lies is written into _last. */
function onlyLastLeft(sim: Sim): boolean {
  const s = sim.s;
  if (s.remaining !== 1 || s.lastAlive !== 1) return false;
  const w = sim.world;
  const h = slotHash(w.lastCell, w.lastSlot);
  _last[0] = slotU(w.lastCell, w.lastSlot, h);
  _last[1] = slotV(w.lastCell, w.lastSlot, h);
  return true;
}

/** Another tool was used on the last sprinkle: say that only the tweezers take it, once per use. */
function lastBlocked(sim: Sim): void {
  if (sim.lastSaid || sim.blockCd > 0) return;
  blockedEvent(sim, 'last');
  sim.lastSaid = true;
}

/** Does the brush's disc of `radius` round (au, av) cover the last sprinkle (as gatherDisc measures)? */
function lastInDisc(au: number, av: number, radius: number): boolean {
  const ring = ringAt(av);
  const dx = wrapPi(_last[0] - au) * ring;
  const dy = (_last[1] - av) * R_TUBE;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Does the rectangle centred on (cu, cv), `along` metres either way of the heading (cy, sy) and
 * `across` metres either side of it, cover the last sprinkle? As the scraper's blade and the Glazier's
 * deck measure, with the ring radius they use (`ring`).
 */
function lastInRect(cu: number, cv: number, ring: number, cy: number, sy: number, along: number, across: number): boolean {
  const dx = wrapPi(_last[0] - cu) * ring;
  const dy = (_last[1] - cv) * R_TUBE;
  const a = dx * cy + dy * sy;
  const b = -dx * sy + dy * cy;
  return a >= -along && a <= along && b >= -across && b <= across;
}

/** Room for what the tools collect: the pouch's, or no limit while hooked up to an inlet. */
export function pouchRoom(sim: Sim): number {
  return sim.hooked >= 0 ? HOOKED_ROOM : sim.d.pouchCap - sim.s.pouchN;
}
const HOOKED_ROOM = 1 << 20;

/** Room in the Glazier's hopper, or no limit while hooked up to an inlet. */
export function hopperRoom(sim: Sim): number {
  return sim.hooked >= 0 ? HOOKED_ROOM : sim.d.hopperCap - sim.s.hopperN;
}

/**
 * Put freshly removed sprinkles in the pouch (the Glazier's in its hopper, and
 * the swarm's in the hopper while it follows the Glazier), or straight down
 * the tube while hooked up (paid at once).
 */
export function collect(sim: Sim, n: number, zone: number, src: number, hand: boolean, hopper = src === SRC_RIDE): void {
  const s = sim.s;
  const mc = (hand ? sim.valHand[zone] : sim.valTool[zone]) * n;
  s.valueBy[src] += mc;
  if (sim.hooked >= 0) {
    // straight down the tube: poured as it is collected
    s.poured += n;
    pay(sim, mc);
    return;
  }
  if (hopper) {
    const was = s.hopperN >= sim.d.hopperCap;
    s.hopperN += n;
    s.hopperMc += mc;
    if (!was && s.hopperN >= sim.d.hopperCap) sim.ev.push({ t: 'hopperFull' });
    return;
  }
  const wasFull = s.pouchN >= sim.d.pouchCap;
  s.pouchN += n;
  s.pouchMc += mc;
  if (!wasFull && s.pouchN >= sim.d.pouchCap) sim.ev.push({ t: 'pouchFull' });
}

/** Multi-pluck looks for more sprinkles within this radius of the reticle. */
export function pluckCatchment(sim: Sim): number {
  const k = Math.max(1, Math.round(sim.d.multiPluck));
  return k > 1 ? sim.d.snapRadius + TOOL_TUNING.multiPluckExtra : sim.d.snapRadius;
}

function useTweezers(sim: Sim, held: boolean, pressed: boolean): number {
  const s = sim.s;
  const p = s.p;
  const d = sim.d;
  const aim = sim.aim;
  if (!aim.ok) return 0;
  const k = Math.max(1, Math.round(d.multiPluck));
  const certBlocked = findPluckTargets(sim, aim.u, aim.v, pluckCatchment(sim), k);
  if (!held || p.cd > 0) return 0;

  // The very last sprinkle: by hand, with the tweezers, when it is the only one left.
  if (s.remaining === 1 && s.lastAlive === 1 && aim.n > 0 && aim.cells[0] === sim.world.lastCell && aim.slots[0] === sim.world.lastSlot) {
    const cell = aim.cells[0];
    const slot = aim.slots[0];
    if (removeLastSprinkle(sim, SRC_TWEEZERS)) {
      const h = slotHash(cell, slot);
      const mc = sim.valHand[1];
      s.plucked++;
      s.valueBy[SRC_TWEEZERS] += mc;
      pay(sim, mc);
      sim.ev.push({ t: 'pluck', cell, slot, u: slotU(cell, slot, h), v: slotV(cell, slot, h), zone: 1, variant: 0, index: 0, toPouch: false });
      sim.ev.push({ t: 'cleared' });
      p.cd += 1 / d.pluckRate;
    }
    return 0;
  }

  if (aim.n === 0) {
    if (pressed && certBlocked > 0) blockedEvent(sim, 'cert');
    return 0;
  }
  const room = pouchRoom(sim);
  if (room <= 0) {
    blockedEvent(sim, 'full');
    return 0;
  }
  const take = aim.n < room ? aim.n : room;
  let done = 0;
  let chained = 0;
  const chainCap = d.colourChain >= 1 ? PERK_TUNING.colourChain.cap : 0;
  // A Clean Sweep set off by one pluck can take the other targets with it: check each bit first.
  for (let i = 0; i < take; i++) {
    const cell = aim.cells[i];
    const slot = aim.slots[i];
    if ((s.rem[cell] & (1 << slot)) === 0) continue;
    if (chained > 0 && pouchRoom(sim) <= 0) break; // a chain filled the pouch
    if (removeBits(sim, cell, 1 << slot, SRC_TWEEZERS) !== 1) continue;
    const zone = sim.world.tileZone[tileOfCell(cell)];
    const h = slotHash(cell, slot);
    const variant = variantOfRoll(slotRoll(h), TOPPINGS[ZONES[zone - 1].topping].variants.length);
    collect(sim, 1, zone, SRC_TWEEZERS, true);
    sim.ev.push({ t: 'pluck', cell, slot, u: slotU(cell, slot, h), v: slotV(cell, slot, h), zone, variant, index: done, toPouch: sim.hooked < 0 });
    done++;
    if (chained < chainCap) {
      const left = Math.min(chainCap - chained, pouchRoom(sim));
      const n = colourChain(sim, cell, slot, zone, variant, left, done);
      chained += n;
      done += n;
    }
  }
  if (done > 0) {
    s.plucked += done;
    p.cd += 1 / d.pluckRate;
    aim.n = 0;
  }
  return done;
}

const _chainCell = new Int32Array(64);
const _chainSlot = new Int8Array(64);

/**
 * The same-colour perk: the sprinkles of the same topping and colour touching
 * a plucked one go with it, and those touching them, up to `max` of them. Two
 * touch when their centres lie within the topping's length (times the perk's
 * `touch`). Each is a pluck: hand-plucked, into the pouch. Returns how many.
 */
function colourChain(sim: Sim, cell0: number, slot0: number, zone: number, variant: number, max: number, index: number): number {
  if (max <= 0) return 0;
  const s = sim.s;
  const w = sim.world;
  const top = TOPPINGS[ZONES[zone - 1].topping];
  const nv = top.variants.length;
  const touch = top.length * PERK_TUNING.colourChain.touch;
  const t2 = touch * touch;
  let head = 0;
  let tail = 0;
  _chainCell[tail] = cell0;
  _chainSlot[tail++] = slot0;
  let taken = 0;
  while (head < tail && taken < max) {
    const c = _chainCell[head];
    const k = _chainSlot[head++];
    const h0 = slotHash(c, k);
    const u0 = slotU(c, k, h0);
    const v0 = slotV(c, k, h0);
    const ring = ringAt(v0);
    const ri = Math.ceil(touch / (ring * DU));
    const rj = Math.ceil(touch / CELL_H);
    const ci = c & GU_MASK;
    const cj = c >>> GU_SHIFT;
    for (let dj = -rj; dj <= rj && taken < max; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= GV) continue;
      for (let di = -ri; di <= ri && taken < max; di++) {
        const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
        let m = s.rem[cell];
        if (m === 0 || w.tileZone[tileOfCell(cell)] !== zone) continue;
        if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
        while (m !== 0 && taken < max) {
          const bit = m & -m;
          m ^= bit;
          const slot = 31 - Math.clz32(bit);
          const h = slotHash(cell, slot);
          if (variantOfRoll(slotRoll(h), nv) !== variant) continue;
          const u = slotU(cell, slot, h);
          const v = slotV(cell, slot, h);
          const dx = wrapPi(u - u0) * ring;
          const dy = (v - v0) * R_TUBE;
          if (dx * dx + dy * dy > t2) continue;
          if (removeBits(sim, cell, bit, SRC_TWEEZERS) !== 1) continue;
          collect(sim, 1, zone, SRC_TWEEZERS, true);
          sim.ev.push({ t: 'pluck', cell, slot, u, v, zone, variant, index: index + taken, toPouch: sim.hooked < 0 });
          taken++;
          if (tail < _chainCell.length) {
            _chainCell[tail] = cell;
            _chainSlot[tail++] = slot;
          }
        }
      }
    }
  }
  return taken;
}

// --- area removal ------------------------------------------------------------

const MAX_AREA = 4096;
const _cand = { n: 0, cell: new Int32Array(MAX_AREA), slot: new Int8Array(MAX_AREA), d2: new Float64Array(MAX_AREA), order: new Int32Array(MAX_AREA) };

/**
 * Gather the removable sprinkles within `radius` of (au, av) into _cand.
 * Returns how many were skipped for lack of a certificate.
 */
function gatherDisc(sim: Sim, au: number, av: number, radius: number): number {
  const s = sim.s;
  const w = sim.world;
  _cand.n = 0;
  const ring = ringAt(av);
  const ri = Math.ceil(radius / (ring * DU)) + 1;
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
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      const certified = s.zoneCert[w.tileZone[tileOfCell(cell)]] === 1;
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
        if (_cand.n < MAX_AREA) {
          _cand.cell[_cand.n] = cell;
          _cand.slot[_cand.n] = slot;
          _cand.d2[_cand.n] = d2;
          _cand.n++;
        }
      }
    }
  }
  return blocked;
}

/**
 * Remove up to `room` of the gathered candidates, nearest first. A Clean Sweep
 * set off along the way can take some of the chosen ones with it; the next
 * nearest are then taken in their place, so no tool spends its rate on
 * sprinkles a sweep already removed. Returns how many came off by the tool's
 * own action (the sweep's stragglers are credited separately).
 */
function takeCandidates(sim: Sim, room: number, src: number): number {
  const n = _cand.n;
  if (n === 0 || room <= 0) return 0;
  const s = sim.s;
  const w = sim.world;
  const order = _cand.order;
  const d2 = _cand.d2;
  let done = 0;
  for (let pass = 0; pass < 8 && done < room; pass++) {
    const want = room - done;
    let k = 0;
    const all = n <= want;
    if (all) {
      // everything fits: take it all, in the order gathered
      for (let i = 0; i < n; i++) order[k++] = i;
    } else {
      // the nearest `want` still on the glaze, in order (a bounded insertion)
      for (let i = 0; i < n; i++) {
        if ((s.rem[_cand.cell[i]] & (1 << _cand.slot[i])) === 0) continue;
        const di = d2[i];
        if (k === want) {
          if (di >= d2[order[k - 1]]) continue;
          k--;
        }
        let j = k++;
        while (j > 0 && d2[order[j - 1]] > di) {
          order[j] = order[j - 1];
          j--;
        }
        order[j] = i;
      }
    }
    let skipped = 0;
    for (let q = 0; q < k; q++) {
      const c = order[q];
      const cell = _cand.cell[c];
      const bit = 1 << _cand.slot[c];
      if ((s.rem[cell] & bit) === 0 || removeBitsFx(sim, cell, bit, src) !== 1) {
        skipped++;
        continue;
      }
      collect(sim, 1, w.tileZone[tileOfCell(cell)], src, false);
      done++;
    }
    if (all || skipped === 0 || k < want) break;
  }
  return done;
}

function useBrush(sim: Sim, held: boolean, pressed: boolean): number {
  const s = sim.s;
  const p = s.p;
  const d = sim.d;
  const aim = sim.aim;
  if (!held || !aim.ok || p.cd > 0) return 0;
  const room = pouchRoom(sim);
  if (room <= 0) {
    blockedEvent(sim, 'full');
    return 0;
  }
  const blocked = gatherDisc(sim, aim.u, aim.v, d.brushRadius);
  const n = takeCandidates(sim, room, SRC_BRUSH);
  if (n === 0 && blocked > 0 && pressed) blockedEvent(sim, 'cert');
  else if (n === 0 && onlyLastLeft(sim) && lastInDisc(aim.u, aim.v, d.brushRadius)) lastBlocked(sim);
  sim.ev.push({ t: 'stroke', u: aim.u, v: aim.v, r: d.brushRadius, n });
  p.cd += 1 / d.brushRate;
  return n;
}

/**
 * The scraper: while the button is held and the player walks forward, the blade
 * (bladeAhead in front of the feet, bladeWidth across) clears the strip it
 * passes over. A loaded blade slows the walk to pushSpeed (see player.ts).
 */
function useScraper(sim: Sim, held: boolean): number {
  const s = sim.s;
  const p = s.p;
  const d = sim.d;
  if (p.load > 0) p.load--;
  if (!held) return 0;
  const room = pouchRoom(sim);
  if (room <= 0) {
    blockedEvent(sim, 'full');
    return 0;
  }
  const cy = dcos(p.yaw);
  const sy = dsin(p.yaw);
  const fwd = p.stepE * cy + p.stepS * sy;
  if (fwd <= 1e-6) return 0;
  // the strip the blade crossed this tick: from (blade - fwd) to the blade, bladeWidth across
  const ring = ringAt(p.v);
  const ahead = TOOL_TUNING.bladeAhead;
  const bx = ahead - fwd * 0.5; // centre of the strip, metres ahead of the feet
  const cu = p.u + (bx * cy) / ring;
  const cv = p.v + (bx * sy) / R_TUBE;
  const half = d.bladeWidth * 0.5;
  const halfLen = fwd * 0.5;
  // gather sprinkles inside the oriented rectangle; those in uncertified zones are only counted
  const s0 = sim.s;
  const w = sim.world;
  _cand.n = 0;
  let blocked = 0;
  const reach = Math.sqrt(half * half + halfLen * halfLen);
  const ri = Math.ceil(reach / (ring * DU)) + 1;
  const rj = Math.ceil(reach / CELL_H) + 1;
  const ci = Math.floor(cu / DU);
  const cj = Math.floor((cv + V_MAX) / DV);
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    for (let di = -ri; di <= ri; di++) {
      const cell = (j << GU_SHIFT) | ((ci + di) & GU_MASK);
      let m = s0.rem[cell];
      if (m === 0) continue;
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      const certified = s0.zoneCert[w.tileZone[tileOfCell(cell)]] === 1;
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - cu) * ring;
        const dy = (slotV(cell, slot, h) - cv) * R_TUBE;
        const a = dx * cy + dy * sy;
        const b = -dx * sy + dy * cy;
        if (a < -halfLen || a > halfLen || b < -half || b > half) continue;
        if (!certified) {
          blocked++;
          continue;
        }
        if (_cand.n < MAX_AREA) {
          _cand.cell[_cand.n] = cell;
          _cand.slot[_cand.n] = slot;
          _cand.d2[_cand.n] = b * b;
          _cand.n++;
        }
      }
    }
  }
  const n = takeCandidates(sim, room, SRC_SCRAPER);
  if (n > 0) p.load = TOOL_TUNING.bladeLoadTicks;
  else if (blocked > 0) blockedEvent(sim, 'cert');
  else if (onlyLastLeft(sim) && lastInRect(cu, cv, ring, cy, sy, halfLen, half)) lastBlocked(sim);
  return n;
}

// --- the crumb vac -------------------------------------------------------------
//
// The cone lies on the glaze: its apex is the nozzle, vacNozzle in front of the
// feet along the aim heading; it opens vacCone degrees to either side and
// reaches vacRange metres. (The donut is large: over 9.5 m the surface bends by
// less than 0.8 m, so a cone on the surface is what a cone through the air would
// cover.) It pulls the nearest sprinkles first, vacSuction a second.
//
// Cells are gathered in distance bands from the apex, and gathering stops one
// band after enough sprinkles are found. A band is wider than twice a cell's
// half-diagonal, so every sprinkle nearer than the last one taken has been seen:
// nearest first is exact, and a full cone costs a few cells a tick, not thousands
// of sprinkles.

/** Width of a distance band, metres: at least twice the largest cell half-diagonal. */
const BAND_W = 0.5;
/** Largest cell half-diagonal on the glaze, metres (outer rows: 0.35 m by 0.21 m cells). */
const CELL_HALF_DIAG = 0.21;
const MAX_BANDS = 64;
const MAX_CONE_CELLS = 1 << 14;
const _cone = {
  n: 0,
  cell: new Int32Array(MAX_CONE_CELLS),
  band: new Uint8Array(MAX_CONE_CELLS),
  order: new Int32Array(MAX_CONE_CELLS),
  start: new Int32Array(MAX_BANDS + 1),
};

/** The vac's nozzle on the glaze: writes u, v into out. */
export function vacNozzle(sim: Sim, out: Float64Array | number[]): void {
  const p = sim.s.p;
  const noz = TOOL_TUNING.vacNozzle;
  out[0] = p.u + (noz * dcos(p.aimYaw)) / ringAt(p.v);
  out[1] = p.v + (noz * dsin(p.aimYaw)) / R_TUBE;
}

const _noz = new Float64Array(2);

/**
 * Gather into _cand the sprinkles in the vac's cone, at least the nearest `want`
 * of them (fewer only if the cone holds fewer). Returns how many cells in the
 * cone were skipped for lack of a certificate.
 */
function gatherCone(sim: Sim, want: number): number {
  const s = sim.s;
  const w = sim.world;
  const d = sim.d;
  _cand.n = 0;
  _cone.n = 0;
  vacNozzle(sim, _noz);
  const au = _noz[0];
  const av = _noz[1];
  const yaw = s.p.aimYaw;
  const cy = dcos(yaw);
  const sy = dsin(yaw);
  const ring = ringAt(av);
  const reach = d.vacRange;
  const half = d.vacCone * DEG;
  const cosH = dcos(half);
  const tanH = dsin(half) / cosH;
  // bounding box of the sector, in metres from the apex
  let x0 = 0;
  let x1 = 0;
  let y0 = 0;
  let y1 = 0;
  for (let k = 0; k < 7; k++) {
    // the two edges, the axis, and the four compass headings that fall inside the cone
    let a: number;
    if (k < 3) a = yaw + (k - 1) * half;
    else {
      a = (k - 3) * HALF_PI - PI;
      const off = wrapPi(a - yaw);
      if (off > half || off < -half) continue;
    }
    const x = reach * dcos(a);
    const y = reach * dsin(a);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const pad = CELL_HALF_DIAG;
  const i0 = Math.floor((au + (x0 - pad) / ring) / DU);
  const i1 = Math.floor((au + (x1 + pad) / ring) / DU);
  let j0 = Math.floor((av + (y0 - pad) / R_TUBE + V_MAX) / DV);
  let j1 = Math.floor((av + (y1 + pad) / R_TUBE + V_MAX) / DV);
  if (j0 < 0) j0 = 0;
  if (j1 > GV - 1) j1 = GV - 1;
  const far = (reach + pad) * (reach + pad);
  const side = pad / cosH;
  let blocked = 0;
  const count = _cone.start;
  count.fill(0);
  // the cells the cone touches, each with its distance band
  for (let j = j0; j <= j1; j++) {
    const dy = (ROW_V[j] - av) * R_TUBE;
    for (let i = i0; i <= i1; i++) {
      const cell = (j << GU_SHIFT) | (i & GU_MASK);
      if (s.rem[cell] === 0) continue;
      const dx = ((i + 0.5) * DU - au) * ring;
      const a = dx * cy + dy * sy;
      if (a < -pad) continue;
      const b = -dx * sy + dy * cy;
      const r2 = a * a + b * b;
      if (r2 > far) continue;
      if ((b < 0 ? -b : b) - a * tanH > side) continue;
      if (s.zoneCert[w.tileZone[tileOfCell(cell)]] !== 1) {
        blocked++;
        continue;
      }
      if (_cone.n >= MAX_CONE_CELLS) continue;
      let band = Math.floor(Math.sqrt(r2) / BAND_W);
      if (band >= MAX_BANDS) band = MAX_BANDS - 1;
      _cone.cell[_cone.n] = cell;
      _cone.band[_cone.n] = band;
      _cone.n++;
      count[band + 1]++;
    }
  }
  // order the cells by band (a counting sort)
  for (let b = 1; b <= MAX_BANDS; b++) count[b] += count[b - 1];
  for (let k = 0; k < _cone.n; k++) _cone.order[count[_cone.band[k]]++] = k;
  // count[b] now marks the end of band b; walk the bands outward
  const r2max = reach * reach;
  let k = 0;
  let extra = false;
  for (let band = 0; band < MAX_BANDS && k < _cone.n; band++) {
    const end = count[band];
    for (; k < end; k++) {
      const cell = _cone.cell[_cone.order[k]];
      let m = s.rem[cell];
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - au) * ring;
        const dy = (slotV(cell, slot, h) - av) * R_TUBE;
        const a = dx * cy + dy * sy;
        if (a <= 0) continue;
        const b = -dx * sy + dy * cy;
        const d2 = a * a + b * b;
        if (d2 > r2max || (b < 0 ? -b : b) > a * tanH) continue;
        if (_cand.n < MAX_AREA) {
          _cand.cell[_cand.n] = cell;
          _cand.slot[_cand.n] = slot;
          _cand.d2[_cand.n] = d2;
          _cand.n++;
        }
      }
    }
    if (_cand.n >= want) {
      if (extra) break;
      extra = true;
    }
  }
  return blocked;
}

/** The crumb vac: hold to pull the sprinkles in the cone, nearest first. */
function useVac(sim: Sim, held: boolean, pressed: boolean): number {
  const p = sim.s.p;
  const d = sim.d;
  if (!held || p.cd > 0) return 0;
  const room = pouchRoom(sim);
  if (room <= 0) {
    blockedEvent(sim, 'full');
    return 0;
  }
  // as many as the time owed allows: each sprinkle costs 1/vacSuction s
  const owed = Math.floor(-p.cd * d.vacSuction) + 1;
  let want = owed;
  if (want > room) want = room;
  if (want > MAX_AREA) want = MAX_AREA;
  const blocked = gatherCone(sim, want);
  const n = takeCandidates(sim, want, SRC_VAC);
  if (n > 0) {
    p.cd += n / d.vacSuction;
    // With all it was owed and one more, a little wait is left, and time runs only against a wait (useTool). At
    // some rates the sum rounds to exactly none, and the tick after would go uncounted: every fourth at 1,545 a
    // second, the full vac with the seashell's 3%, which then pulled a fifth less than without it (M7-13).
    if (n === owed && p.cd <= 0) p.cd = Number.EPSILON;
  } else if (blocked > 0 && pressed) blockedEvent(sim, 'cert');
  else if (onlyLastLeft(sim) && lastInCone(sim)) lastBlocked(sim);
  return n;
}

/** Does the vac's cone cover the last sprinkle (as gatherCone measures each sprinkle)? */
function lastInCone(sim: Sim): boolean {
  const d = sim.d;
  vacNozzle(sim, _noz);
  const yaw = sim.s.p.aimYaw;
  const cy = dcos(yaw);
  const sy = dsin(yaw);
  const ring = ringAt(_noz[1]);
  const half = d.vacCone * DEG;
  const tanH = dsin(half) / dcos(half);
  const dx = wrapPi(_last[0] - _noz[0]) * ring;
  const dy = (_last[1] - _noz[1]) * R_TUBE;
  const a = dx * cy + dy * sy;
  if (a <= 0) return false;
  const b = -dx * sy + dy * cy;
  return a * a + b * b <= d.vacRange * d.vacRange && (b < 0 ? -b : b) <= a * tanH;
}

// --- the Glazier -----------------------------------------------------------------

/** The centre of the Glazier's deck on the glaze: writes u, v into out. */
export function deckCentre(sim: Sim, out: Float64Array | number[]): void {
  const p = sim.s.p;
  const ahead = TOOL_TUNING.deckAhead;
  out[0] = p.u + (ahead * dcos(p.rideYaw)) / ringAt(p.v);
  out[1] = p.v + (ahead * dsin(p.rideYaw)) / R_TUBE;
}

const _deck = new Float64Array(2);

/**
 * The deck (deckWidth across, deckDepth deep, deckAhead in front of the seat)
 * clears whatever lies under it, into the hopper or, while hooked up, straight
 * down the tube. Driving forward brings new glaze under it at width x speed.
 */
function useRide(sim: Sim): number {
  const s = sim.s;
  const p = s.p;
  const d = sim.d;
  const w = sim.world;
  const room = hopperRoom(sim);
  if (room <= 0) {
    if (p.rideV > 0.5) blockedEvent(sim, 'hopper');
    return 0;
  }
  deckCentre(sim, _deck);
  const cu = _deck[0];
  const cv = _deck[1];
  const cy = dcos(p.rideYaw);
  const sy = dsin(p.rideYaw);
  const ring = ringAt(cv);
  const halfW = d.deckWidth * 0.5;
  const halfD = TOOL_TUNING.deckDepth * 0.5;
  const reach = Math.sqrt(halfW * halfW + halfD * halfD) + CELL_HALF_DIAG;
  const ri = Math.ceil(reach / (ring * DU)) + 1;
  const rj = Math.ceil(reach / CELL_H) + 1;
  const ci = Math.floor(cu / DU);
  const cj = Math.floor((cv + V_MAX) / DV);
  const gw = halfW + CELL_HALF_DIAG;
  const gd = halfD + CELL_HALF_DIAG;
  let blocked = 0;
  _cand.n = 0;
  for (let dj = -rj; dj <= rj; dj++) {
    const j = cj + dj;
    if (j < 0 || j >= GV) continue;
    const dyc = (ROW_V[j] - cv) * R_TUBE;
    for (let di = -ri; di <= ri; di++) {
      const i = ci + di;
      const cell = (j << GU_SHIFT) | (i & GU_MASK);
      let m = s.rem[cell];
      if (m === 0) continue;
      // the cell's centre must lie under the deck grown by a cell's half-diagonal
      const dxc = ((i + 0.5) * DU - cu) * ring;
      const ac = dxc * cy + dyc * sy;
      if (ac > gd || ac < -gd) continue;
      const bc = -dxc * sy + dyc * cy;
      if (bc > gw || bc < -gw) continue;
      if (s.zoneCert[w.tileZone[tileOfCell(cell)]] !== 1) {
        blocked++;
        continue;
      }
      if (cell === w.lastCell) m &= ~(1 << w.lastSlot);
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const h = slotHash(cell, slot);
        const dx = wrapPi(slotU(cell, slot, h) - cu) * ring;
        const dy = (slotV(cell, slot, h) - cv) * R_TUBE;
        const a = dx * cy + dy * sy;
        const b = -dx * sy + dy * cy;
        if (a < -halfD || a > halfD || b < -halfW || b > halfW) continue;
        if (_cand.n < MAX_AREA) {
          _cand.cell[_cand.n] = cell;
          _cand.slot[_cand.n] = slot;
          _cand.d2[_cand.n] = a * a + b * b;
          _cand.n++;
        }
      }
    }
  }
  const n = takeCandidates(sim, room, SRC_RIDE);
  if (n > 0) p.lastUse = s.tick;
  else if (blocked > 0 && p.rideV > 0.5) blockedEvent(sim, 'cert');
  // the last one under the deck: said once as it is driven over it (either way), again on another pass
  if (onlyLastLeft(sim) && lastInRect(cu, cv, ring, cy, sy, halfD, halfW)) {
    if (p.rideV > 0.5 || p.rideV < -0.5) lastBlocked(sim);
  } else sim.lastSaid = false;
  return n;
}

export function useTool(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  const p = s.p;
  if (sim.blockCd > 0) sim.blockCd -= DT;
  const held = (inp.buttons & BTN_USE) !== 0;
  const pressed = held && (p.prevButtons & BTN_USE) === 0;
  // a hand tool's use ends when the button comes up (the Glazier's when its deck leaves the last one)
  if (!held && p.tool !== TOOL_RIDE) sim.lastSaid = false;
  // The Glazier's deck works whenever it is driven; the hand tools are put away.
  if (held && p.tool !== TOOL_RIDE) p.lastUse = s.tick;
  if (p.cd > 0) p.cd -= DT;
  // Nothing is banked while the button is up: the next action waits at most one interval.
  if (!held && p.cd < 0) p.cd = 0;
  let took = 0;
  switch (p.tool) {
    case TOOL_TWEEZERS:
      took = useTweezers(sim, held, pressed);
      break;
    case TOOL_BRUSH:
      took = useBrush(sim, held, pressed);
      break;
    case TOOL_SCRAPER:
      took = useScraper(sim, held);
      break;
    case TOOL_VAC:
      took = useVac(sim, held, pressed);
      break;
    case TOOL_RIDE:
      took = useRide(sim);
      break;
    default:
      // the Fan Remote calls gusts (fan.ts); it takes nothing from the hand
      break;
  }
  if (p.cd < -0.25) p.cd = -0.25;
  // the swarm, while it follows the player, takes its share of what the tool took
  if (took > 0 && sim.d.fliesUnlocked >= 1) swarmFollow(sim, took);
}

/**
 * Switch tools, if the tool has been unlocked. Choosing the Glazier mounts it
 * where the player stands, facing where they look; choosing anything else steps
 * off, and the Glazier (hopper and all) goes with the player, never left behind.
 */
export function selectTool(sim: Sim, tool: number): boolean {
  if (tool < 0 || tool >= TOOLS.length || !Number.isInteger(tool)) return false;
  const unlock = TOOLS[tool].unlock;
  if (unlock !== null && sim.d[unlock] < 1) return false;
  const p = sim.s.p;
  if (p.tool !== tool) {
    if (p.tool === TOOL_RIDE) {
      endUnload(sim);
      p.rideV = 0;
      p.ve = 0;
      p.vs = 0;
    }
    if (tool === TOOL_RIDE) {
      p.rideYaw = p.yaw;
      p.rideV = 0;
      p.ve = 0;
      p.vs = 0;
      p.hop = 0;
      p.hopVel = 0;
    }
    p.tool = tool;
    p.cd = 0.15;
    p.load = 0;
    sim.lastSaid = false;
    sim.ev.push({ t: 'tool', tool });
  }
  return true;
}
