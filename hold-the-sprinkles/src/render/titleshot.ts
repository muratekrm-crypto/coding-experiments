// The camera behind the title (content/title.ts): it stands across the donut from the customer at Table 7 and drifts
// a few metres round it and back.

import { TITLE_SHOT } from '../content/title.ts';
import { SEAT } from './customer.ts';
import { COMPOSED, FAR_HAZE, frameUp, type CamPose, type ViewShape } from './shots.ts';

/**
 * The title's camera `t` seconds after it came up. The wider the view, the nearer it stands, so that the donut fills
 * the same share of it.
 */
export function titleCamera(t: number, reduced: boolean, view: ViewShape, out: CamPose): void {
  const S = TITLE_SHOT;
  const near = Math.min(1.5, Math.max(0.72, COMPOSED.tanH / view.tanH));
  const drift = reduced ? 0 : S.drift * Math.sin((2 * Math.PI * t) / S.driftSecs);
  const az = SEAT.az + Math.PI + S.side + drift;
  const p = out.pos;
  p[0] = Math.cos(az) * S.out * near;
  p[1] = S.up * near;
  p[2] = Math.sin(az) * S.out * near;
  // turned aside from the donut's middle, so that it stands beside the menu (less in a wide view, which draws a thing off its middle broader)
  const across = view.tanH / view.tanV < S.besideFrom ? 0 : S.across * Math.min(1, COMPOSED.tanH / view.tanH);
  const way = az + Math.PI - Math.atan(across * view.tanH);
  const down = Math.atan2(p[1] - S.look, S.out * near);
  const f = out.fwd;
  f[0] = Math.cos(way) * Math.cos(down);
  f[1] = -Math.sin(down);
  f[2] = Math.sin(way) * Math.cos(down);
  frameUp(out, 0, 1, 0);
  out.haze = FAR_HAZE;
}
