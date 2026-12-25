import { approach, Spring } from '../engine/spring.ts';
import { BIG, BIG_CAP, BIG_STEP, DRAWINGS } from './art.ts';
import { clamp01, hash, ramp, sliceX, type Desk, type Rect } from './kit.ts';
import { HEADS } from '../core/data/text.ts';
import { commas, type HudModel } from './model.ts';
import { PAPER, SUNFLOWER } from '../render/palette.ts';

const COMMA = BIG * 0.3;
/** Seconds until a new figure has its full height. It is there at once: a number must be readable in every single picture. */
const ROLL = 0.09;
/** The highest hop of a figure. */
const HOP = 34;

interface Digit {
  now: string;
  /** 0 = the new one is only coming in .. 1 = it is there. */
  roll: number;
  wait: number;
  y: Spring;
  squash: Spring;
  lean: Spring;
}

/**
 * The star: how many are aboard. Figures hop when somebody gets in, stand close when it is tight and get the shakes before the end.
 * They are paper with tomato sides; a flushed face comes through as the strain rises.
 */
export class Count {
  /** Middle of the foot of the number, and the room it has. */
  readonly at = { x: 260, y: 214, width: 430, scale: 1 };
  /** What it covers, for others to keep clear of. */
  readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  /** It speaks of a small bus inside of a big one. */
  within = false;
  private value = 0;
  private strain = 0;
  private air = 0;
  /** How full the bus is, as the red stroke under the number shows it. */
  private fill = 0;
  private scream = false;
  private size = 1;
  /** From right to left: units first, so that a place stays the same place. */
  private readonly digits: Digit[] = [];
  private readonly drops: { x: number; y: number; vx: number; vy: number; t: number; s: number }[] = [];
  private dropDue = 0;
  private seed = 1;
  private fresh = true;
  /** The record as this trip began, and whether it has fallen. */
  private best = Infinity;
  private ahead = false;
  private readonly cheer = new Spring(0, { freq: 3, damping: 0.25 });

  update(dt: number, m: HudModel): void {
    this.air = m.air;
    this.scream = m.scream;
    this.fill = approach(this.fill, clamp01(m.fill), 0.09, dt);
    this.strain = approach(this.strain, m.boarding ? m.strain : Math.min(m.strain, 0.3), 0.08, dt);
    const text = [...commas(m.count)].reverse();
    if (!m.boarding || this.best === Infinity) this.best = m.goal?.best ?? Infinity;
    this.within = m.above.length > 0;
    const ahead = this.within ? false : m.boarding ? m.count > this.best && this.best > 0 : this.ahead && m.count > 0;
    if (ahead && (!this.ahead || m.count > this.value)) this.cheer.kick(this.ahead ? 9 : 22);
    this.ahead = ahead;
    this.cheer.step(dt);
    if (m.count !== this.value || this.fresh) {
      const up = m.count > this.value && !this.fresh;
      const much = Math.min(1.6, 0.85 + 0.12 * Math.abs(m.count - this.value));
      text.forEach((c, i) => {
        const d = this.digits[i];
        if (!d) {
          this.digits[i] = { now: c, roll: this.fresh ? 1 : 0, wait: 0, y: new Spring(0, { freq: 3.4, damping: 0.34 }), squash: new Spring(0, { freq: 4.6, damping: 0.26 }), lean: new Spring(0, { freq: 3, damping: 0.2 }) };
        } else if (d.now !== c) {
          d.now = c;
          d.roll = 0;
          d.wait = i * 0.045;
        }
        if (up) {
          // The units jump, the others are nudged by them.
          const k = much / (1 + i * 0.9);
          this.digits[i]!.y.kick(-1050 * k);
          this.digits[i]!.squash.kick(-6 * k);
          this.digits[i]!.lean.kick((i % 2 ? 1 : -1) * 1.5 * k);
        }
      });
      this.digits.length = text.length;
      this.value = m.count;
      this.fresh = false;
    }
    for (const d of this.digits) {
      d.wait -= dt;
      if (d.wait <= 0) d.roll = Math.min(1, d.roll + dt / ROLL);
      d.y.step(dt);
      d.squash.step(dt);
      d.lean.step(dt);
      // They land on their feet.
      if (d.y.value > 0) {
        d.squash.kick(d.y.velocity * 0.008);
        d.y.value = 0;
        d.y.velocity *= -0.3;
      }
    }
    const wide = this.digits.reduce((w, d) => w + (d.now === ',' ? COMMA : BIG_STEP), 0);
    this.size = approach(this.size, Math.min(1, this.at.width / this.at.scale / wide), 0.07, dt);

    // Sweat, from the strain on that the eyes of the bus pop out.
    const fear = ramp(this.strain, 0.66, 0.98);
    this.dropDue -= dt * fear * 9;
    if (this.dropDue < 0 && fear > 0.05) {
      this.dropDue = 1;
      const s = hash(++this.seed);
      const side = s < 0.5 ? -1 : 1;
      const half = (wide * this.size * this.at.scale) / 2;
      this.drops.push({ x: this.at.x + side * half * (0.7 + 0.35 * hash(this.seed + 9)), y: this.at.y - BIG_CAP * this.size * this.at.scale * (0.6 + 0.45 * hash(this.seed + 5)), vx: side * (90 + 130 * s), vy: -180 - 160 * hash(this.seed + 2), t: 0, s: 0.9 + 0.5 * s });
    }
    for (const p of this.drops) {
      p.t += dt;
      p.vy += 1100 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    let j = 0;
    for (const p of this.drops) if (p.t < 0.75) this.drops[j++] = p;
    this.drops.length = j;
  }

  draw(desk: Desk): void {
    const { back: b, art, time: t } = desk;
    const k = this.size * this.at.scale;
    // A long number gets narrow and tall, as on a circus bill.
    const tall = Math.pow(this.size, -0.36);
    const { strain, air } = this;
    const fear = ramp(strain, 0.5, 1);
    const tight = 1 - 0.1 * ramp(strain, 0.25, 0.9);
    let wide = 0;
    for (const d of this.digits) wide += (d.now === ',' ? COMMA : BIG_STEP) * tight;
    let x = this.at.x + (wide * k) / 2;
    const shake = this.scream ? 7 : 3.2 * ramp(strain, 0.72, 1);
    this.rect.x = this.at.x - (wide * k) / 2 - 12;
    this.rect.width = wide * k + 30;
    this.rect.y = this.at.y - BIG_CAP * k * tall - 30;
    this.rect.height = BIG_CAP * k * tall + 80;

    // The stroke under it is painted red as far as the bus is full: two places at once for an auntie, and back again when the bus gets longer.
    const { fill } = this;
    const under = { x: this.at.x + 3, y: this.at.y + 38 * this.at.scale, sx: this.at.scale * 0.94, sy: this.at.scale };
    b.pic(art.pic.trough!, under);
    if (fill > 0.01) b.pic(sliceX(art.pic.stroke!, 0, 0.04 + 0.92 * fill), under);
    // More than ever before: the sign under it says so, and every one on top gives it a knock.
    const word = this.within ? HEADS.inside : this.fill > 0.965 ? HEADS.full : this.ahead ? HEADS.record : HEADS.aboard;
    const label = desk.prints.get(word, [-150, -34, 150, 18], (p) => void p.text(word, 0, 0, 33, word === HEADS.record ? SUNFLOWER : PAPER, { shadow: 2.4 }));
    desk.backPrint.pic(label, { x: this.at.x, y: this.at.y + 50 * this.at.scale, rot: 0.03 * this.cheer.value, sx: this.at.scale * (1 + 0.12 * this.cheer.value) });

    // Drawn from the right; the ones on the left lie on top, as if they leaned back against the pushing.
    this.digits.forEach((d, i) => {
      const comma = d.now === ',';
      const w = (comma ? COMMA : BIG_STEP) * tight * k;
      x -= w;
      const mid = x + w / 2 + shake * Math.sin(t * 61 + i * 2.1);
      // Up to so far they hop: the top of the picture cuts no figure off.
      const hop = d.y.value < 0 ? -HOP * Math.tanh(-d.y.value / HOP) : d.y.value;
      const foot = this.at.y + (hop + shake * 0.7 * Math.sin(t * 73 + i * 4)) * k;
      const odd = i % 2 ? 1 : -1;
      const rot = d.lean.value * 0.12 + odd * (0.02 + 0.05 * fear) + fear * 0.03 * Math.sin(t * 17 + i * 1.9);
      // With the lungs of the crowd: wide and low, thin and tall.
      const puff = 0.022 * air * (0.4 + strain);
      const sq = Math.max(-0.4, Math.min(0.4, d.squash.value * 0.16));
      const sx = k * (1 + puff + sq * 0.8 - 0.03 * fear);
      const sy = k * tall * (1 - puff * 0.6 - sq + 0.05 * fear);
      const roll = clamp01(d.roll);
      const half = comma ? COMMA / 2 : BIG_STEP / 2;
      const name = comma ? ',' : `${d.now}_${i % DRAWINGS}`;
      // The new one springs up from the floor.
      const place = { x: mid - half * sx, y: foot, rot, sx, sy: sy * (0.66 + 0.34 * roll) };
      b.pic(art.pic[`d${name}`]!, place);
      const hot = ramp(strain, 0.62, 1) * (0.72 + 0.28 * Math.sin(t * 11));
      if (hot > 0.02) b.pic(art.pic[`h${name}`]!, place, hot);
    });
    for (const p of this.drops) b.pic(art.pic.drop!, { x: p.x, y: p.y, rot: Math.atan2(p.vy, p.vx) - Math.PI / 2, sx: p.s * Math.min(1, (0.75 - p.t) * 8) });
  }
}
