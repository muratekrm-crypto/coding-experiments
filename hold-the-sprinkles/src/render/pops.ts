// Popping candy on screen: how many sparks, bursts and blown-off pieces a
// chain gets (docs/SPEC.md, the feedback table: "cells pop in a spreading wave,
// about 40 ms per ring; sparks are capped"). The rules pop the pieces ring by
// ring; the renderer draws each frame's pops through the caps here. Past a cap,
// fewer and larger sparks stand for more ("merged rather than dropped"), and
// what a frame has no room for waits for the next one that has. Pure: no three.js.

import { WORLD_GEN } from '../content/zones.ts';
import { DU, DV, GU, GU_MASK, GU_SHIFT, R_TUBE, V_MAX, ringAt } from '../sim/geom.ts';
import { BLAST_FLIGHT, BURST_CAP, BURST_LIFE, FLYER_CAP, SPARK_CAP, SPARK_LIFE, SPARK_LIFE_JITTER } from './fx.ts';

/** Sparks thrown out of each piece, and sparks a second at most (so no more than SPARK_CAP ever fly at once). */
export const SPARKS_PER_POP = 3;
export const SPARK_RATE = 600;
/** Bursts a second at most (one per piece below it); none with reduced flashing. */
export const BURST_RATE = 120;
/**
 * Pieces blown off a second at most, sampled from what the blasts really took
 * (the rest are gone at once, under the bursts). They share a model's pool of
 * flying pieces with plucks, pours and pulls, so they may fill three quarters of it.
 */
export const BLAST_RATE = 450;
/** Pops farther than this from the eye draw nothing (they would be specks), metres. */
export const POP_FX_RANGE = 40;
/** A spark's width and a burst's size, metres, before merging makes them larger. */
export const SPARK_WIDTH = 0.014;
export const BURST_SIZE = 0.1;

/** Cells waiting for an effect, with how many effects they stand for. */
export interface Planned {
  cell: number;
  /** How many wanted effects this one stands for (1 when nothing was merged): its size grows with the square root. */
  scale: number;
}

/**
 * A stream of effects held to a rate. `add` the cells that popped this frame,
 * each wanting `perCell` effects; `take` gives what this frame may draw: at
 * most what the rate has allowed since, spread over the waiting cells, each
 * one standing for an even share of everything that waited.
 */
export class RateCap {
  readonly rate: number;
  private tokens = 0;
  private wanted = 0;
  private readonly pending: number[] = [];

  constructor(rate: number) {
    this.rate = rate;
  }

  add(cells: readonly number[], perCell: number): void {
    for (const c of cells) {
      // a long wait keeps the latest cells; the older ones still count in the merge
      if (this.pending.length >= 64) this.pending.shift();
      this.pending.push(c);
      this.wanted += perCell;
    }
  }

  /** Effects waiting to be drawn. */
  get waiting(): number {
    return this.wanted;
  }

  take(dt: number, out: Planned[]): void {
    out.length = 0;
    // a short pause does not bank a flood: at most a tenth of a second's worth
    this.tokens = Math.min(this.tokens + this.rate * Math.max(0, dt), this.rate * 0.1 + 1);
    if (this.wanted === 0) return;
    const n = Math.min(this.wanted, Math.floor(this.tokens));
    if (n <= 0) return;
    const scale = Math.sqrt(this.wanted / n);
    const p = this.pending;
    for (let i = 0; i < n; i++) out.push({ cell: p[Math.floor((i * p.length) / n)], scale });
    this.tokens -= n;
    this.wanted = 0;
    p.length = 0;
  }

  /** A new world: nothing waits. */
  reset(): void {
    this.tokens = 0;
    this.wanted = 0;
    this.pending.length = 0;
  }
}

/** A plain rate: how many of `want` this frame may have. */
export class Rate {
  readonly rate: number;
  private tokens = 0;

  constructor(rate: number) {
    this.rate = rate;
  }

  take(want: number, dt: number): number {
    this.tokens = Math.min(this.tokens + this.rate * Math.max(0, dt), this.rate * 0.1 + 1);
    const n = Math.max(0, Math.min(want, Math.floor(this.tokens)));
    this.tokens -= n;
    return n;
  }
}

/**
 * The rates keep the pools from ever overflowing, at any frame rate: the most
 * alive at once is a tenth of a second banked, plus one, plus a full life's worth.
 * Blown-off pieces fly in a pool of their own (fx.ts), and keep a quarter of it free.
 */
export function capsHold(): boolean {
  return (
    SPARK_RATE * (0.1 + SPARK_LIFE * SPARK_LIFE_JITTER) + 1 <= SPARK_CAP &&
    BURST_RATE * (0.1 + BURST_LIFE) + 1 <= BURST_CAP &&
    BLAST_RATE * (0.1 + BLAST_FLIGHT) + 1 <= 0.75 * FLYER_CAP
  );
}

/**
 * Is `cell` inside the blast square of the piece at `pop` (the cells a pop
 * empties: WORLD_GEN.candyBlastCells either way, around the donut too)?
 */
export function inBlast(pop: number, cell: number): boolean {
  const b = WORLD_GEN.candyBlastCells;
  let du = (cell & GU_MASK) - (pop & GU_MASK);
  if (du > GU / 2) du -= GU;
  else if (du < -GU / 2) du += GU;
  const dv = (cell >>> GU_SHIFT) - (pop >>> GU_SHIFT);
  return Math.abs(du) <= b && Math.abs(dv) <= b;
}

/** The direction from the piece at `pop` to `cell` along the glaze, radians from +u toward +v (0 for the piece's own cell). */
export function blastAzimuth(pop: number, cell: number): number {
  let du = (cell & GU_MASK) - (pop & GU_MASK);
  if (du > GU / 2) du -= GU;
  else if (du < -GU / 2) du += GU;
  const dv = (cell >>> GU_SHIFT) - (pop >>> GU_SHIFT);
  if (du === 0 && dv === 0) return 0;
  const v = -V_MAX + ((pop >>> GU_SHIFT) + 0.5) * DV;
  return Math.atan2(dv * DV * R_TUBE, du * DU * ringAt(v));
}
