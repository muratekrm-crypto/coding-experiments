/**
 * No. 14 and the piece of street in front of it, in numbers. The drawing and the reasons are in
 * docs/shop.md. Metres, Y up. The door looks towards +Z (south-east), the car stands in the middle
 * with its nose towards −Z, and its driver sits on the −X side.
 */
export type Place = readonly [x: number, y: number, z: number];

/** `turn` in degrees, seen from above, anticlockwise: 0 looks at the back wall (−Z), 180 out of the door. */
export interface Mark {
  readonly at: Place;
  readonly turn: number;
}

/** From x, to x, from z, to z. */
export type Area = readonly [number, number, number, number];

export const SHOP = {
  /** Where the cars get mended. */
  bay: [-2.6, 2.9, -7.4, 5] as Area,
  /** The dark bay beside it, behind a shutter that nobody has opened for years. The Turna sleeps there. */
  dark: [-6.1, -2.6, -2.2, 5] as Area,
  ceiling: 4,
  /** Over the engine, so that there is light where the hands are. */
  skylight: [-2.1, 2.4, -3, -1.5] as Area,
  door: { from: -1.9, to: 1.5, high: 3 },
  darkDoor: { from: -5.7, to: -3, high: 2.8 },
  /** Between the two bays there is only this post, at the wall line. */
  post: { at: [-2.6, 0, 1.4] as Place, wide: 0.34 },
  loft: { from: -7.4, to: -5, floor: 2.3 },
  /** Steep, along the left wall, up to the loft. */
  stairs: { x: [-2.55, -1.85], z: [-3.3, -5] },
  pit: { x: [-0.42, 0.42], z: [-1.5, 2.6], deep: 1.45, steps: [2.6, 3.6] },
} as const;

export const STREET = {
  /** Concrete that falls a little towards the drain. */
  apron: [-6.3, 3.2, 5, 8.8] as Area,
  drain: 8.8,
  /** Traffic keeps to the right: towards +X on the far side, towards −X on ours. */
  lanes: { ours: 10.5, theirs: 14.1, from: 8.8, to: 15.8 },
  /** Fronts of the other side. Doktor Cengiz is straight across. */
  across: 19.8,
  rival: [-3.6, 4.4] as readonly [number, number],
  /** Everybody comes in through here. */
  arch: -36,
  end: 32,
} as const;

/** Where things and people stand. */
export const MARKS = {
  'you.start': { at: [0.55, 0, 4.05], turn: 180 },

  'car.hook': { at: [0, 0, 0], turn: 0 },
  'car.apron': { at: [-0.2, 0, 7.7], turn: 0 },
  'car.parked': { at: [-4.3, 0, 7.1], turn: 90 },
  'car.kerb': { at: [-1.2, 0, 10.4], turn: 90 },
  'tow.truck': { at: [-6.4, 0, 10.6], turn: 90 },
  turna: { at: [-4.35, 0, 1.4], turn: 0 },

  'sabri.stool': { at: [1.95, 0, 0.6], turn: 42 },
  /** On his feet, a palm on the wing. */
  'sabri.wing': { at: [1.2, 0, -1.15], turn: 90 },
  'zeyno.tyres': { at: [-2.2, 0.66, 3.4], turn: -40 },
  'owner.door': { at: [0.75, 0, 5.5], turn: 10 },
  'owner.wing': { at: [-1.3, 0, -1.25], turn: -80 },
  'owner.pay': { at: [1.35, 0, 3.2], turn: 60 },
  'owner.wait': { at: [2.3, 0, 6.3], turn: 150 },
  'tea.door': { at: [-1.2, 0, 5.2], turn: -15 },

  /** The trolley with the cloth and the tray comes along to wherever you work. */
  'trolley.front': { at: [0.98, 0, -2.5], turn: 0 },
  'trolley.left': { at: [-1.5, 0, -1.9], turn: 90 },
  'trolley.right': { at: [1.5, 0, -1.9], turn: -90 },
  'trolley.rear': { at: [1.35, 0, 2.6], turn: 180 },
} as const satisfies Record<string, Mark>;

export type MarkId = keyof typeof MARKS;
