/**
 * The contract between the soft-bean engine (writes) and the people art (reads).
 * Distances are design units, y points down, angles are radians.
 */
export const RAYS = 28;

export interface BeanPose {
  readonly id: number;
  /** Centre of the bean. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which way "up" points for hat and face: 0 is upright. Beans topple and recover. */
  tilt: number;
  /** Radius the bean has when nothing touches it. */
  rest: number;
  /**
   * Outline: RAYS radii in WORLD directions, ray i at angle i * 2π / RAYS (0 = +x, clockwise on screen).
   * Neighbours share contact edges, so filled outlines never overlap and never leave gaps when packed.
   */
  readonly ray: Float32Array;
  /** 0 = at ease, 1 = as squeezed as a person can be. Smoothed. */
  squeeze: number;
  /** Contact direction and amount with glass (camera side is flat): 0..1 share of the outline against a wall. */
  wall: number;
  /** Middle of the visible outline, from (x, y). The face hangs here, clear of the edges. Default: the centre. */
  midX?: number;
  midY?: number;
}
