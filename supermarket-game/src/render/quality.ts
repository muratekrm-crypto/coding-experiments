/** What each quality level draws, and nothing else: rules of the game never depend on it. */

export type Level = 'low' | 'medium' | 'high';

export interface Quality {
  /** Pixels of the scene per pixel of the page, at most. A screen with more than this gets a picture that is stretched a little. */
  ratio: number;
  /** Samples per pixel along edges. */
  samples: 0 | 2 | 4;
  /** The maps of shadows have twice as many columns. See sun.ts. */
  sunMap: number;
  /** Samples of it per pixel. */
  sunTaps: 1 | 2;
  /** Polished things mirror the room. */
  gloss: boolean;
  /** Texels along each side of a layer of grain. */
  grain: 256 | 512;
  /** Distances at which pieces switch to their light version are multiplied with this. */
  detail: number;
}

export const LEVELS: Record<Level, Quality> = {
  low: { ratio: 1, samples: 2, sunMap: 1024, sunTaps: 1, gloss: false, grain: 256, detail: 0.6 },
  medium: { ratio: 1.25, samples: 4, sunMap: 1536, sunTaps: 2, gloss: true, grain: 512, detail: 0.85 },
  high: { ratio: 2, samples: 4, sunMap: 2048, sunTaps: 2, gloss: true, grain: 512, detail: 1.25 },
};
