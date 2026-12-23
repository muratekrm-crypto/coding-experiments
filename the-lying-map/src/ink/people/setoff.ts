// The first step and the last one. The left foot stands on the land from the beginning of the one, and to the end of the other.
import { clamp, ease, mix } from '../curve.ts';
import type { Gait } from './gait.ts';
import type { Move } from './move.ts';
import { mixed, plus, type Pose } from './pose.ts';

/** A bump in time: 0 outside, 1 from b to c */
export const during = (t: number, a: number, b: number, c: number, d: number) => ease(a, b, t) * (1 - ease(c, d, t));

export interface SetOff {
  /** the way of walking, by the share of a double step, and its measures */
  step: (phase: number) => Pose;
  gait: Gait;
  /** what the walk is called */
  walk: string;
  home: string;
  /** seconds to get from nothing to full speed, or back */
  ramp: number;
  /** seconds of leaning forward before the first step */
  lead?: number;
}

/** From standing into a walk. */
export function starting(base: Pose, { step, gait, walk, home, ramp, lead = 0.1 }: SetOff): Move {
  const { stride, beat, stance } = gait;
  const full = stride * beat;
  const away = (t: number) => {
    const s = clamp((t - lead) / ramp);
    return (full * ramp * s * s) / 2 + full * Math.max(0, t - lead - ramp);
  };
  const seconds = lead + ramp;
  const from = stance / 2 - base.footL[1] / stride;
  return {
    kind: 'once', seconds, home, next: [walk, (from + away(seconds) / stride) / beat], travel: away,
    pose: (t) => {
      const d = away(t);
      const s = step(from + d / stride);
      const lean = 0.08 * during(t, 0, lead * 1.2, lead * 2, seconds);
      return plus({ ...mixed(base, s, ease(0, seconds * 0.6, t)), footL: [base.footL[0], base.footL[1] - d, 0], toeL: s.toeL, stool: 0, pace: full * clamp((t - lead) / ramp) }, { chest: [0, lean, 0], hip: [0, 6 * lean, 0] });
    },
  };
}

/** From the walk back to standing. It joins the walk where the left foot has just come down. */
export function stopping(base: Pose, { step, gait, walk, home, ramp }: SetOff): Move {
  const { stride, beat, stance } = gait;
  const full = stride * beat;
  const slowing = (t: number) => {
    const s = clamp(t / ramp);
    return full * ramp * (s - (s * s) / 2);
  };
  const from = stance / 2 - (base.footL[1] + slowing(ramp)) / stride;
  // The rest is timed for a brisk stop, and takes longer for those who take longer.
  const k = ramp / 0.34;
  const seconds = 0.62 * k;
  return {
    kind: 'once', seconds, home, joins: [walk, from / beat], travel: slowing,
    pose: (at) => {
      const t = at / k;
      const s = step(from + slowing(at) / stride);
      const w = ease(0.16, 0.46, t);
      const back = during(t, 0.08, 0.28, 0.36, 0.62);
      return plus({
        ...mixed(s, base, w), footL: [base.footL[0], s.footL[1], 0], toeL: mixed(s, base, ease(0, 0.1, t)).toeL,
        footR: [mix(s.footR[0], base.footR[0], w), mix(s.footR[1], base.footR[1], ease(0.05, 0.42, t)), Math.max(0, mix(s.footR[2], 0, ease(0.22, 0.42, t)))], toeR: mixed(s, base, ease(0.1, 0.42, t)).toeR,
        pace: full * (1 - clamp(t / 0.34)),
      }, { chest: [0, -0.07 * back, 0], hip: [0, 0.8 * back, -0.9 * back], head: [0, 0.05 * back, 0] });
    },
  };
}
