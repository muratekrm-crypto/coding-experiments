/**
 * The pulse everybody shares. A written eighth is never the same length twice: the long beat limps
 * less than on paper, phrases hurry in the middle and lean back at the end, and the whole band
 * drifts a little, together.
 *
 * On the limp: measured players of such rhythms make the long beat 1.33 to 1.5 times the short one,
 * changing from bar to bar (Bonini-Baraldi, Bigand and Pozzo 2015; Clayton 2015, both in Empirical
 * Musicology Review 10), where the notation says 1.5.
 */
import type { Rand } from '../dsp/core.ts';
import type { Score, Section } from './score.ts';

/** Speed in the four bars of a phrase. */
const PHRASE = [1, 1.008, 1.014, 0.982] as const;

export interface Bar {
  section: Section;
  /** Which bar of its section. */
  index: number;
  /** Seconds. */
  start: number;
  /** Second at which each eighth begins, and the end of the bar. */
  eighths: readonly number[];
}

export function count(score: Score, chance: Rand): Bar[] {
  const { meter } = score;
  const whole = meter.reduce((a, b) => a + b, 0);
  const uneven = meter.some((beat) => beat !== meter[0]);
  const bars: Bar[] = [];
  let now = 0;
  let drift = 0;
  for (const section of score.form) {
    for (let index = 0; index < section.bars; index++) {
      drift = 0.8 * drift + 0.0045 * chance.bell();
      const last = index === section.bars - 1;
      const limp = score.limp + 0.025 * chance.bell() + (index % 4 === 3 ? 0.05 : 0);
      const shares = meter.map((beat) => (uneven && beat === 3 ? limp : 1));
      const sum = shares.reduce((a, b) => a + b, 0);
      const eighths: number[] = [];
      const start = now;
      let done = 0;
      meter.forEach((beat, k) => {
        const through = (index + done / whole) / section.bars;
        const pace = section.pace[0] + (section.pace[1] - section.pace[0]) * through;
        const speed = pace * (1 + drift) * PHRASE[index % 4]! * (last && k === meter.length - 1 ? 0.985 : 1);
        const seconds = ((60 / score.tempo) * whole * (shares[k]! / sum)) / speed;
        // The first eighth of a pair is a little longer. In three, the last one hurries home.
        const parts = beat === 2 ? [0.525, 0.475] : [0.345, 0.335, 0.32];
        let at = now;
        for (const part of parts) {
          eighths.push(at);
          at += seconds * part * (1 + 0.012 * chance.bell());
        }
        now += seconds;
        done += beat;
      });
      eighths.push(now);
      bars.push({ section, index, start, eighths });
    }
  }
  return bars;
}

/** Second of a place in a bar, in eighths. Places beyond its end are in the same step. */
export function timeOf({ eighths }: Bar, at: number): number {
  const last = eighths.length - 1;
  const i = Math.min(last - 1, Math.floor(at + 1e-6));
  return eighths[i]! + (eighths[i + 1]! - eighths[i]!) * (at - i);
}
