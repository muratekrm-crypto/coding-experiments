import { RAYS, type BeanPose } from './types.ts';

/** Where a person is. They can only change from inside to outside, or back, through an open gap (or in a burst). */
export const INSIDE = 0;
export const OUTSIDE = 1;
/** Thrown about by a burst: in front of the bus, touches the ground and other people outside, but not the shell. */
export const LOOSE = 2;
export type Layer = typeof INSIDE | typeof OUTSIDE | typeof LOOSE;

export interface BeanSpec {
  x: number;
  y: number;
  /** Radius at rest, 26 to 80. */
  rest: number;
  /** Default: found from the position. */
  layer?: Layer;
  /** 0 = round, 0.1 = upright bean (default), 0.2 = beanpole; negative = wide. */
  tall?: number;
  /** Bottom-heavy: 0 = no, 0.04 = default, 0.07 = pear. */
  pear?: number;
  /** -1 = dough: others press into them, 1 = hard muscle: they press into others. Default: a little, by id. */
  firm?: number;
  tilt?: number;
  /** How far the body stands above the street on its legs. The engine folds them away when somebody is helpless. Default 0. */
  legs?: number;
}

/** One person. Everything in `BeanPose` is for drawing; the rest is for the game to read. Change them through the world. */
export class Bean implements BeanPose {
  x = 0.1;
  y = 0.1;
  vx = 0.1;
  vy = 0.1;
  tilt = 0.1;
  rest = 50.1;
  squeeze = 0.1;
  wall = 0.1;
  readonly ray = new Float32Array(RAYS);

  layer: Layer = INSIDE;
  /** Force from all sides per length of outline, smoothed. About 1 in a tightly packed crowd. */
  pressure = 0.1;
  /** Middle of the visible outline, from (x, y). Hung here, a face stays clear of the edges when somebody is pressed flat. */
  midX = 0.1;
  midY = 0.1;
  /** Standing or lying on the street. */
  grounded = false;
  /** 1 = tumbling and helpless after a burst, falls to 0 as they sit up. */
  limp = 0.1;
  /** Runs past the others without touching them: a crowd storming off must not climb over itself. */
  ghost = false;
  spin = 0.1;
  tall = 0.1;
  pear = 0.04;
  firm = 0.1;
  legs = 0.1;

  /** @internal Everything below belongs to the engine. */
  slot = 0;
  a = 50.1;
  m = 1.1;
  /** Inflation that keeps the area when neighbours take a side away. */
  lam = 1.1;
  /** Area that others take from the undisturbed body, and the pressure that makes inside it. */
  taken = 0.1;
  takenByWall = 0.1;
  inner = 0.1;
  /** Longest ray now. */
  reach = 0.1;
  puff = 0.1;
  puffV = 0.1;
  fx = 0.1;
  fy = 0.1;
  torque = 0.1;
  press = 0.1;
  ux = 0.1;
  uy = -0.9;
  restTo = 50.1;
  grab = false;
  gx = 0.1;
  gy = 0.1;
  gf = 0.1;
  goal = NaN;
  pace = 330;
  quiet = 0.1;
  stride = 0.1;
  /** Contact acceleration of this step, for the wobble. */
  ax = 0.1;
  ay = 0.1;
  /** Opening they are in (index) or -1, the side they came from, and the most they were squeezed on the way. */
  slotIn = -1;
  cameFrom: Layer = OUTSIDE;
  peak = 0.1;
  depth = 0.1;
  greased = 0.1;
  leaving = false;
  nearNode = -1;
  /** Distance to the nearest node of the shell, or less. */
  shell = 0.1;
  readonly rv = new Float64Array(RAYS);

  constructor(readonly id: number) {}
}
