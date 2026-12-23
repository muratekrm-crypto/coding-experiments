/**
 * A take: one performance of a piece, written down as what every hand does and when. The player
 * makes it once, on the page; the band plays it on the clock of the sound card.
 */
import type { Pluck } from '../dsp/strings.ts';
import type { Blow } from '../dsp/reeds.ts';
import type { StrokeId } from '../dsp/drums-bodies.ts';

export const BAND_OUTPUTS = ['saz', 'reed', 'bass', 'organ', 'drum', 'metal'] as const;
export type PartId = (typeof BAND_OUTPUTS)[number];
export type StrungId = 'saz' | 'bass';

export type Move =
  | ({ do: 'pluck'; who: StrungId } & Pluck)
  | { do: 'fret'; who: StrungId; course: number; hz: number; seconds: number; force: number }
  | { do: 'damp'; who: StrungId; course: number; firmly: number }
  | ({ do: 'blow' } & Blow)
  | { do: 'breathe' }
  | { do: 'press'; hz: number; force: number; seconds: number }
  | { do: 'strike'; stroke: StrokeId; force: number };

/** `at` in seconds from the beginning of the take. */
export type Deed = Move & { at: number };

export interface Take {
  /** Rises from take to take; each number is played once. */
  id: number;
  /** In order of time. */
  deeds: readonly Deed[];
  /** Until the last string is still. */
  seconds: number;
  mix: Readonly<Partial<Record<PartId, number>>>;
}
