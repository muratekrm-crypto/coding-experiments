/** Simpler copies of a mesh, and which of them will do from where the eye is. */
import { Vector3 } from 'three';
import type { Box3, BufferGeometry, PerspectiveCamera } from 'three';
import type { QualityName } from './quality.ts';

/** One of the copies of a mesh, from fine to coarse, and how far it is off in metres. */
export interface Copy {
  geometry: BufferGeometry;
  error: number;
}

/** How many pixels a copy may be off before the better one is taken. */
const PIXELS_OFF: Readonly<Record<QualityName, number>> = { low: 4, medium: 1.5, high: 0.8 };
/** A little more than that before it goes back, so nothing flickers at the border. */
const STAY = 1.25;

/** Who looks at something, to be asked how coarse it may be. */
export class Sight {
  readonly #camera: PerspectiveCamera;
  readonly #pixels: number;
  readonly #eye = new Vector3();

  /** `height` is the picture's, in pixels. */
  constructor(camera: PerspectiveCamera, height: number, quality: QualityName) {
    this.#camera = camera;
    // Metres a copy may be off, one metre away, are one over this.
    this.#pixels = height / (2 * Math.tan((camera.fov * Math.PI) / 360)) / PIXELS_OFF[quality];
  }

  /** Where the eye is for something that measures from `object`. */
  from(object: { worldToLocal(p: Vector3): Vector3 }): Vector3 {
    return object.worldToLocal(this.#eye.copy(this.#camera.position));
  }

  /** The coarsest copy nobody can tell from the finest, and whether `now` has become too coarse. */
  choose(eye: Vector3, box: Box3, errors: readonly number[], now: number): { level: number; late: boolean } {
    const off = this.#pixels / Math.max(box.distanceToPoint(eye), this.#camera.near);
    let level = errors.length - 1;
    while (level > 0 && (errors[level] as number) * off > 1) level--;
    return { level, late: now > level && (errors[now] as number) * off > STAY };
  }
}
