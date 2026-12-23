import type { Tripod } from '../camera';

/** Something to look at on the review page of the renderer. */
export interface Exhibit {
  /** Where to look at it from. */
  camera: Tripod;
  /** Names that hang beside the things, in metres. */
  names?: { text: string; at: readonly [x: number, y: number, z: number] }[];
  /** Once per picture, with the seconds since it began. */
  frame?(time: number): void;
  dispose(): void;
}
