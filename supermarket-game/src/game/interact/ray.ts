/** Straight lines from the eye, and where they meet boxes. */
import type { ReadyBox, Spot3 } from './things';

/** From the eye in a direction of length 1. */
export interface Ray extends Spot3 {
  dx: number;
  dy: number;
  dz: number;
}

/**
 * The line through a point of the picture. `across` and `up` are 0 in its middle and ±1 at its edges; `fov` is in
 * degrees from top to bottom, `aspect` width by height.
 */
export function rayThrough(eye: Spot3, heading: number, pitch: number, across: number, up: number, fov: number, aspect: number): Ray {
  const high = Math.tan((fov * Math.PI) / 360);
  const [right, above] = [across * high * aspect, up * high];
  // First up and down around the axis from ear to ear, then around the upright one.
  const [sinP, cosP] = [Math.sin(pitch), Math.cos(pitch)];
  const [ahead, rise] = [cosP - above * sinP, sinP + above * cosP];
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const length = Math.sqrt(ahead * ahead + rise * rise + right * right);
  // To the right of somebody who looks along +z lies −x.
  return {
    x: eye.x, y: eye.y, z: eye.z,
    dx: (sin * ahead - cos * right) / length, dy: rise / length, dz: (cos * ahead + sin * right) / length,
  };
}

export const pointOn = ({ x, y, z, dx, dy, dz }: Ray, far: number): Spot3 => ({ x: x + dx * far, y: y + dy * far, z: z + dz * far });

/** Metres along the ray to where it enters the box, made larger by `more` on every side. Infinity if it misses; 0 from inside. */
export function enter(ray: Ray, box: ReadyBox, more = 0): number {
  const { sin, cos } = box;
  const [ox, oy, oz] = [ray.x - box.x, ray.y - box.y, ray.z - box.z];
  let near = 0;
  let far = Infinity;
  // One pair of sides after the other: across, up, and from front to back.
  for (let side = 0; side < 3; side++) {
    const half = (side === 0 ? box.halfW : side === 1 ? box.halfH : box.halfD) + more;
    const from = side === 0 ? ox * cos - oz * sin : side === 1 ? oy : ox * sin + oz * cos;
    const along = side === 0 ? ray.dx * cos - ray.dz * sin : side === 1 ? ray.dy : ray.dx * sin + ray.dz * cos;
    if (Math.abs(along) < 1e-9) {
      if (Math.abs(from) > half) return Infinity;
      continue;
    }
    const [a, b] = [(-half - from) / along, (half - from) / along];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}

/** How far the ray passes the box by, measured where it is nearest to its middle. 0 if it goes through there. */
export function missedBy(ray: Ray, box: ReadyBox): number {
  const [ox, oy, oz] = [box.x - ray.x, box.y - ray.y, box.z - ray.z];
  const nearest = Math.max(0, ox * ray.dx + oy * ray.dy + oz * ray.dz);
  const [px, py, pz] = [ray.dx * nearest - ox, ray.dy * nearest - oy, ray.dz * nearest - oz];
  const u = Math.max(0, Math.abs(px * box.cos - pz * box.sin) - box.halfW);
  const v = Math.max(0, Math.abs(py) - box.halfH);
  const w = Math.max(0, Math.abs(px * box.sin + pz * box.cos) - box.halfD);
  return Math.sqrt(u * u + v * v + w * w);
}

/** How much the ray looks at the front of a box: 1 straight at it, 0 along it, −1 from behind. */
export function facing(ray: Ray, box: ReadyBox): number {
  return -(ray.dx * box.sin + ray.dz * box.cos);
}
