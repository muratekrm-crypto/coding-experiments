import { Container } from 'pixi.js';
import type { AlbumGlance, PageGlance, StampGlance } from '../core/album.ts';
import { ALBUM, type StampId } from '../core/data/stamps.ts';
import { SLIP as SLIP_WORDS } from '../core/data/text.ts';
import type { GameApp } from '../engine/app.ts';
import { approach, Spring } from '../engine/spring.ts';
import { InkBatch, printShop, type Painter } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from '../render/palette.ts';
import { CHAPTER, GRID, LEAF, MUTED, PAGE, paintBook, TAB, type AlbumArt } from './album/art.ts';
import { paintStamps, STAMP, type StampSheet } from './album/sheet.ts';
import { clamp01, hash, lerp, outBack, ramp, smooth } from './kit.ts';
import { Prints, widthOf, wrap } from './prints.ts';

export interface AlbumCalls {
  /**
   * For the ear. `open`, `close`; `turn` = a page; `light` = pointer or arrow on another stamp; `hop` = one was clicked; `no` = pages that are stuck;
   * `slide` = the slip comes into the picture; `stamp` = the stamp lands on it (this is the one that has to be good).
   */
  sound?(what: 'open' | 'close' | 'turn' | 'light' | 'hop' | 'no' | 'slide' | 'stamp'): void;
}
export interface AlbumFrame {
  /** Where the hand is, in design units, if that is not where the pointer is. */
  hand?: { x: number; y: number } | null;
  /** No tab and no slip now: the title, the ending. What is won meanwhile waits. */
  hidden?: boolean;
}

/** The key that opens and shuts it: B, for book. */
export const ALBUM_KEY = 'KeyB';

/** Seconds: to get it out and open; to turn a page; a slip coming in, staying, and staying if others wait. */
const OPEN = 0.52;
const TURN = 0.38;
const COME = 0.24;
const STAY = 2.9;
const HURRY = 1.5;
/** Before a click counts, for whoever is still hammering. */
const DEAF = 0.25;
const SLIP = { w: 334, h: 112 } as const;
/** The whole book with its tabs, for the scale. */
const BOOK = { w: PAGE.w * 2 + PAGE.edge * 2 + 24, h: PAGE.h + PAGE.edge * 2 + TAB.h + 20 } as const;
const SHAPE = mix(LEAF, mix(SUNFLOWER, INK, 0.42), 0.42);

/** Where something is on a leaf that is not flat: `c` = how wide the page still looks, -1 … 1 (left of the spine it is negative), `up` = how high its outer edge has come. */
interface Lie {
  c: number;
  up: number;
}
interface Layer {
  art: InkBatch;
  stamps: InkBatch;
  words: InkBatch;
}

/**
 * The stamp album: a small booklet at the edge of the screen, the book that opens from it, and the slip on which a new stamp lands.
 *
 *   const album = new Album(app, { sound });
 *   app.hud.addChild(album.view);                       // over the Hud and the map, under the hand
 *   game.on('stamp', (e) => album.won(e.id));
 *   clock.onFrame((dt) => album.update(dt, () => game.album));   // always, also while the game waits; the glance is only taken when it is needed
 *
 * Input as for map and menu: ask it before the game, and stop there if it returns true.
 *   move(x, y) → true = over something that can be clicked;  down(x, y);  up();  wheel(delta);  key(code);  leave();
 * Do not ask `down` while the hand carries somebody. The game should wait while `isOpen`, as behind the menu: it hides the street.
 *
 * Keys: B opens and shuts it. In it: arrows move from stamp to stamp and, over the edge, to the next pages; Tab the same in order; PageUp, PageDown,
 * and 1 to 5 turn to a chapter; Enter or Space lets the stamp hop; Esc shuts it.
 *
 * `place` is the middle of the booklet; the slip comes up over it. It keeps away from the hand: while that is near, it ducks below the edge of the
 * screen and its time stands still.
 *
 * The pictures are painted by `update`, a step of a few milliseconds up to about 60 in each frame; until `ready`, booklet and slip wait, and opening the
 * book paints what is missing at once.
 */
export class Album {
  readonly view = new Container({ label: 'album', eventMode: 'none' });
  /** Middle of the booklet. null = the lower left corner of what can be seen. */
  place: { x: number; y: number } | null = null;
  /** The slip comes so much higher, and from the side: something else stands at the foot of the window there. */
  lift = 0;

  private readonly art: AlbumArt;
  private readonly stamps: StampSheet;
  private readonly prints = new Prints();
  private readonly shade: InkBatch;
  private readonly low: Layer;
  private readonly leaf: Layer;
  private readonly top: Layer;
  /** Milliseconds of painting in each frame, until all of it is there. */
  pace = 3;
  private readonly jobs: (() => void)[];
  private readonly steps: number;
  private done = false;
  private slice = 0;
  private readonly off: () => void;

  private album: AlbumGlance | null = null;
  private glance: (() => AlbumGlance) | null = null;
  private time = 0;
  private opened = false;
  private since = 0;
  /** 0 = away, 1 = open on the table. */
  private out = 0;
  private spread = 0;
  /** A page on its way: from which spread, how far. */
  private turning: { from: number; t: number } | null = null;
  private focus: { stamp: number } | null = null;
  private over: string | null = null;
  private keys = false;
  private eaten = false;
  private readonly grow = new Map<string, number>();
  private readonly hops = new Map<string, Spring>();
  private readonly shaken = new Spring(0, { freq: 5, damping: 0.2 });
  /** Won since the book was looked at. */
  private readonly fresh = new Set<StampId>();
  private readonly queue: StampId[] = [];
  private slip: { id: StampId; t: number; hit: boolean } | null = null;
  private readonly thump = new Spring(0, { freq: 6, damping: 0.3 });
  /** 0 = in the picture, 1 = ducked under its edge. */
  private duck = 0;
  private tabbed = 0;
  /** How much of the slip has come in, which hides the booklet. */
  private slipped = 0;
  private readonly pointer = { x: 960, y: 540, in: true };
  private hidden = true;
  private readonly at = { x: 960, y: 540, scale: 1 };

  constructor(
    private readonly app: GameApp,
    private readonly calls: AlbumCalls = {},
    opts: { patient?: boolean } = {},
  ) {
    const { made, jobs } = printShop.apart(() => ({ art: paintBook(), stamps: paintStamps() }));
    this.art = made.art;
    this.stamps = made.stamps;
    this.jobs = jobs;
    this.steps = jobs.length;
    if (opts.patient === false) this.paint(Infinity);
    const batch = (from: ConstructorParameters<typeof InkBatch>[0], name: string, boil: number): InkBatch => {
      const b = new InkBatch(from, `album ${name}`);
      b.boil = boil;
      this.view.addChild(b.view);
      return b;
    };
    const layer = (name: string): Layer => ({ art: batch(this.art.source, name, 0), stamps: batch(this.stamps.source, `${name} stamps`, 0.2), words: batch(this.prints.source, `${name} words`, 0) });
    this.shade = batch(null, 'shade', 0);
    this.low = layer('low');
    this.leaf = layer('leaf');
    this.top = layer('top');
    this.off = app.events.on('resize', () => this.layout());
    this.layout();
  }
  destroy(): void {
    this.off();
    for (const b of this.batches) b.destroy();
    this.prints.destroy();
    this.art.source.destroy();
    this.stamps.source.destroy();
    this.view.destroy({ children: true });
  }
  private get batches(): InkBatch[] {
    return [this.shade, ...[this.low, this.leaf, this.top].flatMap((l) => [l.art, l.stamps, l.words])];
  }
  /** Paint for about so many milliseconds. `update` does it by itself, `pace` in every frame; behind a curtain somebody else may give it more. Returns how much is done, 0..1. */
  paint(ms: number): number {
    if (this.done) return 1;
    const t = performance.now();
    while (this.jobs.length > 0 && performance.now() < t + ms) this.jobs.shift()!();
    if (ms < 1000) this.slice = Math.max(this.slice, performance.now() - t);
    this.done = this.jobs.length === 0;
    return this.done ? 1 : 1 - this.jobs.length / this.steps;
  }
  private layout(): void {
    const v = this.app.visible;
    this.at.scale = Math.min(1.1, (v.width - 36) / BOOK.w, (v.height - 36) / BOOK.h);
    this.at.x = v.x + v.width / 2;
    this.at.y = v.y + v.height / 2 + ((TAB.h + 12) / 2) * this.at.scale;
    this.prints.sharpen(this.app.scale * this.app.renderer.resolution * Math.max(1, this.at.scale));
  }
  private get tab(): { x: number; y: number } {
    const v = this.app.visible;
    return this.place ?? { x: v.x + 62, y: v.y + v.height - 62 };
  }

  // -------------------------------------------------------------------------------------------------------- open and shut

  get ready(): boolean {
    return this.done;
  }
  /** It takes all input now, and the game should wait. */
  get isOpen(): boolean {
    return this.opened;
  }
  /** Also while it is still on its way back to the edge. */
  get isVisible(): boolean {
    return this.out > 0;
  }
  /** A stamp has just been won: it is stamped on a slip at the edge of the picture, one after the other. */
  won(id: StampId): void {
    if (this.queue.includes(id) || this.slip?.id === id) return;
    this.fresh.add(id);
    this.queue.push(id);
  }
  toggle(): void {
    if (this.opened) this.close();
    else this.open();
  }
  /** Where something new is waiting, or where it was left. */
  open(page?: number): void {
    if (this.opened || !this.glance) return;
    this.paint(Infinity);
    this.album = this.glance();
    const news = this.album.pages.findIndex((p) => p.stamps.some((s) => this.fresh.has(s.id)));
    this.spread = Math.max(0, Math.min(this.album.pages.length - 1, page ?? (news >= 0 ? news : this.spread)));
    this.opened = true;
    this.since = 0;
    this.keys = false;
    this.focus = this.over = null;
    this.turning = null;
    this.queue.length = 0;
    this.slip = null;
    this.calls.sound?.('open');
  }
  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.focus = this.over = null;
    this.calls.sound?.('close');
  }
  private go(to: number, focus: number | null = null): void {
    const n = this.album?.pages.length ?? 0;
    if (to < 0 || to >= n || to === this.spread) return;
    if (this.turning && this.turning.t < 0.5) return;
    this.settle();
    this.turning = { from: this.spread, t: 0 };
    this.spread = to;
    this.focus = focus === null ? null : { stamp: focus };
    this.calls.sound?.('turn');
  }
  /** What has been seen on these pages is not new any more. */
  private settle(): void {
    for (const s of this.album?.pages[this.spread]?.stamps ?? []) this.fresh.delete(s.id);
  }

  // --------------------------------------------------------------------------------------------------------------- input

  private get page(): PageGlance | null {
    return this.album?.pages[this.spread] ?? null;
  }
  private local(x: number, y: number): [number, number] {
    return [(x - this.at.x) / this.at.scale, (y - this.at.y) / this.at.scale];
  }
  private static spot(i: number): { x: number; y: number } {
    const on = i % 12;
    // The places are printed on both pages alike, seen from the spine.
    const x = on < 6 ? -GRID.x - (2 - (on % 3)) * GRID.dx : GRID.x + (on % 3) * GRID.dx;
    return { x, y: GRID.y + (Math.floor(on / 3) % 2) * GRID.dy };
  }
  private static index(i: number): { x: number; y: number } {
    return { x: -PAGE.w + 146 + i * (TAB.w + 14), y: -PAGE.h / 2 - PAGE.edge + 4 };
  }
  private hit(x: number, y: number): string | null {
    const [lx, ly] = this.local(x, y);
    const near = (cx: number, cy: number, w: number, h: number): boolean => Math.abs(lx - cx) < w / 2 && Math.abs(ly - cy) < h / 2;
    if (near(PAGE.w + 6, -PAGE.h / 2 - 8, 76, 76)) return 'close';
    for (let i = 0; i < 5; i++) {
      const t = Album.index(i);
      if (near(t.x, t.y - TAB.h / 2, TAB.w, TAB.h)) return `tab${i}`;
    }
    if (this.spread > 0 && near(-PAGE.w + 56, PAGE.h / 2 - 42, 110, 84)) return 'back';
    if (this.spread < 4 && near(PAGE.w - 56, PAGE.h / 2 - 42, 110, 84)) return 'next';
    const p = this.page;
    if (p?.open) for (let i = 0; i < p.stamps.length; i++) {
      const s = Album.spot(i);
      if (near(s.x, s.y, STAMP.w * GRID.size, STAMP.h * GRID.size)) return `s${i}`;
    }
    return Math.abs(lx) < PAGE.w + PAGE.edge && Math.abs(ly) < PAGE.h / 2 + PAGE.edge ? 'book' : null;
  }
  private onTab(x: number, y: number): boolean {
    const t = this.tab;
    return this.tabbed > 0.5 && Math.abs(x - t.x) < 58 && Math.abs(y - t.y) < 58;
  }
  private light(i: number | null): void {
    if ((this.focus?.stamp ?? null) === i) return;
    this.focus = i === null ? null : { stamp: i };
    if (i !== null) this.calls.sound?.('light');
  }
  move(x: number, y: number): boolean {
    Object.assign(this.pointer, { x, y, in: true });
    if (!this.opened) {
      this.over = this.onTab(x, y) ? 'booklet' : null;
      return this.over !== null;
    }
    const what = this.hit(x, y);
    this.over = what;
    if (what?.[0] === 's') {
      this.keys = false;
      this.light(Number(what.slice(1)));
    } else if (!this.keys) this.light(null);
    return what !== null && what !== 'book';
  }
  /** True: the press was for the album. While it is open they all are. */
  down(x: number, y: number): boolean {
    this.move(x, y);
    if (!this.opened) {
      if (!this.onTab(x, y)) return false;
      this.eaten = true;
      this.open();
      return true;
    }
    this.eaten = true;
    if (this.since < DEAF) return true;
    const what = this.hit(x, y);
    if (what === null || what === 'close') this.close();
    else if (what === 'back') this.go(this.spread - 1);
    else if (what === 'next') this.go(this.spread + 1);
    else if (what.startsWith('tab')) this.go(Number(what.slice(3)));
    else if (what[0] === 's') this.hop(Number(what.slice(1)));
    else if (!this.page?.open) this.refuse();
    return true;
  }
  up(): boolean {
    const mine = this.eaten;
    this.eaten = false;
    return mine;
  }
  leave(): void {
    this.pointer.in = false;
    this.over = null;
    if (!this.keys) this.focus = null;
  }
  wheel(delta: number): boolean {
    if (!this.opened) return false;
    if (!this.turning && Math.abs(delta) > 1) this.go(this.spread + Math.sign(delta));
    return true;
  }
  private hop(i: number): void {
    const s = this.page?.stamps[i];
    if (!s) return;
    let spring = this.hops.get(s.id);
    if (!spring) this.hops.set(s.id, (spring = new Spring(0, { freq: 4.5, damping: 0.22 })));
    spring.kick(s.won === null ? 5 : 11);
    this.calls.sound?.(s.won === null ? 'no' : 'hop');
  }
  private refuse(): void {
    this.shaken.kick(8);
    this.calls.sound?.('no');
  }
  /** KeyboardEvent.code. True: it was for the album. While it is open all keys are. */
  key(code: string): boolean {
    if (code === ALBUM_KEY) {
      if (!this.opened && this.hidden) return false;
      this.toggle();
      return true;
    }
    if (!this.opened) return false;
    const n = this.page?.open ? this.page.stamps.length : 0;
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(code);
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[code];
    if (code === 'Escape') this.close();
    else if (code === 'PageDown' || code === 'KeyE') this.go(this.spread + 1);
    else if (code === 'PageUp' || code === 'KeyQ') this.go(this.spread - 1);
    else if (digit) this.go(Number(digit[1]) - 1);
    else if (arrow || code === 'Tab') {
      this.keys = true;
      const [dx, dy] = arrow ?? [1, 0];
      if (n === 0) this.go(this.spread + dx!, 0);
      else if (!this.focus) this.light(dx! < 0 ? 5 : 0);
      else if (!arrow) this.focus.stamp + 1 < n ? this.light(this.focus.stamp + 1) : this.go(this.spread + 1, 0);
      else this.step(dx!, dy!, n);
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      this.keys = true;
      if (this.focus) this.hop(this.focus.stamp);
      else if (n > 0) this.light(0);
      else this.refuse();
    }
    return true;
  }
  /** Six columns over both pages, two rows; over the edge the page turns. */
  private step(dx: number, dy: number, n: number): void {
    const i = this.focus!.stamp;
    const col = (i % 3) + (i >= 6 ? 3 : 0) + dx;
    const row = Math.max(0, Math.min(1, (Math.floor(i / 3) % 2) + dy));
    const at = (c: number, r: number): number => (c >= 3 ? 6 : 0) + r * 3 + (c % 3);
    if (col < 0) this.go(this.spread - 1, at(5, row));
    else if (col > 5 || at(col, row) >= n) this.go(this.spread + 1, at(0, row));
    else this.light(at(col, row));
  }

  // -------------------------------------------------------------------------------------------------------------- update

  update(dt: number, glance: () => AlbumGlance, frame: AlbumFrame = {}): void {
    this.glance = glance;
    this.time += dt;
    this.paint(this.pace);
    this.hidden = frame.hidden ?? false;
    if (this.opened) this.since += dt;
    this.out = clamp01(this.out + (this.opened ? dt / OPEN : -dt / (OPEN * 0.62)));
    this.tabbed = approach(this.tabbed, this.done && !this.hidden && this.out === 0 ? 1 : 0, 0.06, dt);
    if (this.turning && (this.turning.t += dt / TURN) >= 1) this.turning = null;
    // A stamp may have been won, or another game loaded, while it lay open.
    if (this.out > 0) this.album = glance();
    if (this.opened && this.focus && this.focus.stamp >= (this.page?.stamps.length ?? 0)) this.focus = null;
    if (this.opened && !this.turning && this.focus) {
      const s = this.page!.stamps[this.focus.stamp]!;
      if (s.won !== null) this.fresh.delete(s.id);
    }
    if (!this.opened && this.out === 0 && this.album) {
      this.settle();
      this.album = null;
    }
    this.shaken.step(dt);
    for (const s of this.hops.values()) s.step(dt);
    for (const p of this.page?.stamps ?? []) {
      const lit = this.focus !== null && this.page!.stamps[this.focus.stamp]?.id === p.id;
      this.grow.set(p.id, approach(this.grow.get(p.id) ?? 1, lit ? 1.09 : 1, 0.045, dt));
    }
    this.slide(dt, frame);
    for (const b of this.batches) b.begin();
    this.prints.draw(() => {
      for (const b of this.batches) b.begin();
      if (this.done) this.draw();
    });
    for (const b of this.batches) b.end(this.time);
  }

  /** The slip. */
  private slide(dt: number, frame: AlbumFrame): void {
    if (!this.slip && this.queue.length > 0 && this.done && !this.hidden && this.out === 0) {
      this.slip = { id: this.queue.shift()!, t: 0, hit: false };
      this.duck = this.near(frame) ? 1 : 0;
      if (!this.duck) this.calls.sound?.('slide');
    }
    this.thump.step(dt);
    if (!this.slip) return;
    if (this.hidden) {
      // Another time.
      this.queue.unshift(this.slip.id);
      this.slip = null;
      return;
    }
    const near = this.near(frame);
    this.duck = approach(this.duck, near ? 1 : 0, near ? 0.05 : 0.12, dt);
    if (this.duck > 0.12) return;
    const s = this.slip;
    s.t += dt;
    if (!s.hit && s.t >= COME + 0.2) {
      s.hit = true;
      this.thump.kick(12);
      this.calls.sound?.('stamp');
    }
    if (s.t > COME * 2 + (this.queue.length > 0 ? HURRY : STAY)) this.slip = null;
  }
  /** Is the hand where the slip is, or nearly? */
  private near(frame: AlbumFrame): boolean {
    const h = frame.hand === undefined ? (this.pointer.in ? this.pointer : null) : frame.hand;
    if (!h) return false;
    const { lift } = this;
    const [x, y] = [this.tab.x - 58, this.tab.y - 60 - lift];
    return h.x > x - 60 && h.x < x + SLIP.w + 60 && h.y > y - 60 && (lift <= 0 || h.y < y + SLIP.h + 60);
  }

  // ---------------------------------------------------------------------------------------------------------------- draw

  private draw(): void {
    if (!this.slip) this.slipped = 0;
    if (this.tabbed > 0.01) this.booklet();
    if (this.slip) this.drawSlip(this.slip);
    if (this.out > 0) this.book();
  }

  private booklet(): void {
    const { x, y } = this.tab;
    const hot = this.over === 'booklet';
    const news = this.fresh.size > 0;
    const down = (1 - this.tabbed) * 130 + this.slipped * 130;
    const hop = news && !this.slip ? Math.max(0, Math.sin(this.time * 5)) ** 6 * 7 : 0;
    this.top.art.pic(this.art.pic.book!, { x, y: y + down - hop, rot: hot ? -0.1 : -0.04, sx: hot ? 1.1 : 0.94 });
    if (news) this.top.art.pic(this.art.pic.new!, { x: x + 36, y: y + down - hop - 40, rot: 0.14 * Math.sin(this.time * 3), sx: 0.62 });
  }

  private drawSlip({ id, t }: { id: StampId; t: number }): void {
    const { top, art } = this;
    const end = COME * 2 + (this.queue.length > 0 ? HURRY : STAY);
    const inn = Math.min(outBack(t / COME, 1.2), smooth((end - t) / COME));
    this.slipped = this.lift > 0 ? 0 : clamp01(inn) * (1 - this.duck);
    const jolt = this.thump.value * 7;
    const { lift } = this;
    const away = (1 - inn) * (lift > 0 ? 400 : 170) + this.duck * (lift > 0 ? 300 : 104);
    const [x, y] = [this.tab.x - 58 - (lift > 0 ? away : 0), this.tab.y + 2 - lift + (lift > 0 ? 0 : away) + jolt];
    top.art.pic(art.pic.slip!, { x, y, rot: 0.004 * jolt });
    const def = this.name(id);
    const lines = wrap(def, 196, 30, 'Tabela Display').slice(0, 2);
    const shown = clamp01((t - COME - 0.24) / 0.1);
    // It comes from above, large, and is there.
    const fall = clamp01((t - COME - 0.08) / 0.12);
    if (fall > 0) {
      const k = lerp(0.98, 0.45, fall * fall);
      top.stamps.pic(this.stamps.stamp[id], { x: x + 62, y: y + 6 - (1 - fall) * 70, rot: lerp(0.3, -0.05, fall), sx: k * (1 + this.thump.value * 0.16), sy: k * (1 - this.thump.value * 0.16) }, clamp01(fall * 3));
    }
    const ring = (t - COME - 0.2) / 0.26;
    if (ring > 0 && ring < 1) top.art.pic(art.pic.thump!, { x: x + 62, y: y + 6, sx: 0.78 + 0.34 * ring }, 1 - ring * ring);
    if (shown > 0) top.words.pic(this.prints.get(`slip ${id}`, [0, -50, 212, 52], (p) => {
      // What has just happened, for somebody who has never seen a stamp; and which one.
      p.text(SLIP_WORDS, 2, -22, 25, TOMATO, { align: 'left' });
      lines.forEach((l, i) => void p.text(l, 2, (lines.length > 1 ? 7 : 16) + i * 31, 30, INK, { align: 'left' }));
    }, 1), { x: x + 122, y: y + 2 }, shown);
  }
  private names: Map<string, string> | null = null;
  private name(id: StampId): string {
    this.names ??= new Map(this.glance!().pages.flatMap((p) => p.stamps.map((s) => [s.id, s.name] as const)));
    return this.names.get(id) ?? '';
  }

  private book(): void {
    const v = this.app.visible;
    const { out, spread, turning, art } = this;
    this.shade.area([v.x, v.y, v.x + v.width, v.y, v.x + v.width, v.y + v.height, v.x, v.y + v.height], INK, undefined, 0.62 * smooth(out * 1.6));
    // It is fetched from the edge, shut; the cover goes over to the left while it still settles.
    const come = smooth(out / 0.55);
    const flip = ramp(out, 0.3, 1);
    const k = this.at.scale * lerp(0.1, 1, come);
    const mid = ((flip < 1 ? 1 - flip : 0) * -PAGE.w) / 2;
    const x = lerp(this.tab.x, this.at.x, come) + mid * k + this.shaken.value * 12;
    const y = lerp(this.tab.y, this.at.y, come);
    const flat: Lie = { c: 1, up: 0 };
    const left: Lie = { c: -1, up: 0 };
    const o = { x, y, k };
    const angle = (t: number): Lie => {
      const a = Math.PI * smooth(t);
      const c = Math.cos(a);
      return { c: Math.abs(c) < 0.02 ? 0.02 * (c < 0 ? -1 : 1) : c, up: Math.sin(a) * 74 };
    };
    const pages = this.album!.pages;
    const cover = angle(flip);
    // What lies on the table: the board behind, tabs, the right page and, as soon as the cover has gone over, the left one.
    this.sheet(this.low, 'board', o, flat);
    if (flip >= 1) this.sheet(this.low, 'board', o, left);
    // The tabs shoot up when the cover has landed.
    const up = this.opened ? ramp(this.since, OPEN - 0.03, OPEN + 0.13) : ramp(out, 0.9, 1);
    if (flip >= 1 || up > 0) this.tabs(o, up);
    if (turning) {
      const back = spread < turning.from;
      const lie = angle(back ? 1 - turning.t : turning.t);
      const [a, b] = back ? [spread, turning.from] : [turning.from, spread];
      this.half(this.low, o, pages, a, 0, left);
      this.half(this.low, o, pages, b, 1, flat);
      if (lie.c > 0) this.half(this.leaf, o, pages, a, 1, lie);
      else this.half(this.leaf, o, pages, b, 0, lie);
    } else {
      this.half(this.low, o, pages, spread, 1, flat);
      if (flip >= 1) this.half(this.low, o, pages, spread, 0, left);
      else if (cover.c > 0) this.sheet(this.leaf, 'cover', o, cover);
      else {
        this.sheet(this.leaf, 'board', o, cover);
        this.half(this.leaf, o, pages, spread, 0, cover);
      }
    }
    if (flip < 1) return;
    const hot = (what: string): number => (this.over === what ? 1.14 : 1);
    this.top.art.pic(art.pic.close!, { x: x + (PAGE.w + 6) * k, y: y + (-PAGE.h / 2 - 8) * k, sx: k * hot('close') });
    const nudge = 3 * Math.sin(this.time * 4);
    if (spread > 0) this.top.art.pic(art.pic.next!, { x: x + (-PAGE.w + 56 - nudge) * k, y: y + (PAGE.h / 2 - 42) * k, sx: -k * hot('back'), sy: k * hot('back') });
    if (spread < pages.length - 1) this.top.art.pic(art.pic.next!, { x: x + (PAGE.w - 56 + nudge) * k, y: y + (PAGE.h / 2 - 42) * k, sx: k * hot('next') });
  }

  /** Paper or board, from the spine outwards. On its way it is bent. */
  private sheet(l: Layer, name: string, o: { x: number; y: number; k: number }, lie: Lie): void {
    const pic = this.art.pic[name]!;
    l.art.bent(pic, lie.up > 0 ? 8 : 1, 1, (px, py, out) => {
      const t = px / PAGE.w;
      out.x = o.x + px * lie.c * o.k;
      out.y = o.y + (py - lie.up * Math.sin((Math.min(1, Math.max(0, t)) * Math.PI) / 2)) * o.k;
    });
    if (lie.up > 1) {
      const w = PAGE.w * lie.c * o.k;
      const h = (PAGE.h / 2) * o.k;
      l.art.area([o.x, o.y - h, o.x + w, o.y - h - lie.up * o.k, o.x + w, o.y + h - lie.up * o.k, o.x, o.y + h], INK, undefined, 0.24 * (lie.up / 74) * (lie.c < 0 ? 0.6 : 1));
    }
  }

  /** The left (0) or right (1) page of a spread, with all that is on it. */
  private half(l: Layer, o: { x: number; y: number; k: number }, pages: readonly PageGlance[], which: number, side: 0 | 1, lie: Lie): void {
    const p = pages[which]!;
    const count = side === 1 && p.stamps.length <= 6;
    this.sheet(l, !p.open || count ? 'blank' : 'page', o, lie);
    // Everything else sits on the page: squeezed with it, lifted with it. Places are given from the spine, to the right on both pages as one reads.
    const sx = Math.abs(lie.c) * o.k;
    const X = (x: number): number => o.x + (side ? x : x - PAGE.w) * sx;
    const Y = (x: number, y: number): number => o.y + (y - lie.up * Math.sin(((side ? x : PAGE.w - x) / PAGE.w) * (Math.PI / 2))) * o.k;
    const print = (key: string, box: readonly [number, number, number, number], x: number, y: number, paint: (q: Painter) => void, k = 1, alpha = 1): void =>
      l.words.pic(this.prints.get(key, box, paint), { x: X(x), y: Y(x, y), sx: sx * k, sy: o.k * k }, alpha);
    const cx = PAGE.w / 2;
    if (!p.open) {
      this.shut(l, p, which, X, Y, sx, o.k, side, print);
      return;
    }
    const color = CHAPTER[which]!;
    const found = p.stamps.filter((s) => s.won !== null).length;
    const ink = color === SUNFLOWER || color === TOMATO ? TOMATO : mix(color, INK, 0.32);
    if (side === 0) print(`title ${p.id}`, [0, -70, 700, 46], 46, -PAGE.h / 2 + 92, (q) => {
      q.text(p.title, 0, 0, 74, ink, { align: 'left', shadow: 3.4, outline: 2 });
      q.text(p.about, widthOf(p.title, 74, 'Tabela Display') + 28, -2, 32, MUTED, { align: 'left', font: 'Tabela Text' });
    });
    else if (!count) print(`count ${p.id} ${found}`, [-300, -60, 8, 30], PAGE.w - 46, -PAGE.h / 2 + 92, (q) => void q.text(ALBUM.count(found, p.stamps.length), 0, 0, 46, ink, { align: 'right' }));
    if (count) this.tally(l, pages, X, Y, sx, o.k, print);
    else for (let i = side * 6; i < Math.min(p.stamps.length, side * 6 + 6); i++) this.one(l, p.stamps[i]!, i, which, X, Y, sx, o.k);

    // Under the stamps: what this one is, on the page on which it is. Otherwise a flourish.
    const at = PAGE.h / 2 - 124;
    const f = which === this.spread && !this.turning ? this.focus?.stamp : undefined;
    const s = f === undefined || (f >= 6 ? 1 : 0) !== side ? null : p.stamps[f]!;
    if (s) this.caption(s, cx, at, print);
    else if (side === 0) print(`idle ${found > 0}`, [-340, -34, 340, 34], cx, at + 32, (q) => void q.text(found > 0 ? ALBUM.idle : ALBUM.empty, 0, 10, 28, MUTED, { font: 'Tabela Text' }));
    else if (!count) l.art.pic(this.art.pic.swirl!, { x: X(cx), y: Y(cx, at + 32), sx, sy: o.k });
  }

  private caption(s: StampGlance, cx: number, at: number, print: (key: string, box: readonly [number, number, number, number], x: number, y: number, paint: (q: Painter) => void) => void): void {
    const has = s.won !== null;
    print(`cap ${s.id} ${s.won}`, [-350, -40, 350, 118], cx, at, (q) => {
      const say = has ? s.line : s.hint;
      const lines = wrap(say, 560, 29).slice(0, 2);
      const head = has ? s.name : '? ? ?';
      const note = has ? (s.won! > 0 ? ALBUM.after(s.won!) : ALBUM.old) : s.secret ? ALBUM.secret : '';
      const [a, b] = [widthOf(head, 40, 'Tabela Display'), note ? widthOf(note, 28) + 26 : 0];
      q.text(head, -(a + b) / 2, 0, 40, has ? TOMATO : MUTED, { align: 'left' });
      if (note) q.text(note, (a + b) / 2, -2, 28, MUTED, { align: 'right', font: 'Tabela Text' });
      lines.forEach((t, i) => void q.text(t, 0, 42 + i * 35, 29, has ? INK : MUTED, { font: 'Tabela Text' }));
    });
  }

  private one(l: Layer, s: StampGlance, i: number, which: number, X: (x: number) => number, Y: (x: number, y: number) => number, sx: number, k: number): void {
    const { art, stamps, time } = this;
    const spot = Album.spot(i);
    const x = i % 12 < 6 ? spot.x + PAGE.w : spot.x;
    const seed = hash(i + which * 17);
    const grow = this.grow.get(s.id) ?? 1;
    const hop = this.hops.get(s.id)?.value ?? 0;
    const lit = which === this.spread && this.focus?.stamp === i;
    const z = GRID.size * grow;
    const place = { x: X(x), y: Y(x, spot.y) - Math.abs(hop) * 22 * k, sx: sx * z, sy: k * z };
    if (s.won === null) {
      if (s.secret) l.art.pic(art.pic.secret!, { ...place, y: place.y + Math.sin(time * 1.6 + i) * 3 * k, rot: hop * 0.12 });
      else {
        l.stamps.wash = { color: SHAPE, k: 1, keep: 0.2 };
        l.stamps.pic(stamps.shape[s.id], { ...place, sx: place.sx * 0.9, sy: place.sy * 0.9, rot: hop * 0.1 }, 0.82);
        l.stamps.wash = null;
      }
      if (lit) l.art.pic(art.pic.frame!, place);
      return;
    }
    const rot = (seed - 0.5) * 0.09 * (lit ? 0.3 : 1) + hop * 0.12;
    if (lit) l.art.pic(art.pic.frame!, { ...place, rot });
    l.stamps.pic(stamps.stamp[s.id], { ...place, rot });
    if (this.fresh.has(s.id)) {
      const beat = 0.86 + 0.06 * Math.sin(time * 6);
      l.stamps.pic(stamps.fresh, { x: X(x + 84), y: Y(x + 84, spot.y - 92), rot: 0.16 * Math.sin(time * 3), sx: sx * beat, sy: k * beat });
      return;
    }
    // Cancelled, as it should be, over one of the lower corners.
    const [mx, my] = [x + (seed > 0.5 ? 58 : -74), spot.y + 86];
    l.stamps.pic(stamps.marks[i % 3]!, { x: X(mx), y: Y(mx, my) - Math.abs(hop) * 22 * k, rot: (hash(i * 3 + which) - 0.5) * 0.9, sx: sx * 0.84, sy: k * 0.84 }, 0.55);
  }

  /** The right page of the last chapter: how it stands. */
  private tally(l: Layer, pages: readonly PageGlance[], X: (x: number) => number, Y: (x: number, y: number) => number, sx: number, k: number, print: (key: string, box: readonly [number, number, number, number], x: number, y: number, paint: (q: Painter) => void) => void): void {
    const { found, of } = this.album!;
    print(`sum ${found}`, [-350, -130, 350, 60], PAGE.w / 2, -PAGE.h / 2 + 190, (q) => {
      const w = widthOf(`${found}`, 150, 'Tabela Display');
      const rest = `of ${of}`;
      const r = widthOf(rest, 62, 'Tabela Display');
      q.text(`${found}`, -(w + r + 24) / 2, 20, 150, TOMATO, { align: 'left', outline: 4, shadow: 6 }).text(rest, (w + r + 24) / 2, 18, 62, INK, { align: 'right' });
    });
    pages.forEach((p, j) => {
      const y = -150 + j * 82;
      const n = p.stamps.filter((s) => s.won !== null).length;
      print(`row ${p.id} ${p.open}`, [-10, -40, 220, 20], 56, y + 12, (q) => void q.text(p.open ? p.title : '? ? ?', 0, 0, 36, p.open ? INK : MUTED, { align: 'left' }));
      if (p.open) p.stamps.forEach((_, i) => {
        const x = 268 + i * 38;
        l.art.pic(this.art.pic[i < n ? 'pip' : 'nopip']!, { x: X(x), y: Y(x, y), rot: (hash(i + j * 13) - 0.5) * 0.3, sx, sy: k });
      });
    });
    const line = [...ALBUM.tally].reverse().find(([from]) => found >= from)![1];
    print(`line ${line}`, [-350, -40, 350, 60], PAGE.w / 2, PAGE.h / 2 - 124, (q) => wrap(line, 560, 32).forEach((t, i) => void q.text(t, 0, i * 40, 32, INK, { font: 'Tabela Text' })));
  }

  /** Two pages in brown paper and string. */
  private shut(l: Layer, p: PageGlance, which: number, X: (x: number) => number, Y: (x: number, y: number) => number, sx: number, k: number, side: 0 | 1, print: (key: string, box: readonly [number, number, number, number], x: number, y: number, paint: (q: Painter) => void) => void): void {
    const strip = this.art.pic.wrap!;
    for (const y of [-196, 170]) for (let x = 20; x < PAGE.w; x += 40) l.art.pic(strip, { x: X(x), y: Y(x, y), sx: sx * 1.02, sy: k });
    const n = Math.min(ALBUM.shut.length, Math.max(1, which)) - 1;
    if (side === 0) print(`shut ${n}`, [-370, -60, 370, 40], PAGE.w / 2, -72, (q) => void q.text(ALBUM.shut[n]!, 0, 0, 42, MUTED));
    else print(`shutline ${n}`, [-370, -60, 370, 40], PAGE.w / 2, -72, (q) => void q.text(ALBUM.shutLine[n]!, 0, 0, 38, CHAPTER[which] === SUNFLOWER ? TOMATO : mix(CHAPTER[which]!, INK, 0.32)));
    // What is behind it shows through the paper: other stamps on each of them.
    l.stamps.wash = { color: SHAPE, k: 1, keep: 0.2 };
    p.stamps.slice(side * 3, side * 3 + 3).forEach((s, i) => l.stamps.pic(this.stamps.shape[s.id], { x: X(PAGE.w / 2 + (i - 1) * 200), y: Y(PAGE.w / 2 + (i - 1) * 200, 52), rot: 0.16 * (hash(i + which * 7 + side * 3) - 0.5), sx: sx * GRID.size * 0.62, sy: k * GRID.size * 0.62 }, 0.4));
    l.stamps.wash = null;
  }

  private tabs(o: { x: number; y: number; k: number }, up: number): void {
    this.album!.pages.forEach((p, i) => {
      const at = Album.index(i);
      const here = i === this.spread;
      const hot = this.over === `tab${i}`;
      const rise = (1 - up) * 70 + (here ? 0 : hot ? 6 : 14);
      const place = { x: o.x + at.x * o.k, y: o.y + (at.y + rise) * o.k, sx: o.k };
      this.low.art.pic(this.art.pic[p.open ? `tab${i}` : 'tabshut']!, place);
      const light = p.open && CHAPTER[i] !== SUNFLOWER;
      this.low.words.pic(this.prints.get(`tab ${p.id} ${p.open}`, [-TAB.w / 2, -TAB.h, TAB.w / 2, 0], (q) => void q.text(p.open ? p.title : '? ? ?', 0, -17, 32, light ? PAPER : INK, light ? { shadow: 2.2 } : {})), place);
      if (p.stamps.some((s) => this.fresh.has(s.id)) && !here) this.low.art.pic(this.art.pic.new!, { x: place.x + (TAB.w / 2 - 16) * o.k, y: place.y - (TAB.h - 6) * o.k, sx: 0.5 * o.k, rot: 0.15 * Math.sin(this.time * 3 + i) });
    });
  }

  /** For tests. */
  state(): Record<string, unknown> {
    const on = (i: number): { x: number; y: number } => { const s = Album.spot(i); return { x: this.at.x + s.x * this.at.scale, y: this.at.y + s.y * this.at.scale }; };
    const tabAt = (i: number): { x: number; y: number } => { const s = Album.index(i); return { x: this.at.x + s.x * this.at.scale, y: this.at.y + (s.y - TAB.h / 2) * this.at.scale }; };
    return {
      ready: this.done, slice: this.slice, open: this.opened, out: this.out, tabbed: this.tabbed > 0.5, spread: this.spread, turning: this.turning !== null, focus: this.focus?.stamp ?? null, over: this.over,
      slip: this.slip?.id ?? null, hit: this.slip?.hit ?? false, queue: [...this.queue], duck: this.duck, fresh: [...this.fresh], at: { ...this.at }, tab: { ...this.tab },
      spots: Array.from({ length: 12 }, (_, i) => on(i)), tabs: Array.from({ length: 5 }, (_, i) => tabAt(i)), prints: { wipes: this.prints.wipes, uploads: this.prints.uploads },
    };
  }
}
