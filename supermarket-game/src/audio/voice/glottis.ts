/**
 * One opening and closing of the vocal cords, after Liljencrants and Fant: the change of the air that streams through
 * them. One number, `slack`, goes from a pressed voice (0.4) over an ordinary one (1) to a sighing one (2.8), as in Fant's
 * paper of 1995. The shapes are worked out once and then only read.
 */

/** Points of one shape. */
export const POINTS = 512;
const [TENSE, LOOSE, STEP] = [0.4, 2.8, 0.1];
const COUNT = Math.round((LOOSE - TENSE) / STEP) + 1;

export interface Pulse {
  /** The wave over one period, its deepest point is −1. One more point than POINTS, so that it can be read between two. */
  wave: Float32Array;
  /** Where in the period the cords snap shut. */
  shuts: number;
}

/** Finds where `f` crosses zero between two values at which it has different signs. */
function crossing(f: (x: number) => number, from: number, to: number): number {
  let [low, high] = [from, to];
  const rises = f(high) > f(low);
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (f(middle) > 0 === rises) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

function shape(slack: number): Pulse {
  const back = (4.8 * slack - 1) / 100;
  const skew = (22.4 + 11.8 * slack) / 100;
  const quick = skew / (4 * ((0.11 * slack) / (0.5 + 1.2 * skew) - back));
  const top = 1 / (2 * quick);
  const shuts = top * (1 + skew);
  const w = Math.PI / top;
  // How quickly the last bit of air dies away, so that it is over at the end of the period.
  const dies = crossing((e) => e * back - 1 + Math.exp(-e * (1 - shuts)), 0.5 / back, 2 / back);
  const rest = (t: number) => -(Math.exp(-dies * (t - shuts)) - Math.exp(-dies * (1 - shuts))) / (dies * back);
  const restArea = -((1 - Math.exp(-dies * (1 - shuts))) / dies - (1 - shuts) * Math.exp(-dies * (1 - shuts))) / (dies * back);
  // As much air has to come as goes: this sets how steeply the first part swells.
  const area = (a: number) => {
    const scale = -1 / (Math.exp(a * shuts) * Math.sin(w * shuts));
    return (scale * (Math.exp(a * shuts) * (a * Math.sin(w * shuts) - w * Math.cos(w * shuts)) + w)) / (a * a + w * w) + restArea;
  };
  const swells = crossing(area, -20, 60);
  const scale = -1 / (Math.exp(swells * shuts) * Math.sin(w * shuts));
  const wave = new Float32Array(POINTS + 1);
  for (let i = 0; i <= POINTS; i++) {
    const t = i / POINTS;
    wave[i] = t < shuts ? scale * Math.exp(swells * t) * Math.sin(w * t) : rest(t);
  }
  return { wave, shuts };
}

let made: readonly Pulse[] | null = null;

/** The shape nearest to this slackness. Steps between neighbours are too small to be heard. */
export function pulseOf(slack: number): Pulse {
  made ??= Array.from({ length: COUNT }, (_, i) => shape(TENSE + i * STEP));
  return made[Math.max(0, Math.min(COUNT - 1, Math.round((slack - TENSE) / STEP)))] as Pulse;
}
