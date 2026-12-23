/**
 * What can be seen from here. The world is cut into a few boxes that are joined by openings: the
 * shop, the yard, the street. From the box with the eye in it, sight goes on through every opening
 * that is on the screen, and only as far as that opening shows. The rest is not drawn, but still
 * throws shadows and is still there in reflections.
 */
import { Matrix4, Vector4 } from 'three';
import type { Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { Point } from './place.ts';

export interface Region {
  name: string;
  low: Point;
  high: Point;
}

/** A doorway or window as a box. `shut` closes it to the eye. */
export interface Opening {
  between: readonly [string, string];
  low: Point;
  high: Point;
  shut?: boolean;
}

/** A part of the screen: left, bottom, right, top, from −1 to 1. */
type Frame = readonly [number, number, number, number];
const ALL: Frame = [-1, -1, 1, 1];

const within = (p: Vector3, low: Point, high: Point, by: number): boolean =>
  p.x > low[0] - by && p.y > low[1] - by && p.z > low[2] - by && p.x < high[0] + by && p.y < high[1] + by && p.z < high[2] + by;

/** Standing in a doorway one looks through it, whatever the edges of the box say. */
const DOORSTEP = 0.35;

export class Regions {
  readonly #regions: readonly Region[];
  readonly #openings: readonly Opening[];
  readonly #things = new Map<string, Set<Object3D>>();
  readonly #matrix = new Matrix4();
  readonly #corner = new Vector4();

  constructor(regions: readonly Region[], openings: readonly Opening[]) {
    this.#regions = regions;
    this.#openings = openings;
    for (const { name } of regions) this.#things.set(name, new Set());
    for (const name of openings.flatMap(({ between }) => between)) {
      if (!this.#things.has(name)) throw new Error(`An opening leads to "${name}", which is no region`);
    }
  }

  /** Shows an object and all its children only while the region can be seen. Returns the undo. */
  put(region: string, object: Object3D): () => void {
    const things = this.#things.get(region);
    if (things === undefined) throw new Error(`There is no region "${region}"`);
    const drawn: Object3D[] = [];
    object.traverse((child) => {
      if (child.layers.isEnabled(0)) drawn.push(child);
    });
    for (const child of drawn) things.add(child);
    return () => {
      for (const child of drawn) {
        things.delete(child);
        child.layers.enable(0);
      }
    };
  }

  /** Names of the regions the camera can see. Its matrices have to be up to date. */
  seen(camera: PerspectiveCamera): Set<string> {
    const eye = camera.position;
    this.#matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const seen = new Set<string>();
    const look = (region: string, frame: Frame, path: readonly string[]): void => {
      seen.add(region);
      for (const opening of this.#openings) {
        if (opening.shut === true || !opening.between.includes(region)) continue;
        const next = opening.between[0] === region ? opening.between[1] : opening.between[0];
        if (path.includes(next)) continue;
        const through = this.#through(opening, frame, eye);
        if (through !== null) look(next, through, [...path, next]);
      }
    };
    const start = this.#regions.filter(({ low, high }) => within(eye, low, high, 0));
    // Outside of everything nobody can say what is hidden.
    if (start.length === 0) return new Set(this.#things.keys());
    for (const { name } of start) look(name, ALL, [name]);
    return seen;
  }

  #through({ low, high }: Opening, frame: Frame, eye: Vector3): Frame | null {
    if (within(eye, low, high, DOORSTEP)) return frame;
    let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
    let behind = 0;
    for (let i = 0; i < 8; i++) {
      this.#corner.set((i & 1 ? high : low)[0], (i & 2 ? high : low)[1], (i & 4 ? high : low)[2], 1).applyMatrix4(this.#matrix);
      const { x, y, w } = this.#corner;
      if (w <= 1e-3) {
        behind++;
        continue;
      }
      [left, right] = [Math.min(left, x / w), Math.max(right, x / w)];
      [bottom, top] = [Math.min(bottom, y / w), Math.max(top, y / w)];
    }
    if (behind === 8) return null;
    // Partly beside or behind the eye: its edge on the screen can't be told, so take all there is.
    if (behind > 0) return frame;
    const cut: Frame = [Math.max(left, frame[0]), Math.max(bottom, frame[1]), Math.min(right, frame[2]), Math.min(top, frame[3])];
    return cut[0] < cut[2] && cut[1] < cut[3] ? cut : null;
  }

  update(camera: PerspectiveCamera): void {
    const seen = this.seen(camera);
    for (const [region, things] of this.#things) {
      for (const thing of things) {
        if (seen.has(region)) thing.layers.enable(0);
        else thing.layers.disable(0);
      }
    }
  }
}
