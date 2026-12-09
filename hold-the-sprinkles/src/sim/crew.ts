// Crew, simulated as rates over tiles (never as thousands of objects). M2 has
// the ants: each colony carries sprinkles from the nearest unfinished tiles
// within its range back to its box, where they are paid for at once. Crew stop
// at uncertified zones, never take the last sprinkle and never pick up finds.
// What the player sees (ant lines) is decoration driven by colonyTarget.

import { wrapPi } from './dmath.ts';
import { CELL_H, DU, DV, GU_SHIFT, R_MAJOR, R_TUBE, TU, TU_SHIFT, TV, V_MAX, surfDist, tileCenterU, tileCenterV } from './geom.ts';
import { pay, removeBits, tileOriginCell } from './removal.ts';
import { DT, SRC_ANTS, type Sim } from './state.ts';

/** Crew act every this many ticks (10 Hz). */
export const CREW_EVERY = 6;

/** Narrowest tile (on the hole side) and tile height, metres. */
const TILE_W_MIN = 8 * DU * (R_MAJOR - R_TUBE);
const TILE_H = 8 * CELL_H;

/** Tiles whose centre lies within `range` of (u, v), nearest first. */
export function tilesInRange(u: number, v: number, range: number): Int32Array {
  const ti0 = Math.floor(u / (8 * DU));
  const tj0 = Math.floor((v + V_MAX) / (8 * DV));
  const ri = Math.ceil(range / TILE_W_MIN) + 1;
  const rj = Math.ceil(range / TILE_H) + 1;
  const list: number[] = [];
  const dist: number[] = [];
  for (let dj = -rj; dj <= rj; dj++) {
    const tj = tj0 + dj;
    if (tj < 0 || tj >= TV) continue;
    for (let di = -ri; di <= ri; di++) {
      const ti = (((ti0 + di) % TU) + TU) % TU;
      const t = (tj << TU_SHIFT) | ti;
      const d = surfDist(u, v, tileCenterU(t), tileCenterV(t));
      if (d <= range) {
        list.push(t);
        dist.push(d);
      }
    }
  }
  const order = list.map((_, i) => i).sort((a, b) => dist[a] - dist[b] || list[a] - list[b]);
  return Int32Array.from(order.map((i) => list[i]));
}

function colonyTiles(sim: Sim, i: number): Int32Array {
  const c = sim.s.colonies[i];
  const key = `${c.u}|${c.v}|${sim.d.antRange}`;
  if (sim.colonyKey[i] !== key) {
    sim.colonyTiles[i] = tilesInRange(c.u, c.v, sim.d.antRange);
    sim.colonyKey[i] = key;
  }
  return sim.colonyTiles[i];
}

/** True when colony i has nothing left to carry (the player should move it). */
export function colonyIdle(sim: Sim, i: number): boolean {
  const s = sim.s;
  const w = sim.world;
  const tiles = colonyTiles(sim, i);
  for (let k = 0; k < tiles.length; k++) {
    const t = tiles[k];
    if (s.tileDone[t] === 0 && s.tileRem[t] > 0 && s.zoneCert[w.tileZone[t]] === 1) return false;
  }
  return true;
}

/**
 * The k-th cell (0..63) of tile t in the order a colony at (cu, cv) works it:
 * row by row from the side nearest the colony, each row from its nearer end.
 */
export function antOrderCell(cu: number, cv: number, t: number, k: number): number {
  const fromLowU = wrapPi(cu - tileCenterU(t)) < 0;
  const fromLowV = cv < tileCenterV(t);
  const r = k >> 3;
  const q = k & 7;
  const row = fromLowV ? r : 7 - r;
  return tileOriginCell(t) + (row << GU_SHIFT) + (fromLowU ? q : 7 - q);
}

/** The cell colony i's ants are working now (for the ant lines), or -1 when they stand idle. */
export function colonyWorkCell(sim: Sim, i: number): number {
  const t = sim.colonyTarget[i];
  const c = sim.s.colonies[i];
  if (t < 0 || !c) return -1;
  for (let k = 0; k < 64; k++) {
    const cell = antOrderCell(c.u, c.v, t, k);
    if (sim.s.rem[cell] !== 0) return cell;
  }
  return -1;
}

/**
 * Ants of colony i take up to `want` sprinkles from the nearest workable tile
 * (and the next ones, if that tile runs out). Returns how many they took; the
 * stragglers of a Clean Sweep they set off come on top, as for the player.
 */
function antsWork(sim: Sim, i: number, want: number): number {
  const s = sim.s;
  const w = sim.world;
  const tiles = colonyTiles(sim, i);
  const c = s.colonies[i];
  let got = 0;
  let target = -1;
  for (let k = 0; k < tiles.length && got < want; k++) {
    const t = tiles[k];
    if (s.tileDone[t] !== 0 || s.tileRem[t] === 0) continue;
    const zone = w.tileZone[t];
    if (s.zoneCert[zone] !== 1) continue;
    target = t;
    // work the tile from the corner nearest the colony
    const val = sim.valTool[zone];
    for (let k = 0; k < 64 && got < want && s.tileDone[t] === 0; k++) {
      const cell = antOrderCell(c.u, c.v, t, k);
      let m = s.rem[cell];
      if (m === 0) continue;
      let bits = 0;
      let n = 0;
      while (m !== 0 && n < want - got) {
        const bit = m & -m;
        m ^= bit;
        bits |= bit;
        n++;
      }
      const took = removeBits(sim, cell, bits, SRC_ANTS);
      if (took > 0) {
        const mc = val * took;
        s.valueBy[SRC_ANTS] += mc;
        pay(sim, mc);
        got += took;
      }
    }
  }
  sim.colonyTarget[i] = target;
  return got;
}

export function updateCrew(sim: Sim): void {
  const s = sim.s;
  if (s.tick % CREW_EVERY !== 0) return;
  const step = sim.d.antRate * CREW_EVERY * DT;
  for (let i = 0; i < s.colonies.length; i++) {
    const c = s.colonies[i];
    c.acc += step;
    const want = Math.floor(c.acc);
    if (want <= 0) continue;
    const got = antsWork(sim, i, want);
    // nothing left in range: the colony stands idle and banks nothing
    c.acc = got < want ? 0 : c.acc - want;
  }
}

