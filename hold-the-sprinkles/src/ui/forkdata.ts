// What the dowsing fork's gauge says (docs/SPEC.md, "Finds": its upgrades go
// from vague warmth to a direction and a distance). The fork alone gives a word
// and a bar for how warm it is; the needle adds which way, the readout how far.
// It reads sim.fork, which the rules work out every tick. No DOM here.

import { UNIT_KEYS, t, type StrKey } from '../i18n/index.ts';
import type { Sim } from '../sim/state.ts';
import { fmtNum } from './values.ts';

/** Segments in the warmth bar. */
export const FORK_BAR = 5;

export type ForkWord = 'none' | 'faint' | 'warm' | 'warmer' | 'hot' | 'candy';

const WORD_KEYS: Record<ForkWord, StrKey> = {
  none: 'fork.none',
  faint: 'fork.faint',
  warm: 'fork.warm',
  warmer: 'fork.warmer',
  hot: 'fork.hot',
  candy: 'fork.candy',
};

export interface ForkReading {
  word: ForkWord;
  /** The word in the current language. */
  text: string;
  /** Segments of the warmth bar lit, 0..FORK_BAR (0 with nothing in range). */
  level: number;
  /** With the needle: where it points, radians, positive to the right of the way the player faces; else null. */
  bearing: number | null;
  /** With the readout: how far, "23 m"; else null. */
  dist: string | null;
}

/** The word for a warmth: how near the thing felt is, in steps. */
export function forkWord(heat: number): Exclude<ForkWord, 'none' | 'candy'> {
  if (heat < 0.3) return 'faint';
  if (heat < 0.6) return 'warm';
  if (heat < 0.85) return 'warmer';
  return 'hot';
}

/** What the gauge shows for the fork as the rules left it this tick. */
export function forkReading(sim: Sim): ForkReading {
  const f = sim.fork;
  const felt = f.out && (f.target >= 0 || f.candy >= 0);
  if (!felt) return { word: 'none', text: t(WORD_KEYS.none), level: 0, bearing: null, dist: null };
  const heat = Math.min(1, Math.max(0, f.heat));
  const word: ForkWord = f.candy >= 0 ? 'candy' : forkWord(heat);
  const d = f.dist;
  return {
    word,
    text: t(WORD_KEYS[word]),
    level: Math.max(1, Math.min(FORK_BAR, Math.ceil(heat * FORK_BAR))),
    bearing: sim.d.forkNeedle >= 1 ? f.bearing : null,
    // whole metres, and tenths within ten metres, where the last steps count
    dist: sim.d.forkReadout >= 1 ? t(UNIT_KEYS.m!, { v: fmtNum(d < 10 ? Math.round(d * 10) / 10 : Math.round(d), 1) }) : null,
  };
}
