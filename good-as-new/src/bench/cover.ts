/**
 * How much of the picture somebody's own arms take up, and what they are in front of. Draws them
 * into a small picture of its own, so a test can ask without a graphics card.
 */
import { Matrix4, Vector3, Vector4 } from 'three';
import type { Camera, Mesh } from 'three';
import { DISH_RADIUS } from '../hands/dish.ts';
import type { Hands } from '../hands/hands.ts';

const [WIDE, HIGH] = [192, 108];

export class Cover {
  readonly #dots = new Uint8Array(WIDE * HIGH);
  readonly #view = new Matrix4();

  draw(meshes: readonly Mesh[], camera: Camera): void {
    this.#dots.fill(0);
    camera.updateMatrixWorld();
    this.#view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const p = new Vector3();
    for (const mesh of meshes) {
      if (!mesh.visible) continue;
      mesh.updateWorldMatrix(true, true);
      const { index } = mesh.geometry;
      const at = Array.from({ length: mesh.geometry.getAttribute('position').count }, (_, i) => {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
        return new Vector4(p.x, p.y, p.z, 1).applyMatrix4(this.#view);
      });
      for (let i = 0; i < index!.count; i += 3) this.#triangle([at[index!.getX(i)]!, at[index!.getX(i + 1)]!, at[index!.getX(i + 2)]!]);
    }
  }

  /** Share of the picture. */
  get share(): number {
    return this.#dots.reduce((sum, dot) => sum + dot, 0) / this.#dots.length;
  }

  /** Whether something is in front of this place. `null` outside the picture. */
  hides(place: Vector3): boolean | null {
    const { x, y, w } = new Vector4(place.x, place.y, place.z, 1).applyMatrix4(this.#view);
    if (w <= 0 || Math.abs(x) > w || Math.abs(y) > w) return null;
    const [i, j] = [Math.min(WIDE - 1, Math.floor((x / w + 1) * WIDE / 2)), Math.min(HIGH - 1, Math.floor((1 - y / w) * HIGH / 2))];
    return this.#dots[j * WIDE + i] === 1;
  }

  /** Share of these places that is hidden. */
  over(places: readonly Vector3[]): number {
    const seen = places.map((place) => this.hides(place)).filter((hidden) => hidden !== null);
    return seen.filter((hidden) => hidden).length / Math.max(1, seen.length);
  }

  #triangle(corners: readonly Vector4[]): void {
    // What reaches behind the eye is cut off just in front of it.
    const near = 0.02;
    const inside: Vector4[] = [];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 3]!;
      if (a.w > near) inside.push(a);
      if (a.w > near !== b.w > near) inside.push(a.clone().lerp(b, (near - a.w) / (b.w - a.w)));
    });
    const flat = inside.map(({ x, y, w }) => [(x / w + 1) * WIDE / 2, (1 - y / w) * HIGH / 2] as const);
    for (let i = 2; i < flat.length; i++) this.#fill(flat[0]!, flat[i - 1]!, flat[i]!);
  }

  #fill([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], [cx, cy]: readonly [number, number]): void {
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) return;
    const [left, right] = [Math.max(0, Math.floor(Math.min(ax, bx, cx))), Math.min(WIDE - 1, Math.ceil(Math.max(ax, bx, cx)))];
    const [top, foot] = [Math.max(0, Math.floor(Math.min(ay, by, cy))), Math.min(HIGH - 1, Math.ceil(Math.max(ay, by, cy)))];
    for (let j = top; j <= foot; j++) for (let i = left; i <= right; i++) {
      const [x, y] = [i + 0.5, j + 0.5];
      const u = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
      const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) this.#dots[j * WIDE + i] = 1;
    }
  }
}

export interface Hidden {
  /** Share of the picture that is hands and sleeves. */
  readonly share: number;
  /** Share of the dish behind them. */
  readonly tray: number;
  readonly belt: boolean;
  /** Bolts behind them, but for the one that's being worked on. */
  readonly bolts: readonly string[];
}

/** Places spread evenly over the dish, as shares of its radius. */
const SPREAD = Array.from({ length: 48 }, (_, i) => new Vector3(Math.cos(i * 2.4), 0, Math.sin(i * 2.4)).multiplyScalar(Math.sqrt((i + 0.5) / 48)));

/** What both arms are in front of now. */
export function hidden({ work, bay, belting }: Hands, camera: Camera, cover = new Cover()): Hidden {
  cover.draw([...work.limbs.left.meshes, ...work.limbs.right.meshes], camera);
  const dish = bay.dish.position;
  return {
    share: cover.share,
    tray: cover.over(SPREAD.map((at) => at.clone().multiplyScalar(DISH_RADIUS).add(dish))),
    belt: cover.hides(belting.spot) === true,
    bolts: work.bolts.filter((bolt) => bolt.where === 'hole' && bolt.spot.id !== work.task?.bolt && cover.hides(bolt.ring(0)) === true).map(({ spot: { id } }) => id),
  };
}
