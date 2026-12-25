/**
 * `window.__gan`, the handle scripts hold the game by (docs/architecture.md, section 9).
 *
 * It exists only on a page opened with `?test=1`. Everywhere else `provide` and `whenReady` do
 * nothing, so any system may call them without asking which kind of page it is on.
 */
import { MAX_DT } from '../app/loop.ts';
import type { Loop } from '../app/loop.ts';
import { unseen } from '../world/render/unseen.ts';
import { TextureLedger, watchTextures } from './texmem.ts';
import { Undrawn } from './undrawn.ts';

/** A place to look from: position, target (metres) and vertical field of view (degrees). */
export interface FreeCam {
  p: readonly [number, number, number];
  t: readonly [number, number, number];
  fov: number;
}

/** What the last frame cost. Megabytes count formats, layers and mip levels. */
export interface Look {
  calls: number;
  tris: number;
  textures: number;
  /** All textures, including those that are drawn into, such as shadow maps. */
  texMB: number;
  /** The part of `texMB` that is drawn into. */
  targetMB: number;
  /** Multisampled and depth buffers, on top of `texMB`. They grow with the window. */
  bufferMB: number;
  /** Who has drawn them, the dearest first, if somebody has asked. */
  who?: Share[];
}

/** What everything of one name costs in a frame. */
export interface Share {
  /** The names from the scene down to it. */
  name: string;
  calls: number;
  tris: number;
  /** The part of `tris` that went into shadow maps. */
  shadow: number;
}

/** In pixels of the page, as a mouse event has them. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * The parts systems provide. State and commands stay `unknown` here, so the handle doesn't depend
 * on the rules; a script reads them as plain JSON anyway.
 */
export interface TestParts {
  state(): unknown;
  send(command: unknown): unknown;
  /** Simulates without drawing. */
  fast(seconds: number): void;
  cam(where: string | FreeCam): void;
  light(state: string): void;
  quality(level: string): void;
  /** `who`: and how much of it belongs to whom. */
  look(who?: boolean): Look;
  /** What a player perceives right now, in words. */
  text(): string;
  /** Null when the name is unknown or not on the screen. */
  hit(name: string): ScreenPoint | null;
}

export interface TestApi extends TestParts {
  /** Resolves when everything given to `whenReady` has loaded, also what was given while waiting. */
  readonly ready: Promise<void>;
  /** What `ready` still waits for. */
  waiting(): string[];
  /** Takes the clock over if necessary, then advances and draws `n` frames of `dt` seconds. */
  step(dt: number, n?: number): void;
  /** The same, but between two frames everything happens that has been promised, as in a browser. */
  live(dt: number, n?: number): Promise<void>;
  /** While off, frames run without filling the picture, which is many times faster. See undrawn.ts. */
  draw(on: boolean): void;
  /** Hands the clock back to the display. */
  real(): void;
  /** While frozen, steps draw but no time passes. */
  freeze(on: boolean): void;
  /** Seconds the loop has lived through. */
  time(): number;
}

declare global {
  interface Window {
    __gan?: TestApi;
  }
}

const ONE_PROVIDER = ['state', 'send', 'fast', 'cam', 'light', 'quality', 'look'] as const;

/** Runs `frame` so many times. In between it is somebody else's turn, and what has been promised is done before the next. */
async function inTurns(n: number, frame: () => void): Promise<void> {
  const { port1, port2 } = new MessageChannel();
  try {
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        await new Promise((goOn) => {
          port1.onmessage = goOn;
          port2.postMessage(null);
        });
      }
      frame();
    }
  } finally {
    port1.close();
  }
}

/** Collects the parts and builds the handle from them. The page has one; tests make their own. */
export class TestHub {
  // The newest comes last and wins, so a bench can replace what a system brought along.
  #parts: readonly Partial<TestParts>[] = [];
  readonly #pending = new Map<object, { what: string; done: Promise<unknown> }>();

  /** Adds parts and returns the function that takes them away again. */
  provide(parts: Partial<TestParts>): () => void {
    this.#parts = [...this.#parts, parts];
    return () => {
      this.#parts = this.#parts.filter((other) => other !== parts);
    };
  }

  whenReady(promise: Promise<unknown>, what: string): void {
    const key = {};
    // A failure stays in the list, so `ready` reports it whenever it is asked.
    const done = promise.then(() => this.#pending.delete(key), (reason: unknown) => {
      throw new Error(`${what} did not load: ${reason instanceof Error ? reason.message : String(reason)}`, { cause: reason });
    });
    done.catch(() => {}); // `ready` is where a failure is told, so it must not count as unhandled before.
    this.#pending.set(key, { what, done });
  }

  async #ready(): Promise<void> {
    while (this.#pending.size > 0) await Promise.all([...this.#pending.values()].map(({ done }) => done));
  }

  #part<K extends keyof TestParts>(name: K): TestParts[K] {
    const part = this.#parts.findLast((parts) => parts[name] !== undefined)?.[name];
    if (part === undefined) {
      throw new Error(`__gan.${name}(): nothing on this page provides it. Use provide({ ${name} }) from src/test/api.ts`);
    }
    return part as TestParts[K];
  }

  api(loop: Loop): TestApi {
    const hub = this;
    let frozen = false;
    const part = <K extends keyof TestParts>(name: K) => hub.#part(name);
    // Looked up at every call, because systems come and go.
    const forwarded = Object.fromEntries(ONE_PROVIDER.map((name) => [name, (...args: unknown[]) => {
      return (part(name) as (...args: unknown[]) => unknown)(...args);
    }])) as unknown as Pick<TestParts, (typeof ONE_PROVIDER)[number]>;

    const checked = (dt: number, n: number): void => {
      // The loop would shorten it silently, and the script's clock would drift from the game's.
      if (!(dt >= 0 && dt <= MAX_DT)) throw new RangeError(`__gan.step: dt has to be 0 to ${MAX_DT} s, got ${dt}`);
      if (!(Number.isInteger(n) && n >= 1)) throw new RangeError(`__gan.step: n has to be a whole number from 1, got ${n}`);
      loop.setMode('manual');
    };

    loop.setMode('manual');
    return {
      ...forwarded,
      get ready() {
        return hub.#ready();
      },
      waiting: () => [...hub.#pending.values()].map(({ what }) => what),
      step(dt, n = 1) {
        checked(dt, n);
        for (let i = 0; i < n; i++) loop.step(frozen ? 0 : dt);
      },
      async live(dt, n = 1) {
        checked(dt, n);
        await inTurns(n, () => loop.step(frozen ? 0 : dt));
      },
      draw(on) {
        undrawn.off = unseen.on = !on;
      },
      look(who = false) {
        // Nothing is counted in a frame nobody looks at, so this one goes the whole way but for the pixels.
        const { on } = unseen;
        unseen.on = false;
        try {
          if (on) loop.step(0);
          return part('look')(who);
        } finally {
          unseen.on = on;
        }
      },
      real() {
        if (frozen) throw new Error('__gan.real(): the game is frozen, call freeze(false) first');
        loop.setMode('real');
      },
      freeze(on) {
        frozen = on;
        if (on) loop.setMode('manual');
      },
      time: () => loop.time,
      // Several systems know names and perceive things, so these two ask all of them.
      hit(name) {
        part('hit');
        for (const parts of hub.#parts.toReversed()) {
          const point = parts.hit?.(name) ?? null;
          if (point !== null) return point;
        }
        return null;
      },
      text() {
        part('text');
        return hub.#parts.map((parts) => parts.text?.() ?? '').filter((text) => text !== '').join('\n');
      },
    };
  }
}

/** Whether this page was opened for a script. */
export const testing = typeof location !== 'undefined' && new URLSearchParams(location.search).get('test') === '1';

const hub = testing ? new TestHub() : null;

/** Filled from the first texture on, which is why it is set up as soon as this file loads. */
export const textureLedger = new TextureLedger();
const undrawn = new Undrawn();
if (testing) {
  watchTextures(textureLedger);
  undrawn.watch();
}

/** Puts `window.__gan` on a test page and stops the clock. Call it before the loop starts. */
export function installTestApi(loop: Loop): void {
  if (hub !== null) window.__gan = hub.api(loop);
}

/** Offers parts of the handle. Returns the function that takes them back. */
export function provide(parts: Partial<TestParts>): () => void {
  return hub?.provide(parts) ?? (() => {});
}

/** Makes `ready` wait for a promise. `what` names it when it takes too long or fails. */
export function whenReady(promise: Promise<unknown>, what: string): void {
  hub?.whenReady(promise, what);
}
