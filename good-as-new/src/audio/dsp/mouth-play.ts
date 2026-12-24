/**
 * The mouth of whoever holds the mouse. One button, one surface, and after three seconds everybody
 * is doing cars.
 *
 *   up      higher, lips drawn apart      down    lower, lips pushed forward
 *   left    nearly shut                   right   wide open
 *
 * So the corners are the noises: top *cıyk*, bottom left *vuuu*, right *aaa*, and hard against the
 * left edge the voice stops and only teeth or lips are left, *tıss* above and *mmm* below. Moving
 * fast shakes the tongue: *hırrr*. Pressing always begins with a small blow, so tapping is *tık*,
 * *tak* or *tok*, depending on where. And the air runs out.
 */
import { clamp, mix, pole, step } from './core.ts';
import { lookOf } from './mouth-face.ts';
import type { Look } from './mouth-face.ts';
import { Muscles } from './mouth-muscles.ts';
import { PART, handTime } from './mouth-score.ts';
import type { Part } from './mouth-score.ts';
import type { MouthParams, Throat } from './mouth.ts';

export interface Touch {
  /** 0 left to 1 right, 0 bottom to 1 top. */
  x: number;
  y: number;
  down: boolean;
}

export type Live = Required<Pick<MouthParams, 'live' | 'snap'>>;

/** Seconds of noise in one pair of lungs. */
const BREATH = 7.5;
/** Widths of the pad per second at which a tongue begins to flutter, and at which it does nothing else. */
const CALM = 1.6;
const WILD = 4.5;

export class Player {
  readonly #muscles: Muscles;
  readonly #top: number;
  readonly #low = -9;
  #x = 0.5;
  #y = 0.5;
  #speed = 0;
  #down = false;
  /** Seconds since the button went down or up. */
  #since = 1;
  #air = 1;
  #snaps = 0;
  #snap: MouthParams['snap'] = null;
  #look: Look;

  constructor({ size, pitch }: Pick<Throat, 'size' | 'pitch'>) {
    this.#muscles = new Muscles(size);
    this.#look = lookOf(this.#muscles);
    // As high as a falsetto goes.
    this.#top = 12 * Math.log2(mix(1050, 700, clamp((size - 14.7) / 2.6, 0, 1)) / pitch);
  }

  /** 1 lungs full, 0 empty. */
  get air(): number { return this.#air; }
  /** 0 calm to 1: how much the tongue flutters. */
  get rough(): number { return step(CALM, WILD, this.#speed); }
  get look(): Look { return this.#look; }

  /** Once a frame. Gives what the voice has to be told. */
  step({ x, y, down }: Touch, dt: number): Live {
    x = clamp(x, 0, 1);
    y = clamp(y, 0, 1);
    this.#since += dt;
    if (down !== this.#down) {
      this.#down = down;
      this.#since = 0;
      if (down) {
        this.#x = x;
        this.#y = y;
        this.#speed = 0;
        this.#snap = { id: ++this.#snaps, loud: 0.32 + 0.2 * (1 - Math.abs(y - 0.5)), at: y < 0.35 && x < 0.45 ? 0.97 : mix(0.72, 0.88, y) };
      }
    }
    const moved = Math.hypot(x - this.#x, y - this.#y) / Math.max(dt, 1e-3);
    this.#speed += pole(moved > this.#speed ? 0.06 : 0.16, 1 / dt) * (moved - this.#speed);
    this.#x = x;
    this.#y = y;
    this.#air = clamp(this.#air + dt * (down ? -1 / BREATH : 1.1), 0, 1);
    const live = down ? this.#sounding(x, y) : this.#still();
    for (const [part, value] of Object.entries(live) as [Part, number][]) this.#muscles.move(PART[part], value, handTime(part));
    this.#muscles.step(dt);
    this.#look = lookOf(this.#muscles);
    return { live, snap: this.#snap };
  }

  #sounding(x: number, y: number): Partial<Record<Part, number>> {
    const rough = this.rough;
    const fresh = Math.exp(-this.#since / 0.045);
    // Against the left edge only a crack is left. Teeth above, lips below.
    const edge = 1 - step(0.02, 0.13, x);
    const teeth = edge * step(0.42, 0.58, y);
    const lips = edge * (1 - step(0.42, 0.58, y));
    const open = step(0.08, 0.95, x);
    const tired = step(0.25, 0, this.#air);
    return {
      pitch: mix(this.#low, this.#top, y ** 1.25) - 2.5 * tired,
      voice: 1 - teeth,
      apart: mix(0.02 + 0.5 * fresh + 0.18 * tired, 0.75, teeth),
      press: mix(0.1, 0.45, y),
      rough: clamp(0.95 * rough + 0.25 * tired, 0, 1),
      creak: 0.4 * step(0.12, 0, y),
      air: (1.02 + 0.5 * fresh + 0.55 * rough + 0.45 * teeth) * (1 - 0.75 * tired),
      nose: 0.9 * lips,
      lips: mix(mix(0.45, 3, Math.max(teeth, step(0, 0.3, open))), -0.1, lips),
      tip: mix(mix(3, 0.42, step(0.1, 0.4, rough)), 0.3, teeth),
      tipAt: teeth > 0.3 ? 0.89 : 0.87,
      flapTip: step(0.1, 0.5, rough) * (1 - teeth),
      flapRate: 24 + 8 * rough,
      back: 3,
      round: mix(mix(0.65, -0.85, step(0.25, 0.75, y)) * (1 - 0.5 * open), -0.4, teeth),
      jaw: mix(mix(0.8, 1.2, open), 0.25, teeth),
      vowel: mix(near(y, open), 2, teeth),
      reach: 0.95 + 0.25 * open - 0.15 * teeth,
      teeth: 1.2 + 0.4 * teeth,
      gain: 1,
    };
  }

  /** Bitten off, and after a long one the lungs fill up, audibly. */
  #still(): Partial<Record<Part, number>> {
    const t = this.#since;
    if (t < 0.06) return { back: -0.2, backAt: 0.7, air: 0.2, apart: 0.1, flapTip: 0 };
    const gasps = this.#air < 0.85;
    return {
      air: gasps ? -1 * step(0.1, 0.2, t) : 0, apart: gasps ? 0.95 : 0.2, voice: 0, rough: 0, creak: 0, nose: 0, pitch: 0, back: 3, tip: 3, lips: 3,
      jaw: 1, round: 0, vowel: 8, flapTip: 0, press: 0, gain: 1,
    };
  }
}

/**
 * Rows of `VOWELS`. Pushed-out lips are for the bottom of the pad, u to o. Above it the rows a, e,
 * ı, i lie side by side in the table, so everything in between is a vowel as well.
 */
function near(y: number, open: number): number {
  if (y < 0.33) return open > 0.45 ? 4 : 6;
  const up = clamp((y - 0.33) / 0.6, 0, 1);
  return mix(2 + up, 1.2 * up, open);
}
