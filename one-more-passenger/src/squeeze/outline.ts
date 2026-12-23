import { RAYS, type BeanPose } from './types.ts';

const TAU = Math.PI * 2;
export const RAY_X = Float64Array.from({ length: RAYS }, (_, k) => Math.cos((k * TAU) / RAYS));
export const RAY_Y = Float64Array.from({ length: RAYS }, (_, k) => Math.sin((k * TAU) / RAYS));

/**
 * The outline as a smooth closed curve: `per` points for each ray, x and y in turn, written to `out`. Returns the number
 * of points. The curve passes through the ray tips, so straight contact edges stay straight and shared.
 */
export function traceOutline(pose: BeanPose, out: { [i: number]: number }, per = 3): number {
  const { ray, x, y } = pose;
  let o = 0;
  let k0 = RAYS - 1;
  for (let k1 = 0; k1 < RAYS; k1++) {
    const k2 = (k1 + 1) % RAYS;
    const k3 = (k1 + 2) % RAYS;
    const x0 = RAY_X[k0]! * ray[k0]!, y0 = RAY_Y[k0]! * ray[k0]!;
    const x1 = RAY_X[k1]! * ray[k1]!, y1 = RAY_Y[k1]! * ray[k1]!;
    const x2 = RAY_X[k2]! * ray[k2]!, y2 = RAY_Y[k2]! * ray[k2]!;
    const x3 = RAY_X[k3]! * ray[k3]!, y3 = RAY_Y[k3]! * ray[k3]!;
    for (let i = 0; i < per; i++) {
      const t = i / per, t2 = t * t, t3 = t2 * t;
      const a = -0.5 * t + t2 - 0.5 * t3, b = 1 - 2.5 * t2 + 1.5 * t3, c = 0.5 * t + 2 * t2 - 1.5 * t3, d = 0.5 * t3 - 0.5 * t2;
      out[o++] = x + a * x0 + b * x1 + c * x2 + d * x3;
      out[o++] = y + a * y0 + b * y1 + c * y2 + d * y3;
    }
    k0 = k1;
  }
  return o / 2;
}

/** Outline radius in any world direction. */
export function radiusAt(pose: BeanPose, angle: number): number {
  const s = (((angle / TAU) % 1) + 1) * RAYS;
  const k = Math.floor(s);
  return pose.ray[k % RAYS]! + (pose.ray[(k + 1) % RAYS]! - pose.ray[k % RAYS]!) * (s - k);
}

/** Is the point on this person? For picking with the pointer. */
export function hits(pose: BeanPose, px: number, py: number): boolean {
  const dx = px - pose.x;
  const dy = py - pose.y;
  return Math.hypot(dx, dy) <= radiusAt(pose, Math.atan2(dy, dx));
}
