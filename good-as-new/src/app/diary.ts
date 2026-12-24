/**
 * What the shop notices by itself while somebody plays: how smooth it was and where, how long it
 * took to open, what computer it runs on, what worked, what went wrong, and what was done last.
 * Nothing but numbers. `src/ui/screens/complaints.ts` puts them into words, on the back of a form.
 *
 *     const diary = new Diary({ look: …, here: …, works: … });
 *     diary.watch(window);                       // as early as possible: it hears errors from here on
 *     diary.note('bolt alt_arm 0.94');           // something worth a line
 *     diary.page();                              // everything so far
 *
 * It keeps nothing on disk and sends nothing anywhere.
 */

/** What is seen in this frame. */
export interface Look {
  /** `title`, `standing`, or the name of a dock. */
  place: string;
  quality: string;
  /** How long a side of the picture is, compared with what it should be. 1 unless it had to be made smaller. */
  sharp: number;
}

/** Where somebody is, so that others can go and stand there. */
export interface Here {
  place: string;
  /** Metres, and degrees to the left. */
  x: number;
  z: number;
  yaw: number;
  day: number;
  minute: number;
}

export interface DiaryHost {
  /** Asked in every frame. Null while something covers the world. */
  look(): Look | null;
  /** Null before anybody has gone in. */
  here(): Here | null;
  /** `sound` as `AudioGraph.state` says it; `trouble` is the code of `Saves.trouble`. */
  works(): { sound: 'locked' | 'starting' | 'running' | 'none'; trouble: string | null };
}

/** Everything in milliseconds but `seconds`. */
export interface Smooth {
  seconds: number;
  middle: number;
  /** One frame in twenty took as long as this or longer, and one in a hundred. */
  twentieth: number;
  hundredth: number;
  worst: number;
  /** How many took longer than `LONG`. */
  long: number;
}

export interface SmoothAt extends Smooth, Look {}

export interface Computer {
  card: string | null;
  /** The processor does the work of a graphics card. */
  soft: boolean;
  cores: number | null;
  /** Gigabytes. Browsers round, and stop counting at some point. */
  memory: number | null;
  browser: string | null;
  system: string | null;
  window: readonly [number, number];
  density: number;
  screen: readonly [number, number];
  /** Pictures a second the screen can show, guessed. */
  screenRate: number | null;
}

export type Lock = 'missing' | 'never' | 'granted' | 'refused';
export type Fullscreen = 'missing' | 'never' | 'used' | 'refused';

export interface Wrong {
  what: string;
  /** File, line and column, or empty. */
  where: string;
  times: number;
}

export interface Page {
  /** Date and commit, or null while nobody has built it. */
  build: string | null;
  /** Seconds in which somebody was in the shop and nothing covered it. */
  played: number;
  here: Here | null;
  /** All places but the title together, or the title if that is all there is. */
  all: Smooth | null;
  places: SmoothAt[];
  /** The first `SETTLE` after loading and after every break, which say little about the rest. */
  settling: Smooth | null;
  /** Milliseconds since the page was asked for, and how many of them went into shaders. */
  loading: { letters: number | null; title: number | null; shaders: number | null };
  computer: Computer;
  works: { sound: ReturnType<DiaryHost['works']>['sound']; trouble: string | null; lock: Lock; fullscreen: Fullscreen; lost: number };
  wrong: Wrong[];
  /** How many other errors there were, beyond the first `ERRORS` kinds. */
  wrongElse: number;
  notes: { at: number; text: string }[];
}

/** Milliseconds. A frame that takes longer is seen as a jerk. */
export const LONG = 50;
export const SETTLE = 2000;
/** A page that stood still for longer has slept with its computer. */
export const ASLEEP = 10_000;
export const ERRORS = 10;
export const NOTES = 60;
/** Seconds of play. */
const MOMENT = 2;
const TITLE = 'title';

/** Every step is one in a hundred longer than the one before, so a median is never off by more than half of that. */
const STEP = Math.log(1.01);
const STEPS = Math.ceil(Math.log(ASLEEP) / STEP) + 1;

/** How long frames took. A list of counts, so an hour of them takes no more room than a second. */
export class Frames {
  readonly #counts = new Uint32Array(STEPS);
  count = 0;
  #sum = 0;
  #worst = 0;
  #long = 0;

  /** From one millisecond up. No screen is faster. */
  add(ms: number): void {
    this.#counts[Math.min(STEPS - 1, Math.max(0, Math.floor(Math.log(ms) / STEP)))]! += 1;
    this.count += 1;
    this.#sum += ms;
    if (ms > this.#worst) this.#worst = ms;
    if (ms > LONG) this.#long += 1;
  }

  join(other: Frames): this {
    other.#counts.forEach((count, i) => { this.#counts[i]! += count; });
    this.count += other.count;
    this.#sum += other.#sum;
    this.#worst = Math.max(this.#worst, other.#worst);
    this.#long += other.#long;
    return this;
  }

  /** So long at most did this share of all frames take. */
  within(share: number): number {
    let left = share * this.count;
    for (let i = 0; i < STEPS; i++) {
      left -= this.#counts[i]!;
      if (left <= 1e-9) return Math.min(this.#worst, Math.exp((i + 0.5) * STEP));
    }
    return this.#worst;
  }

  /** Null if there were none. */
  smooth(): Smooth | null {
    if (this.count === 0) return null;
    return {
      seconds: this.#sum / 1000, middle: this.within(0.5), twentieth: this.within(0.95), hundredth: this.within(0.99),
      worst: this.#worst, long: this.#long,
    };
  }
}

const RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240, 280, 360];

/**
 * What the screen can show, from the quickest frames there were: a computer that has too much to do
 * leaves out pictures, but never shows two between two. Null if there were too few to say.
 */
export function rateOf(frames: Frames): number | null {
  if (frames.count < 60) return null;
  const rate = 1000 / frames.within(0.2);
  const off = (known: number) => Math.abs(Math.log(known / rate));
  const near = RATES.reduce((best, known) => (off(known) < off(best) ? known : best));
  // Slower than any screen: that is the computer, and says nothing about the screen.
  if (off(near) < 0.06) return near;
  return rate < RATES[0]! ? null : Math.round(rate);
}

/** The name of a graphics card without what only a driver wants to know. */
export function cardOf(renderer: string): { card: string; soft: boolean } {
  const [, inside] = /^ANGLE \((.*)\)$/.exec(renderer) ?? [];
  // ANGLE writes the maker, the card and the driver, one behind the other.
  const card = (inside === undefined ? renderer : inside.split(', ').slice(1, 2)[0] ?? inside)
    .replace(/^ANGLE Metal Renderer: /, '').replace(/ ?\(0x[\da-f]+\)/gi, '').replace(/ vs_\d+_\d+ ps_\d+_\d+/, '').trim();
  return { card, soft: /swiftshader|llvmpipe|softpipe|basic render|software/i.test(renderer) };
}

const BROWSERS = [['Edge', /Edg(?:e|A|iOS)?\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Samsung', /SamsungBrowser\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+(?:\.\d+)?).* Safari/]] as const;
/** In this order, because an Android says that it is a Linux, too, and an iPhone that it is like a Mac. */
const SYSTEMS = [['Android', /Android/], ['iOS', /iPhone|iPad/], ['Windows', /Windows/], ['Mac', /Mac OS X/], ['ChromeOS', /CrOS/], ['Linux', /Linux/]] as const;

export function browserOf(agent: string): { browser: string | null; system: string | null } {
  let browser: string | null = null;
  for (const [name, pattern] of BROWSERS) {
    const [, version] = pattern.exec(agent) ?? [];
    if (version === undefined) continue;
    browser = `${name} ${version}`;
    break;
  }
  return { browser, system: SYSTEMS.find(([, pattern]) => pattern.test(agent))?.[0] ?? null };
}

const short = (text: string, most: number): string => {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > most ? `${line.slice(0, most - 1)}…` : line;
};

/** The file without the way to it: nobody needs to read under which address the page lies. */
function place(url: string, line: string | number, column: string | number): string {
  const foreign = /^(?!https?:|blob:|file:)[a-z-]+:/i.exec(url);
  const file = foreign === null ? url.replace(/[?#].*$/, '').split('/').at(-1)! : foreign[0];
  return file === '' ? '' : `${file}:${line}:${column}`;
}

function placeIn(stack: string | undefined): string {
  const [, url, line, column] = /((?:[a-z-]+:\/\/|\/)[^\s()]+?):(\d+):(\d+)/i.exec(stack ?? '') ?? [];
  return url === undefined ? '' : place(url, line!, column!);
}

const isError = (thing: unknown): thing is Error => thing instanceof Error || typeof (thing as Error | null)?.stack === 'string';

type PageWindow = Window & typeof globalThis;

export class Diary {
  readonly #host: DiaryHost;
  readonly #at = new Map<string, { look: Look; frames: Frames }>();
  readonly #settling = new Frames();
  /** Every frame of the browser, also those in which nobody looked at the world. */
  readonly #ticks = new Frames();
  readonly #wrong = new Map<string, Wrong>();
  readonly #loading: Page['loading'] = { letters: null, title: null, shaders: null };
  #notes: { at: number; text: string }[] = [];
  #wrongElse = 0;
  #played = 0;
  #last: number | null = null;
  #before: Look | null = null;
  /** Milliseconds until frames count. */
  #settles = SETTLE;
  #card: { card: string | null; soft: boolean } = { card: null, soft: false };
  #lock: Lock = 'never';
  #fullscreen: Fullscreen = 'never';
  #lost = 0;
  #page: PageWindow | null = null;

  constructor(host: DiaryHost) {
    this.#host = host;
  }

  // ---- What the game says ----------------------------------------------------------------------------

  /**
   * Something worth a line, in a few words. Only the last `NOTES` are kept. What is still under way,
   * the same words with another number behind them, takes the place of what it was a moment ago.
   */
  note(text: string): void {
    const one = { at: this.#played, text: short(text, 48) };
    const words = (of: string) => of.replace(/ -?[\d.]+$/, '');
    const last = this.#notes.at(-1);
    if (last !== undefined && one.at - last.at < MOMENT && words(last.text) === words(one.text)) this.#notes.pop();
    this.#notes.push(one);
    if (this.#notes.length > NOTES) this.#notes.shift();
  }

  /** The first letter can be read, or the title is there. Only the first time counts. */
  arrived(what: 'letters' | 'title', now = performance.now()): void {
    this.#loading[what] ??= now;
  }

  /** So many milliseconds went into shaders before the title. */
  shaders(ms: number): void {
    this.#loading.shaders ??= ms;
  }

  /** What draws. */
  card(gl: Pick<WebGL2RenderingContext, 'getParameter' | 'getExtension'>): void {
    let name = String(gl.getParameter(0x1f01) ?? ''); // RENDERER
    // Some name the card only when asked in another way. Firefox grumbles about the question and doesn't need it.
    if (name === '' || /^WebKit WebGL$/i.test(name)) {
      const more = gl.getExtension('WEBGL_debug_renderer_info');
      if (more !== null) name = String(gl.getParameter(more.UNMASKED_RENDERER_WEBGL) ?? name);
    }
    this.#card = name === '' ? { card: null, soft: false } : cardOf(name);
  }

  /** The graphics card has given up. */
  lost(): void {
    this.#lost += 1;
    this.note('the picture is lost');
  }

  /** What was caught and dealt with, but shouldn't have happened. */
  error(error: unknown, where = ''): void {
    const what = short(isError(error) ? `${error.name}: ${error.message}` : String(error), 150);
    const at = where || (isError(error) ? placeIn(error.stack) : '');
    const key = `${what} ${at}`;
    const known = this.#wrong.get(key);
    if (known !== undefined) known.times += 1;
    else if (this.#wrong.size < ERRORS) this.#wrong.set(key, { what, where: at, times: 1 });
    else this.#wrongElse += 1;
  }

  // ---- What the browser says ---------------------------------------------------------------------------

  /** Begins to look and to listen. Returns how to stop it. */
  watch(page: PageWindow): () => void {
    const { document, console } = page;
    this.#page = page;
    const off: (() => void)[] = [];
    const listen = (target: EventTarget, type: string, fn: (event: Event) => void, capture = false) => {
      target.addEventListener(type, fn, { capture });
      off.push(() => target.removeEventListener(type, fn, { capture }));
    };

    let handle = page.requestAnimationFrame(function frame(now) {
      handle = page.requestAnimationFrame(frame);
      tick(now);
    });
    const tick = (now: number) => this.tick(now);
    off.push(() => page.cancelAnimationFrame(handle));
    listen(document, 'visibilitychange', () => this.pause());

    // While it is on its way down, so that a file that doesn't come is heard as well.
    listen(page, 'error', (event) => {
      const { error, message, filename, lineno, colno } = event as ErrorEvent;
      if (typeof message === 'string') return this.error(error ?? message, place(filename ?? '', lineno, colno));
      const from = event.target as { src?: string; href?: string } | null;
      this.error('missing', (from?.src ?? from?.href ?? '').split('/').at(-1));
    }, true);
    listen(page, 'unhandledrejection', (event) => this.error((event as PromiseRejectionEvent).reason));
    // A shader that a graphics card doesn't like is only ever said aloud here.
    const aloud = console.error;
    console.error = (...said: unknown[]) => {
      this.error(said.find(isError) ?? said.map(String).join(' '));
      aloud.apply(console, said);
    };
    off.push(() => { console.error = aloud; });

    if (typeof page.Element?.prototype.requestPointerLock !== 'function') this.#lock = 'missing';
    if (document.fullscreenEnabled !== true) this.#fullscreen = 'missing';
    listen(document, 'pointerlockchange', () => { if (document.pointerLockElement !== null) this.#lock = 'granted'; });
    listen(document, 'pointerlockerror', () => { if (this.#lock !== 'granted') this.#lock = 'refused'; });
    listen(document, 'fullscreenchange', () => { if (document.fullscreenElement !== null) this.#fullscreen = 'used'; });
    listen(document, 'fullscreenerror', () => { if (this.#fullscreen !== 'used') this.#fullscreen = 'refused'; });
    return () => { for (const stop of off) stop(); };
  }

  /** One frame of the browser, by its own clock, in milliseconds. The game's clock never says how long one took. */
  tick(now: number): void {
    const last = this.#last;
    const before = this.#before;
    const look = this.#host.look();
    this.#last = now;
    this.#before = look;
    if (last === null || !(now > last)) return;
    const ms = now - last;
    if (ms > ASLEEP) {
      this.#settles = SETTLE;
      this.note(`nothing moved for ${Math.round(ms / 1000)} s`);
      return;
    }
    this.#ticks.add(ms);
    if (look === null || before === null) {
      this.#settles = SETTLE;
      return;
    }
    if (before.place !== TITLE) this.#played += ms / 1000;
    if (this.#settles > 0) {
      this.#settles -= ms;
      this.#settling.add(ms);
      return;
    }
    // How long it took is the fault of what was drawn when it began.
    const key = `${before.quality} ${before.place}`;
    let at = this.#at.get(key);
    if (at === undefined) this.#at.set(key, at = { look: before, frames: new Frames() });
    at.look = before;
    at.frames.add(ms);
  }

  /** Nobody looks, or somebody looks again. What was between doesn't count. */
  pause(): void {
    this.#last = null;
    this.#before = null;
    this.#settles = SETTLE;
  }

  // ---- All of it ---------------------------------------------------------------------------------------

  page(): Page {
    const places = [...this.#at.values()].map(({ look, frames }): SmoothAt => ({ ...frames.smooth()!, ...look }));
    const rank = ({ place: at, seconds }: SmoothAt) => (at === TITLE ? -1 : seconds);
    const inside = [...this.#at.values()].filter(({ look }) => look.place !== TITLE);
    const all = new Frames();
    for (const { frames } of inside.length > 0 ? inside : this.#at.values()) all.join(frames);
    return {
      build: (import.meta.env?.VITE_BUILD as string | undefined) || null,
      played: this.#played,
      here: this.#host.here(),
      all: all.smooth(),
      places: places.sort((a, b) => rank(b) - rank(a)),
      settling: this.#settling.smooth(),
      loading: { ...this.#loading },
      computer: this.#computer(),
      works: { ...this.#host.works(), lock: this.#lock, fullscreen: this.#fullscreen, lost: this.#lost },
      wrong: [...this.#wrong.values()].map((one) => ({ ...one })),
      wrongElse: this.#wrongElse,
      notes: [...this.#notes],
    };
  }

  #computer(): Computer {
    const page = this.#page;
    const navigator = page?.navigator as (Navigator & { deviceMemory?: number }) | undefined;
    return {
      ...this.#card, ...browserOf(navigator?.userAgent ?? ''),
      cores: navigator?.hardwareConcurrency ?? null, memory: navigator?.deviceMemory ?? null,
      window: [page?.innerWidth ?? 0, page?.innerHeight ?? 0], density: page?.devicePixelRatio ?? 1,
      screen: [page?.screen?.width ?? 0, page?.screen?.height ?? 0], screenRate: rateOf(this.#ticks),
    };
  }
}
