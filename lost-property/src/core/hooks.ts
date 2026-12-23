/**
 * window.__huc: how tests look into the running game (docs/engine.md, section 4).
 * This file brings ready, step, idle and errors. Other parts add their own with hooks.add({ state: () => … }).
 */
import { clock } from './clock.ts';

export interface Huc {
  /** Waits for everything that is shown and draws what is not drawn yet. */
  ready(): Promise<void>;
  /** Moves the clock by hand. From the first call on, time stands still in between. Without drawing it is much faster; ready() then draws the last picture. */
  step(ms: number, draw?: boolean): void;
  /** True when nothing moves that comes to an end, and nobody is waiting for anything. It does not mean "drawn". */
  idle(): boolean;
  errors: string[];
  [name: string]: unknown;
}

const waits: (() => Promise<unknown>)[] = [], quiet: (() => boolean)[] = [];

const huc: Huc = {
  ready: async () => { for (const w of [...waits]) await w(); clock.draw(); },
  step: (ms, draw = true) => clock.step(ms, draw),
  idle: () => clock.idle && quiet.every(q => q()),
  errors: [],
};

export const hooks = {
  add(more: Record<string, unknown>) { Object.assign(huc, more); },
  /** ready() waits for this as well. */
  readyWhen(fn: () => Promise<unknown>) { waits.push(fn); },
  /** idle() is only true if this is. */
  idleWhen(fn: () => boolean) { quiet.push(fn); },
  /** Note a mistake once. Thrown in development, one line on the console in the build. */
  error(e: unknown) { const s = e instanceof Error ? e.message : String(e); if (huc.errors.includes(s)) return; huc.errors.push(s); console.error(s); },
};

if (typeof window !== 'undefined') {
  (window as unknown as { __huc: Huc }).__huc = huc;
  window.addEventListener('error', e => huc.errors.push(e.message));
  window.addEventListener('unhandledrejection', e => huc.errors.push(String(e.reason?.message ?? e.reason)));
}
