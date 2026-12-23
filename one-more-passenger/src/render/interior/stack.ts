/** Where the parcels lie. Pure, so that a test can count them. */

export interface Slot {
  /** From the middle of the pile, in parcels; and the layer, 0 = on the floor. */
  x: number;
  row: number;
}

/**
 * Place of parcel number `i`, for ever: nothing that lies there moves when another one comes. They go on along one slope and then
 * along the other, from the foot to the top, so that the pile is a tidy pyramid at any time.
 */
export function slotOf(i: number): Slot {
  const base = Math.floor((Math.sqrt(8 * i + 1) + 1) / 2);
  const k = i - (base * (base - 1)) / 2;
  // Every finished pyramid is `base - 1` wide; its middle has wandered half a parcel for each slope, once right, once left.
  const right = base % 2 === 0;
  const edge = right ? base / 2 : -(base - 1) / 2;
  return { x: edge + (right ? -k / 2 : k / 2), row: k };
}

/** How many layers a pile of `n` has. */
export const layersOf = (n: number): number => Math.ceil((Math.sqrt(8 * Math.max(0, n) + 1) - 1) / 2);

/** Most parcels that are drawn: beyond that the pile is as large as the window. */
export const MOST = 190;

/** Size of a parcel in a pile of `n`: it presses itself together, slowly, so that the pile stays in the picture. */
export const packed = (n: number): number => Math.min(1, 6.4 / Math.pow(Math.max(6.4, layersOf(n)), 0.86) / Math.pow(6.4, 0.14));
