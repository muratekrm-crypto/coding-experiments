// The camera behind the title (content/title.ts): it stands across the donut from the customer at Table 7 and drifts
// a few metres round it and back.

import { TITLE_SHOT } from '../content/title.ts';
import { R_MAJOR, R_TUBE } from '../sim/geom.ts';
import { SEAT } from './customer.ts';
import { COMPOSED, FAR_HAZE, frameUp, type CamPose, type ViewShape } from './shots.ts';

/**
 * The title's camera `t` seconds after it came up. The wider the view, the nearer it stands, so that the donut fills
 * the same share of it, until it is as tall as the room between the customer and the time cards; and it looks down
 * just so far that the donut stands on the cards' upper edge: `cards`, how far that is under the middle of the
 * picture, as a share of half its height (the cards of saved shifts are taller, and leave less room over them).
 */
export function titleCamera(t: number, reduced: boolean, view: ViewShape, out: CamPose, cards = 1): void {
  const S = TITLE_SHOT;
  const wide = view.tanH / view.tanV;
  const beside = wide >= S.besideFrom;
  const foot = beside ? Math.max(S.footLeast, Math.min(S.foot, cards)) : S.footNarrow;
  const room = beside ? (1 + foot) / (1 + S.foot) : 1;
  const near = Math.min(1.5, Math.max(0.72, COMPOSED.tanH / (view.tanV * Math.min(wide, S.widest))) / room);
  const drift = reduced ? 0 : S.drift * Math.sin((2 * Math.PI * t) / S.driftSecs);
  const az = SEAT.az + Math.PI + S.side + drift;
  const p = out.pos;
  p[0] = Math.cos(az) * S.out * near;
  p[1] = S.up * near;
  p[2] = Math.sin(az) * S.out * near;
  // turned aside from the donut's middle, so that it stands beside the menu (less in a wide view, which draws a thing off its middle broader)
  const across = beside ? S.across * Math.min(1, COMPOSED.tanH / view.tanH) : 0;
  const way = az + Math.PI - Math.atan(across * view.tanH);
  // the donut's near edge, seen from here: where the line of sight just touches the ring's near side
  const off = S.out * near - R_MAJOR;
  const edge = Math.atan2(p[1], off) + Math.asin(R_TUBE / Math.hypot(p[1], off));
  const down = edge - Math.atan(foot * view.tanV);
  const f = out.fwd;
  f[0] = Math.cos(way) * Math.cos(down);
  f[1] = -Math.sin(down);
  f[2] = Math.sin(way) * Math.cos(down);
  frameUp(out, 0, 1, 0);
  out.haze = FAR_HAZE;
}
