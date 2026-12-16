// Shared helpers for rule tests. Generating a world takes about 0.15 s, so
// each test file builds the house donut once and clones states from it.

import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { PERKS, perkIndex } from '../../src/content/perks.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TAU } from '../../src/sim/dmath.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, aimAngles, slotHash, slotU, slotV } from '../../src/sim/geom.ts';
import { BTN_POUR, BTN_USE, findPluckTargets, spotRefusal, type PlaceKind, type RefuseReason, type SimEvent } from '../../src/sim/index.ts';
import { attachSim, generateWorld, newGameState, refreshDerived, step, type InputFrame, type Sim, type World, neutralInput } from '../../src/sim/index.ts';

const cache = new Map<number, World>();

/** What schema 7 (M5: achievements, the Staff Party Fund, the Second Helping) added to the save header. */
export const SCHEMA7_FIELDS = ['ach', 'bigChain', 'perksTaken', 'perksBack', 'fundAt', 'party'];

/** What schema 8 (the Staff Party Fund as a sink) added to the save header. */
export const SCHEMA8_FIELDS = ['fund'];

/** What schema 9 (what a ticket on the rail asks for) added to the save header, besides the rail's own fields. */
export const SCHEMA9_FIELDS = ['ticketPaid'];

/**
 * Turn a header back into what a schema 8 build wrote: a ticket on the rail without what it asks for
 * (every ticket asked what its row does), and no record of the stars each ticket done paid.
 */
export function before9(h: Record<string, unknown>): void {
  if (Array.isArray(h.rail)) h.rail = h.rail.map((t: Record<string, unknown>) => ({ k: t.k, at: t.at, tip: t.tip, base: t.base, got: t.got }));
  for (const k of SCHEMA9_FIELDS) delete h[k];
}

/**
 * Turn a header back into what a schema 7 build wrote: no fund of its own, so an open fund's total is
 * the money in hand (under schema 7 nothing was taken from it).
 */
export function before8(h: Record<string, unknown>): void {
  before9(h);
  if (typeof h.fundAt === 'number' && h.fundAt >= 0) h.money = h.fund;
  for (const k of SCHEMA8_FIELDS) delete h[k];
}

/** Turn a header back into what a schema 6 build wrote: no schema 7 or 8 fields, and four sources of stars. */
export function before7(h: Record<string, unknown>): void {
  before8(h);
  for (const k of SCHEMA7_FIELDS) delete h[k];
  if (Array.isArray(h.starsBy)) h.starsBy = h.starsBy.slice(0, 4);
}

export function worldFor(seed: number = HOUSE_SEED): World {
  let w = cache.get(seed);
  if (!w) {
    w = generateWorld(seed);
    cache.set(seed, w);
  }
  return w;
}

export function newSim(seed: number = HOUSE_SEED, mode = 0): Sim {
  const w = worldFor(seed);
  const sim = attachSim(w, newGameState(w, mode));
  refreshDerived(sim);
  return sim;
}

export function run(sim: Sim, ticks: number, inp?: Partial<InputFrame>): void {
  const base = neutralInput(sim.s.p.yaw);
  const f: InputFrame = { ...base, aimYaw: sim.s.p.aimYaw, aimPitch: sim.s.p.aimPitch, ...inp };
  if (inp && inp.yaw !== undefined && inp.aimYaw === undefined) f.aimYaw = inp.yaw;
  for (let i = 0; i < ticks; i++) step(sim, f);
}

/** Every number in the state must be finite; no currency may be negative. */
export function assertHealthy(sim: Sim): void {
  const s = sim.s;
  const bad: string[] = [];
  const walk = (x: unknown, path: string): void => {
    if (typeof x === 'number') {
      if (!Number.isFinite(x)) bad.push(path + '=' + x);
    } else if (ArrayBuffer.isView(x)) {
      if (x instanceof Uint16Array || x instanceof Uint8Array || x instanceof Uint32Array || x instanceof Int32Array) return;
      const a = x as unknown as ArrayLike<number>;
      for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad.push(path + '[' + i + ']=' + a[i]);
    } else if (Array.isArray(x)) {
      x.forEach((v, i) => walk(v, path + '[' + i + ']'));
    } else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) walk(v, path + '.' + k);
    }
  };
  walk(s, 's');
  if (s.money < 0) bad.push('money<0');
  if (s.pouchN < 0 || s.pouchMc < 0) bad.push('pouch<0');
  if (s.remaining < 0) bad.push('remaining<0');
  if (bad.length) throw new Error('unhealthy state: ' + bad.slice(0, 8).join(', '));
}

/** removed + remaining must always be the grand total. */
export function assertConservation(sim: Sim): void {
  const s = sim.s;
  let removed = 0;
  for (let i = 0; i < s.removedBy.length; i++) removed += s.removedBy[i];
  if (removed + s.remaining !== 31_415_926) throw new Error(`conservation broken: removed ${removed} + remaining ${s.remaining}`);
  let z = s.lastAlive;
  for (let i = 1; i < s.zoneRem.length; i++) z += s.zoneRem[i];
  if (z !== s.remaining) throw new Error(`zone counts ${z} do not match the counter ${s.remaining}`);
}

/**
 * An input that aims the tweezers at the nearest sprinkle within reach, or null
 * if there is none. Rings of points around the player are probed from radius
 * `r0` outward (then the nearer rings), each from the angle `turn`; varying the
 * two spreads the plucks over many cells.
 */
export function aimAtNearest(sim: Sim, turn = 0, r0 = 0.6): InputFrame | null {
  const p = sim.s.p;
  const radii: number[] = [];
  for (let r = r0; r <= 2.2 + 1e-9; r += 0.2) radii.push(r);
  for (let r = 0.6; r < r0 - 1e-9; r += 0.2) radii.push(r);
  for (const r of radii) {
    for (let a = turn; a < turn + TAU; a += 0.35) {
      const u = p.u + (r * Math.cos(a)) / R_MAJOR;
      const v = p.v + (r * Math.sin(a)) / R_TUBE;
      findPluckTargets(sim, u, v, 0.2, 1);
      if (sim.aim.n > 0) {
        const cell = sim.aim.cells[0];
        const slot = sim.aim.slots[0];
        const h = slotHash(cell, slot);
        const out = [0, 0];
        aimAngles(p.u, p.v, EYE_HEIGHT, slotU(cell, slot, h), slotV(cell, slot, h), out);
        return { mf: 0, ms: 0, yaw: p.yaw, aimYaw: out[0], aimPitch: out[1], buttons: BTN_USE | BTN_POUR };
      }
    }
  }
  return null;
}

/** Set catalog levels as a save would, with the certificates they imply, and refresh the derived stats. */
/** What perk `id` costs, in stars (tests give exactly that many, so that a price change does not break them). */
export function perkPrice(id: string): number {
  return PERKS[perkIndex(id)].price;
}

export function own(sim: Sim, levels: Record<string, number>): void {
  for (const [id, lv] of Object.entries(levels)) sim.s.levels[catalogIndex(id)] = lv;
  const cert = catalogIndex(CERT_ITEM);
  for (let k = 0; k < sim.s.levels[cert]; k++) sim.s.zoneCert[CATALOG[cert].zones![k]] = 1;
  refreshDerived(sim);
}

/** The events of one type waiting in sim.ev. */
export function eventsOf<T extends SimEvent['t']>(sim: Sim, t: T): Extract<SimEvent, { t: T }>[] {
  return sim.ev.filter((e): e is Extract<SimEvent, { t: T }> => e.t === t);
}

/** A point `dist` metres from the Pass centre in direction `ang` (0 = along +u). */
export function aroundPass(dist: number, ang: number): { u: number; v: number } {
  return { u: (dist * Math.cos(ang)) / R_MAJOR, v: (dist * Math.sin(ang)) / R_TUBE };
}

/**
 * A spot where `kind` may be placed now, searched outward from `from` metres
 * from the Pass. A refusal listed in `allow` counts as no refusal (a spot for
 * a move needs the placement rules, not a free permit).
 */
export function goodSpot(sim: Sim, kind: PlaceKind, from = 5, allow: readonly RefuseReason[] = []): { u: number; v: number } {
  for (let d = from; d < from + 40; d += 0.5) {
    for (let a = 0; a < 6.28; a += 0.2) {
      const p = aroundPass(d, a);
      const why = spotRefusal(sim, kind, p.u, p.v);
      if (why === null || allow.includes(why)) return p;
    }
  }
  throw new Error('no spot found');
}

/**
 * Run `fn` with catalog row `id` marked planned, as a row for a system not
 * built yet would be (every row is built now), and unmark it afterwards.
 */
export function withPlanned(id: string, fn: () => void): void {
  const row = CATALOG[catalogIndex(id)] as { planned?: boolean };
  const was = row.planned;
  row.planned = true;
  try {
    fn();
  } finally {
    if (was === undefined) delete row.planned;
    else row.planned = was;
  }
}
