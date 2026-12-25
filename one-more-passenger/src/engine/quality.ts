import type { Renderer } from 'pixi.js';
import type { Clock } from './clock.ts';

/** What the player has asked for. `auto` finds out by itself. */
export type Wish = 'auto' | 'high' | 'low';

/** How much work a picture may be for the graphics card. */
export interface Step {
  /** Highest number of pixels of the world; those of a large screen are more than an ordinary laptop can fill sixty times a second. */
  world: number;
  /** And of the canvas, with all the letters. */
  canvas: number;
  /** Four samples for the pixels at an edge. */
  smooth: boolean;
  /** How finely the crowd is looked at: 2, 1, 0. */
  crowd: number;
}

const MEGA = 1e6;
/** From the best picture to the quickest. Each is about a third less work than the one before. */
export const STEPS: readonly Step[] = [
  { world: 4.7 * MEGA, canvas: 16 * MEGA, smooth: true, crowd: 2 },
  { world: 3.3 * MEGA, canvas: 9 * MEGA, smooth: true, crowd: 2 },
  { world: 2.3 * MEGA, canvas: 9 * MEGA, smooth: true, crowd: 1 },
  { world: 1.5 * MEGA, canvas: 6 * MEGA, smooth: true, crowd: 1 },
  { world: 0.95 * MEGA, canvas: 4 * MEGA, smooth: false, crowd: 0 },
];
export const finest: Step = STEPS[0]!;
/** For whoever has a large graphics card and says so. */
const HIGH: Step = { world: 9 * MEGA, canvas: 16 * MEGA, smooth: true, crowd: 2 };
const LOW = 3;

/** How many heads a bunch of people may have, when the processor has too much to do. */
const HEADS = [9, 5, 3];

/** What the views may spend just now. Live; they look at it in every frame. `lean` 1, 2: the processor has too much to do. `patient`: somebody is
 * watching in real time, and what takes long to paint may come a little later; by hand everything is there at once, and the same each time. */
export const care = { crowd: finest.crowd, heads: HEADS[0]!, lean: 0, patient: false };

/** Pixels per CSS pixel in a window of this size. Never more than the screen has, nor than two. */
export function pixelsFor(step: Step, w: number, h: number, dpr: number): { world: number; canvas: number } {
  const full = Math.min(Math.max(dpr, 0.5), 2);
  const fit = (most: number): number => {
    const r = Math.sqrt(most / (w * h));
    // Rounded down to sixty-fourths, so that a window drawn larger by a hair does not make every letter anew.
    return r >= full ? full : Math.max(0.25, Math.floor(r * 64) / 64);
  };
  const canvas = fit(step.canvas);
  return { world: Math.min(canvas, fit(step.world)), canvas };
}

/** Real time, in milliseconds. */
const SLOW = 20.9; // Longer than this is a frame that somebody waits for: sixty a second are enough, also on a screen that can do more.
const HITCH = 250; // Something was loaded, or the page was away. That says nothing about the picture.
const AWAY = 3000;
const WINDOW = 2000;
const SETTLE = 1200;
const PATIENCE = 60_000;
const BUSY = 10; // So much work of our own in a frame, if it is most of the frame, and fewer pixels are no help.

export interface Pace {
  step: number;
  lean: number;
}

/**
 * Looks at how long frames really take, and says how much care the next ones may take. It goes down after four slow seconds (or two very
 * slow ones), and up only after a long clean time, in a quiet moment, and not twice where it has failed: a picture that changes all the time
 * is worse than one with fewer pixels. If going down does not help, because the browser saves energy or the screen has only thirty pictures,
 * it gives everything back and leaves it so. It knows no clock and no screen: see `quality.test.ts`.
 */
export class Governor {
  step = 0;
  /** The other dial: for the processor. */
  lean = 0;
  /** What happened, for tests and the hook. */
  readonly log: string[] = [];

  private ignore = SETTLE;
  private times: number[] = [];
  private works: number[] = [];
  private sum = 0;
  private bad = 0;
  /** Very long frames, one after the other. */
  private crawl: number[] = [];
  private clean = 0;
  private wait = PATIENCE;
  /** The pace before we went down, and how slow it was then. */
  private from: (Pace & { median: number; helped: boolean }) | null = null;
  private rose: { dial: 'step' | 'lean'; at: number } | null = null;
  private readonly failed = new Map<string, number>();
  private stuck = 0;
  /** How long it then leaves everything as it is. */
  private rest = 5 * PATIENCE;

  /** `differs(a, b)`: is there anything to win between two steps in this window? */
  constructor(private readonly steps: number, private readonly leans: number, private readonly differs: (a: number, b: number) => boolean = () => true) {}

  /** The next frames say nothing: something is being built, the window has changed, the page comes back. */
  pause(ms = SETTLE): void {
    this.ignore = Math.max(this.ignore, ms);
    this.empty();
  }

  /** A frame: how long after the last one, and how much of it was our own work. `calm`: nobody would mind a change. True = the pace has changed. */
  frame(interval: number, work: number, calm: boolean): boolean {
    if (!(interval > 0)) return false;
    if (interval > HITCH) {
      // One of them, or two; if it goes on like that it is no hitch but the way things are here.
      if (interval > AWAY || this.crawl.push(interval) < 3) return this.pause(300), false;
      const usual = middle(this.crawl);
      this.crawl.length = 0;
      this.empty();
      return this.badly(usual, work);
    }
    this.crawl.length = 0;
    if (this.ignore > 0) return (this.ignore -= interval), false;
    this.times.push(interval);
    this.works.push(work);
    this.sum += interval;
    if (this.sum < WINDOW || this.times.length < 8) return false;
    const median = middle(this.times);
    const busy = middle(this.works);
    const slow = this.times.filter((t) => t > SLOW).length / this.times.length;
    this.empty();
    this.stuck = Math.max(0, this.stuck - WINDOW);
    if (slow > 0.25) return this.badly(median, busy);
    this.bad = 0;
    // Down we went, and it has helped.
    if (slow < 0.1) this.from = null;
    this.clean = slow < 0.04 ? this.clean + WINDOW : 0;
    if (this.rose && this.clean >= 20_000) this.rose = null;
    return calm && this.clean >= this.wait && this.up(busy);
  }

  private empty(): void {
    this.times.length = this.works.length = this.sum = 0;
  }

  private badly(median: number, busy: number): boolean {
    this.clean = 0;
    if (this.stuck > 0) return false;
    const awful = median > 38;
    if (++this.bad < (awful || this.rose ? 1 : 2)) return false;
    this.bad = 0;
    const { rose } = this;
    if (rose) {
      // It was too early.
      const key = rose.dial + rose.at;
      this.failed.set(key, (this.failed.get(key) ?? 0) + 1);
      this.wait = Math.min(this.wait * 2, 16 * PATIENCE);
      this.rose = null;
      this[rose.dial] = rose.at + 1;
      return this.changed('back');
    }
    if (this.from && median < this.from.median * 0.9) this.from.helped = true;
    const thirty = median > 31 && median < 36;
    if (this.from && !this.from.helped && this.step - this.from.step >= 2 && (thirty || this.below(1) === this.step)) {
      // Two steps down and thirty pictures a second as before, or all the way down and no quicker: this is not our doing. Then at least it shall look well.
      this.step = this.from.step;
      this.lean = this.from.lean;
      this.from = null;
      this.stuck = this.rest;
      this.rest *= 8;
      return this.changed('no use');
    }
    this.from ??= { step: this.step, lean: this.lean, median, helped: false };
    if (busy > BUSY && busy > median * 0.6 && this.lean < this.leans - 1) {
      this.lean++;
      return this.changed('leaner');
    }
    const next = this.below(awful ? 2 : 1);
    if (next === this.step) return false;
    this.step = next;
    return this.changed('down');
  }

  /** So many steps down, of those that make a difference here. */
  private below(n: number): number {
    let at = this.step;
    for (let i = this.step + 1; i < this.steps && n > 0; i++) {
      if (!this.differs(at, i)) continue;
      at = i;
      n--;
    }
    return at;
  }

  private up(busy: number): boolean {
    const may = (key: string): boolean => (this.failed.get(key) ?? 0) < 2;
    if (this.lean > 0 && busy < BUSY * 0.5 && may(`lean${this.lean - 1}`)) {
      this.lean--;
      this.rose = { dial: 'lean', at: this.lean };
      return this.changed('richer');
    }
    let to = this.step - 1;
    while (to > 0 && !this.differs(to, this.step)) to--;
    if (to < 0 || !may(`step${to}`)) return false;
    this.step = to;
    this.rose = { dial: 'step', at: to };
    return this.changed('up');
  }

  private changed(why: string): true {
    this.clean = 0;
    this.pause();
    this.log.push(`${why} ${this.step}/${this.lean}`);
    if (this.log.length > 40) this.log.shift();
    return true;
  }
}

const middle = (list: number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** What it needs of the app. */
interface Screen {
  readonly clock: Clock;
  readonly events: { on(type: 'resize', fn: () => void): unknown };
  setStep(step: Step): void;
}

/** Puts the governor to work on a page, and carries out what it says. While the clock is worked by hand, everything is at its best and stays so. */
export class Quality {
  readonly governor: Governor;
  /** Nobody would mind now if the picture changed a little. */
  calm: () => boolean = () => true;
  /** It has found another pace: worth remembering. */
  onPace: (pace: string) => void = () => {};
  private wish: Wish = 'auto';

  constructor(private readonly screen: Screen) {
    this.governor = new Governor(STEPS.length, HEADS.length, (a, b) => {
      const [p, q] = [STEPS[a]!, STEPS[b]!];
      const [m, n] = [this.pixels(p), this.pixels(q)];
      return p.smooth !== q.smooth || p.crowd !== q.crowd || n.world < m.world * 0.95 || n.canvas < m.canvas * 0.95;
    });
    const { clock } = screen;
    clock.watch = (interval, work) => {
      if (this.wish !== 'auto' || !this.governor.frame(interval, work, this.calm())) return;
      this.obey();
      this.onPace(JSON.stringify({ step: this.governor.step, lean: this.governor.lean, area: area() }));
    };
    screen.events.on('resize', () => this.governor.pause());
    clock.events.on('running', () => this.governor.pause());
    clock.events.on('manual', () => this.obey());
  }

  /** What the player wants. */
  set(wish: Wish): void {
    this.wish = wish;
    this.governor.pause();
    this.obey();
  }

  /** The pace that was right the last time, if the window is about as large. */
  recall(text: string | null): void {
    try {
      const was = JSON.parse(text ?? 'null') as { step?: number; lean?: number; area?: number } | null;
      if (!was || !(was.area! > area() * 0.5 && was.area! < area() * 1.5)) return;
      this.governor.step = clamp(was.step, STEPS.length - 1);
      this.governor.lean = clamp(was.lean, HEADS.length - 1);
    } catch {
      return;
    }
    this.obey();
  }

  /** Something large is being built: these frames do not count. */
  busy(ms?: number): void {
    this.governor.pause(ms);
  }

  get now(): { wish: Wish; step: number; lean: number; log: readonly string[] } {
    return { wish: this.wish, step: this.governor.step, lean: this.governor.lean, log: this.governor.log };
  }

  private obey(): void {
    const { wish, governor: g } = this;
    const still = this.screen.clock.manual;
    const step = wish === 'low' ? STEPS[LOW]! : still ? finest : wish === 'high' ? HIGH : STEPS[g.step]!;
    care.patient = !still;
    care.crowd = step.crowd;
    care.lean = wish === 'low' ? 1 : still || wish === 'high' ? 0 : g.lean;
    care.heads = HEADS[care.lean]!;
    this.screen.setStep(step);
  }

  private pixels(step: Step): { world: number; canvas: number } {
    return pixelsFor(step, window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  }
}

const area = (): number => window.innerWidth * window.innerHeight * Math.min(2, window.devicePixelRatio || 1) ** 2;
const clamp = (x: unknown, most: number): number => (typeof x === 'number' && x >= 0 ? Math.min(most, Math.floor(x)) : 0);

/** Pixels for each CSS pixel of the sheet that is being drawn just now. That of the renderer is only the canvas. For `onRender`. */
export const sharpOf = (r: Renderer): number => r.renderTarget.renderTarget?.resolution ?? r.resolution;
