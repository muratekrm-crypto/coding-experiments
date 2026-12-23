/**
 * What one vertex of the set carries. Packs name their materials and colours, the graphics card gets
 * an index: the tables are in craft.ts and palette.ts, in the order of docs/style.md.
 */
import { craftIndex as indexOfCraft } from './craft.ts';
import type { CraftName } from './craft.ts';
import { colourIndex as indexOfColour } from './palette.ts';
import type { ColourName } from './palette.ts';

export { CRAFT_NAMES, GLOWS, SHINE_NEUTRAL, STAYS_CLEAN, STROKES } from './craft.ts';
export type { CraftName } from './craft.ts';
export { FIRST_SLOT, PALETTE, SLOTS, SLOT_DEFAULTS } from './palette.ts';
export type { ColourName, SlotName } from './palette.ts';

/** Everything a vertex may have, as the graphics card reads it. Normalised bytes arrive as 0..1 or -1..1. */
export const ATTRIBUTES = {
  /** Metres. */
  position: { size: 3, normalized: false },
  /** Not one unit long: that makes three bytes ten times finer. The shader has to normalise it. */
  normal: { size: 4, normalized: true },
  /** Detail coordinates in metres, V along the grain. */
  uv: { size: 2, normalized: false },
  /** A place of its own for every face, 0..1. Only some meshes have it. */
  uv1: { size: 2, normalized: true },
  /** Craft material, palette colour, shine (`SHINE_NEUTRAL` is as usual), flags. Whole numbers. */
  mat: { size: 4, normalized: false },
  /** Openness (1 in the open, 0 in a corner), rubbed bare edge, dirt in hollows, oil or water. */
  mask: { size: 4, normalized: true },
  /** Up to four bones of the skin, and how much each of them pulls. */
  joints: { size: 4, normalized: false },
  weights: { size: 4, normalized: true },
} as const;

export type AttributeName = keyof typeof ATTRIBUTES;

/** `mat.x` for a material named in a pack. Throws if there is none. */
export const craftIndex = (name: string): number => indexOfCraft(name as CraftName);

/** `mat.y` for a colour or a slot named in a pack. Throws if there is none. */
export const colourIndex = (name: string): number => indexOfColour(name as ColourName);
