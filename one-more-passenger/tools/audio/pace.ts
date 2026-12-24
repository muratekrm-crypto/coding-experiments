import type { Breath } from '../../src/audio/engine.ts';

/** The breath when its length changes: `[from second, seconds of a bar]`, ramped if a third number says how long that takes. */
export function pace(steps: readonly (readonly [number, number, number?])[]): (t: number) => Partial<Breath> {
  const at = (t: number): number => {
    let p = steps[0]![1];
    for (const [from, to, ramp = 0] of steps) if (t >= from) p = ramp > 0 ? p + (to - p) * Math.min(1, (t - from) / ramp) : to;
    return p;
  };
  // As the game does it: a step at a time.
  let last = 0, phase = 0;
  return (t) => {
    if (t < last) last = phase = 0;
    for (; last + 1 / 120 <= t + 1e-9; last += 1 / 120) phase += 1 / 120 / at(last);
    return { phase: phase % 1, period: at(t) };
  };
}
