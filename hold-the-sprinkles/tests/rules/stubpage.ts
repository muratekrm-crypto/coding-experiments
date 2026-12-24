// The game's own parts in Node, with no browser (job M7-18): the real glue (src/app/game.ts), renderer, sound
// effects and heads-up display, put together as src/main.ts puts them together, on a page that is only as much
// of one as they ask for:
// - a WebGL 2 context that takes every call and answers what three.js reads as a browser's would. Nothing is
//   drawn into it: the picture is marked lost (as when the browser takes the context away), and then a frame of
//   the renderer runs whole but for the drawing (renderer.ts frame);
// - elements that hold their classes, words, styles and children;
// - a sound engine that writes down what was played, and what loops and how loud.

import type { AudioEngine, PlayOptions } from '../../src/audio/engine.ts';
import type { Sim } from '../../src/sim/index.ts';

type Bag = Record<string, unknown>;

const NAME = /^[A-Z0-9_]+$/;

/** A context's constants are its names in capitals, each a number of its own; every call answers nothing, but the ones three.js reads. */
function stubGl(canvas: unknown): Bag {
  const numbers = new Map<string, number>();
  const num = (name: string): number => {
    let n = numbers.get(name);
    if (n === undefined) numbers.set(name, (n = numbers.size + 1));
    return n;
  };
  const parameter = (p: number): unknown => {
    const name = [...numbers].find(([, n]) => n === p)?.[0] ?? '';
    if (name === 'VERSION') return 'WebGL 2.0 (stub)';
    if (name === 'SHADING_LANGUAGE_VERSION') return 'WebGL GLSL ES 3.00 (stub)';
    if (name === 'SCISSOR_BOX' || name === 'VIEWPORT') return [0, 0, 1280, 800];
    if (/IMAGE_UNITS/.test(name)) return 16;
    return name.startsWith('MAX') ? 16384 : 0;
  };
  const known: Bag = {
    canvas,
    getContextAttributes: () => ({ alpha: true, depth: true, stencil: false, antialias: false }),
    getExtension: () => new Proxy({}, { get: (_t, k) => (typeof k === 'string' && NAME.test(k) ? num(k) : () => undefined) }),
    getSupportedExtensions: () => [],
    isContextLost: () => false,
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getParameter: parameter,
    checkFramebufferStatus: () => num('FRAMEBUFFER_COMPLETE'),
  };
  return new Proxy(known, {
    get: (t, k) => {
      if (typeof k !== 'string' || k in t) return t[k as string];
      if (NAME.test(k)) return num(k);
      return k.startsWith('create') ? () => ({}) : () => undefined;
    },
  });
}

/** A 2D canvas's context (the signs', the counters' and the pennants' lettering): it draws nothing, and every word is 40 wide. */
function stub2d(): Bag {
  return new Proxy({} as Bag, {
    get: (t, k) => {
      if (typeof k !== 'string' || k in t) return t[k as string];
      if (k === 'measureText') return () => ({ width: 40, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
      return k.startsWith('create') ? () => ({ addColorStop: () => undefined }) : () => undefined;
    },
  });
}

/** An element of the page: its classes, words, styles and children, and nothing of how it looks. */
export class StubElement {
  className = '';
  hidden = false;
  type = '';
  parentNode: StubElement | null = null;
  readonly childNodes: (StubElement | string)[] = [];
  readonly attributes: Bag = {};
  readonly dataset: Record<string, string> = {};
  readonly style: Bag = {};
  readonly classList = {
    contains: (c: string): boolean => this.classes().includes(c),
    add: (...cs: string[]): void => cs.forEach((c) => this.classList.toggle(c, true)),
    remove: (...cs: string[]): void => cs.forEach((c) => this.classList.toggle(c, false)),
    toggle: (c: string, on = !this.classList.contains(c)): boolean => {
      const rest = this.classes().filter((x) => x !== c);
      this.className = (on ? [...rest, c] : rest).join(' ');
      return on;
    },
  };
  /** What querySelector() found, by its selector: markup given as text is not taken apart, so what is asked for is made up. */
  private readonly found = new Map<string, StubElement>();

  constructor() {
    const set = (k: string, v: string): void => void (this.style[k] = v);
    Object.defineProperty(this.style, 'setProperty', { value: set });
    Object.defineProperty(this.style, 'removeProperty', { value: (k: string) => void delete this.style[k] });
  }

  private classes(): string[] {
    return this.className.split(' ').filter((c) => c !== '');
  }

  get textContent(): string {
    return this.childNodes.map((n) => (typeof n === 'string' ? n : n.textContent)).join('');
  }
  set textContent(s: string) {
    for (const c of this.childNodes) if (c instanceof StubElement) c.parentNode = null;
    this.childNodes.length = 0;
    if (s !== '') this.childNodes.push(s);
  }
  set innerHTML(s: string) {
    this.textContent = s;
  }
  insertAdjacentHTML(_where: string, s: string): void {
    this.childNodes.push(s);
  }
  /** The words of its own, without its children's. */
  get words(): string {
    return this.childNodes.filter((n) => typeof n === 'string').join('');
  }
  querySelector(selector: string): StubElement {
    let e = this.found.get(selector);
    if (!e) this.found.set(selector, (e = new StubElement()));
    return e;
  }

  get firstChild(): StubElement | string | null {
    return this.childNodes[0] ?? null;
  }
  get nextSibling(): StubElement | string | null {
    const all = this.parentNode?.childNodes ?? [];
    return all[all.indexOf(this) + 1] ?? null;
  }
  append(n: StubElement | string): void {
    this.insertBefore(n, null);
  }
  appendChild(n: StubElement): void {
    this.insertBefore(n, null);
  }
  insertBefore(n: StubElement | string, ref: StubElement | string | null): void {
    if (n instanceof StubElement) {
      n.remove();
      n.parentNode = this;
    }
    const at = ref === null ? -1 : this.childNodes.indexOf(ref);
    this.childNodes.splice(at < 0 ? this.childNodes.length : at, 0, n);
  }
  remove(): void {
    const all = this.parentNode?.childNodes;
    if (all) all.splice(all.indexOf(this), 1);
    this.parentNode = null;
  }

  setAttribute(k: string, v: string): void {
    this.attributes[k] = v;
  }
  addEventListener(): void {
    // nothing happens on this page by itself
  }
  getAnimations(): never[] {
    return [];
  }

  /** Room enough: the pouch and the slip over it stand at the foot of the view, everything else is flat at its top. */
  get offsetTop(): number {
    return /\bhud-(pouch|slip)\b/.test(this.className) ? 700 : 0;
  }
  readonly offsetWidth = 0;
  readonly offsetHeight = 0;
  readonly clientWidth = 1280;
  readonly clientHeight = 800;
}

/** The canvas the game is drawn on: `lose()` takes its context away, as a browser may. */
class StubCanvas extends StubElement {
  width = 1280;
  height = 800;
  private readonly heard = new Map<string, (e: unknown) => void>();
  private readonly contexts: Bag = { '2d': stub2d(), webgl2: stubGl(this) };
  getContext(kind: string): unknown {
    return this.contexts[kind];
  }
  override addEventListener(type?: string, fn?: (e: unknown) => void): void {
    if (type !== undefined && fn) this.heard.set(type, fn);
  }
  lose(): void {
    this.heard.get('webglcontextlost')?.({ preventDefault: () => undefined });
  }
}

/** A sound that loops, as the engine was last told. */
export interface Loop {
  name: string;
  gain: number;
  rate: number;
  stopped: boolean;
}

/** The sound engine: what was played (its name and options), and everything ever looped. */
export class Heard {
  readonly played: ({ name: string } & PlayOptions)[] = [];
  readonly loops: Loop[] = [];
  play(name: string, opts: PlayOptions = {}): void {
    this.played.push({ name, ...opts });
  }
  loop(name: string): { setGain: (g: number) => void; setRate: (r: number) => void; stop: () => void } {
    const l: Loop = { name, gain: 0, rate: 1, stopped: false };
    this.loops.push(l);
    return { setGain: (g) => void (l.gain = g), setRate: (r) => void (l.rate = r), stop: () => void (l.stopped = true) };
  }
  setHush(): void {
    // the bus's own business
  }
  /** What is looping and can be heard now: names, sorted. */
  get sounding(): string[] {
    return this.loops.filter((l) => !l.stopped && l.gain > 0).map((l) => l.name).sort();
  }
  get engine(): AudioEngine {
    return this as unknown as AudioEngine;
  }
}

/** Put the stub page where the game looks for one. Call it before anything of the game's is built. */
export function openStubPage(): void {
  const g = globalThis as unknown as Bag;
  const nothing = (): undefined => undefined;
  g.window = { innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, addEventListener: nothing, removeEventListener: nothing };
  g.document = {
    createElement: (tag: string) => (tag === 'canvas' ? new StubCanvas() : new StubElement()),
    createElementNS: () => new StubElement(),
    addEventListener: nothing,
    removeEventListener: nothing,
    documentElement: new StubElement(),
  };
}

/** The game on the stub page, showing `sim`: its glue, its parts and what they sound like. */
export async function openGame(sim: Sim) {
  const { Game } = await import('../../src/app/game.ts');
  const { Controls } = await import('../../src/app/controls.ts');
  const { Input } = await import('../../src/platform/input.ts');
  const { SettingsStore } = await import('../../src/platform/settings.ts');
  const { GameRenderer } = await import('../../src/render/renderer.ts');
  const { Hud } = await import('../../src/ui/hud.ts');
  const { Sfx } = await import('../../src/audio/sfx.ts');
  const canvas = new StubCanvas();
  const settings = new SettingsStore(null);
  const el = canvas as unknown as HTMLCanvasElement;
  const renderer = new GameRenderer(el, { antialias: false, context: canvas.getContext('webgl2') as WebGL2RenderingContext });
  renderer.resize(1280, 800);
  const input = new Input(el, { deadZone: () => settings.s.deadZone, stickCurve: () => settings.s.stickCurve, bindings: () => settings.s.bindings });
  const controls = new Controls(input, () => settings.s);
  const heard = new Heard();
  const sfx = new Sfx(heard.engine);
  const hud = new Hud(new StubElement() as unknown as HTMLElement);
  const game = new Game(sim, { renderer, input, controls, hud, audio: heard.engine, sfx, settings });
  game.setSim(sim, Game.SPAWN_YAW, Game.SPAWN_PITCH);
  // clocked in and at work, as main.ts leaves it: no card before the view
  hud.setOverlay('none');
  canvas.lose();
  return { game, renderer, controls, hud, sfx, heard, settings };
}

export type OpenGame = Awaited<ReturnType<typeof openGame>>;
