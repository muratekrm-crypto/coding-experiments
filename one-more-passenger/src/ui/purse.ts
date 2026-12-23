import { approach, Spring } from '../engine/spring.ts';
import { clamp01, drawNumber, hash, lerp, numberWidth, smooth, type Desk } from './kit.ts';
import { short, type HudModel } from './model.ts';

/** Seconds that spent coins are in the air. */
const SPEND = 0.34;

/**
 * The fares: a dotted purse that snaps at coins, and what is in it. The rules book money at once; here it counts only when it has
 * landed: `expect(total)` when a payout begins, `land(amount)` for each coin, `settle()` at the end.
 */
export class Purse {
  /** Middle of its foot. */
  readonly at = { x: 1612, y: 1066, scale: 1 };
  /** ATTACH: where coins fly to; give this very object to `fx.pay({ to })` and `fx.sweep({ to })`. */
  readonly mouth = { x: 0, y: 0 };
  private coming = 0;
  private money = 0;
  private shown = 0;
  private fresh = true;
  private readonly squash = new Spring(0, { freq: 4.4, damping: 0.24 });
  private readonly open = new Spring(0, { freq: 5, damping: 0.4 });
  private readonly hop = new Spring(0, { freq: 4.6, damping: 0.3 });
  private readonly shudder = new Spring(0, { freq: 7, damping: 0.13 });
  private openFor = 0;
  private readonly spent: { x: number; y: number; t: number; s: number }[] = [];
  private n = 0;

  /** So much is on its way: it is in the model already, but not in the purse. */
  expect(total: number): void {
    this.coming += total;
    this.openFor = Math.max(this.openFor, 0.8);
  }
  land(amount: number): void {
    this.coming = Math.max(0, this.coming - amount);
    this.openFor = 0.5;
    this.squash.kick(6);
    this.hop.kick(-420);
  }
  /** Not enough: it opens and shows how little there is. */
  short(): void {
    this.openFor = 0.4;
    this.shudder.kick(60);
    this.hop.kick(-260);
  }
  settle(): void {
    this.coming = 0;
  }
  /** Coins jump from the purse to a price tag. */
  spend(x: number, y: number, n = 7): void {
    this.openFor = 0.5;
    this.squash.kick(-9);
    for (let i = 0; i < n; i++) this.spent.push({ x, y, t: -i * 0.032, s: ++this.n });
  }

  update(dt: number, m: HudModel): void {
    this.money = Math.max(0, m.money - this.coming);
    if (this.fresh) this.shown = this.money;
    this.fresh = false;
    // Whole coins, faster the further it has to go.
    this.shown = approach(this.shown, this.money, 0.045, dt);
    if (Math.abs(this.shown - this.money) < 0.6) this.shown = this.money;
    this.openFor -= dt;
    this.open.target = this.openFor > 0 ? 1 : 0;
    this.squash.step(dt);
    this.open.step(dt);
    this.hop.step(dt);
    this.shudder.step(dt);
    for (const c of this.spent) c.t += dt;
    let j = 0;
    for (const c of this.spent) if (c.t < SPEND) this.spent[j++] = c;
    this.spent.length = j;
    this.mouth.x = this.at.x;
    this.mouth.y = this.at.y - 92 * this.at.scale;
  }

  draw(desk: Desk): void {
    const { back: b, art } = desk;
    const { y, scale } = this.at;
    const x = this.at.x + this.shudder.value * 8 * scale;
    const q = this.squash.value * 0.16;
    const fat = 0.8 + 0.2 * clamp01(Math.log10(1 + this.shown) / 4.4);
    const sx = scale * fat * (1 + q * 0.6);
    const sy = scale * fat * (1 - q);
    const gape = 1 + 0.16 * this.open.value;
    b.pic(art.pic.purseBack!, { x, y, sx: sx * (1 + 0.05 * this.open.value), sy: sy * gape });
    // More coins look out the more there are.
    const n = Math.min(9, Math.ceil(Math.log2(1 + this.shown / 25)));
    for (let i = 0; i < n; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2;
      const col = row === 0 ? i - 1.5 : row === 1 ? i - 5 : i - 7.5;
      b.pic(art.pic.coin!, { x: x + col * 23 * sx, y: y - (66 + row * 15 + 4 * this.open.value) * sy + 3 * Math.sin(i * 5), rot: 0.5 * Math.sin(i * 4.1), sx: 0.78 * scale });
    }
    b.pic(art.pic.purseFront!, { x, y, sx, sy });
    const text = short(Math.round(this.shown));
    // A long number is written smaller: it ends before the window does.
    const size = Math.min(74 * scale, (74 * this.room) / Math.max(1, numberWidth(art, text, 74)));
    drawNumber(b, art, 'n', text, x + 84 * scale, y - 14 * scale, size, { rot: -0.03, sy: 1 + this.hop.value * 0.004, hop: (i) => (i === text.length - 1 ? -Math.min(0, this.hop.value) : -Math.min(0, this.hop.value) * 0.3) });
    this.width = numberWidth(art, text, size);
    // On their way to the tag.
    for (const c of this.spent) {
      if (c.t < 0) continue;
      const u = clamp01(c.t / SPEND);
      const k = smooth(u);
      desk.front.pic(art.pic.coin!, {
        x: lerp(this.mouth.x, c.x, k) + (hash(c.s) - 0.5) * 40 * Math.sin(u * Math.PI), y: lerp(this.mouth.y + 30, c.y, k) - Math.sin(u * Math.PI) * (90 + 50 * hash(c.s + 3)) * scale,
        rot: u * 5, sx: 0.8 * scale * (0.35 + 0.65 * Math.abs(Math.cos(u * 9 + c.s))), sy: 0.8 * scale,
      });
    }
  }
  width = 0;
  /** From the first figure to the edge of the window. */
  room = 260;
}
