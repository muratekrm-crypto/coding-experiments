// Where a mark sits on the compass strip (docs/SPEC.md, "Heads-up display": a
// compass strip with markers for the Pass, inlets, the waypoint and the ticket
// target). A mark points where its target lies as seen from the player: the
// line from the eye to the target's point on the glaze, laid flat on the ground
// the player stands on (the tangent plane at their feet), measured from the
// view's heading. So the strip agrees with the picture: a mark straight ahead is
// in front of the reticle, however far round the donut it lies and even across
// the hole. The geometry is the renderer's own (sim/geom.ts: surfaceStand and
// surfacePoint, which place the camera and what stands on the glaze) and the
// bearing is aimAngles'. The distance a label gives stays the walk on the
// frosting unrolled, as the map measures it. No DOM here.

import { datan2, wrapPi } from '../sim/dmath.ts';
import { EYE_HEIGHT, surfacePoint, surfaceStand } from '../sim/geom.ts';

/** The compass strip shows this much of the horizon either side of the heading, radians. */
export const COMPASS_HALF = (75 * Math.PI) / 180;

/** The eye and the ground it stands on, kept with the place they are for: a frame asks for every mark from the same one. */
const _at = new Float64Array([NaN, NaN]);
const _eye = new Float64Array(3);
const _ground = new Float64Array(9);
const _to = new Float64Array(3);

/**
 * The angle of the target at (tu, tv) from the heading of a player standing at (pu, pv) and looking along
 * `yaw`, radians in [-pi, pi]: 0 straight ahead, positive to the left (the way yaw turns), so it goes up as
 * the view turns right. The eye's height does not move it: the eye is straight above the feet, and only
 * the line's part along the ground counts. A target exactly above or below the feet (across the hole, or
 * through the dough) has no part along the ground; it is read as lying along +u.
 */
export function compassAngle(pu: number, pv: number, yaw: number, tu: number, tv: number): number {
  if (pu !== _at[0] || pv !== _at[1]) {
    _at[0] = pu;
    _at[1] = pv;
    surfaceStand(pu, pv, EYE_HEIGHT, _eye, _ground);
  }
  surfacePoint(tu, tv, 0, _to);
  const x = _to[0] - _eye[0];
  const y = _to[1] - _eye[1];
  const z = _to[2] - _eye[2];
  const alongU = x * _ground[0] + y * _ground[1] + z * _ground[2];
  const alongV = x * _ground[3] + y * _ground[4] + z * _ground[5];
  return wrapPi(datan2(alongV, alongU) - yaw);
}

/**
 * Where a mark at `angle` (compassAngle) sits on the strip, percent of its width from the left: straight
 * ahead in the middle, COMPASS_HALF to the left at the left end. A mark further round is not shown.
 */
export function compassX(angle: number): number {
  return 50 - (angle / COMPASS_HALF) * 50;
}
