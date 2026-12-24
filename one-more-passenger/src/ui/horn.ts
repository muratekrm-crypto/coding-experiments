import { approach, Spring } from '../engine/spring.ts';
import { INK, PAPER, SUNFLOWER } from '../render/palette.ts';
import { rrect } from '../render/ink.ts';
import { ramp, type Desk } from './kit.ts';
import type { HudModel } from './model.ts';

/** Its size against the picture of the part. */
const SIZE = 1.75;

/**
 * "Everybody breathe out!", where the cab is out of the picture: the horn looks in at the right edge, and whoever presses it (or M) blows it.
 * It is there while it can be blown; afterwards it goes back, until the next stop.
 */
export class Horn {
  /** Its middle when it is all in, on the screen. */
  readonly at = { x: 1800, y: 470, scale: 1 };
  hot = false;
  private readonly come = new Spring(0, { freq: 2.6, damping: 0.55 });
  private readonly hop_ = new Spring(0, { freq: 6, damping: 0.2 });
  private part: string | null = null;
  /** How much it would help now, 0..1. */
  private need = 0;
  private blown = 9;

  get there(): boolean {
    return this.part !== null && this.come.value > 0.6;
  }
  hit(x: number, y: number): boolean {
    return this.there && Math.hypot(x - this.at.x, y - this.at.y) < 96 * this.at.scale;
  }
  /** It sounds: once. */
  blow(): void {
    this.hop_.kick(26);
    this.blown = 0;
  }
  /** Not now. */
  twitch(): void {
    this.hop_.kick(9);
  }

  update(dt: number, m: HudModel): void {
    // It sounds before it goes.
    this.blown += dt;
    const on = m.horn !== null;
    if (on) this.part = m.horn;
    this.come.target = on || this.blown < 0.8 ? 1 : 0;
    this.come.step(dt);
    this.hop_.step(dt);
    if (!on && this.come.value < 0.01) this.part = null;
    this.need = approach(this.need, on ? Math.max(ramp(m.strain, 0.45, 0.8), this.hot ? 1 : 0) : 0, 0.15, dt);
  }

  draw(desk: Desk): void {
    const { part, at } = this;
    if (!part || this.come.value < 0.01) return;
    const { front, frontPrint, time: t } = desk;
    const s = at.scale;
    const pic = desk.art.pic[`bolt:${part}`];
    if (!pic) return;
    const k = s * SIZE * (1 + 0.16 * this.hop_.value + (this.hot ? 0.08 : 0) + 0.04 * this.need * Math.sin(t * 9));
    const x = at.x + 260 * s * (1 - this.come.value);
    const rot = 0.05 * Math.sin(t * 1.9) + 0.1 * this.hop_.value;
    const [mx, my] = [(pic.box[0] + pic.box[2]) / 2, (pic.box[1] + pic.box[3]) / 2];
    // The arm that holds it, out of the edge.
    const arm = [x + 26 * s, at.y + 8 * s, x + 90 * s, at.y + 34 * s, x + 220 * s, at.y + 40 * s];
    front.ribbon(arm, 25 * s, INK);
    front.ribbon(arm, 13 * s, SUNFLOWER);
    front.pic(pic, { x: x - mx * k, y: at.y - my * k, sx: k, rot });
    // Rays out of its mouth: now would be good.
    if (this.need > 0.05) for (let i = 0; i < 3; i++) {
      const a = Math.PI + (i - 1) * 0.38 + rot;
      const w = 0.5 + 0.5 * Math.sin(t * 9 + i * 1.4);
      const [r0, r1] = [(122 + 6 * w) * s, (122 + 6 * w + (18 + 16 * w) * this.need) * s];
      const q = [x + Math.cos(a) * r0, at.y + Math.sin(a) * r0, x + Math.cos(a) * r1, at.y + Math.sin(a) * r1];
      front.ribbon(q, [5 * s * this.need, 9 * s * this.need], INK);
      front.ribbon(q, [2 * s * this.need, 4 * s * this.need], PAPER);
    }
    if (this.need < 0.05 && this.come.value < 0.9) return;
    const tin = desk.prints.get('horn:key', [-26, -25, 26, 25], (p) => void p.solid(rrect(-19, -18, 38, 36, 8), PAPER, 5, { shade: 0.35, slip: 0.4 }).text('M', 0, 9, 25, INK, { font: 'Tabela Text', slip: 0 }));
    frontPrint.pic(tin, { x: x + 4 * s, y: at.y + 92 * s, rot: 0.06, sx: s * (1 + 0.12 * this.need) });
  }
}
