import type { GameApp } from './app.ts';

/**
 * `window.__omp`: how tests, bots and tools hold the game. Always there, and harmless: it can do what a player can do.
 * `?test=1` in the address starts in manual mode, where nothing moves until `step(ms)`.
 */
export interface Hook {
  /** True once the game is loaded and its first frame is drawn. */
  ready: boolean;
  /** Manual time on or off. */
  manual(on: boolean): void;
  /** Advance `ms` of game time in frames of `dt` ms (default 1000/60), then draw once unless `draw` is false. Manual mode only. */
  step(ms: number, dt?: number, draw?: boolean): void;
  /** Real-time speed, 1 = normal. */
  speed(x: number): void;
  /** Everything registered, by name, as plain data. */
  state(): Record<string, unknown>;
  /** Add a part to `state()`. `fn` must return plain, JSON-safe data. Registering a name again replaces it. */
  register(name: string, fn: () => unknown): () => void;
  /** Add an action, such as 'give' or 'goto', for `do()`. Registering a name again replaces it. */
  action(name: string, fn: (...args: never[]) => unknown): () => void;
  do(name: string, ...args: unknown[]): unknown;
  /** Names of all actions. */
  actions(): string[];
  /** Design space to page pixels, for real mouse input. */
  toClient(x: number, y: number): { x: number; y: number };
  /** Draw and return the picture as a data: URI. */
  snap(type?: string, quality?: number): string;
  /** Draw and return the canvas itself, valid only until the caller's current task ends. */
  frame(): HTMLCanvasElement;
}

declare global {
  interface Window {
    __omp: Hook;
  }
}

/** Reads `?test=1`, puts the hook on the window. Call `markReady()` when everything is loaded. */
export function installHook(app: GameApp): { hook: Hook; markReady: () => void } {
  const { clock } = app;
  const states = new Map<string, () => unknown>();
  const actions = new Map<string, (...args: never[]) => unknown>();
  const put = <T>(map: Map<string, T>, name: string, value: T): (() => void) => {
    map.set(name, value);
    return () => {
      if (map.get(name) === value) map.delete(name);
    };
  };

  const hook: Hook = {
    ready: false,
    manual: (on) => clock.setManual(on),
    step: (ms, dt, draw) => clock.step(ms, dt, draw),
    speed: (x) => {
      clock.speed = x;
    },
    state: () => Object.fromEntries([...states].map(([name, fn]) => [name, fn()])),
    register: (name, fn) => put(states, name, fn),
    action: (name, fn) => put(actions, name, fn),
    do: (name, ...args) => {
      const fn = actions.get(name);
      if (!fn) throw new Error(`__omp.do('${name}'): no such action. There are: ${[...actions.keys()].join(', ') || 'none'}`);
      return fn(...(args as never[]));
    },
    actions: () => [...actions.keys()],
    toClient: (x, y) => app.toClient(x, y),
    snap: (type = 'image/jpeg', quality = 0.9) => {
      app.render();
      return app.canvas.toDataURL(type, quality);
    },
    frame: () => {
      app.render();
      return app.canvas;
    },
  };

  hook.register('clock', () => ({
    time: clock.time,
    steps: clock.steps,
    frames: clock.frames,
    manual: clock.manual,
    speed: clock.speed,
    running: clock.running,
  }));
  hook.register('view', () => ({ visible: { ...app.visible }, scale: app.scale, resolution: app.renderer.resolution, world: app.sharp.world, drawn: app.drawn }));
  hook.register('input', () => ({ pointer: { ...app.input.pointer } }));

  window.__omp = hook;
  if (new URLSearchParams(location.search).get('test') === '1') clock.setManual(true);
  return {
    hook,
    markReady: () => {
      if (clock.manual) clock.step(0);
      clock.start();
      hook.ready = true;
    },
  };
}
