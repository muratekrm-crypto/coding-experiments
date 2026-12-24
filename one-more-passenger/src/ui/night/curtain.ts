import { Container, Texture, type TextureSource } from 'pixi.js';
import type { GameApp } from '../../engine/app.ts';
import { ell, InkBatch, type Pic, PicAtlas, printShop } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { clamp01 } from '../kit.ts';
import { widthOf } from '../prints.ts';
import { CREAM, crescent, NAVY, star } from './art.ts';

export interface CurtainWords {
  title: string;
  /** Under it, larger than the rest: which night. */
  sub: string;
  note: string;
  /** A moon, or the sun that comes after it. */
  moon: boolean;
}

/** Seconds: down, and up; and so long it stays shut at least, for whoever wants to read it. */
const DOWN = 0.5;
const UP = 0.62;
const SHUT = 1.15;
const SLAT = 64;

/**
 * The roller shutter of a shop, painted with a moon: it comes down over the picture, something else is put behind it, and it goes up again. What takes time
 * is done a little in each frame while it is down.
 *
 *   curtain.change({ title, sub, note, moon }, () => begin(other), (ms) => paint(ms));
 */
export class Curtain {
  readonly view = new Container({ label: 'shutter', eventMode: 'none', visible: false });
  private readonly low = new InkBatch(null, 'shutter');
  private poster: { batch: InkBatch; source: TextureSource; pic: Record<string, Pic>; destroy: () => void } | null = null;
  private step: 'away' | 'down' | 'shut' | 'up' = 'away';
  private t = 0;
  private time = 0;
  private swap: () => void = () => {};
  private work: (ms: number) => number = () => 1;
  private swapped = false;
  private done = 0;
  private bounce = 0;

  constructor(private readonly app: GameApp, private readonly sound: (what: 'curtain', n: number) => void) {
    this.low.boil = 0;
    this.view.addChild(this.low.view);
  }

  /** Nothing can be done behind it now. */
  get on(): boolean {
    return this.step !== 'away';
  }
  /** The street stands still behind it. When it goes up everything moves again. */
  get holds(): boolean {
    return this.step === 'down' || this.step === 'shut';
  }

  change(words: CurtainWords, swap: () => void, work: (ms: number) => number): void {
    if (this.on) return;
    [this.swap, this.work, this.swapped, this.done] = [swap, work, false, 0];
    this.letter(words);
    [this.step, this.t] = ['down', 0];
    this.view.visible = true;
    this.sound('curtain', 0);
  }

  private letter(words: CurtainWords): void {
    this.poster?.destroy();
    const v = this.app.visible;
    const k = Math.min(1, (v.width - 60) / 1100);
    const at = new PicAtlas<string>();
    at.add('poster', [-540, -330, 540, 330], (p) => {
      const { moon } = words;
      p.solid(ell(0, -120, 158, 158, 0, 30), moon ? mix(NAVY, TURQUOISE, 0.24) : mix(PINK, SUNFLOWER, 0.35), 8, { shade: 0.3, slip: 1.2 });
      if (moon) {
        p.solid(crescent(-14, -120, 104), SUNFLOWER, 7, { shade: 0.35, slip: 1.6 });
        for (const [x, y, r] of [[62, -170, 15], [92, -108, 10], [40, -92, 7], [-122, -40, 8]] as const) p.solid(star(x, y, r, 4, 0.36), PAPER, 3.4, { slip: 0.4 });
        // It sleeps with one eye.
        p.line([-92, -118, -78, -110, -62, -116], 6, { ends: [1, 1] }).solid(ell(-88, -92, 9, 7), mix(PINK, TOMATO, 0.3), 0.1, {});
      } else {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          p.line([92 * Math.cos(a), -120 + 92 * Math.sin(a), 126 * Math.cos(a), -120 + 126 * Math.sin(a)], 9, { ends: [1, 0.6], color: TOMATO });
        }
        p.solid(ell(0, -120, 78, 78, 0, 22), SUNFLOWER, 7, { shade: 0.35, slip: 1.4 });
        for (const x of [-24, 24]) p.line([x - 12, -128, x, -120, x + 12, -128], 6, { ends: [1, 1] });
        p.line([-18, -92, 0, -84, 18, -92], 6, { ends: [1, 1] });
      }
      const size = Math.min(128, (128 * 980) / widthOf(words.title, 128, 'Tabela Display'));
      p.text(words.title, 0, 128, size, CREAM, { font: 'Tabela Display', outline: 14, shadow: 9 });
      p.text(words.sub, 0, 198, 52, SUNFLOWER, { font: 'Tabela Display', outline: 9 });
      if (words.note) p.text(words.note, 0, 250, 27, mix(PAPER, NAVY, 0.12), {});
    }, 1);
    at.add('lamp', [-13, -13, 13, 13], (p) => void p.solid(ell(0, 0, 8, 8), SUNFLOWER, 3.4, { slip: 0 }), 1);
    at.add('dark', [-13, -13, 13, 13], (p) => void p.solid(ell(0, 0, 8, 8), mix(NAVY, INK, 0.4), 3.4, { slip: 0 }), 1);
    const { patient } = printShop;
    printShop.patient = false;
    const texture = Texture.from(at.print(2048, Math.min(1.7, Math.max(0.6, this.app.scale * this.app.renderer.resolution * k))), true);
    printShop.patient = patient;
    const batch = new InkBatch(texture.source, 'shutter poster');
    batch.boil = 0;
    this.view.addChild(batch.view);
    this.poster = {
      batch, source: texture.source, pic: at.pics,
      destroy: () => {
        batch.destroy();
        texture.destroy(true);
      },
    };
  }

  update(dt: number): void {
    if (this.step === 'away') return;
    this.time += dt;
    // Whatever had to be done behind it has taken a while: nobody wants to miss the shutter for it.
    this.t += Math.min(dt, 0.05);
    let y = 0;
    if (this.step === 'down') {
      const u = clamp01(this.t / DOWN);
      y = -(1 - u * u);
      if (u >= 1) {
        [this.step, this.t, this.bounce] = ['shut', 0, 1];
        this.sound('curtain', 1);
      }
    } else if (this.step === 'shut') {
      this.bounce *= Math.pow(2, -dt / 0.07);
      y = -0.012 * this.bounce * Math.abs(Math.cos(this.t * 26));
      if (!this.swapped && this.t > 0.12) {
        this.swapped = true;
        this.swap();
      } else if (this.swapped && this.done < 1) this.done = this.work(12);
      if (this.done >= 1 && this.t > SHUT) {
        [this.step, this.t] = ['up', 0];
        this.sound('curtain', 2);
      }
    } else {
      const u = clamp01(this.t / UP);
      y = -(u * u * (3 - 2 * u)) * 1.06;
      if (u >= 1) {
        this.step = 'away';
        this.view.visible = false;
        this.poster?.destroy();
        this.poster = null;
        return;
      }
    }
    this.draw(y);
  }

  private draw(up: number): void {
    const { low, poster } = this;
    const v = this.app.visible;
    const high = v.height + 40;
    const top = v.y - 20 + up * high;
    const [x0, x1] = [v.x - 20, v.x + v.width + 20];
    low.begin(0, top);
    const n = Math.ceil(high / SLAT);
    const foot = top + high;
    const plain = mix(NAVY, TURQUOISE, 0.1);
    for (let i = 0; i < n; i++) {
      const y = foot - 46 - (i + 1) * SLAT;
      if (y > v.y + v.height || y + SLAT < v.y - 30) continue;
      low.area([x0, y, x1, y, x1, y + SLAT, x0, y + SLAT], plain, (_x, q) => 0.52 * clamp01((q - y) / SLAT) ** 2);
      low.ribbon([x0, y + 1, x1, y + 1], 5, INK);
      low.ribbon([x0, y + 9, x1, y + 9], 3, mix(plain, PAPER, 0.16));
    }
    low.area([x0, foot - 46, x1, foot - 46, x1, foot, x0, foot], SUNFLOWER, (_x, q) => (q > foot - 20 ? 0.4 : 0.05));
    low.ribbon([x0, foot - 46, x1, foot - 46], 8, INK);
    low.ribbon([x0, foot, x1, foot], 9, INK);
    const mid = v.x + v.width / 2;
    low.area([mid - 90, foot - 34, mid + 90, foot - 34, mid + 84, foot - 12, mid - 84, foot - 12], INK);
    low.end(this.time);
    if (!poster) return;
    const { batch, pic } = poster;
    const k = Math.min(1, (v.width - 60) / 1100);
    const y = top + 20 + v.height * 0.47;
    batch.begin(0, top);
    batch.pic(pic.poster!, { x: mid, y, sx: k });
    // How far they have got behind it.
    if (this.step === 'shut' && this.swapped && this.done < 1) for (let i = 0; i < 9; i++) batch.pic(pic[i / 9 < this.done ? 'lamp' : 'dark']!, { x: mid + (i - 4) * 30 * k, y: y + 300 * k });
    batch.end(this.time);
  }
  state(): Record<string, unknown> {
    return { on: this.on, step: this.step, done: this.done };
  }
}
