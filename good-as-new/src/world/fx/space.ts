/** What stands in the way of steam and water, as far as they have to know. Metres, in the world. */
export interface Space {
  floor(x: number, z: number): number;
  ceiling(x: number, z: number): number;
}

/** Nothing but a floor. */
export const OPEN: Space = { floor: () => 0, ceiling: () => Infinity };
