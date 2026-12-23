import { RAYS } from '../../squeeze/types.ts';

/**
 * One person = one row of the data texture. The mesh itself never changes: its corners only know their person, their part
 * and their place on that part. The shader reads the rest from the row, so a frame costs one small upload.
 */
export const HEAD = 4;
export const LIMB0 = HEAD + RAYS / 4;
export const LIMBS = 4;
/** Two more after the limbs: how much flat parts are squashed, and where the clothes are in the atlas. */
export const PART0 = LIMB0 + LIMBS * 2 + 2;
export const PART_TEXELS = 4;

/** Parts in the order they are drawn. 'flat' keeps its shape and is squashed as a whole, 'bent' follows the outline. */
export const PARTS = [
  ['back', 'flat'], ['shoeL', 'flat'], ['shoeR', 'flat'],
  // From here on over the body.
  ['ears', 'bent'], ['rings', 'bent'], ['beard', 'bent'], ['neck', 'bent'], ['hair', 'bent'], ['hat', 'bent'],
  // The face, over hair and brim: a face must always be readable.
  ['press', 'flat'], ['extra', 'flat'], ['eyeL', 'flat'], ['eyeR', 'flat'], ['mouth', 'flat'], ['stache', 'flat'], ['nose', 'flat'],
  ['glasses', 'flat'], ['browL', 'flat'], ['browR', 'flat'],
  ['load', 'flat'], ['fx1', 'flat'], ['fx2', 'flat'], ['propL', 'flat'], ['propR', 'flat'], ['handL', 'flat'], ['handR', 'flat'],
] as const;
export type PartName = (typeof PARTS)[number][0];
export const BACK_PARTS = 3;
export const FACE_PARTS = 9;
export const partIndex = Object.fromEntries(PARTS.map(([n], i) => [n, i])) as Record<PartName, number>;

export const ROW = Math.ceil((PART0 + PARTS.length * PART_TEXELS) / 8) * 8;

export const KIND = { shadow: 0, fill: 1, line: 2, flat: 3, bent: 4, limb: 5 } as const;
/** Steps round the body: two for every ray. */
export const AROUND = RAYS * 2;
export const LIMB_STEPS = 9;
export const BENT_X = 9;
export const BENT_Y = 6;
