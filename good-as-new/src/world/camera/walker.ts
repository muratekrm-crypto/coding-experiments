/** The player's body: a round person who walks, is stopped by things and goes up and down stairs. */
import { Vector3 } from 'three';
import type { Floor } from './floor.ts';
import { Speed, Spring } from './motion.ts';

export const PERSON = { tall: 1.72, eyes: 1.61, radius: 0.25, speed: 2.2 } as const;

/** Seconds until walking or standing is all but reached. */
const START = 0.18;
/** On stairs people watch their feet, and the picture tilts less. */
const STAIRS = 0.62;
/** The body moves in steps no longer than this, so thin things stop it at any frame rate. */
const LONGEST = 1 / 120;
const STRIDE = 1.4; // Metres for two steps.

export class Walker {
  readonly body = { x: 0, z: 0, vx: 0, vz: 0 };
  /** Where he would go if nothing were in his way, metres a second. */
  readonly wants = { x: 0, z: 0 };
  /** Height of the floor under the feet. */
  feet = 0;
  /** Metres walked so far, which is also what footsteps are counted by. */
  walked = 0;
  floor: Floor;
  readonly #height: Spring;
  readonly #bob = new Speed(0.25);

  constructor(floor: Floor, x = 0, z = 0) {
    this.floor = floor;
    this.#height = new Spring(0, 0.3);
    this.put(x, z);
  }

  put(x: number, z: number): void {
    Object.assign(this.body, { x, z, vx: 0, vz: 0 });
    this.feet = this.floor.height(x, z);
    this.#height.set(this.feet);
  }

  /**
   * `ahead` and `right` are −1 to 1. The view turns from `yaw0` to `yaw` during the step; walking a
   * curve has to give the same curve in long frames and in short ones.
   */
  step(dt: number, ahead: number, right: number, yaw0: number, yaw: number, headBob = 0): void {
    const steps = Math.max(1, Math.ceil(dt / LONGEST - 1e-6));
    const h = dt / steps;
    const { body } = this;
    const length = Math.max(1, Math.hypot(ahead, right));
    const rate = 3 / START;
    const fade = Math.exp(-rate * h);
    for (let i = 0; i < steps && dt > 0; i++) {
      const facing = yaw0 + (yaw - yaw0) * ((i + 0.5) / steps);
      const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
      const speed = (PERSON.speed * (this.floor.onStairs(body.x, body.z) ? STAIRS : 1)) / length;
      const [goalX, goalZ] = [(right * cos - ahead * sin) * speed, (-right * sin - ahead * cos) * speed];
      Object.assign(this.wants, { x: goalX, z: goalZ });
      const [awayX, awayZ] = [body.vx - goalX, body.vz - goalZ];
      const [dx, dz] = [goalX * h + (awayX * (1 - fade)) / rate, goalZ * h + (awayZ * (1 - fade)) / rate];
      body.vx = goalX + awayX * fade;
      body.vz = goalZ + awayZ * fade;
      const { x, z } = body;
      this.floor.move(body, dx, dz, h, { radius: PERSON.radius, feet: this.feet, tall: PERSON.tall });
      this.walked += Math.hypot(body.x - x, body.z - z);
      this.feet = this.floor.height(body.x, body.z);
      this.#height.step(h, this.feet);
    }
    this.#bob.step(dt, headBob * Math.min(1, Math.hypot(body.vx, body.vz) / PERSON.speed));
  }

  /** Where the eyes are, with the bobbing if there is any. */
  eye(yaw: number, into = new Vector3()): Vector3 {
    const { x, z } = this.body;
    const bob = this.#bob.value;
    const phase = (this.walked / STRIDE) * Math.PI * 2;
    // Twice up and down for once from side to side, as hips do. 14 mm is what a calm walk has.
    const [side, up] = [Math.sin(phase) * 0.007 * bob, (Math.cos(phase * 2) - 1) * 0.007 * bob];
    return into.set(x + Math.cos(yaw) * side, this.#height.value + PERSON.eyes + up, z - Math.sin(yaw) * side);
  }
}
