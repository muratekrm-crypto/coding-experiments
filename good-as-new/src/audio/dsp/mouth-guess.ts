/**
 * What somebody makes of a noise that was done for them. The player plays the mouth, the listener
 * has to say what kind of noise that was and in what rhythm: as an `Impression`, so that whoever
 * listens can go and look for it, or do it back and ask "like this?".
 *
 * It goes by the hand rather than by the sound, because the hand decides the sound: see
 * `mouth-play.ts` for what is where on the pad.
 */
import { clamp } from './core.ts';
import type { Noise } from './mouth-noises.ts';
import type { Touch } from './mouth-play.ts';

interface Press {
  at: number;
  seconds: number;
  /** Means over the press, and how far it climbed. */
  x: number;
  y: number;
  climb: number;
  rough: number;
  /** Times it opened and shut again. */
  sways: number;
}

/** A press shorter than this is a blow. */
const BLOW = 0.17;
/** Seconds of silence after which it was all said. */
const OVER = 0.75;

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;
const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

export class Listener {
  #presses: Press[] = [];
  #now: (Press & { n: number; low: number; lastX: number; way: number }) | null = null;
  #clock = 0;
  #quiet = 0;

  /** Once a frame. Gives what it was as soon as the noise is over, and null all the rest of the time. */
  step({ x, y, down }: Touch, rough: number, dt: number): Noise | null {
    this.#clock += dt;
    if (down) {
      this.#quiet = 0;
      const p = (this.#now ??= { at: this.#clock, seconds: 0, x: 0, y: 0, climb: 0, rough: 0, sways: 0, n: 0, low: y, lastX: x, way: 0 });
      p.n++;
      p.seconds += dt;
      p.x += x;
      p.y += y;
      p.rough += rough;
      p.low = Math.min(p.low, y);
      p.climb = Math.max(p.climb, y - p.low);
      if (Math.abs(x - p.lastX) > 0.035) {
        const way = Math.sign(x - p.lastX);
        if (p.way !== 0 && way !== p.way) p.sways += 0.5;
        p.way = way;
        p.lastX = x;
      }
      return null;
    }
    if (this.#now !== null) {
      const { n, at, seconds, x: sumX, y: sumY, climb, rough: sumRough, sways } = this.#now;
      this.#presses.push({ at, seconds, x: sumX / n, y: sumY / n, climb, rough: sumRough / n, sways });
      this.#now = null;
    }
    this.#quiet += dt;
    if (this.#quiet < OVER || this.#presses.length === 0) return null;
    const presses = this.#presses;
    this.#presses = [];
    return understood(presses);
  }
}

function understood(presses: readonly Press[]): Noise {
  const seconds = middle(presses.map((p) => p.seconds));
  const x = mean(presses.map((p) => p.x));
  const y = mean(presses.map((p) => p.y));
  const loud = clamp(0.3 + 0.6 * x, 0, 1);
  const one = presses.length === 1 ? presses[0]! : null;
  if (one !== null && one.seconds >= 0.5) {
    const kind: Noise['kind'] = one.x < 0.1 ? (one.y > 0.5 ? 'hiss' : 'hum')
      : one.rough > 0.3 ? 'growl'
        : one.sways / one.seconds > 3.4 && one.y > 0.3 ? 'rattle'
          : one.y > 0.72 ? 'squeal' : one.y > 0.45 ? 'whine' : 'hum';
    const sways = one.sways / one.seconds;
    return { kind, rhythm: kind === 'rattle' ? 'ragged' : sways > 0.8 ? 'even' : 'steady', rate: sways > 0.8 ? sways : 0, loud, sure: 0.9 };
  }
  const blow: Noise['kind'] = x < 0.45 && y < 0.35 ? 'pop' : y > 0.52 ? 'tick' : 'knock';
  if (presses.length < 3) {
    const rising = mean(presses.map((p) => p.climb)) > 0.12;
    return { kind: seconds > BLOW ? (rising || y > 0.6 ? 'squeal' : 'scrape') : 'clunk', rhythm: 'once', rate: 0, loud: Math.max(loud, 0.7), sure: 0.7 };
  }
  const gaps = presses.slice(1).map((p, i) => p.at - presses[i]!.at);
  const beat = middle(gaps);
  // One gap twice as long as its neighbours, again and again: something is missing there.
  const holes = gaps.filter((gap) => gap > 1.6 * beat && gap < 2.6 * beat).length;
  const uneven = Math.sqrt(mean(gaps.map((gap) => (gap / mean(gaps) - 1) ** 2)));
  const rate = 1 / mean(gaps);
  if (seconds <= BLOW && holes >= 2 && holes / gaps.length > 0.2 && holes / gaps.length < 0.6) {
    return { kind: 'miss', rhythm: 'gap', rate: 1 / (4 * beat), loud, sure: 0.9 };
  }
  const kind = seconds <= BLOW ? blow
    : mean(presses.map((p) => p.rough)) > 0.35 ? 'scrape'
      : y > 0.5 || mean(presses.map((p) => p.climb)) > 0.15 ? 'squeal' : 'hum';
  return { kind, rhythm: uneven > 0.33 ? 'ragged' : uneven > 0.16 ? 'drifts' : 'even', rate, loud, sure: 0.9 };
}
