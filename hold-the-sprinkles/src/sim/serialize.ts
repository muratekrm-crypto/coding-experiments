// Saving and loading the game state, as plain bytes and plain JSON. No storage,
// no compression and no clock here (those belong to src/platform); this file
// only turns a GameState into parts and back, and refuses anything that does
// not add up.
//
// The donut is saved as 64 regions of 512 x 128 cells. Each cell is written in
// "swept" form: 0xFFFF when the cell is empty, otherwise the bits removed so far
// (orig & ~rem). Untouched ground is all zeros and cleaned ground is all ones,
// so both compress to almost nothing, and only regions that changed since the
// last save need to be encoded again.
//
// Counts that follow from the mask (per tile, per zone) are not saved; they are
// recomputed on load and checked against the saved counter.

import { ZONES, WORLD_TABLE_VERSION } from '../content/zones.ts';
import { GU, GU_SHIFT, GV, TILE_SHIFT, TILES, TOTAL_SPRINKLES, TU, TU_SHIFT, tileOfCell } from './geom.ts';
import { popcount16 } from './hash.ts';
import { SRC_COUNT, STATE_SCHEMA, type GameState, type Inlet, type PlayerState } from './state.ts';
import { WORLD_GEN_VERSION, type World } from './worldgen.ts';

export const SAVE_FORMAT = 1;
export const REGIONS = 64;
export const REGION_W = GU / 8; // 512 cells
export const REGION_H = GV / 8; // 128 cells
export const REGION_BYTES = REGION_W * REGION_H * 2;

export class SaveError extends Error {
  readonly reason: string;
  constructor(reason: string, detail = '') {
    super(detail ? `${reason}: ${detail}` : reason);
    this.reason = reason;
  }
}

/** Everything in GameState except the large arrays that are saved as bytes or recomputed. */
export interface SaveHeader {
  format: number;
  schema: number;
  worldGen: number;
  worldTable: number;
  seed: number;
  mode: number;
  tick: number;
  awayTicks: number;
  rng: number[];
  zoneCert: number[];
  remaining: number;
  lastAlive: number;
  removedBy: number[];
  tilesDone: number;
  p: PlayerState;
  pouchN: number;
  pouchMc: number;
  pourAcc: number;
  pourInlet: number;
  pourRunN: number;
  pourRunMc: number;
  money: number;
  earned: number;
  valueBy: number[];
  inlets: Inlet[];
}

export function regionOfTile(tile: number): number {
  return ((tile >>> TU_SHIFT) >> 4) * 8 + ((tile & (TU - 1)) >> 6);
}

const LITTLE_ENDIAN = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

/** Encode one region of the mask. The result is little-endian 16-bit words. */
export function encodeRegion(world: World, s: GameState, r: number): Uint8Array {
  const out = new Uint16Array(REGION_W * REGION_H);
  const c0 = (r & 7) * REGION_W;
  const r0 = (r >> 3) * REGION_H;
  const rem = s.rem;
  const orig = world.orig;
  let k = 0;
  for (let row = r0; row < r0 + REGION_H; row++) {
    const base = row << GU_SHIFT;
    for (let col = c0; col < c0 + REGION_W; col++) {
      const cell = base | col;
      const m = rem[cell];
      out[k++] = m === 0 ? 0xffff : orig[cell] & ~m;
    }
  }
  const bytes = new Uint8Array(out.buffer);
  if (!LITTLE_ENDIAN) for (let i = 0; i < bytes.length; i += 2) [bytes[i], bytes[i + 1]] = [bytes[i + 1], bytes[i]];
  return bytes;
}

function decodeRegion(world: World, rem: Uint16Array, r: number, bytes: Uint8Array): void {
  if (bytes.length !== REGION_BYTES) throw new SaveError('region size', `region ${r} has ${bytes.length} bytes`);
  const c0 = (r & 7) * REGION_W;
  const r0 = (r >> 3) * REGION_H;
  const orig = world.orig;
  let k = 0;
  for (let row = r0; row < r0 + REGION_H; row++) {
    const base = row << GU_SHIFT;
    for (let col = c0; col < c0 + REGION_W; col++) {
      const cell = base | col;
      const v = bytes[k] | (bytes[k + 1] << 8);
      k += 2;
      if (v === 0xffff) rem[cell] = 0;
      else {
        if ((v & ~orig[cell]) !== 0) throw new SaveError('mask', `cell ${cell} removed bits that were never there`);
        rem[cell] = orig[cell] & ~v;
      }
    }
  }
}

export function makeHeader(s: GameState): SaveHeader {
  return {
    format: SAVE_FORMAT,
    schema: s.schema,
    worldGen: WORLD_GEN_VERSION,
    worldTable: WORLD_TABLE_VERSION,
    seed: s.seed,
    mode: s.mode,
    tick: s.tick,
    awayTicks: s.awayTicks,
    rng: Array.from(s.rng),
    zoneCert: Array.from(s.zoneCert),
    remaining: s.remaining,
    lastAlive: s.lastAlive,
    removedBy: Array.from(s.removedBy),
    tilesDone: s.tilesDone,
    p: { ...s.p },
    pouchN: s.pouchN,
    pouchMc: s.pouchMc,
    pourAcc: s.pourAcc,
    pourInlet: s.pourInlet,
    pourRunN: s.pourRunN,
    pourRunMc: s.pourRunMc,
    money: s.money,
    earned: s.earned,
    valueBy: Array.from(s.valueBy),
    inlets: s.inlets.map((i) => ({ ...i })),
  };
}

const num = (x: unknown, what: string): number => {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw new SaveError('field', what);
  return x;
};
const nums = (x: unknown, n: number, what: string): number[] => {
  if (!Array.isArray(x) || x.length !== n) throw new SaveError('field', what);
  return x.map((v, i) => num(v, `${what}[${i}]`));
};
/** Counts and currencies: whole numbers, never negative. */
const count = (x: unknown, what: string): number => {
  const v = num(x, what);
  if (v < 0 || !Number.isInteger(v)) throw new SaveError('field', what);
  return v;
};

/**
 * Rebuild a GameState from a header, the 64 region blobs and the per-tile flags.
 * Throws SaveError when anything is inconsistent; never returns a state that
 * breaks the counter's invariants.
 */
export function restoreState(world: World, h: SaveHeader, regions: Uint8Array[], tileDone: Uint8Array): GameState {
  if (!h || typeof h !== 'object') throw new SaveError('header');
  if (h.format !== SAVE_FORMAT) throw new SaveError('format', String(h.format));
  if (h.schema !== STATE_SCHEMA) throw new SaveError('schema', String(h.schema));
  if (h.worldGen !== WORLD_GEN_VERSION || h.worldTable !== WORLD_TABLE_VERSION) throw new SaveError('world version');
  if (h.seed !== world.seed) throw new SaveError('seed');
  if (regions.length !== REGIONS) throw new SaveError('regions', String(regions.length));
  if (tileDone.length !== TILES) throw new SaveError('tile flags');

  const rem = new Uint16Array(GU * GV);
  for (let r = 0; r < REGIONS; r++) decodeRegion(world, rem, r, regions[r]);

  const lastAlive = num(h.lastAlive, 'lastAlive');
  if (lastAlive !== 0 && lastAlive !== 1) throw new SaveError('field', 'lastAlive');
  const lastOn = (rem[world.lastCell] >> world.lastSlot) & 1;
  if (lastOn !== lastAlive) throw new SaveError('last sprinkle');

  // Recount everything from the mask.
  const tileRem = new Uint16Array(TILES);
  const zoneRem = new Float64Array(ZONES.length + 1);
  let total = 0;
  for (let t = 0; t < TILES; t++) {
    const tj = t >>> TU_SHIFT;
    const ti = t & (TU - 1);
    let n = 0;
    for (let row = tj << TILE_SHIFT; row < (tj + 1) << TILE_SHIFT; row++) {
      const base = (row << GU_SHIFT) | (ti << TILE_SHIFT);
      for (let k = 0; k < 8; k++) n += popcount16(rem[base + k]);
    }
    total += n;
    if (lastOn && tileOfCell(world.lastCell) === t) n--;
    tileRem[t] = n;
    zoneRem[world.tileZone[t]] += n;
  }
  const remaining = num(h.remaining, 'remaining');
  if (total !== remaining) throw new SaveError('counter', `mask holds ${total}, counter says ${remaining}`);
  if (remaining > TOTAL_SPRINKLES || remaining < 0) throw new SaveError('counter');
  const removedBy = nums(h.removedBy, SRC_COUNT, 'removedBy').map((v, i) => count(v, `removedBy[${i}]`));
  let removed = 0;
  for (const x of removedBy) removed += x;
  if (removed + remaining !== TOTAL_SPRINKLES) throw new SaveError('removed', `${removed} + ${remaining}`);

  const p = h.p;
  if (!p || typeof p !== 'object') throw new SaveError('field', 'p');
  const player: PlayerState = {
    u: num(p.u, 'p.u'),
    v: num(p.v, 'p.v'),
    ve: num(p.ve, 'p.ve'),
    vs: num(p.vs, 'p.vs'),
    yaw: num(p.yaw, 'p.yaw'),
    aimYaw: num(p.aimYaw, 'p.aimYaw'),
    aimPitch: num(p.aimPitch, 'p.aimPitch'),
    hop: num(p.hop, 'p.hop'),
    hopVel: num(p.hopVel, 'p.hopVel'),
    tool: num(p.tool, 'p.tool'),
    cd: num(p.cd, 'p.cd'),
    dist: num(p.dist, 'p.dist'),
    prevButtons: num(p.prevButtons, 'p.prevButtons'),
  };
  if (!Array.isArray(h.inlets) || h.inlets.length < 1) throw new SaveError('field', 'inlets');
  const inlets: Inlet[] = h.inlets.map((i, k) => ({ u: num(i.u, `inlets[${k}].u`), v: num(i.v, `inlets[${k}].v`), kind: num(i.kind, `inlets[${k}].kind`), load: num(i.load, `inlets[${k}].load`) }));
  const money = count(h.money, 'money');

  return {
    schema: STATE_SCHEMA,
    seed: world.seed,
    mode: num(h.mode, 'mode'),
    tick: num(h.tick, 'tick'),
    awayTicks: num(h.awayTicks, 'awayTicks'),
    rng: Uint32Array.from(nums(h.rng, 4, 'rng')),
    rem,
    tileRem,
    tileDone: tileDone.slice(),
    zoneRem,
    zoneCert: Uint8Array.from(nums(h.zoneCert, ZONES.length + 1, 'zoneCert')),
    remaining,
    lastAlive,
    removedBy: Float64Array.from(removedBy),
    tilesDone: count(h.tilesDone, 'tilesDone'),
    p: player,
    pouchN: count(h.pouchN, 'pouchN'),
    pouchMc: count(h.pouchMc, 'pouchMc'),
    pourAcc: num(h.pourAcc, 'pourAcc'),
    pourInlet: num(h.pourInlet, 'pourInlet'),
    pourRunN: count(h.pourRunN, 'pourRunN'),
    pourRunMc: count(h.pourRunMc, 'pourRunMc'),
    money,
    earned: count(h.earned, 'earned'),
    valueBy: Float64Array.from(nums(h.valueBy, SRC_COUNT, 'valueBy').map((v, i) => count(v, `valueBy[${i}]`))),
    inlets,
  };
}
