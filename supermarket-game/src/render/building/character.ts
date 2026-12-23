/** What kind of room gets which walls and ceiling. By use and roof, so that every room of the house finds its own. */
import type { Ink, RoomSpec, SurfaceSpec } from '../../data/types';
import type { Paint } from './mesh';

export interface Character {
  /** Boards up to this height with a rail on top, in metres; 0 for none. */
  boards: number;
  /** Without boards: the lower part of the wall is painted up to this height; 0 for none. */
  dado: number;
  pictureRail: boolean;
  cornice: boolean;
  /** Beams under a flat ceiling. */
  beams: number;
}

/** From this height on, things may stand out of the wall: no furniture reaches so high. Below it nothing does. */
export const FREE = 2.65;

export function characterOf({ use, roof, x }: RoomSpec): Character {
  const isShop = use !== 'storage' && (roof === 'ceiling' || roof === 'beams');
  const isFlat = roof === 'ceiling';
  return {
    boards: isShop ? 1.08 : 0,
    dado: isShop || roof === 'glass' ? 0 : 1.24,
    pictureRail: isShop && isFlat,
    cornice: isShop && isFlat,
    // One for every two and a half to four metres.
    beams: isShop && isFlat ? Math.max(1, Math.round((x[1] - x[0]) / 4)) : 0,
  };
}

/** The colours of a wall: what is chosen is the upper part, the lower one and the woodwork go with it. */
export interface WallInks {
  upper: Pick<Paint, 'ink' | 'second' | 'mix'>;
  lower: Pick<Paint, 'ink' | 'second' | 'mix'>;
}

const stirred = (ink: Ink, tint?: SurfaceSpec['tint']) => ({ ink, ...(tint && { second: tint.ink, mix: tint.share }) });

export function inksOf(wall: SurfaceSpec | null): WallInks {
  if (!wall) return { upper: { ink: 'paper' }, lower: { ink: 'oat' } };
  return { upper: stirred(wall.ink, wall.tint), lower: wall.low ? stirred(wall.low, wall.lowTint) : stirred(wall.ink, wall.tint) };
}
