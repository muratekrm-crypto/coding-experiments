/** Eyelids. Behind them the world may change: another place, another day, another shop. */

/** Seconds. */
const CLOSES = 0.26;
const RESTS = 0.12;
const OPENS = 0.5;
/** If the light takes longer than this, one sees at least something. */
const PATIENCE = 6;

export interface Lids {
  /** 0 open, 1 shut. */
  readonly shut: number;
  readonly isMoving: boolean;
  /** On the way to something that begins as soon as they are shut. */
  readonly isClosing: boolean;
  /** Shuts them, does `behind`, and opens them again as soon as there is something to see. */
  blink(behind: () => void | Promise<unknown>): void;
  /** `isReady`: the picture behind them is there. */
  frame(dt: number, isReady: boolean): void;
}

export function createLids(): Lids {
  let way: 'open' | 'closing' | 'shut' | 'opening' = 'open';
  let shut = 0;
  let rested = 0;
  let isDone = true;
  let next: (() => void | Promise<unknown>) | null = null;

  return {
    get shut() {
      return shut * shut * (3 - 2 * shut);
    },
    get isMoving() {
      return way !== 'open';
    },
    get isClosing() {
      return way === 'closing';
    },
    blink(behind) {
      next = behind;
      way = 'closing';
    },
    frame(dt, isReady) {
      if (way === 'closing') {
        shut = Math.min(1, shut + dt / CLOSES);
        if (shut < 1) return;
        way = 'shut';
        rested = 0;
        isDone = false;
        const work = next?.();
        next = null;
        // Whatever goes wrong there, the eyes open again.
        void Promise.resolve(work).catch(() => undefined).then(() => (isDone = true));
      } else if (way === 'shut') {
        rested += dt;
        if ((isDone && isReady && rested >= RESTS) || rested > PATIENCE) way = 'opening';
      } else if (way === 'opening') {
        shut = Math.max(0, shut - dt / OPENS);
        if (shut === 0) way = 'open';
      }
    },
  };
}
