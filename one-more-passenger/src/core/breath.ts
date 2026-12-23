import { FEEL } from './data/feel.ts';
import type { World } from './world.ts';

/** 9/8, counted 2+2+2+3. They fill up over three short beats and let go on the long one. */
export const EIGHTHS = 9;
export const LONG_BEAT = 6;
/** Where in the bar the exhale begins. */
export const EXHALE = LONG_BEAT / EIGHTHS;

const { full, letGo, good, best, again, soft, bar, shout } = FEEL.breath;

export function ease(t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return k * k * (3 - 2 * k);
}

/** +1 = lungs full, -1 = empty. */
export function air(phase: number): number {
  if (phase < full) return -1 + 2 * ease(phase / full);
  if (phase < EXHALE) return 1;
  return 1 - 2 * ease((phase - EXHALE) / letGo);
}

export interface Moment {
  /** 1 = everybody is thin, 0 = everybody is full of air. */
  quality: number;
  /** On one of the two beats of the exhale: the long one, or the quick one after it. */
  best: boolean;
}

/** How good is this place in the bar for a shove? `window` 1.2 = a fifth more time. */
export function judge(phase: number, window = 1): Moment {
  // Counted from the long beat; the good moment may run on into the next bar.
  const p = phase - EXHALE;
  const u = p < -0.5 ? p + 1 : p;
  const wider = ((good[1] - good[0]) * (window - 1)) / 2;
  const wide = ((best[1] - best[0]) * (window - 1)) / 2;
  const on = (beat: readonly [number, number]): boolean => u >= beat[0] - wide && u <= beat[1] + wide;
  if (on(best) || on(again)) return { quality: 1, best: true };
  return { quality: ease((u - good[0] + wider + soft) / soft) * (1 - ease((u - good[1] - wider) / soft)), best: false };
}

/** Runs the bar on. Each eighth is met exactly, however long the step, so effects can sit on a beat. */
export function stepBreath(w: World, dt: number): void {
  const b = w.state.breath;
  let left = dt;
  for (;;) {
    const beat = Math.floor(b.phase * EIGHTHS);
    const mark = (beat + 1) / EIGHTHS;
    const p = b.phase + left * b.rate;
    if (p < mark) {
      b.phase = p;
      return;
    }
    left = Math.max(0, left - (mark - b.phase) / b.rate);
    const now = (beat + 1) % EIGHTHS;
    b.phase = now / EIGHTHS;
    if (now === 0) b.bar++;
    if (now === 0 || now === LONG_BEAT) b.rate = nextRate(w, now === LONG_BEAT);
    w.eachBus((bus) => {
      if (bus.phase === 'board') for (const x of w.live(bus).effects) x.rule.beat?.(x.effect, x, w, bus, now);
    });
  }
}

/** A new tempo waits for the next half of the breath: music can count on the half it is in. */
function nextRate(w: World, out: boolean): number {
  const { breath } = w.state;
  const { sheet } = w.live(w.focus);
  let seconds = bar / sheet.tempo;
  if (out) {
    seconds *= sheet.exhale * breath.sigh;
    breath.sigh = 1;
  }
  return 1 / seconds;
}

/** "Everybody breathe out!" The rest of the inhale is over in a moment. Too late if they are breathing out already. */
export function gasp(w: World): boolean {
  const { breath } = w.state;
  if (breath.phase >= EXHALE) return false;
  breath.rate = Math.max(breath.rate, (EXHALE - breath.phase) / shout);
  return true;
}
