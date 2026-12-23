import type { InkBatch } from '../ink.ts';
import { INK, mix, PAPER, PINK, TOMATO } from '../palette.ts';
import { RUBBER, type BellyArt } from './art.ts';
import type { Point } from './body.ts';
import { clamp01, hash, lerp, ramp, RING } from './shape.ts';

/** How long the belly is in the air after a burst, in seconds. */
export const FLIGHT = 2.35;

/**
 * The belly after a burst: a balloon that somebody has let go of. It tears off, races round the sky, spits, gets smaller, and comes
 * down on the plank as a rag. The whole flight is a function of the time since the burst.
 */
export class Balloon {
  /** Shape of the skin and the window at the moment of the burst, round their middle. */
  private readonly skin = new Float64Array(RING * 2);
  private readonly pane = new Float64Array(RING * 2);
  private x = 0;
  private y = 0;
  private w = 1;
  private h = 1;
  private floor = 0;

  take(skin: ArrayLike<number>, pane: ArrayLike<number>, cx: number, cy: number, w: number, h: number, floor: number): void {
    for (let i = 0; i < RING; i++) {
      this.skin[i * 2] = skin[i * 2]! - cx;
      this.skin[i * 2 + 1] = skin[i * 2 + 1]! - cy;
      this.pane[i * 2] = pane[i * 2]! - cx;
      this.pane[i * 2 + 1] = pane[i * 2 + 1]! - cy;
    }
    Object.assign(this, { x: cx, y: cy, w, h, floor });
  }

  /** Where it is, how large, which way it flies. */
  at(since: number, p: Point & { size: number; rot: number }): void {
    const u = clamp01(since / FLIGHT);
    this.path(u, p);
    const [x, y] = [p.x, p.y];
    this.path(Math.min(1, u + 0.012), p);
    let rot = Math.atan2(p.y - y, p.x - x);
    // On the way out it has not turned yet, and at the end there is no strength left for it.
    rot = Math.atan2(Math.sin(rot), Math.cos(rot)) * ramp(u, 0.02, 0.16) * (1 - ramp(u, 0.86, 1));
    p.x = x;
    p.y = y;
    p.rot = rot + 0.16 * Math.sin(since * 37) * (1 - u);
    p.size = (1 + 0.1 * Math.sin(Math.min(1, u * 12) * Math.PI)) * lerp(1, 0.14, Math.pow(u, 0.45));
  }

  private path(u: number, p: Point): void {
    const free = Math.sin(Math.PI * Math.pow(u, 0.8));
    const a = u * Math.PI * 2 * 1.9;
    p.x = lerp(this.x, -this.w * 0.42, u) + this.w * 0.42 * Math.sin(a) * free;
    p.y = lerp(this.y, this.floor - this.h * 0.03, Math.pow(u, 1.6)) - this.h * (0.02 * free + 0.17 * (1 - Math.cos(a)) * free);
  }

  /** Both rings where they are in flight: for the landing. */
  rings(since: number, skin: Float64Array, pane: Float64Array): void {
    this.at(since, at);
    for (const [from, to] of [[this.skin, skin], [this.pane, pane]] as const) for (let i = 0; i < RING; i++) this.turn(from, i, since, to, i * 2);
  }

  private turn(ring: Float64Array, i: number, since: number, out: { [n: number]: number }, k: number): void {
    const u = clamp01(since / FLIGHT);
    const c = Math.cos(at.rot);
    const s = Math.sin(at.rot);
    // The faster it flies the longer it gets; the emptier it is the more it flaps.
    const wave = 1 + (0.03 + 0.17 * u) * Math.sin(i * TURN * 5 + since * 31) + 0.07 * u * Math.sin(i * TURN * 9 - since * 23);
    const slim = ramp(u, 0, 0.1) * (1 - ramp(u, 0.9, 1));
    const x = ring[i * 2]! * at.size * wave * (1 + 0.22 * slim);
    const y = ring[i * 2 + 1]! * at.size * wave * (1 - 0.2 * slim);
    out[k] = at.x + x * c - y * s;
    out[k + 1] = at.y + x * s + y * c;
  }

  draw(b: InkBatch, art: BellyArt, since: number, g: number, line: number): void {
    const u = clamp01(since / FLIGHT);
    // What it has left behind, first.
    for (let k = 0; k < 16; k++) {
      const ago = (k + 1) * 0.055;
      if (since - ago < 0) continue;
      this.at(since - ago, at);
      const old = ago / 0.9;
      b.pic(art.pics.puff, { x: at.x - Math.cos(at.rot) * this.w * 0.42 * at.size, y: at.y - Math.sin(at.rot) * this.w * 0.42 * at.size, rot: k * 1.7, sx: g * (0.8 + 1.4 * old) * (1 - old) * (1.1 - 0.4 * u) * (0.8 + 0.4 * hash(k)) });
    }
    this.at(since, at);
    const c = Math.cos(at.rot);
    const s = Math.sin(at.rot);
    const place = (x: number, y: number): [number, number] => [at.x + (x * c - y * s) * at.size, at.y + (x * s + y * c) * at.size];

    // The torn end flaps behind it.
    const tail: number[] = [];
    for (let k = 0; k <= 7; k++) tail.push(...place(-this.w * (0.4 + 0.055 * k), this.h * (0.1 + 0.018 * k * Math.sin(since * 52 + k * 1.3))));
    const wide = [150, 120, 96, 84, 84, 92, 110, 122].map((v) => v * g * at.size * 0.6);
    b.ribbon(tail, wide.map((v) => v + 5 * line), INK);
    b.ribbon(tail, wide, mix(RUBBER, PINK, 0.4), 0, 0.2);

    // The frame, and the window: now one can see the sky through it.
    const ring: number[] = [];
    const pane: number[] = [];
    let last = -1;
    const low = this.h * at.size * 0.5;
    const tone = (y: number): number => clamp01(0.12 + (0.55 * (y - at.y)) / low);
    const red = mix(TOMATO, PINK, 0.12);
    for (let i = 0, k = 0; i <= RING; i += 3, k += 2) {
      this.turn(this.skin, i % RING, since, ring, k);
      this.turn(this.pane, i % RING, since, pane, k);
      const c1 = b.corner(ring[k]!, ring[k + 1]!, 0, 0, 0, 0, 4, red, 1, 0, tone(ring[k + 1]!), 0);
      b.corner(pane[k]!, pane[k + 1]!, 0, 0, 0, 0, 4, red, 1, 0, tone(pane[k + 1]!) * 0.6, 0);
      if (last >= 0) {
        b.tri(last, last + 1, c1);
        b.tri(last + 1, c1 + 1, c1);
      }
      last = c1;
    }
    b.area(pane.slice(0, -2), mix(PINK, PAPER, 0.3), (_x, y) => clamp01(0.05 + (0.4 * (y - at.y)) / low), 0.62);
    b.ribbon(ring, 5.5 * line, INK);
    b.ribbon(pane, 4 * line, INK);
    b.ribbon(pane, 1.8 * line, mix(PINK, PAPER, 0.4));
    for (const [name, x, y, r] of [['patch0', -0.3, -0.36, 0.3], ['navel', 0.02, 0.18, 0], ['tin', 0.24, -0.44, 0.35], ['patch1', 0.43, -0.16, 1]] as const) {
      const [px, py] = place(this.w * x, this.h * y);
      b.pic(art.pics[name], { x: px, y: py, rot: at.rot + r, sx: (name === 'tin' ? 1.4 : g) * at.size * 1.1 });
    }
    const shine: number[] = [];
    for (let k = 0; k <= 8; k++) shine.push(...place(-this.w * (0.33 - 0.045 * k), -this.h * (0.14 + 0.16 * Math.sin((k / 8) * 1.5))));
    b.ribbon(shine, [1, 9, 13, 14, 14, 13, 11, 8, 1].map((v) => v * g * at.size), PAPER);
    // The motto stays on the hem, the right way up for whoever flies along.
    const half = art.mottoWidth / 2;
    b.bent(art.pics.motto, 24, 1, (x, y, r) => {
      const i = RING * (0.715 - (0.1 * x) / half);
      const k = Math.floor(i);
      this.turn(this.skin, k, since, p0, 0);
      this.turn(this.skin, k + 1, since, p0, 2);
      this.turn(this.pane, k, since, p0, 4);
      this.turn(this.pane, k + 1, since, p0, 6);
      const [f, t] = [i - k, 0.45 - (y / 60) * 0.62];
      r.x = lerp(lerp(p0[0]!, p0[2]!, f), lerp(p0[4]!, p0[6]!, f), t);
      r.y = lerp(lerp(p0[1]!, p0[3]!, f), lerp(p0[5]!, p0[7]!, f), t);
    });
  }
}

const TURN = (Math.PI * 2) / RING;
const at = { x: 0, y: 0, size: 1, rot: 0 };
const p0: number[] = [];
