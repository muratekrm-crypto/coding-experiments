import { Container, Texture } from 'pixi.js';
import type { NightBook, NightResult } from '../../core/index.ts';
import type { GameApp } from '../../engine/app.ts';
import { approach, Spring } from '../../engine/spring.ts';
import { ell, InkBatch, type Painter, type Pic, PicAtlas, poly, printShop, rrect } from '../../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { clamp01, inRect, outBack, type Rect } from '../kit.ts';
import { Field } from '../menu/sheet.ts';
import { widthOf, wrap } from '../prints.ts';
import { CREAM, crescent, NAVY, star } from './art.ts';

export interface CertificateWords {
  number: number;
  result: NightResult;
  book: NightBook;
  wishes: readonly { text: string; state: string }[];
  /** The strange ones of tonight by name, and how many of how many have been met in all. */
  met: readonly string[];
  known: number;
  of: number;
  /** The number of the best night. */
  bestNight: number | null;
  /** What to show to others. */
  share: string;
}
export interface CertificateCalls {
  again(): void;
  home(): void;
  sound(what: 'paper' | 'certificate' | 'light' | 'press' | 'yes' | 'no'): void;
}

const W = 1160;
const H = 964;
const WHITE = mix(PAPER, 0xffffff, 0.35);
const FAINT = mix(PAPER, INK, 0.5);
type Button = 'again' | 'home' | 'copy';
const SPOTS: Readonly<Record<Button, { x: number; y: number; w: number; h: number; text: string; color: number }>> = {
  copy: { x: 432, y: 248, w: 190, h: 74, text: 'Copy', color: TURQUOISE },
  home: { x: -236, y: 398, w: 300, h: 88, text: 'Go home', color: CREAM },
  again: { x: 128, y: 394, w: 400, h: 100, text: 'Another night', color: SUNFLOWER },
};
const ORDER: readonly Button[] = ['copy', 'home', 'again'];
const FIELD = { x: -528, y: 176, w: 846, h: 146 } as const;
const SEAL = { x: 432, y: -366 } as const;
const big = (n: number): string => Math.round(n).toLocaleString('en-US');

/** What it says, painted once for this night. */
function paper(p: Painter, o: CertificateWords, part: number): void {
  const D = { font: 'Tabela Display' } as const;
  const [l, t] = [-W / 2, -H / 2];
  if (part === 0) {
    p.solid(poly(l + 4, t + 6, W / 2 - 6, t, W / 2, H / 2 - 5, l, H / 2), WHITE, 7, { shade: 0.16, slip: 1.6 });
    p.flecks(l, t, W, H, 0.6);
    // A border as on money: two lines, and waves between them.
    p.line(rrect(l + 24, t + 24, W - 48, H - 48, 12), 4.4, { closed: true, color: NAVY });
    p.line(rrect(l + 48, t + 48, W - 96, H - 96, 8), 2.6, { closed: true, color: NAVY });
    const wave = (x0: number, y0: number, x1: number, y1: number, phase: number): void => {
      const long = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.round(long / 9);
      const [nx, ny] = [-(y1 - y0) / long, (x1 - x0) / long];
      const pts: number[] = [];
      for (let i = 0; i <= n; i++) {
        const a = 8 * Math.sin((i / n) * Math.round(long / 46) * Math.PI * 2 + phase);
        pts.push(x0 + ((x1 - x0) * i) / n + nx * a, y0 + ((y1 - y0) * i) / n + ny * a);
      }
      p.line(pts, 2.6, { color: phase ? TOMATO : TURQUOISE, press: 0 });
    };
    for (const phase of [0, Math.PI]) {
      wave(l + 60, t + 36, W / 2 - 60, t + 36, phase);
      wave(l + 60, H / 2 - 36, W / 2 - 60, H / 2 - 36, phase);
      wave(l + 36, t + 60, l + 36, H / 2 - 60, phase);
      wave(W / 2 - 36, t + 60, W / 2 - 36, H / 2 - 60, phase);
    }
    for (const [x, y] of [[l + 38, t + 38], [W / 2 - 38, t + 38], [l + 38, H / 2 - 38], [W / 2 - 38, H / 2 - 38]] as const) p.solid(ell(x, y, 27, 27), NAVY, 4.4, { slip: 0.6 }).fill(crescent(x - 3, y, 16), SUNFLOWER);
    return;
  }
  if (part === 1) {
    p.text('NIGHT SHIFT', 0, -390, 28, mix(TOMATO, INK, 0.1), { slip: 0 });
    p.text(`Night ${o.number}`, 0, -318, 80, INK, D);
    p.text('This is to certify that somebody was awake. As:', 0, -274, 24, FAINT, { slip: 0 });
    const size = Math.min(56, (56 * 560) / widthOf(o.result.title, 56, 'Tabela Display'));
    const w = widthOf(o.result.title, size, 'Tabela Display') / 2 + 46;
    for (const s of [-1, 1]) p.solid(poly(s * (w - 24), -240, s * (w + 62), -234, s * (w + 40), -200, s * (w + 66), -164, s * (w - 24), -168), mix(TOMATO, INK, 0.35), 6, { slip: 0.6 });
    p.solid([-w, -250, 0, -258, w, -250, w, -174, 0, -182, -w, -174], TOMATO, 7, { shade: 0.35, slip: 1.2 });
    p.text(o.result.title, 0, -200, size, PAPER, { ...D, slip: 0 });
    return;
  }
  // On the left what it has brought, on the right what was wished for.
  const { result: r, book } = o;
  const x = -272;
  const score = big(r.score);
  p.text(score, x, -64, Math.min(104, (104 * 440) / widthOf(score, 104, 'Tabela Display')), INK, D);
  p.text('coins tonight', x, -26, 26, FAINT, { slip: 0 });
  if (book.record) {
    p.solid([-440, -2, x + 168, -6, x + 164, 40, -436, 44], SUNFLOWER, 4.6, { slip: 0.8 });
    p.text('The best night so far.', x, 29, 25, INK, { slip: 0 });
  } else p.text(`Best so far: ${big(book.best)}${o.bestNight ? `, Night ${o.bestNight}` : ''}`, x, 28, 24, INK, { slip: 0 });
  const facts: [string, string][] = [[big(r.home), 'brought home'], [`${r.trips}`, r.trips === 1 ? 'stop' : 'stops'], [`${r.bursts}`, r.bursts === 1 ? 'burst' : 'bursts']];
  const at = [-420, -232, -112];
  facts.forEach(([n, what], i) => {
    p.text(n, at[i]!, 104, 38, i === 2 && r.bursts > 0 ? mix(TOMATO, INK, 0.1) : INK, { ...D, slip: 0 });
    p.text(what, at[i]!, 132, 20, FAINT, { slip: 0 });
  });
  p.line([0, -128, 0, 138], 3, { color: mix(PAPER, INK, 0.3) });

  const left = 44;
  p.text('Three wishes', left, -108, 24, FAINT, { align: 'left', slip: 0 });
  o.wishes.forEach((w, i) => {
    const y = -66 + i * 42;
    const yes = r.wishes[i];
    if (yes) p.solid(star(left + 14, y - 8, 16), SUNFLOWER, 3.8, { slip: 0.4 });
    else p.solid(ell(left + 14, y - 8, 10, 10), WHITE, 3.4, { slip: 0 });
    p.text(w.text, left + 44, y, Math.min(26, (26 * 430) / widthOf(w.text, 26)), yes ? INK : FAINT, { align: 'left', slip: 0 });
  });
  p.text(`Strange ones on board: ${o.met.length || 'none'}`, left, 80, 24, FAINT, { align: 'left', slip: 0 });
  const names = o.met.length > 0 ? wrap(o.met.join(', '), 470, 21) : ['They have not noticed the bus.'];
  names.slice(0, 2).forEach((line, i) => p.text(i === 1 && names.length > 2 ? `${line} …` : line, left, 108 + i * 26, 21, INK, { align: 'left', slip: 0 }));
  if (names.length < 2) p.text(`${o.known} of ${o.of} met so far.`, left, 136, 21, FAINT, { align: 'left', slip: 0 });
}

/**
 * The paper that one gets at six in the morning: what the night has brought, against the best one, a text to show to others, and the way into another one
 * or home. While it lies there nothing else is to be done.
 */
export class Certificate {
  readonly view = new Container({ label: 'certificate', eventMode: 'none', visible: false });
  private readonly shade = new InkBatch(null, 'certificate shade');
  private sheet: { batch: InkBatch; pic: Record<string, Pic>; source: Texture; jobs: (() => void)[] } | null = null;
  private field: Field | null = null;
  private words: CertificateWords | null = null;
  private opened = false;
  private t = 0;
  private time = 0;
  private out = 0;
  private hot: Button | null = null;
  private keys = false;
  private stamped = false;
  private copied = 0;
  private said: 'copied' | 'copy' = 'copy';
  private readonly thump = new Spring(0, { freq: 6, damping: 0.28 });
  private readonly grow: Record<Button, number> = { again: 0, home: 0, copy: 0 };

  constructor(private readonly app: GameApp, private readonly calls: CertificateCalls) {
    this.shade.boil = 0;
    this.view.addChild(this.shade.view);
  }

  get isOpen(): boolean {
    return this.opened;
  }
  open(words: CertificateWords): void {
    this.away();
    this.words = words;
    const at = new PicAtlas<string>();
    const { made, jobs } = printShop.apart(() => {
      at.add('paper', [-W / 2 - 14, -H / 2 - 14, W / 2 + 18, H / 2 + 18], [0, 1, 2].map((n) => (p: Painter) => paper(p, words, n)));
      for (const id of ORDER) for (const hot of [false, true]) for (const text of id === 'copy' ? ['Copy', 'Copied'] : [SPOTS[id].text]) {
        const { w, h, color } = SPOTS[id];
        at.add(`${id}${hot ? '!' : ''}${text === 'Copied' ? '.' : ''}`, [-w / 2 - 12, -h / 2 - 12, w / 2 + 16, h / 2 + 18], (p) => {
          p.solid(rrect(-w / 2, -h / 2 + 8, w, h, 20), mix(color, INK, 0.45), 6, { slip: 0.4 });
          p.solid(rrect(-w / 2, -h / 2, w, h - 4, 20), hot ? mix(color, PAPER, 0.3) : color, 6, { shade: 0.3, slip: 0.8 });
          p.text(text, 0, id === 'again' ? 13 : 9, id === 'again' ? 46 : 34, INK, { font: 'Tabela Display', slip: 0 });
        });
      }
      at.add('ring', [-220, -70, 220, 74], (p) => void p.line(rrect(-SPOTS.again.w / 2 - 12, -60, SPOTS.again.w + 24, 122, 30), 6, { closed: true, color: TOMATO }), 0.6);
      at.add('seal', [-104, -104, 106, 106], (p) => {
        p.solid(star(0, 0, 96, 18, 0.88), TOMATO, 6, { shade: 0.35, slip: 1.2 });
        p.line(ell(0, 0, 70, 70, 0, 30), 3.6, { closed: true, color: PAPER });
        p.solid(crescent(-6, -10, 34), SUNFLOWER, 5, { slip: 0.6 });
        p.text('SEEN', 0, 50, 27, PAPER, { font: 'Tabela Display', slip: 0 });
        for (const [x, y] of [[24, -28], [36, -4]] as const) p.fill(star(x, y, 9, 4, 0.36), PAPER);
      });
      return at.print(2048, this.sharp);
    });
    const source = Texture.from(made, true);
    source.source.autoGenerateMipmaps = true;
    const batch = new InkBatch(source.source, 'certificate');
    batch.boil = 0;
    this.view.addChild(batch.view);
    this.sheet = { batch, pic: at.pics, source, jobs };
    [this.opened, this.t, this.out, this.stamped, this.hot, this.keys, this.copied, this.said] = [true, 0, 0, false, null, false, 0, 'copy'];
    this.view.visible = true;
  }
  private get sharp(): number {
    return Math.min(1.75, Math.max(0.6, this.app.scale * this.app.renderer.resolution * this.size));
  }
  private get size(): number {
    const v = this.app.visible;
    return Math.min(1.08, (v.width - 30) / (W + 20), (v.height - 24) / (H + 20));
  }
  /** It is put away: behind the shutter, when nobody sees it. */
  away(): void {
    this.field?.destroy();
    this.field = null;
    this.sheet?.batch.destroy();
    this.sheet?.source.destroy(true);
    this.sheet = null;
    this.words = null;
    this.opened = false;
    this.view.visible = false;
  }

  // ------------------------------------------------------------------------------------------------------------------- input

  private at(x: number, y: number): Button | null {
    if (!this.opened || this.t < 0.45) return null;
    const v = this.app.visible;
    const k = this.size;
    const [lx, ly] = [(x - v.x - v.width / 2) / k, (y - v.y - v.height / 2) / k];
    const box = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): Rect => ({ x: x - w / 2, y: y - h / 2, width: w, height: h });
    return ORDER.find((id) => inRect(box(SPOTS[id]), lx, ly, 6)) ?? null;
  }
  private light(id: Button | null): void {
    if (id === this.hot) return;
    this.hot = id;
    if (id) this.calls.sound('light');
  }
  move(x: number, y: number): boolean {
    if (!this.opened) return false;
    const id = this.at(x, y);
    if (id) this.keys = false;
    if (id || !this.keys) this.light(id);
    return true;
  }
  down(x: number, y: number): boolean {
    if (!this.opened) return false;
    this.field?.leave();
    const id = this.at(x, y);
    if (id) this.press(id);
    return true;
  }
  key(code: string): boolean {
    if (!this.opened) return false;
    if (this.t < 0.45) return true;
    if (code === 'Escape') this.press('home');
    else if (code === 'KeyC') this.press('copy');
    else if (code === 'Enter' || code === 'Space') this.press(this.hot ?? 'again');
    else if (code === 'Tab' || code.startsWith('Arrow')) {
      const back = code === 'ArrowLeft' || code === 'ArrowUp';
      const i = this.hot ? ORDER.indexOf(this.hot) : back ? 0 : 1;
      this.keys = true;
      this.light(ORDER[(i + (back ? ORDER.length - 1 : 1)) % ORDER.length]!);
    }
    return true;
  }
  private press(id: Button): void {
    if (id === 'copy') {
      void this.field?.copy().then((ok) => {
        this.said = ok ? 'copied' : 'copy';
        this.copied = ok ? 2.4 : 0;
        this.calls.sound(ok ? 'yes' : 'no');
      });
      return;
    }
    this.calls.sound('press');
    this.calls[id]();
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  /** `still` = something lies before it: the shutter. Then the real text field, which is always on top, has to go. */
  update(dt: number, still: boolean): void {
    if (!this.opened || !this.sheet || !this.words) return;
    this.time += dt;
    const { sheet, words } = this;
    if (sheet.jobs.length > 0) {
      // One piece in each frame, before anybody sees it.
      sheet.jobs.splice(0, 2).forEach((job) => job());
      if (sheet.jobs.length === 0) {
        sheet.source.source.update();
        this.calls.sound('paper');
      }
      return;
    }
    this.t += dt;
    this.copied = Math.max(0, this.copied - dt);
    if (this.copied === 0) this.said = 'copy';
    this.out = outBack(clamp01(this.t / 0.5), 1.1);
    this.thump.step(dt);
    if (!this.stamped && this.t > 0.95) {
      this.stamped = true;
      this.thump.kick(22);
      this.calls.sound('certificate');
    }
    for (const id of ORDER) this.grow[id] = approach(this.grow[id], this.hot === id ? 1 : 0, 0.04, dt);
    const v = this.app.visible;
    const k = this.size;
    const [cx, cy] = [v.x + v.width / 2, v.y + v.height / 2 + (1 - this.out) * (v.height * 1.05)];
    this.shade.begin();
    this.shade.area([v.x - 9, v.y - 9, v.x + v.width + 9, v.y - 9, v.x + v.width + 9, v.y + v.height + 9, v.x - 9, v.y + v.height + 9], INK, undefined, 0.62 * clamp01(this.t / 0.4));
    this.shade.end(this.time);
    const { batch, pic } = sheet;
    batch.begin(cx, cy);
    const shift = this.thump.value * 1.4;
    batch.pic(pic.paper!, { x: cx, y: cy + shift, sx: k, rot: 0.03 * (1 - this.out) });
    for (const id of ORDER) {
      const { x, y } = SPOTS[id];
      const g = this.grow[id];
      if (id === 'again' && this.hot === null) batch.pic(pic.ring!, { x: cx + x * k, y: cy + y * k + shift, sx: k }, 0.35 + 0.35 * Math.sin(this.time * 4));
      batch.pic(pic[`${id}${g > 0.5 ? '!' : ''}${id === 'copy' && this.said === 'copied' ? '.' : ''}`]!, { x: cx + x * k, y: cy + (y - 3 * g) * k + shift, sx: k * (1 + 0.035 * g) });
    }
    const s = clamp01((this.t - 0.8) / 0.15);
    if (s > 0) batch.pic(pic.seal!, { x: cx + SEAL.x * k, y: cy + SEAL.y * k + shift, rot: 0.24 - 0.5 * (1 - s), sx: k * (1 + 1.6 * (1 - s) ** 2) }, clamp01(s * 2));
    batch.end(this.time);
    // The real text comes once the paper lies still.
    if (this.t > 0.55 && !still) {
      if (!this.field) {
        this.field = new Field(this.app);
        this.field.show('Your night, as text', words.share, true);
        this.field.onKey = (key) => {
          this.field?.leave();
          this.key(key === 'BackTab' ? 'ArrowLeft' : key);
        };
      }
      this.field.place(cx + FIELD.x * k, cy + FIELD.y * k, FIELD.w * k, FIELD.h * k, k * 0.92);
      this.field.el.style.wordBreak = 'normal';
    } else if (this.field) {
      this.field.destroy();
      this.field = null;
    }
  }

  state(): Record<string, unknown> {
    const v = this.app.visible;
    const k = this.size;
    return { open: this.opened, ready: this.opened && this.t > 1.2, hot: this.hot, said: this.said, share: this.words?.share ?? null, places: Object.fromEntries(ORDER.map((id) => [id, { x: v.x + v.width / 2 + SPOTS[id].x * k, y: v.y + v.height / 2 + SPOTS[id].y * k }])) };
  }
}
