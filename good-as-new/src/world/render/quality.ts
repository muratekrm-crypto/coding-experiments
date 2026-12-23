/** Three levels of quality, and a resolution that follows the speed of the machine. */
export const QUALITIES = ['low', 'medium', 'high'] as const;
export type QualityName = (typeof QUALITIES)[number];

export interface Quality {
  /** Samples per pixel at edges. */
  samples: number;
  /** Side of a craft picture in the texture array. */
  craft: number;
  anisotropy: number;
  sunMap: number;
  lampMap: number;
  /** How far away from the hand lamp things still throw shadows, metres. */
  lampShadows: number;
  /** Rows of samples in a soft shadow, and whether its softness grows with distance. */
  shadowTaps: 3 | 4 | 5;
  softening: boolean;
  /** Side of a reflection cube's face. */
  mirror: number;
  /** A second, finer reading of the craft picture when the eye is close. */
  closeUp: boolean;
  /** Moving things that darken what is around them. */
  shades: number;
  /** Bloom steps, and whether there is depth of field. */
  bloomSteps: number;
  blur: boolean;
  /** Most device pixels per CSS pixel, and the least the automatic resolution may go down to. */
  density: number;
  smallest: number;
}

export const QUALITY: Readonly<Record<QualityName, Quality>> = {
  low: {
    samples: 2, craft: 256, anisotropy: 2, sunMap: 1024, lampMap: 512, lampShadows: 3.5, shadowTaps: 3, softening: false,
    mirror: 64, closeUp: false, shades: 3, bloomSteps: 4, blur: false, density: 1, smallest: 0.5,
  },
  medium: {
    samples: 4, craft: 512, anisotropy: 4, sunMap: 2048, lampMap: 1024, lampShadows: 6, shadowTaps: 4, softening: true,
    mirror: 128, closeUp: false, shades: 5, bloomSteps: 5, blur: true, density: 1.25, smallest: 0.6,
  },
  high: {
    samples: 4, craft: 512, anisotropy: 8, sunMap: 2048, lampMap: 1024, lampShadows: 9, shadowTaps: 5, softening: true,
    mirror: 256, closeUp: true, shades: 8, bloomSteps: 6, blur: true, density: 2, smallest: 0.7,
  },
};

/**
 * Lowers the resolution when frames take too long and raises it again when there is room. It waits
 * before it acts and longer before it goes up, so the picture never pumps.
 */
export class AutoScale {
  scale = 1;
  readonly #target: number;
  readonly #smallest: number;
  #average: number;
  #calm = 0;
  #since = 0;

  /** `target` is the frame time to hold, in seconds. */
  constructor(smallest: number, target = 1 / 60) {
    this.#smallest = smallest;
    this.#target = target;
    this.#average = target;
  }

  /** Takes the length of a real frame and returns the share of full resolution to use. */
  update(dt: number): number {
    // A pause, a hidden tab or a loading hitch says nothing about the graphics card.
    if (dt <= 0 || dt > 0.09) return this.scale;
    this.#average += (dt - this.#average) * 0.06;
    this.#since += dt;
    if (this.#since < 0.8) return this.scale;
    const load = this.#average / this.#target;
    if (load > 1.18 && this.scale > this.#smallest) {
      // Cost grows with the area, so the side shrinks with the root of what is too much.
      this.#set(this.scale * Math.max(0.8, Math.sqrt(1.05 / load)));
      this.#calm = 0;
    } else if (load < 1.06) {
      // Displays hold 60 however fast the machine is, so going up is a careful try.
      this.#calm += this.#since;
      if (this.#calm > 6 && this.scale < 1) {
        this.#set(this.scale + 0.0625);
        this.#calm = 0;
      }
    } else this.#calm = 0;
    this.#since = 0;
    return this.scale;
  }

  #set(scale: number): void {
    // Steps of a sixteenth, so the buffers aren't made anew for nothing.
    this.scale = Math.min(1, Math.max(this.#smallest, Math.round(scale * 16) / 16));
  }
}
