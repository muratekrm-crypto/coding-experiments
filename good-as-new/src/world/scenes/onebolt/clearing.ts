/**
 * What lies on the front of the car while somebody works on it, and has to go before the bonnet can
 * come down. Whoever shuts it takes the things along: up a little, towards them and out of the picture.
 */
import type { Object3D, Vector3 } from 'three';

/** Seconds for one thing, and how much later the next one goes. */
const TAKES = 0.34;
const APART = 0.07;
/** Metres: over the edge it lies behind, towards whoever takes it, and down to where their hands are. */
const WAY = { over: 0.05, near: 0.66, down: 0.46 } as const;

export class Clearing {
  readonly #things: readonly { readonly object: Object3D; readonly home: Vector3 }[];
  #time = 0;
  #gone = false;

  constructor(things: readonly Object3D[]) {
    this.#things = things.map((object) => ({ object, home: object.position.clone() }));
  }

  /** Seconds until all of it is out of the way. */
  get left(): number {
    return this.#gone ? Math.max(0, this.#all - this.#time) : Infinity;
  }

  get #all(): number {
    return TAKES + APART * (this.#things.length - 1);
  }

  /** `atOnce` for what was like that before anybody looked. */
  go(gone: boolean, atOnce = false): void {
    this.#gone = gone;
    if (!atOnce) return;
    this.#time = gone ? this.#all : 0;
    this.#place();
  }

  step(dt: number): void {
    const goal = this.#gone ? this.#all : 0;
    if (this.#time === goal) return;
    this.#time = this.#gone ? Math.min(goal, this.#time + dt) : Math.max(0, this.#time - dt);
    this.#place();
  }

  #place(): void {
    this.#things.forEach(({ object, home }, i) => {
      const t = Math.min(1, Math.max(0, (this.#time - i * APART) / TAKES));
      object.visible = t < 1;
      object.position.copy(home);
      object.position.y += WAY.over * Math.sin(Math.min(1, t * 1.7) * Math.PI) - WAY.down * t * t;
      object.position.z -= WAY.near * t ** 1.6;
    });
  }
}
