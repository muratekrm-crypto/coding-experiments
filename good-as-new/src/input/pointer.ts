/**
 * The one pointer. While walking with the pointer locked it is the middle of the picture; without
 * the lock, and always while leaning in, it is a cursor. Whoever uses it doesn't need to know which:
 * there is a place on the screen and a ray into the world.
 */
import { Euler, Quaternion, Ray, Vector2, Vector3 } from 'three';

/** `look`: the mouse turns the head. `hand`: the mouse moves the hand. */
export type PointerMode = 'look' | 'hand';

/** What a ray needs to know about the camera. Angles in radians, `fov` vertical and in degrees. */
export interface View {
  readonly eye: Vector3;
  readonly yaw: number;
  readonly pitch: number;
  readonly fov: number;
}

const angles = new Euler(0, 0, 0, 'YXZ');
const turn = new Quaternion();

/** The way a camera with these angles looks. */
export function forward(yaw: number, pitch: number, into = new Vector3()): Vector3 {
  return into.set(0, 0, -1).applyQuaternion(turn.setFromEuler(angles.set(pitch, yaw, 0)));
}

export class Pointer {
  mode: PointerMode = 'look';
  /** The mouse moves the pointer, and the browser's own cursor is gone. */
  locked = false;
  /** On the canvas, in CSS pixels. */
  readonly at = new Vector2(0.5, 0.5);
  /** Size of the canvas in CSS pixels. */
  readonly size = new Vector2(1, 1);
  /** How far it was pushed against the left (negative) or right edge, in pixels, while locked. */
  pushed = 0;
  readonly #view: () => View;

  constructor(view: () => View) {
    this.#view = view;
  }

  /** −1 to 1 from left to right and from bottom to top. */
  get ndc(): Vector2 {
    return new Vector2((this.at.x / this.size.x) * 2 - 1, 1 - (this.at.y / this.size.y) * 2);
  }

  resize(width: number, height: number): void {
    if (width === this.size.x && height === this.size.y) return;
    this.at.set((this.at.x / this.size.x) * width, (this.at.y / this.size.y) * height);
    this.size.set(width, height);
  }

  centre(): void {
    this.at.copy(this.size).multiplyScalar(0.5);
    this.pushed = 0;
  }

  /** Where the real cursor is. */
  place(x: number, y: number): void {
    this.at.set(x, y).clamp(new Vector2(), this.size);
  }

  /** Moves a cursor the browser doesn't show. It can't leave the window. */
  move(dx: number, dy: number): void {
    const x = this.at.x + dx;
    this.at.set(x, this.at.y + dy).clamp(new Vector2(), this.size);
    const beyond = x - this.at.x;
    // Coming back from the edge ends the push at once.
    if (beyond === 0 || Math.sign(beyond) !== Math.sign(this.pushed)) this.pushed = beyond;
    else this.pushed += beyond;
  }

  /** From the eye through the pointer. */
  ray(): Ray {
    return this.rayAt(this.at.x, this.at.y);
  }

  /** From the eye through any place on the canvas. */
  rayAt(x: number, y: number): Ray {
    const { eye, yaw, pitch, fov } = this.#view();
    const up = Math.tan((fov * Math.PI) / 360);
    const direction = new Vector3(
      ((x / this.size.x) * 2 - 1) * up * (this.size.x / this.size.y), (1 - (y / this.size.y) * 2) * up, -1,
    ).normalize().applyQuaternion(turn.setFromEuler(angles.set(pitch, yaw, 0)));
    return new Ray(eye.clone(), direction);
  }

  /** The place on the canvas where a point of the world is, or null when it's behind the eye. */
  screen(point: Vector3): Vector2 | null {
    const { eye, yaw, pitch, fov } = this.#view();
    const seen = point.clone().sub(eye).applyQuaternion(turn.setFromEuler(angles.set(pitch, yaw, 0)).invert());
    if (seen.z > -1e-4) return null;
    const scale = this.size.y / 2 / Math.tan((fov * Math.PI) / 360) / -seen.z;
    return new Vector2(this.size.x / 2 + seen.x * scale, this.size.y / 2 - seen.y * scale);
  }
}
