/**
 * What the crowd does as one soft mass: every node of the net hangs on its neighbours by springs, so a shove at the door walks
 * through the bus as a wave, comes back from the cab and dies away. Walls hold their people; along roof and floor they can slide.
 * Pure: no DOM, no Pixi.
 */
import { COLS, NC, NODES, NR, ROWS } from './floor.ts';
import type { Net } from './net.ts';

/** Springs between neighbours (1/s²): a wave crosses the bus in √K / COLS seconds. */
const SPRING = 5200;
/** Pull back to the own place (1/s²), and what friction takes: from all motion (1/s), and from rubbing at neighbours (1/s). */
const HOME = 70;
const DRAG = 2.2;
const RUB = 15;
/** The springs are stiff: never longer steps than this. */
const STEP = 1 / 120;
/** Two nodes come no closer than this part of their distance at rest, and go no further apart. */
const NEAREST = 0.42;
const FAREST = 1.75;

export interface Knead {
  x: number;
  y: number;
  r: number;
  /** 0..1: how strongly the dough is drawn to the hand. */
  pull: number;
  /** How fast the hand moves, units per second: it takes them along. */
  vx?: number;
  vy?: number;
}

export class Flesh {
  /** Speed of each node. */
  readonly vx = new Float64Array(NODES);
  readonly vy = new Float64Array(NODES);
  private readonly net: Net;
  private left = 0;
  private awake = 0;

  constructor(net: Net) {
    this.net = net;
  }

  /** A push at (x, y): units per second given to whoever stands there, fading over `r`. */
  impulse(x: number, y: number, fx: number, fy: number, r: number): void {
    const { px, py } = this.net;
    const k = 1 / (r * r);
    for (let o = 0; o < NODES; o++) {
      const dx = px[o]! - x;
      const dy = py[o]! - y;
      const q = (dx * dx + dy * dy) * k;
      if (q > 6) continue;
      const w = Math.exp(-q);
      this.vx[o]! += fx * w;
      this.vy[o]! += fy * w;
    }
    this.awake = 4;
  }

  /** Everybody back to their place, at once. */
  still(): void {
    this.vx.fill(0);
    this.vy.fill(0);
    this.net.ux.fill(0);
    this.net.uy.fill(0);
    this.awake = 0;
  }

  /** `ax, ay` = the pull of driving and of leaning, units/s². */
  step(dt: number, ax: number, ay: number, knead: Knead | null): void {
    if (ax * ax + ay * ay > 1 || knead) this.awake = 4;
    if (this.awake <= 0) return;
    this.awake -= dt;
    this.left = Math.min(this.left + dt, 0.1);
    while (this.left >= STEP * 0.999) {
      this.left -= STEP;
      this.go(STEP, ax, ay, knead);
    }
    // Nobody falls asleep out of their place.
    if (this.awake <= 0) {
      const { ux, uy } = this.net;
      for (let o = 0; o < NODES; o++) if (Math.abs(ux[o]!) + Math.abs(uy[o]!) > 0.05) {
        this.awake = 0.5;
        break;
      }
    }
  }

  private go(h: number, ax: number, ay: number, knead: Knead | null): void {
    const { vx, vy } = this;
    const { ux, uy, px, py } = this.net;
    const { slopeT, slopeB } = this.net.floor;
    const keep = 1 / (1 + DRAG * h);
    if (knead) {
      const { x, y, r, pull } = knead;
      const k = 1 / (r * r);
      const take = 1 - Math.exp(-h * 14 * pull);
      const [hx, hy] = [knead.vx ?? 0, knead.vy ?? 0];
      for (let o = 0; o < NODES; o++) {
        const dx = x - px[o]!;
        const dy = y - py[o]!;
        const q = (dx * dx + dy * dy) * k;
        if (q > 5) continue;
        const w = Math.exp(-q);
        vx[o]! += dx * w * pull * 900 * h + (hx - vx[o]!) * take * w;
        vy[o]! += dy * w * pull * 900 * h + (hy - vy[o]!) * take * w;
      }
    }
    for (let j = 1; j < ROWS; j++) {
      for (let i = 2, o = j * NC + 2; i < COLS - 1; i++, o++) {
        const lx = ux[o - 1]! + ux[o + 1]! + ux[o - NC]! + ux[o + NC]! - 4 * ux[o]!;
        const ly = uy[o - 1]! + uy[o + 1]! + uy[o - NC]! + uy[o + NC]! - 4 * uy[o]!;
        const wx = vx[o - 1]! + vx[o + 1]! + vx[o - NC]! + vx[o + NC]! - 4 * vx[o]!;
        const wy = vy[o - 1]! + vy[o + 1]! + vy[o - NC]! + vy[o + NC]! - 4 * vy[o]!;
        vx[o] = (vx[o]! + h * (SPRING * lx - HOME * ux[o]! + RUB * wx * 0.25 + ax)) * keep;
        vy[o] = (vy[o]! + h * (SPRING * ly - HOME * uy[o]! + RUB * wy * 0.25 + ay)) * keep;
      }
    }
    // Roof and floor: along the wall they follow the row beside them, a little late.
    for (let i = 2; i < COLS - 1; i++) {
      const a = i;
      const b = ROWS * NC + i;
      vx[a] = (vx[a]! + h * (SPRING * 0.5 * (ux[a + NC]! - ux[a]!) - HOME * 3 * ux[a]!)) * keep * keep;
      vx[b] = (vx[b]! + h * (SPRING * 0.5 * (ux[b - NC]! - ux[b]!) - HOME * 3 * ux[b]!)) * keep * keep;
      vy[a] = vx[a]! * slopeT[i]!;
      vy[b] = vx[b]! * slopeB[i]!;
    }
    for (let j = 1; j < ROWS; j++) {
      for (const [o, q] of [[j * NC + 1, j * NC + 2], [j * NC + COLS - 1, j * NC + COLS - 2]] as const) {
        vx[o] = 0;
        vy[o] = (vy[o]! + h * (SPRING * 0.5 * (uy[q]! - uy[o]!) - HOME * 3 * uy[o]!)) * keep * keep;
      }
    }
    // Hems and corners belong to the wall. Without friction one push would send them off for ever, and their neighbours after them.
    for (let o = 0; o < NODES; o += NC) vx[o] = vy[o] = vx[o + COLS] = vy[o + COLS] = 0;
    for (const o of [1, COLS - 1, ROWS * NC + 1, ROWS * NC + COLS - 1]) vx[o] = vy[o] = 0;
    for (let o = 0; o < NODES; o++) {
      ux[o]! += vx[o]! * h;
      uy[o]! += vy[o]! * h;
    }
    this.apart();
    const { rx, ry } = this.net.floor;
    for (let o = 0; o < NODES; o++) {
      px[o] = rx[o]! + ux[o]!;
      py[o] = ry[o]! + uy[o]!;
    }
  }

  /** The net may be squeezed, never folded: or somebody would vanish in the fold. */
  private apart(): void {
    const { ux, uy, floor } = this.net;
    const { rx, ry } = floor;
    const { vx, vy } = this;
    for (let j = 0; j < NR; j++) for (let i = 1, o = j * NC + 1; i < COLS - 1; i++, o++) {
      const rest = rx[o + 1]! - rx[o]!;
      const d = ux[o + 1]! - ux[o]!;
      const lim = d < (NEAREST - 1) * rest ? (NEAREST - 1) * rest : d > (FAREST - 1) * rest ? (FAREST - 1) * rest : d;
      if (lim === d) continue;
      const c = (lim - d) / 2;
      if (i > 1) ux[o]! -= c;
      if (i < COLS - 2) ux[o + 1]! += c;
      vx[o] = vx[o + 1] = (vx[o]! + vx[o + 1]!) / 2;
    }
    for (let i = 1; i < COLS; i++) {
      const rest = ry[NC + i]! - ry[i]!;
      for (let j = 0, o = i; j < ROWS; j++, o += NC) {
        const d = uy[o + NC]! - uy[o]!;
        const lim = d < (NEAREST - 1) * rest ? (NEAREST - 1) * rest : d > (FAREST - 1) * rest ? (FAREST - 1) * rest : d;
        if (lim === d) continue;
        const c = (lim - d) / 2;
        if (j > 0) uy[o]! -= c;
        if (j < ROWS - 1) uy[o + NC]! += c;
        vy[o] = vy[o + NC] = (vy[o]! + vy[o + NC]!) / 2;
      }
    }
  }
}
