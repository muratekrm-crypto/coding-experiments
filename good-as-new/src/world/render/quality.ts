/** Three levels of quality. Which one a computer can move is found out in `pace.ts`. */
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
  /** Most device pixels per CSS pixel, and the smallest share of them that still looks good. */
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
