// The diner round the donut, as a plan in numbers (docs/SPEC.md, "The diner"): how the room lies, what stands
// where, how tall and in what colour, and what of it gives light. No three.js here. dinermodel.ts builds the
// room's geometry from these numbers, room.ts draws that geometry into the game's own textures (which the
// backdrop shows and everything shiny reflects), harmonics.ts works out from the same numbers what a rough
// surface takes from the room, and tests/rules/room.test.ts reads them: whichever way the player looks there is
// something to know the place by.
//
// The donut is the size of a donut, the diner the size of a diner: a thousand to one, so a metre of the giants'
// is a kilometre of the player's. The room has axes of its own: `a` runs along it (toward the door), `w` across
// it (toward the window), y is up; the donut's middle is at a = w = 0. In these axes the room is a plain box,
// which is what lets a texture of it be looked up right from wherever the player stands (glsl.ts, roomWay).
//
//            window, the street, the neon, the booths           w = +2900
//        +---------------[=====][=====][=====]-----------+
//        | booths           (banquette)           customer|
//   a =  | pie counter                                    |  a = +5000
//  -5500 | swinging      ( the donut on the               | the door, the jukebox, the clock,
//        | door           counter's round end )           | the gumball machine, the coat stand
//        | the lit cooler      |     |                     |
//        +---[ pie case ][ mixers ][ order window ][ coffee ]+
//            the back bar, the shelves, the menu board     w = -2350
//
// Nothing here is a brand, a person or a word: signs are shapes, the menu board's lines are strokes.

import { hexLinear, type Light } from './daylight.ts';

export type V3 = [number, number, number];

/** Where the light on the donut comes from (the world's axes, any length): the pendant lamp over it, and the window. */
export const KEY_DIR: readonly [number, number, number] = [0.32, 0.9, 0.28];
export const FILL_DIR: readonly [number, number, number] = [-0.82, 0.32, -0.48];

/** The way to the window seen from the donut's middle (radians, atan2(z, x) in the world), the side the fill light comes from. */
export const WINDOW_AZ = Math.atan2(FILL_DIR[2], FILL_DIR[0]);

/** The room's axes in the world's (x, z): along the room (a), and across it toward the window (w). a, y and w make a right-handed frame. */
export const AXIS_A: readonly [number, number] = [Math.cos(WINDOW_AZ - Math.PI / 2), Math.sin(WINDOW_AZ - Math.PI / 2)];
export const AXIS_W: readonly [number, number] = [Math.cos(WINDOW_AZ), Math.sin(WINDOW_AZ)];

/** A point (or a direction) of the world in the room's axes, [a, y, w]; written into `o` for a caller that keeps one. */
export function toRoom(p: readonly number[], o: V3 = [0, 0, 0]): V3 {
  const x = p[0];
  const y = p[1];
  const z = p[2];
  o[0] = x * AXIS_A[0] + z * AXIS_A[1];
  o[1] = y;
  o[2] = x * AXIS_W[0] + z * AXIS_W[1];
  return o;
}

/** ... and back. */
export function toWorld(p: readonly number[]): V3 {
  return [p[0] * AXIS_A[0] + p[2] * AXIS_W[0], p[1], p[0] * AXIS_A[1] + p[2] * AXIS_W[1]];
}

/**
 * The room's shell: its end walls (a), its back wall and its window wall (w), its floor and its ceiling (y).
 * `top` is the counter's top, the plane the plate and Table 7 stand on.
 */
export const SHELL = { a0: -5500, a1: 5000, w0: -2350, w1: 2900, floor: -1060, ceiling: 1750, top: -61.5 } as const;

/** Where the room is drawn from (room axes): over the donut's middle, a head's height over its top. */
export const EYE: V3 = [0, 60, 0];

/** How far out of focus the room is: the radius of its blur, radians; and its picture's levels, each twice as blurred as the one before (room.ts). */
export const BLUR = (0.7 * Math.PI) / 180;
export const LEVELS = 7;

/** The counter the donut stands on, round: its radius, and how far out it is drawn in the room's own picture (glsl.ts, roomWay). */
export const COUNTER = { radius: 1040, under: 640 } as const;
/**
 * The stools round it (backdrop.ts): how many, how far off their padded backs stand, the backs' middle height, half
 * their width and height and how round their corners are; none within `free` radians of the customer.
 */
export const STOOLS = { n: 18, dist: 1330, y: -176, half: [132, 150] as const, round: 96, rim: 13, free: 0.44 } as const;

/** The window: three panes between piers. `half` a pane's half width, `gap` from middle to middle; its sill and its head. */
export const WINDOW = { panes: [1080, 0, -1080] as const, half: 478, sill: 70, head: 1190, frame: 34 } as const;

/**
 * The skylights: two rows of panes in the ceiling, one of each in every bay between two beams, over the back bar and over
 * the booths. Half a pane's length along the room, and where each row runs across it (w). From most places on the donut
 * they stand over the horizon, out of the picture; what looks up sees them, and wet glaze shows them: broad soft
 * lights of the sky's own colour wherever one looks down at it. `moon`: how the moon lights their frosted panes by night
 * (linear light).
 */
export const SKYLIGHT = { half: 512, rows: [[-2080, -1080], [820, 1820]] as const, bar: 34, moon: [0.45, 0.54, 0.84] as V3 } as const;

/** The neon sign hung in the middle pane: an iced donut over a bar. Middle (a, y), radii, the bar's half length and height, the tube's radius. */
export const NEON = { a: 0, y: 720, w: 2830, ring: 262, icing: 212, hole: 74, bar: 300, barY: 352, tube: 14 } as const;

/**
 * The cornice round every wall but the window's, and the neon laid on it out of sight, lit after dark: how high the
 * tubes lie and how far off the wall, how soft their light starts (metres), and how strong it is per unit of the sign's.
 */
export const COVE = { y: 1560, off: 210, soft: 200, gain: 0.19 } as const;

const keyLen = Math.hypot(KEY_DIR[0], KEY_DIR[1], KEY_DIR[2]);
const keyRoom = toRoom([KEY_DIR[0] / keyLen, KEY_DIR[1] / keyLen, KEY_DIR[2] / keyLen]);

/** The pendant lamps' height over the donut (their lit bowls), and their size: the bowl's radius, the shade's. */
export const LAMP = { y: 1000, bowl: 118, shade: 214, tall: 210 } as const;

/** The lamp in the key light's direction: right where the light on everything comes from. */
export const KEY_LAMP: V3 = [(keyRoom[0] / keyRoom[1]) * LAMP.y, LAMP.y, (keyRoom[2] / keyRoom[1]) * LAMP.y];

/**
 * The pendant lamps (the middles of their lit bowls, room axes): a row down the length of the counter, its nearest
 * the key light, and one over each booth.
 */
export const LAMPS: readonly V3[] = [
  ...[-4, -3, -2, -1, 0, 1, 2, 3].map((k): V3 => [KEY_LAMP[0] + k * 1250, LAMP.y, KEY_LAMP[2]]),
  [3720, 930, 2080],
  [-2650, 930, 2150],
  [-3950, 930, 2150],
];

// How bright the room's own lights are, against white in the room's light, and how each follows the time of day. The
// room's shader (room.ts) and its harmonics (harmonics.ts) use the same.
/** How much light there is all round in the room, per unit of the daylight table's sky, on what faces up and on what faces down. */
export const AROUND: readonly [number, number] = [1.76, 1.76];
/** ... and how much of the window's light its panes throw in, per unit of the table's fill. */
export const PANES = 1.2;
/**
 * The room is seen through its own air: a soft light haze, thicker with distance (the walls are one to five
 * kilometres off in this world), that lifts what is dark, pales what is bright and calms every colour, so that the
 * donut in front stays the sharpest, brightest and most colourful thing there is and a turning horizon is easy on the
 * eye (docs/SPEC.md, "The diner"). It begins `from` metres off and has taken 1 - 1/e of the view `over` metres
 * farther; its light is the room's, in these shares of the table's sky, key and fill, on this colour. The room's own
 * lights shine through it: they keep `lights` of what it would take. `mute`: how much of their colour things keep.
 */
export const HAZE = { from: 700, over: 13000, sky: 1.38, key: 0.38, fill: 0.16, colour: hexLinear('#F1F1EB'), lights: 0.3, mute: 1 } as const;
/** The share of the view the room's haze takes at a distance. */
export const hazeAt = (d: number): number => 1 - Math.exp(-Math.max(0, d - HAZE.from) / HAZE.over);
/** The pendants' warm white (linear), and how bright their lit bowls are against the key light. */
export const LAMP_WHITE: readonly [number, number, number] = hexLinear('#FFDDA2');
export const LAMP_GAIN = 5.5;
/** How much of a pendant's light goes up out of its shade, against down: the warm pool on the ceiling over each. */
export const LAMP_UP = 0.8;
/** The street through the window against its colour (daylight.ts). */
export const WINDOW_GAIN = 1.75;
/** How brightly a low sun lights the sky over the roofs, per unit of the table's sun. */
export const SUNSET = 1.5;
/** 0 by day .. 1 at closing time, by the neon's strength: when the street's lamps and windows are lit. */
export const nightOf = (l: Light): number => Math.min(1, Math.max(0, (l.neon - 0.25) / 0.75));
/** How much the pendants throw on the room, per unit of the table's key: little against the day's light, much once it is dark outside. */
export const poolGain = (night: number): number => 1.27 + 0.8 * night;
/** The lights that burn all day (the kitchen, the cases, the jukebox) against a bright room and a dim one. */
export const warmGain = (night: number): number => 0.8 + 0.32 * night;
/** The neon tubes' light for the sign's strength. */
export const neonGain = (neon: number): number => 0.9 + 3.5 * neon;

/** How bright the counter and the plate are under the donut, against what the pendants would make them with nothing in the way. */
export const UNDER = 0.5;
/** The plate's radius (backdrop.ts PLATE_R). */
export const PLATE = 319;

/** The ceiling fan over the donut: its height and its blades' reach (backdrop.ts draws it, turning, over the picture). */
export const FAN = { y: 1420, radius: 350 } as const;

/** What a thing gives light by, if it does (dinermodel.ts, room.ts): it follows the time of day in its own way. */
export type Glow = 'lamp' | 'sky' | 'street' | 'dusk' | 'warm' | 'neon';

/** One thing of the room worth knowing it by: a box round it (room axes), its colour, and its glow if it has one. */
export interface Thing {
  id: string;
  /** [a0, a1, y0, y1, w0, w1] */
  box: readonly [number, number, number, number, number, number];
  colour: string;
  /** Its own light: the kind and how many times a white wall's (1: as bright as white in the room's light). */
  glow?: readonly [Glow, number];
}

/** Everything that stands in the room, by what it is. */
export const THINGS = {
  // the window wall
  banquette: { box: [-1660, 1660, SHELL.floor, 34, 2600, 2840], colour: '#1F7A78' },
  boothNear: { box: [2500, 4900, SHELL.floor, 176, 2480, 2840], colour: '#1F7A78' },
  boothOne: { box: [-2160, -1860, SHELL.floor, 216, 1560, 2860], colour: '#1F7A78' },
  boothTwo: { box: [-3460, -3160, SHELL.floor, 216, 1560, 2860], colour: '#1F7A78' },
  boothThree: { box: [-4760, -4460, SHELL.floor, 216, 1560, 2860], colour: '#1F7A78' },
  pictures: { box: [-4500, -2100, 470, 1040, 2840, 2890], colour: '#D98C7E' },
  // the end by the kitchen
  register: { box: [-4760, -4300, SHELL.floor, 176, 250, 1650], colour: '#F2E3C4', glow: ['warm', 1.1] },
  porthole: { box: [-5490, -5450, 230, 610, -690, -310], colour: '#FFD79A', glow: ['warm', 3.2] },
  swingDoor: { box: [-5480, -5440, SHELL.floor, 1080, -960, -40], colour: '#C5CBD2' },
  cooler: { box: [-5400, -4750, SHELL.floor, 900, -2050, -1250], colour: '#DDF1F2', glow: ['warm', 1.6] },
  cupSign: { box: [-5460, -5400, 760, 1290, 1150, 1850], colour: '#3FE0D0', glow: ['neon', 1] },
  // the back bar
  pieCase: { box: [-2350, -1350, -30, 590, -2300, -1780], colour: '#F5D9A0', glow: ['warm', 1.3] },
  mixers: { box: [-1060, -420, -30, 470, -2240, -1960], colour: '#9ED3BE' },
  orderWindow: { box: [-180, 1420, 210, 800, -3300, -2360], colour: '#FFC27A', glow: ['warm', 2.0] },
  coffee: { box: [1640, 2320, -30, 560, -2260, -1840], colour: '#C9CED6' },
  shelves: { box: [-2500, -420, 660, 1130, -2340, -2120], colour: '#E9DCC3' },
  menu: { box: [-240, 1560, 960, 1470, -2300, -2150], colour: '#6F928C' },
  // the end by the door
  jukebox: { box: [4180, 4640, SHELL.floor, 640, -700, 220], colour: '#FF9A3C', glow: ['warm', 2.2] },
  clock: { box: [4930, 4980, 900, 1420, -500, 20], colour: '#FBF6EA' },
  door: { box: [4960, 5000, SHELL.floor, 1120, 1080, 2060], colour: '#CFE4F2', glow: ['sky', 0.9] },
  coat: { box: [4500, 4900, SHELL.floor, 700, 480, 860], colour: '#D9A05B' },
  gumballs: { box: [4300, 4700, SHELL.floor, 420, -1560, -1160], colour: '#D7263D' },
  plant: { box: [4300, 4900, SHELL.floor, 820, -2250, -1700], colour: '#4F8F5B' },
} as const satisfies Record<string, Omit<Thing, 'id'>>;

export type ThingId = keyof typeof THINGS;

/** The room's own colours (sRGB): paint, tiles, cloth and metal. */
export const PAINT = {
  wall: '#D8EFE6',
  wainscot: '#79BDB2',
  ceiling: '#FFFCF6',
  beam: '#F6E9D8',
  frame: '#FBF4E8',
  floorTile: '#8C7A6B',
  counter: '#BFE3D0',
  booth: '#1F7A78',
  stool: '#2F918A',
  boothTop: '#F1E4CB',
  piping: '#D7263D',
  shade: '#D7263D',
  chrome: '#C9CED6',
  steel: '#AEB6BE',
  wood: '#8A5A3A',
  tile: '#F4EEDF',
  band: '#E58A9A',
  cherry: '#D7263D',
  check: '#E3A698',
  butter: '#FFD25A',
  mint: '#9ED3BE',
  pinkTube: '#FF4FA3',
  aquaTube: '#3FE0D0',
  goldTube: '#FFC24A',
} as const;

/** The azimuth (degrees, atan2(z, x) in the world, 0 to 360) and the elevation (degrees) of a point of the room, from the donut's middle. */
export function bearing(p: readonly number[]): { az: number; el: number } {
  const w = toWorld(p);
  const az = (Math.atan2(w[2], w[0]) * 180) / Math.PI;
  return { az: (az + 360) % 360, el: (Math.atan2(p[1] - EYE[1], Math.hypot(w[0], w[2])) * 180) / Math.PI };
}
