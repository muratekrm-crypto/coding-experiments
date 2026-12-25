import { MONEY } from '../core/data/text.ts';
import { approach, Spring } from '../engine/spring.ts';
import { poly } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { clamp01, hash, lerp, numberWidth, outBack, printNumber, sliceX, smooth, type Desk } from './kit.ts';
import { short, type HudModel } from './model.ts';
import { widthOf } from './prints.ts';

/** Seconds that spent coins are in the air. */
const SPEND = 0.34;
/** Seconds that it shows how much has just come in, after the last coin. */
const GAINS = 1.5;
/** After a burst: seconds until the slip says what is lost, and that it stays once the last coin has been found. */
const SAD = 0.55;
const READ = 3.2;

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
  private leanFor = 0;
  /** What has come in just now, and how long that is still to be seen. */
  private gain = 0;
  private gainFor = 0;
  /** The slip of a burst: what would have been paid, what has been picked up so far, since when it is there, and for how long it stays. */
  private lost = 0;
  private found = 0;
  private slip = -1;
  private slipFor = 0;
  /** How far it is out. */
  private out = 0;
  private readonly gainHop = new Spring(0, { freq: 4, damping: 0.3 });
  private readonly tilt = new Spring(0, { freq: 2.6, damping: 0.35 });
  private readonly spent: { x: number; y: number; t: number; s: number }[] = [];
  private n = 0;

  /** So much is on its way: it is in the model already, but not in the purse. */
  expect(total: number): void {
    if (this.coming <= 0) this.gain = 0;
    this.coming += total;
    this.openFor = Math.max(this.openFor, 0.8);
  }
  /** The bus has burst: so much, as the cloud has said, will not be paid. A slip over the purse says it, and under it what of it has been found. Before `expect`. */
  lose(total: number): void {
    this.lost = Math.round(total);
    this.found = 0;
    this.slip = 0;
    this.slipFor = 9;
  }
  land(amount: number): void {
    this.coming = Math.max(0, this.coming - amount);
    if (this.gainFor <= 0) this.gain = 0;
    this.gain += amount;
    this.gainFor = GAINS;
    if (this.slip >= 0) {
      this.found += amount;
      this.slipFor = READ;
    }
    this.gainHop.kick(9);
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
  /** Something can be bought: it leans over to it, open. */
  lean(): void {
    this.leanFor = 1.4;
    this.openFor = 1.2;
    this.hop.kick(-300);
  }
  /** What has landed in it. */
  get landed(): number {
    return this.money;
  }
  settle(): void {
    this.gain += this.coming;
    if (this.slip >= 0 && this.coming > 0) {
      this.found += this.coming;
      this.slipFor = READ;
    }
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
    this.leanFor -= dt;
    this.gainFor -= dt;
    if (this.slip >= 0) {
      this.slip += dt;
      if ((this.slipFor -= dt) <= 0) this.slip = -1;
    }
    this.out = clamp01(this.out + (this.slip > SAD && this.lost > 0 ? dt : -dt) / 0.22);
    this.gainHop.step(dt);
    this.tilt.target = this.leanFor > 0 ? 1 : 0;
    this.tilt.step(dt);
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
    // It leans over to what it can pay for.
    const rot = -0.24 * this.tilt.value;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    b.pic(art.pic.purseBack!, { x, y, rot, sx: sx * (1 + 0.05 * this.open.value), sy: sy * gape });
    // More coins look out the more there are.
    const n = Math.min(9, Math.ceil(Math.log2(1 + this.shown / 25)));
    for (let i = 0; i < n; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2;
      const col = row === 0 ? i - 1.5 : row === 1 ? i - 5 : i - 7.5;
      const [cx, cy] = [col * 23 * sx, -(66 + row * 15 + 4 * this.open.value) * sy + 3 * Math.sin(i * 5)];
      b.pic(art.pic.coin!, { x: x + cx * cos - cy * sin, y: y + cx * sin + cy * cos, rot: 0.5 * Math.sin(i * 4.1), sx: 0.78 * scale });
    }
    b.pic(art.pic.purseFront!, { x, y, rot, sx, sy });
    // The same red stroke with a word under it as under the number of heads: this one is the money.
    const from = x + 84 * scale;
    const label = desk.prints.get('money', [-100, -34, 100, 18], (p) => void p.text(MONEY.purse, 0, 0, 31, PAPER, { shadow: 2.4 }));
    b.pic(art.pic.stroke!, { x: from + 70 * scale, y: y - 11 * scale, sx: 0.55 * scale, sy: 0.84 * scale });
    desk.backPrint.pic(label, { x: from + 70 * scale, y, sx: scale });
    const text = short(Math.round(this.shown));
    // A long number is written smaller: it ends before the window does.
    const size = Math.min(76 * scale, (76 * this.room) / Math.max(1, numberWidth(art, text, 76)));
    const up = -Math.min(0, this.hop.value);
    printNumber(desk, 'n', text, from, y - 40 * scale, size, scale, { rot: -0.03, sy: 1 + this.hop.value * 0.004, hop: (i) => (i === text.length - 1 ? up : up * 0.3) });
    this.width = numberWidth(art, text, size);
    // How much has come in, as long as it comes in.
    const gain = Math.round(this.gain);
    if (this.out > 0) this.drawSlip(desk);
    else if (this.gainFor > 0 && gain > 0) {
      const k = clamp01(this.gainFor / 0.25);
      const big = 56 * scale * (1 + 0.1 * this.gainHop.value) * outBack(k, 1.2);
      printNumber(desk, 'n', `+${short(gain)}`, from + 6 * scale, y - 112 * scale - (1 - k) * 20 * scale, big, scale, { rot: -0.05, color: SUNFLOWER });
    }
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
  /** LOST, and struck out what the cloud has promised; FOUND, and what the neighbours bring: a slip of paper that comes up behind the purse. */
  private drawSlip(desk: Desk): void {
    const { scale: s } = this.at;
    const [w, h, row] = [262, 116, 50];
    const up = outBack(this.out, 1.3);
    const x = this.at.x + 92 * s;
    const y = this.at.y - (128 + 40 * up - 40) * s;
    const place = { x, y, rot: -0.02, sx: s, sy: s * Math.max(0.03, up) };
    const paper = desk.prints.get('lost and found', [-w / 2 - 10, -h - 10, w / 2 + 14, 12], (p) => {
      const [x0, x1] = [-w / 2, w / 2];
      const edge: number[] = [];
      // Torn off below.
      for (let i = 0; i <= 12; i++) edge.push(x1 - (i / 12) * w, i % 2 ? 6 : -2);
      p.solid([...poly(x0, -h, x1, -h - 2), ...edge.flatMap((v, i) => (i % 2 ? [] : [v, edge[i + 1]!, v, edge[i + 1]!]))], PAPER, 5.5, { shade: 0 });
      p.text(MONEY.lost, x0 + 16, -h + 40, 31, TOMATO, { align: 'left' }).text(MONEY.found, x0 + 16, -h + 40 + row, 31, mix(TURQUOISE, INK, 0.35), { align: 'left' });
      p.line([x0 + 14, -h + 52, x1 - 14, -h + 51], 2.6, { color: mix(PAPER, INK, 0.3), press: 0 });
    });
    desk.frontPrint.pic(paper, place);
    if (this.out < 1) return;
    const put = (text: string, line: number, color: number, k = 1): number => {
      const size = Math.min(42, (42 * 128) / Math.max(1, numberWidth(desk.art, text, 42))) * k;
      const wide = numberWidth(desk.art, text, size);
      printNumber(desk, 'i', text, x + (w / 2 - 18 - wide) * s, y + (-h + 41 + row * line) * s, size * s, s, { front: true, color, rot: -0.02 });
      return wide;
    };
    const wide = put(short(this.lost), 0, INK);
    const strike = clamp01((this.slip - SAD - 0.35) / 0.16);
    if (strike > 0) {
      const long = Math.round(wide / 16) * 16 + 18;
      const pic = desk.prints.get(`struck ${long}`, [-8, -26, long + 8, 14], (p) => void p.line([0, 4, long, -14], 6.5, { color: TOMATO, ends: [0.8, 0.5] }));
      desk.frontPrint.pic(sliceX(pic, 0, strike), { x: x + (w / 2 - 9 - long) * s, y: y + (-h + 31) * s, sx: s });
    }
    const found = Math.round(this.found);
    if (found > 0) put(`+${short(found)}`, 1, mix(TURQUOISE, INK, 0.35), 1 + 0.08 * this.gainHop.value);
  }

  width = 0;
  /** From the first figure to the edge of the window. */
  room = 260;
}
