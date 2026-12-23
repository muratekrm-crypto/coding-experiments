/**
 * The opera glasses. Brass and mother-of-pearl come up beside the ear while the room goes far away: that is done by the
 * mixing desk, which takes everything above a murmur off the shop. The sea stays, as it does when one holds one's breath.
 */
import type { Ctx } from '../../app';
import type { Hit, Loop, SoundMap } from '../rules';

/** Decibels by which the sea comes nearer while everything else goes away. */
const SEA = 5;

/** They are at the ear, so that nothing lies over them. */
const near = (hit: Hit): Hit => ({ bus: 'interface', loose: [0.3, 0.8], gap: 0.08, ...hit });

export const glasses: SoundMap = {
  cues: {
    'glasses.up': () => [near({ sound: 'cloth', db: -5, pitch: 1 }), near({ sound: 'purse_open', db: 3, pitch: -2, delay: 0.14 })],
    'glasses.down': () => [near({ sound: 'purse_shut', db: 3, pitch: -3 }), near({ sound: 'cloth', db: -6, delay: 0.06 })],
    // Into a coat of somebody else, and out of it.
    'glasses.into': () => near({ sound: 'cloth', db: -3, pitch: -5 }),
    'glasses.out': () => near({ sound: 'cloth', db: -5, pitch: -1 }),
    'glasses.notices': ({ value }) => near({ sound: 'touch_glass', db: value === 1 ? 6 : 1, pitch: value === 1 ? 3 : -2, gap: 0.12 }),
  },

  loops({ glasses: held }: Partial<Ctx>): readonly Loop[] {
    // Without a place: as in a shell at the ear.
    return held?.isUp ? [{ key: 'glasses: the sea', sound: 'sea', db: SEA, fade: 0.5 }] : [];
  },
};
