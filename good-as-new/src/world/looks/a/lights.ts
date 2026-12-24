/**
 * The two times of day as a lighting cameraman would set them. The bake knows four lamps; what
 * changes here is only their colour and strength (docs/rendering.md, "Light").
 */
import { DAYLIGHT } from '../../render/daylight.ts';
import type { Daylight, Glow } from '../../render/daylight.ts';

const glow = (colour: string, strength: number): Glow => ({ colour, strength });
const { morning, evening } = DAYLIGHT;

export const SET_LIGHT = {
  /** A cold sky in the door, the sun on the floor as the only big lamp, and a bulb somebody forgot over the bench. */
  morning: {
    ...morning,
    inside: { door: glow('#8db4f2', 5.6), bounce: glow('#ffc48e', 7.0), tubes: glow('#e8f0ea', 0.24), fire: glow('#ffa050', 0.5) },
    outside: { door: glow('#b4cbec', 0.75), bounce: glow('#ffc68e', 0.6), tubes: glow('#ffd9a0', 0), fire: glow('#ffb060', 0) },
    sun: { ...morning.sun, colour: '#ffc488', strength: 6.0 },
    // The sky is a painted one, so it may be blue although the eye is used to the dark.
    sky: { ...morning.sky, top: glow('#4f93c9', 0.5), rim: glow('#bfe2ee', 0.62) },
    air: { ...glow('#cfe0f2', 0.7), density: 0.003 },
    exposure: { inside: 2.8, outside: 0.8 },
  },
  /** Blue outside, a greenish tube, and gold wherever somebody works. */
  evening: {
    ...evening,
    inside: { door: glow('#4a74d8', 0.75), bounce: glow('#ff8a4a', 0), tubes: glow('#d4ecdf', 0.62), fire: glow('#ff9540', 1.35) },
    exposure: { inside: 1.9, outside: 2.6 },
  },
} as const satisfies Record<string, Daylight>;
