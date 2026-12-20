// The view as the renderer draws it, for checking bearings against the picture
// (the compass strip, compassdata.test.ts; the fork's needle,
// forkneedle.test.ts): a three.js camera placed as render/renderer.ts places
// it (placeCamera, looking level), and where a point on the glaze lands in it.

import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { EYE_HEIGHT, R_TUBE, ringAt, surfaceFrame, surfacePoint } from '../../src/sim/geom.ts';

const DEG = Math.PI / 180;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The view of a player standing at (u, v) and looking along `yaw`, level, as the renderer places its camera:
 * the eye over the feet, forward cos(yaw) Tu + sin(yaw) Tv, right sin(yaw) Tu - cos(yaw) Tv, up the normal.
 */
export function camera(u: number, v: number, yaw: number): PerspectiveCamera {
  const f = new Float64Array(9);
  surfaceFrame(u, v, f);
  const e = new Float64Array(3);
  surfacePoint(u, v, EYE_HEIGHT, e);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const w = [cy * f[0] + sy * f[3], cy * f[1] + sy * f[4], cy * f[2] + sy * f[5]];
  const r = [sy * f[0] - cy * f[3], sy * f[1] - cy * f[4], sy * f[2] - cy * f[5]];
  const m = new Matrix4().set(r[0], f[6], -w[0], e[0], r[1], f[7], -w[1], e[1], r[2], f[8], -w[2], e[2], 0, 0, 0, 1);
  const cam = new PerspectiveCamera(80, 1280 / 800, 0.05, 5000);
  cam.matrixAutoUpdate = false;
  cam.matrix.copy(m);
  cam.matrixWorld.copy(m);
  cam.matrixWorldInverse.copy(m).invert();
  return cam;
}

/** Where the glaze at (tu, tv) is drawn across the view: the angle from the middle, positive to the right; null behind the eye. */
export function drawnAt(cam: PerspectiveCamera, tu: number, tv: number): number | null {
  const p = new Float64Array(3);
  surfacePoint(tu, tv, 0, p);
  const at = new Vector3(p[0], p[1], p[2]);
  if (at.clone().applyMatrix4(cam.matrixWorldInverse).z >= 0) return null;
  const ndc = at.project(cam);
  return Math.atan(ndc.x * Math.tan((cam.fov * DEG) / 2) * cam.aspect);
}

/**
 * The bearing taken on the frosting unrolled, as the map draws it (D144), as the compass took it before D270
 * and the fork's needle before job M6-31: from heading `yaw`, positive to the left.
 */
export function unrolled(pu: number, pv: number, yaw: number, tu: number, tv: number): number {
  const dx = wrap(tu - pu) * ringAt(0.5 * (pv + tv));
  const dy = (tv - pv) * R_TUBE;
  return wrap(Math.atan2(dy, dx) - yaw);
}
