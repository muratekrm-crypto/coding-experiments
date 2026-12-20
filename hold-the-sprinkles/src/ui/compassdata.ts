// Where a mark sits on the compass strip (docs/SPEC.md, "Heads-up display": a
// compass strip with markers for the Pass, inlets, the waypoint and the ticket
// target). A mark points where its target lies as seen from the player: the
// line from the eye to the target's point on the glaze, laid flat on the ground
// the player stands on (the tangent plane at their feet), measured from the
// view's heading. So the strip agrees with the picture: a mark straight ahead is
// in front of the reticle, however far round the donut it lies and even across
// the hole. The geometry is the renderer's own (sim/geom.ts: aimAngles, built on
// surfacePoint and surfaceFrame, which place the camera). The distance a label
// gives stays the walk on the frosting unrolled, as the map measures it. No DOM
// here.

import { wrapPi } from '../sim/dmath.ts';
import { EYE_HEIGHT, aimAngles } from '../sim/geom.ts';

/** The compass strip shows this much of the horizon either side of the heading, radians. */
export const COMPASS_HALF = (75 * Math.PI) / 180;

const _aim = [0, 0];

/**
 * The angle of the target at (tu, tv) from the heading of a player standing at (pu, pv) and looking along
 * `yaw`, radians in [-pi, pi]: 0 straight ahead, positive to the left (the way yaw turns), so it goes up as
 * the view turns right. The eye's height does not move it: the eye is straight above the feet, and only
 * the line's part along the ground counts. A target exactly above or below the feet (across the hole, or
 * through the dough) has no part along the ground; it is read as lying along +u.
 */
export function compassAngle(pu: number, pv: number, yaw: number, tu: number, tv: number): number {
  aimAngles(pu, pv, EYE_HEIGHT, tu, tv, _aim);
  return wrapPi(_aim[0] - yaw);
}

/**
 * Where a mark at `angle` (compassAngle) sits on the strip, percent of its width from the left: straight
 * ahead in the middle, COMPASS_HALF to the left at the left end. A mark further round is not shown.
 */
export function compassX(angle: number): number {
  return 50 - (angle / COMPASS_HALF) * 50;
}
