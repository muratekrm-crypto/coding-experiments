/** What doesn't hold falls down, through whatever is under it, and lies there for a while so that one can look at it. */
import { Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { MaterialId } from '../../sim/index.ts';
import type { Stage } from '../../world/render/stage.ts';
import type { Verbs } from '../verbs/verbs.ts';
import { STUFFS } from './stuffs.ts';

const DOWN = new Vector3(0, -1, 0);
/** Metres a second each second, the share of its speed it keeps when it hits something, and seconds it lies there. */
const [GRAVITY, KEEPS, LIES] = [9.8, 0.22, 9];
/** Metres a second below which it has come to rest. */
const RESTS = 0.35;

interface Falling {
  readonly mesh: Mesh<BufferGeometry>;
  readonly stuff: MaterialId;
  readonly speed: Vector3;
  readonly axis: Vector3;
  spins: number;
  /** Metres from its middle to what it lies on. */
  readonly half: number;
  rests: number;
}

export class Falls {
  readonly #stage: Stage;
  readonly #verbs: Verbs;
  readonly #all: Falling[] = [];

  constructor(stage: Stage, verbs: Verbs) {
    [this.#stage, this.#verbs] = [stage, verbs];
  }

  get count(): number {
    return this.#all.length;
  }

  /** A copy of it goes. What is made of it afterwards on the car is somebody else's business. */
  from(from: Mesh<BufferGeometry>, stuff: MaterialId, speed = new Vector3(0, -0.1, 0)): void {
    if (from.geometry.index!.count === 0) return;
    const geometry = from.geometry.clone();
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox!.getCenter(new Vector3());
    const { x, y, z } = geometry.boundingBox!.getSize(new Vector3());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    const mesh = new Mesh(geometry, from.material);
    mesh.name = 'falls';
    this.#stage.join(mesh);
    from.updateWorldMatrix(true, false);
    from.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.position.copy(from.localToWorld(middle));
    this.#stage.scene.add(mesh);
    this.#all.push({ mesh, stuff, speed: speed.clone(), axis: new Vector3(z + 0.01, 0.3 * y, x).normalize(), spins: 3 + 3 * speed.length(), half: Math.min(x, y, z) / 2, rests: 0 });
  }

  step(dt: number): void {
    const { bench: { tris }, work: { foley } } = this.#verbs;
    for (const one of [...this.#all]) {
      const { mesh, speed } = one;
      if (one.rests > 0) {
        one.rests += dt;
        if (one.rests > LIES) this.#gone(one);
        continue;
      }
      speed.y -= GRAVITY * dt;
      const goes = speed.clone().multiplyScalar(dt);
      const far = goes.length();
      const hit = tris.cast(mesh.position, goes.clone().divideScalar(far), far + one.half);
      const floor = mesh.position.y + goes.y < one.half;
      if (hit === null && !floor) {
        mesh.position.add(goes);
        mesh.quaternion.premultiply(new Quaternion().setFromAxisAngle(one.axis, one.spins * dt));
        continue;
      }
      const fast = speed.length();
      if (floor) mesh.position.y = one.half;
      foley.drop(STUFFS[one.stuff]!.sounds, 0.05, floor ? 'floor' : 'car', mesh.position.toArray());
      // Off to one side, or it would lie on the first pipe for ever.
      speed.set(0.25 * fast * KEEPS * one.axis.z, Math.abs(speed.y) * KEEPS, -0.25 * fast * KEEPS * one.axis.x);
      one.spins *= 0.5;
      if (fast < RESTS || (!floor && tris.cast(mesh.position, DOWN, one.half + 0.01) === null && fast < 2 * RESTS)) one.rests = dt;
    }
  }

  #gone(one: Falling): void {
    this.#stage.scene.remove(one.mesh);
    one.mesh.geometry.dispose();
    this.#all.splice(this.#all.indexOf(one), 1);
  }

  clear(): void {
    for (const one of [...this.#all]) this.#gone(one);
  }
}
