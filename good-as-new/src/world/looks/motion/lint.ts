/**
 * Dust. On a film set it is as big as fluff, because it is: curls of wool that hang where light is,
 * and nowhere else, because elsewhere nobody would see them. Real little meshes, so the sun, the hand
 * lamp and the shadow of the car light them like everything else.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { sunDirection } from '../../render/daylight.ts';
import type { Daylight } from '../../render/daylight.ts';
import { Many } from '../../render/instances.ts';
import type { HandLamp, Stage } from '../../render/stage.ts';
import type { Opening } from '../../render/place.ts';
import { made } from './made.ts';
import type { Points } from './made.ts';
import { Twos, luck } from './twos.ts';

/** A few curled hairs crossing each other, thin at their ends, one metre across. */
function curl(): Points {
  const points: Points = { position: [], normal: [], uv: [], index: [] };
  for (let h = 0; h < 4; h++) {
    const first = points.position.length / 3;
    const [bend, lift, turn] = [1.7 + h * 0.8, 0.22 * (h - 1.5), h * 2.1];
    for (let k = 0; k < 6; k++) {
      const a = turn + (k / 5) * bend;
      const r = 0.42 - 0.05 * k * (h === 1 ? 1 : 0.4);
      const [x, y, z] = [Math.cos(a) * r, Math.sin(a) * r * 0.8, lift + 0.25 * Math.sin(a * 1.7)];
      const thick = 0.034 * Math.sin(((k + 0.4) / 5.8) * Math.PI);
      for (const edge of [-1, 1]) {
        points.position.push(x + edge * thick * Math.cos(a), y + edge * thick * Math.sin(a), z);
        points.normal.push(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6);
        points.uv.push(k * 0.01, h * 0.02);
      }
      if (k > 0) {
        const i = first + k * 2;
        points.index.push(i - 2, i - 1, i, i - 1, i + 1, i, i - 2, i, i - 1, i - 1, i, i + 1);
      }
    }
  }
  return points;
}

/** How many fluffs hang round a hand lamp. */
const AT_LAMP = 12;

export class Lint {
  readonly #many: Many;
  readonly #twos = new Twos();
  readonly #opening: Opening;
  readonly #lamp: HandLamp;
  readonly #all: number;
  #sun: Vector3 | null = null;

  /** `count` fluffs in the beam that falls through the opening, or a few round the hand lamp if there is no sun. */
  constructor(stage: Stage, opening: Opening, count: number) {
    this.#opening = opening;
    this.#lamp = stage.lamp;
    this.#all = count;
    this.#many = new Many(made(curl(), 'felt', 'white', 0.35), stage.materials.set(), count, stage.book);
    for (let i = 0; i < count; i++) this.#many.put(new Matrix4());
    this.#many.frustumCulled = false;
    stage.join(this.#many, { casts: false });
  }

  set light({ sun }: Daylight) {
    this.#sun = sun.strength > 0 ? new Vector3(...sunDirection(sun)) : null;
    this.#move(this.#twos.step);
  }

  #where(i: number, t: number): Vector3 {
    const r = (k: number) => luck(i, k + 3);
    const drift = (k: number, slow: number) => Math.sin(t * slow * (0.6 + r(k)) + r(k + 1) * 6.28);
    const wander = new Vector3(drift(10, 0.23) * 0.22, drift(12, 0.31) * 0.12, drift(14, 0.19) * 0.22);
    if (this.#sun === null) {
      // Thickest where the light is.
      const way = 0.10 + 0.75 * r(0);
      const side = new Vector3(r(1) - 0.5, r(2) - 0.5, r(16) - 0.5).multiplyScalar(1.1 * way);
      return this.#lamp.at.clone().addScaledVector(this.#lamp.to, way).add(side).addScaledVector(wander, 0.5);
    }
    // Backwards along the sun's way from a point of the opening, down to the floor at most.
    const { left, right, bottom, top, z } = this.#opening;
    const [x, y] = [left + r(0) * (right - left), bottom + (0.1 + 0.9 * r(1) ** 0.7) * (top - bottom)];
    const far = 0.15 + r(2) * ((y - 0.08) / this.#sun.y - 0.15);
    return new Vector3(x, y, z).addScaledVector(this.#sun, -Math.max(0.15, far)).add(wander);
  }

  #move(step: number): void {
    const t = step / 12;
    // Few round a lamp, and small: that is where somebody looks for a crack no wider than a hair.
    const shown = this.#sun !== null ? this.#all : this.#lamp.on ? Math.min(this.#all, AT_LAMP) : 0;
    for (let i = 0; i < shown; i++) {
      const r = (k: number) => luck(i, k + 3);
      const turn = new Quaternion().setFromAxisAngle(new Vector3(r(5) - 0.5, r(6) - 0.5, r(7) - 0.5).normalize(), r(8) * 6.28 + t * (r(9) - 0.5) * 0.9);
      const size = (0.011 + 0.024 * r(4) ** 3) * (this.#sun === null ? 0.22 : 1);
      this.#many.move(i, new Matrix4().compose(this.#where(i, t), turn, new Vector3(size, size, size)));
    }
    this.#many.shown = shown;
  }

  pass(dt: number): void {
    this.#twos.pass(dt, (step) => this.#move(step));
  }

  dispose(): void {
    this.#many.removeFromParent();
    this.#many.dispose();
  }
}
