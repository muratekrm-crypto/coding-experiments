/** The eight voices everybody in Ternsea is made of (content.md, J). */
import { aboveOf } from './mouth';
import type { Throat } from './synth';

export type BaseId = 'child' | 'light' | 'bright' | 'warm' | 'dry' | 'deep' | 'old_high' | 'old_low';

export interface Voice {
  /** Hz in the middle of ordinary talk. */
  pitch: number;
  /** Length of throat and mouth: 0 a man, 1 a woman, 2 a child, and anything between or a little beyond. */
  size: number;
  /** How the cords close: 0.6 pressed, 1 firm, 2 sighing. */
  slack: number;
  /** Breath in the voice. */
  airy: number;
  /** Hoarseness: 0.004 clear, 0.03 rough. */
  rough: number;
  /** How far the melody goes up and down: 1 is usual. */
  lively: number;
  /** Speed: 1 is usual. */
  pace: number;
  /** Semitones by which it trembles. */
  trembles: number;
  /** 1 is usual, more is duller. */
  damped: number;
}

export const bases: Readonly<Record<BaseId, Voice>> = {
  child: { pitch: 305, size: 1.9, slack: 1.0, airy: 0.5, rough: 0.008, lively: 1.6, pace: 1, trembles: 0, damped: 1 },
  light: { pitch: 230, size: 1.3, slack: 1.2, airy: 0.6, rough: 0.006, lively: 1.4, pace: 1.06, trembles: 0, damped: 1.05 },
  bright: { pitch: 204, size: 1, slack: 0.75, airy: 0.25, rough: 0.005, lively: 1.6, pace: 1.1, trembles: 0, damped: 0.95 },
  warm: { pitch: 170, size: 0.7, slack: 1.15, airy: 0.4, rough: 0.006, lively: 1.35, pace: 0.95, trembles: 0, damped: 1.1 },
  dry: { pitch: 124, size: 0.05, slack: 0.75, airy: 0.2, rough: 0.012, lively: 1.05, pace: 1.02, trembles: 0, damped: 1 },
  deep: { pitch: 90, size: -0.25, slack: 1.05, airy: 0.35, rough: 0.008, lively: 1.2, pace: 0.88, trembles: 0, damped: 1.1 },
  old_high: { pitch: 268, size: 0.7, slack: 1.35, airy: 0.8, rough: 0.018, lively: 1.45, pace: 0.88, trembles: 0.45, damped: 1.15 },
  old_low: { pitch: 141, size: 0.4, slack: 1.2, airy: 0.75, rough: 0.024, lively: 1.15, pace: 0.82, trembles: 0.35, damped: 1.15 },
};
export const baseIds = Object.keys(bases) as BaseId[];

export const throatOf = ({ size, damped, rough, airy }: Voice): Throat => ({ above: aboveOf(size), damped, rough, airy });
