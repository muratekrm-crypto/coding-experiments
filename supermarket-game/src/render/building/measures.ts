/** Depths and heights that walls, frames, niches and fittings have in common. Metres from the plane of the wall into the room; below zero: behind it. */
import type { Paint } from './mesh';

export const PLASTER = -0.028;
export const FRONT = -0.0015;
/** Width of the frames around doors and windows. */
export const FRAME_WIDTH = 0.1;
/** Width of the strip around a niche. */
export const LIP = 0.035;
/** Lower edge of the picture rail: above whatever hangs, and above every frame. */
export const PICTURE_RAIL = 2.712;

export const TRIM: Paint = { material: 'wood_paint_milk' };
