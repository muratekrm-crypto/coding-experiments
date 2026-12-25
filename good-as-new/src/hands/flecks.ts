/** Rust and dry paint that lets go when a bolt does. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { Many } from '../world/render/instances.ts';
import type { Stage } from '../world/render/stage.ts';
import { GRAVITY } from './feel.ts';
import { fleckShape } from './things.ts';

const MOST = 96;
/** Rust, light where it has broken, and the bare metal under it. */
const RUST = { extra: 'rust', trim: 'rust_light' } as const;
const BARE = { extra: 'steel', trim: 'chrome' } as const;

interface Fleck {
  readonly at: Vector3;
  readonly velocity: Vector3;
  readonly spin: Vector3;
  readonly turned: Quaternion;
  size: number;
  /** Seconds left. */
  left: number;
  bare: boolean;
}

export class Flecks {
  readonly #many: Many;
  readonly #all: Fleck[] = [];
  #next = 0;
  #chance = 1;

  constructor(stage: Stage) {
    this.#many = new Many(fleckShape(), stage.materials.set(), MOST, stage.book);
    this.#many.frustumCulled = false;
    this.#many.name = 'flecks';
    for (let i = 0; i < MOST; i++) {
      this.#many.put(new Matrix4().makeScale(0, 0, 0), RUST);
      this.#all.push({ at: new Vector3(), velocity: new Vector3(), spin: new Vector3(), turned: new Quaternion(), size: 0, left: 0, bare: false });
    }
    stage.join(this.#many, { casts: false });
  }

  /** The same every time, like everything a test looks at. */
  #dice(): number {
    this.#chance = (this.#chance * 16807) % 2147483647;
    return this.#chance / 2147483647;
  }

  /** `coarse` 1 is dust and crumbs. Rust that sits deep comes off in flakes, and `bare` is the metal under it. */
  fall(from: Vector3, count: number, out: Vector3 | null = null, coarse = 1, bare = false): void {
    for (let i = 0; i < count; i++) {
      const fleck = this.#all[this.#next]!;
      if (fleck.bare !== bare) this.#many.colour(this.#next, bare ? BARE : RUST);
      fleck.bare = bare;
      this.#next = (this.#next + 1) % MOST;
      const a = this.#dice() * Math.PI * 2;
      const side = new Vector3(Math.cos(a), 0.15 + this.#dice() * 0.5, Math.sin(a));
      if (out !== null) side.addScaledVector(out, 0.3 + this.#dice() * 0.5);
      fleck.at.copy(from).addScaledVector(side, 0.009);
      fleck.velocity.copy(side).multiplyScalar(0.12 + this.#dice() * 0.5);
      fleck.spin.set(this.#dice() - 0.5, this.#dice() - 0.5, this.#dice() - 0.5).multiplyScalar(40);
      fleck.size = (0.0009 + this.#dice() ** 2 * 0.0026) * coarse;
      fleck.left = 0.5 + this.#dice() * 0.35;
    }
  }

  step(dt: number): void {
    this.#many.visible = this.#all.some(({ left }) => left > 0);
    const matrix = new Matrix4();
    const turn = new Quaternion();
    this.#all.forEach((fleck, i) => {
      if (fleck.left <= 0) return;
      fleck.left -= dt;
      fleck.velocity.y -= GRAVITY * dt;
      // Light things are stopped by the air.
      fleck.velocity.multiplyScalar(Math.exp(-dt * 2.2));
      fleck.at.addScaledVector(fleck.velocity, dt);
      const angle = fleck.spin.length() * dt;
      fleck.turned.premultiply(turn.setFromAxisAngle(fleck.spin.clone().normalize(), angle));
      const size = fleck.left <= 0 ? 0 : fleck.size * Math.min(1, fleck.left / 0.15);
      this.#many.move(i, matrix.compose(fleck.at, fleck.turned, new Vector3(size, size * 0.45, size)));
    });
  }
}
