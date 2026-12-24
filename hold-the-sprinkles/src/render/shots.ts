// Cameras that are not the player's eyes: the title's picture and the cold open's shots. A shot is where the camera
// stands and which way it looks; `frameUp` makes the camera's upright frame of it. World coordinates throughout
// (y up, the donut's axis at x = z = 0).

/** A camera: where it stands, and its frame (forward, up, right). */
export interface CamPose {
  pos: Float64Array;
  fwd: Float64Array;
  up: Float64Array;
  right: Float64Array;
  /** How much of the diner's haze lies between the camera and the donut, against what a player on it sees: all of it there, FAR_HAZE out over the counter. */
  haze: number;
}

/**
 * The haze is for a player on the donut, to whom it says how far off the other side is. From out over the counter the
 * donut is a donut half a kilometre off: the same haze would lie on all of it alike and wash its colours out.
 */
export const FAR_HAZE = 0.25;

/** Half the picture's width and height at one metre: the field of view and the window's shape. */
export interface ViewShape {
  tanH: number;
  tanV: number;
}

export function newPose(): CamPose {
  return { pos: new Float64Array(3), fwd: new Float64Array(3), up: new Float64Array(3), right: new Float64Array(3), haze: 1 };
}

export function norm(a: Float64Array): void {
  const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
  a[0] /= l;
  a[1] /= l;
  a[2] /= l;
}

/** The view a shot is composed for: 80 degrees across at 16:9 (the setting's default). */
export const COMPOSED: ViewShape = { tanH: Math.tan((40 * Math.PI) / 180), tanV: (Math.tan((40 * Math.PI) / 180) * 9) / 16 };

/** The camera's right and up from its heading, its head toward (x, y, z). */
export function frameUp(q: CamPose, x: number, y: number, z: number): void {
  const f = q.fwd;
  const r = q.right;
  r[0] = f[1] * z - f[2] * y;
  r[1] = f[2] * x - f[0] * z;
  r[2] = f[0] * y - f[1] * x;
  norm(r);
  const u = q.up;
  u[0] = r[1] * f[2] - r[2] * f[1];
  u[1] = r[2] * f[0] - r[0] * f[2];
  u[2] = r[0] * f[1] - r[1] * f[0];
}
