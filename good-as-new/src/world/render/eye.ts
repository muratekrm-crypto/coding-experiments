/**
 * The eye of whoever plays. Across the room every hour keeps its colour. Somebody who leans in does
 * what real eyes do: the iris opens, and what is white looks white again. Both go only part of the
 * way, so a morning stays cooler than a night with a lamp, but in both a blue wire is blue.
 */
import type { Rgb } from './palette.ts';

/** What an eye is used to, and how much of the way there it goes. Belongs to the look. */
export interface EyeHabit {
  /** Light on a white sheet that needs no getting used to: how bright after exposure, which colour. */
  level: number;
  white: Rgb;
  /** Share of the way, 0..1: of the brightness and of the colour. */
  iris: number;
  balance: number;
  /** Most the iris may open and close, in stops. */
  most: readonly [open: number, close: number];
}

/** `lens.lean` from which on somebody has leant in for good. More of it only blurs more. */
const LEANT = 0.35;
/** Shares per second. Leaning in takes half a second to get used to; a lamp that swings pulls slowly. */
const [LEANING, METERING] = [6, 2.5];

const lum = ([r, g, b]: Rgb): number => r * 0.2126 + g * 0.7152 + b * 0.0722;
const three = (of: (i: 0 | 1 | 2) => number): Rgb => [of(0), of(1), of(2)];

/** The light by which a white sheet looks white to an eye with this habit: factors per channel, as bright as before. */
export function whitened(light: Rgb, { white, balance }: EyeHabit, share: number): Rgb {
  const [level, usual] = [lum(light), lum(white)];
  if (level <= 1e-6) return [1, 1, 1];
  // Light without any blue at all can't be made white, and trying would only show noise.
  const gain = three((i) => (Math.max(0.05, white[i] / usual) / Math.max(0.05, light[i] / level)) ** (balance * share));
  const after = lum(three((i) => gain[i] * light[i])) / level;
  return three((i) => gain[i] / after);
}

/** How much farther the iris opens: a factor for the exposure. */
export function opened(light: Rgb, exposure: number, { level, iris, most: [open, close] }: EyeHabit, share: number): number {
  const stops = Math.log2(level / Math.max(lum(light) * exposure, 1e-6)) * iris;
  return 2 ** (Math.min(open, Math.max(-close, stops)) * share);
}

export class Eye {
  /** Factors for the exposure and for the three channels, as of now. */
  iris = 1;
  white: Rgb = [1, 1, 1];
  #lean = 0;
  #light: Rgb | null = null;

  /** After a cut there is nothing to get used to. */
  blink(): void {
    this.#light = null;
  }

  /** `light` falls on what is looked at, `lean` is how far somebody leans in. */
  look(dt: number, light: Rgb, exposure: number, lean: number, habit: EyeHabit): void {
    const share = Math.min(1, lean / LEANT);
    const last = this.#light;
    if (last === null) {
      this.#lean = share;
      this.#light = light;
    } else {
      this.#lean += (share - this.#lean) * (1 - Math.exp(-dt * LEANING));
      const t = 1 - Math.exp(-dt * METERING);
      this.#light = three((i) => last[i] + (light[i] - last[i]) * t);
    }
    this.iris = opened(this.#light, exposure, habit, this.#lean);
    this.white = whitened(this.#light, habit, this.#lean);
  }
}
