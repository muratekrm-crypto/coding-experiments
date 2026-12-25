import { MONEY } from '../core/data/text.ts';
import { approach, Spring } from '../engine/spring.ts';
import { poly } from '../render/ink.ts';
import { INK, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { clamp01, lerp, numberWidth, outBack, printNumber, ramp, smooth, type Desk, type Rect } from './kit.ts';
import { short, type HudModel } from './model.ts';
import { widthOf } from './prints.ts';

/** Seconds that the cloud falls into the crowd, and that a torn one leaves its number hanging. */
const FALL = 0.42;
const TORN = 1.3;
/** Seconds that a slip hangs beside the star. */
const GAIN = 1.5;

/**
 * What the driver dreams of: a cloud over the cab with what pulling away now would bring, and on it a star with how many times the
 * plain fare that is. Every passenger makes it bigger; from the middle on it swells fast. When the bus pulls away the cloud drops into the
 * crowd, and out of it come the coins. A burst tears it: the number is crossed out.
 */
export class Dream {
  /** The head that dreams. Move it with the bus. */
  readonly head = { x: 1545, y: 318 };
  /** Who dreams is to the left of the cloud, and not to the right. */
  left = false;
  /** Middle of the cloud, without its swelling. */
  readonly at = { x: 1478, y: 100, scale: 1 };
  readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  private readonly size = new Spring(0, { freq: 2.6, damping: 0.42 });
  private readonly star = new Spring(0, { freq: 3.4, damping: 0.3 });
  private worth = 0;
  private shown = 0;
  private cram = 1;
  private greed = 0;
  private there = 0;
  private strain = 0;
  private gone = 9;
  /** Where it has gone to pieces. */
  private readonly end = { x: 0, y: 0 };
  private fall: { t: number; to: () => { x: number; y: number } } | null = null;
  private torn = { t: 99, worth: 0 };
  /** For somebody who does not know yet what the number is: a sign under it says so. */
  tell = false;
  /** As long as there is no star, the sign says what would bring one. */
  coax = false;
  private told = 0;
  private words: string = MONEY.go;
  /** What it was worth before the scream: in there people fall out, and the number that somebody has seen is this one. */
  private before = 0;
  /** For the star. */
  private explained = 0;
  /** What a row of perfect shoves has added to the star, as long as it hangs beside it. `rows`: how often, for at first it says why. */
  private flair = 0;
  private gain = { t: 9, words: '' };
  private rows = 0;

  update(dt: number, m: HudModel): void {
    const on = m.boarding && m.worth > 0;
    if (on) {
      if (m.worth > this.worth) this.size.kick(1.1 + 1.3 * this.greed);
      if (m.cram > this.cram + 0.04) this.star.kick(3);
      if (m.flair > this.flair + 0.01) {
        const more = `+${(m.flair - this.flair).toFixed(1)}`;
        this.gain = { t: 0, words: this.rows++ < 8 ? `${MONEY.row} ${more}` : more };
        this.star.kick(5);
      }
      this.flair = m.flair;
      this.worth = m.worth;
      this.cram = m.cram;
      if (!m.scream) this.before = m.worth;
    } else {
      this.worth = Math.min(this.worth, m.worth);
      this.flair = 0;
    }
    this.gain.t += dt;
    this.greed = approach(this.greed, clamp01((m.cram - 1) / 2), 0.1, dt);
    this.there = approach(this.there, on ? 1 : 0, on ? 0.12 : 0.05, dt);
    this.size.target = on ? 0.64 + 0.2 * this.greed : this.size.target;
    this.star.target = on ? ramp(m.cram, 1.02, 1.1) * (0.76 + 0.44 * this.greed) : 0;
    this.shown = approach(this.shown, this.worth, 0.05, dt);
    if (Math.abs(this.shown - this.worth) < 0.6) this.shown = this.worth;
    this.strain = m.strain;
    this.gone += dt;
    this.torn.t += dt;
    const loose = this.coax && m.cram < 1.06;
    const words = loose ? MONEY.fuller : MONEY.go;
    // One board makes way for the other.
    this.told = approach(this.told, (this.tell || loose) && on && m.mayPullAway && words === this.words ? 1 : 0, 0.08, dt);
    if (this.told < 0.03) this.words = words;
    this.explained = approach(this.explained, (this.tell || this.coax) && on && m.cram >= 1.06 ? 1 : 0, 0.08, dt);
    if (this.fall) {
      this.there = 1;
      this.fall.t += dt;
      if (this.fall.t >= FALL) {
        this.pop(this.fall.to());
        this.fall = null;
      }
    }
    this.size.step(dt);
    this.star.step(dt);
  }

  /** The bus has pulled away, and it comes true: down it falls, to where the people are. False = there is no cloud. */
  drop(to: () => { x: number; y: number }): boolean {
    if (this.there < 0.3) return false;
    this.fall = { t: 0, to };
    return true;
  }
  /** The bus has burst: this will not be paid. Returns how much it would have been. */
  tear(): number {
    const worth = this.there > 0.3 ? Math.round(this.before) : 0;
    if (worth > 0) this.torn = { t: 0, worth };
    this.pop(this.at);
    return worth;
  }
  private pop(at: { x: number; y: number }): void {
    this.end.x = at.x;
    this.end.y = at.y;
    this.gone = 0;
    this.there = 0;
  }

  draw(desk: Desk): void {
    const { back: b, art, time: t } = desk;
    const s = this.at.scale;
    const greed = this.greed;
    if (this.gone < 0.28) {
      const u = this.gone / 0.28;
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.3;
        b.pic(art.pic.blob!, { x: this.end.x + Math.cos(a) * (70 + 90 * u) * s, y: this.end.y + Math.sin(a) * (30 + 60 * u) * s, rot: i, sx: s * 1.1 * (1 - u) });
      }
    }
    this.drawTorn(desk);
    const down = this.fall ? this.fall.t / FALL : 0;
    const goal = this.fall?.to();
    const k = this.size.value * s * this.there * (1 - 0.3 * down);
    if (this.there < 0.04) {
      this.rect.width = 0;
      return;
    }
    const nerve = ramp(this.strain, 0.8, 1);
    let x = this.at.x + 5 * Math.sin(t * 0.9) * s + nerve * 3 * Math.sin(t * 57);
    let y = this.at.y + 4 * Math.sin(t * 1.3) * s + nerve * 2.4 * Math.sin(t * 66);
    if (goal) {
      x = lerp(x, goal.x, smooth(down));
      y = lerp(y, goal.y, down * down) - 50 * s * Math.sin(Math.min(1, down * 2) * Math.PI);
    }
    // From the head up to the cloud.
    const foot = this.left ? { x: x - 150 * k, y: y + 56 * k } : { x: x + 104 * k, y: y + 66 * k };
    for (let i = 0; i < 3 && !goal; i++) {
      const u = (i + 0.35) / 3;
      b.pic(art.pic.blob!, { x: lerp(this.head.x, foot.x, u) + 9 * Math.sin(u * 5 + t), y: lerp(this.head.y, foot.y, u), rot: 0.2 * Math.sin(t + i), sx: (0.26 + 0.24 * u) * s * this.there });
    }
    b.pic(art.pic.cloud!, { x, y, rot: 0.015 * Math.sin(t * 0.7), sx: k * (1 + 0.012 * Math.sin(t * 1.7)), sy: k });
    this.rect.x = x - 170 * k;
    this.rect.y = y - 100 * k;
    this.rect.width = 340 * k;
    this.rect.height = 200 * k;

    // Stacks of coins grow in it, left of the number.
    const text = short(Math.round(this.shown));
    const size = Math.min(76, (76 * 162) / Math.max(1, numberWidth(art, text, 76))) * k;
    const wide = numberWidth(art, text, size);
    const coins = Math.min(15, Math.round(2.6 * Math.log2(1 + this.shown / 14)));
    const pile = 62 * k;
    const x0 = x - (wide + pile) / 2 - 20 * k;
    const base = y + 46 * k;
    for (let i = 0; i < coins; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = x0 + (14 + [0, 30, 15][col]!) * k;
      const cy = base - ([4, 4, -5][col]! + row * 12.5) * k;
      b.pic(art.pic.coin!, { x: cx + 2 * Math.sin(i * 3) * k, y: cy, sx: 0.62 * k, sy: 0.32 * k });
    }
    printNumber(desk, 'i', text, x0 + pile, y + 41 * k, size, s);

    const big = this.star.value * s * this.there * (1 + 0.05 * greed * Math.sin(t * (4 + 7 * greed)));
    if (big > 0.05) {
      const [sx, sy] = [x + 136 * k, y - 62 * k];
      const rot = -0.12 + 0.06 * Math.sin(t * 2.2) + nerve * 0.06 * Math.sin(t * 41);
      b.pic(art.pic.star!, { x: sx, y: sy, rot: rot + 0.1 * Math.sin(t * 0.8), sx: big });
      const times = `×${this.cram.toFixed(1)}`;
      const w = numberWidth(art, times, 37 * big);
      printNumber(desk, 'n', times, sx - (w / 2) * Math.cos(rot) - 9 * big * Math.sin(-rot), sy - (w / 2) * Math.sin(rot) + 13 * big, 37 * big, s, { rot });
      if (this.explained > 0.05) {
        const half = widthOf(MONEY.tight, 26, 'Tabela Display') / 2 + 11;
        const pic = desk.prints.get('tight', [-half - 8, -24, half + 10, 24], (p) => void p.solid(poly(-half, -16, half, -17, half + 1, 16, -half + 1, 15), PAPER, 4.4, { shade: 0 }).text(MONEY.tight, 0, 9, 26, TOMATO));
        desk.backPrint.pic(pic, { x: sx + 14 * big, y: sy + 47 * big, rot, sx: s * outBack(this.explained, 1.4) });
      }
    }
    if (this.gain.t < GAIN && !goal) this.raise(desk, x, y, k, s);
    if (this.told > 0.02 && !goal) this.sign(desk, x - 18 * s, y + (84 * this.size.value + 10) * s, s);
  }

  /** A row of perfect shoves makes the star grow: how much, on a slip that flies up to it from the side of the door. */
  private raise(desk: Desk, x: number, y: number, k: number, s: number): void {
    const { t, words } = this.gain;
    const half = widthOf(words, 31, 'Tabela Display') / 2 + 13;
    const pic = desk.prints.get(`gain ${words}`, [-half - 8, -30, half + 10, 26], (p) => void p.solid(poly(-half, -21, half, -23, half + 2, 17, -half + 1, 19), SUNFLOWER, 5, { shade: 0 }).text(words, 0, 9, 31, INK));
    const come = outBack(clamp01(t / 0.22), 1.6);
    const off = smooth(clamp01((t - GAIN + 0.3) / 0.3));
    // In the street the cloud has sky to its left, over the bus of Act II to its right.
    const side = this.left ? 1 : -1;
    const from = x + side * (180 * k + half * s);
    desk.frontPrint.pic(pic, { x: lerp(from + side * 60 * s * (1 - come), x + 120 * k, off), y: lerp(y - (this.left ? 6 : 34) * k, y - 62 * k, off), rot: -0.05, sx: s * come * (1 - off) });
  }

  /** What it is: said on a small board that hangs from it. */
  private sign(desk: Desk, x: number, y: number, s: number): void {
    const size = 29;
    const { words } = this;
    const half = widthOf(words, size, 'Tabela Display') / 2 + 16;
    const pic = desk.prints.get(`dream ${words}`, [-half - 8, -30, half + 10, 28], (p) => {
      p.solid(poly(-half, -22, half, -23, half + 1, 19, -half + 1, 20), TURQUOISE, 5, { shade: 0 }).text(words, 0, 9, size, PAPER);
    });
    const k = outBack(this.told, 1.4);
    for (const dx of [-0.6, 0.6]) desk.back.ribbon([x + half * dx * s, y - 34 * s, x + half * dx * s, y - 14 * s], 2 * s * this.told, INK);
    desk.backPrint.pic(pic, { x, y, rot: 0.025 * Math.sin(desk.time * 1.9), sx: s * k });
    this.rect.height = Math.max(this.rect.height, y + 24 * s - this.rect.y);
    this.rect.x = Math.min(this.rect.x, x - half * s);
  }

  /** What could have been: the number, struck through, until it drops out of the picture. */
  private drawTorn(desk: Desk): void {
    const { t, worth } = this.torn;
    if (t > TORN) return;
    const s = this.at.scale;
    const text = short(Math.round(worth));
    const size = 74 * s * outBack(clamp01(t / 0.16), 2);
    const w = numberWidth(desk.art, text, size);
    const off = clamp01((t - TORN + 0.5) / 0.5);
    const rot = -0.05 + 0.4 * off * off;
    const [x, y] = [this.at.x - w / 2, this.at.y + 24 * s + 900 * s * off * off];
    printNumber(desk, 'n', text, x, y, size, s, { rot, front: true });
    const strike = clamp01((t - 0.22) / 0.14);
    if (strike <= 0) return;
    const [x0, y0, x1, y1] = [x - 22 * s, y + 4 * s, x + w + 20 * s, y - 52 * s];
    const line = [x0, y0, lerp(x0, x1, strike), lerp(y0, y1, strike)];
    const pic = desk.prints.get(`strike:${Math.round(w / s / 20)}`, [-10, -70, w / s + 60, 30], (p) => {
      p.line([0, 0, w / s + 42, -56], 19, { ends: [0.8, 0.4] }).line([1, 0, w / s + 41, -56], 11, { ends: [0.8, 0.4], color: TOMATO });
    });
    if (strike >= 1) desk.frontPrint.pic(pic, { x: x0, y: y0, rot: rot + 0.05 });
    else desk.front.ribbon(line, 6 * s, TOMATO);
  }
}
