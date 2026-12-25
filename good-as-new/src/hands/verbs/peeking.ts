/**
 * Many a bolt sits behind something, wherever one stands. Nobody goes round the car for that: they lean over
 * a little until they see it. This says how far, for any bolt there is.
 */
import { Vector3 } from 'three';
import { AHEAD, RIGHT, STAND, whereverIStand } from '../stand.ts';
import type { Metal } from '../tris.ts';

/** Metres a head goes to its sides, up and down, and ahead. */
const [ASIDE, UP, ON] = [[0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.38, -0.38], [0, 0.1, -0.1, -0.2, 0.2], [0, 0.12, 0.24, -0.1]];
/** Further than that nobody bends, and going ahead is easier than going down. */
const FURTHEST = 0.44;
/** Metres of room a head needs all round. */
const HEAD = 0.1;
/** Two ways one sees a head: with room beside it, and only just. */
const [BESIDE, WELL] = [0.006, 0.05];

interface Lean {
  readonly by: Vector3;
  readonly far: number;
}

export class Peeking {
  readonly #metal: Pick<Metal, 'crosses'>;
  #leans: readonly Lean[] = [];
  readonly #room = new Map<Lean, boolean>();

  constructor(metal: Pick<Metal, 'crosses'>) {
    this.#metal = metal;
    whereverIStand(() => {
      const up = RIGHT.clone().cross(AHEAD);
      this.#leans = ASIDE.flatMap((x) => UP.flatMap((y) => ON.map((z): Lean => {
        const by = RIGHT.clone().multiplyScalar(x).addScaledVector(up, y).addScaledVector(AHEAD, z);
        return { by, far: Math.hypot(x, y * (y < 0 ? 1.5 : 1), z) };
      }))).filter(({ far }) => far <= FURTHEST).sort((a, b) => a.far - b.far);
      this.#room.clear();
    });
  }

  /** Around another car there is other room. */
  forget(): void {
    this.#room.clear();
  }

  /** From 0 to 3, how well one sees a point from there. */
  sees(eye: Vector3, at: Vector3): number {
    const aside = at.clone().sub(eye).cross(new Vector3(0, 1, 0)).setLength(BESIDE);
    return [at, at.clone().add(aside), at.clone().sub(aside)].filter((point) => !this.#metal.crosses(eye, point)).length;
  }

  /** How far the head goes for a point, nought if one sees it as one stands, or null when no leaning helps. */
  by(at: Vector3): Vector3 | null {
    const own = new Vector3(...STAND.at);
    if (this.sees(own, at) > 0) return new Vector3();
    let best: { by: Vector3; cost: number } | null = null;
    for (const lean of this.#leans) {
      if (best !== null && lean.far >= best.cost) break;
      const eye = own.clone().add(lean.by);
      const seen = this.sees(eye, at);
      if (seen === 0 || !this.#fits(lean, own)) continue;
      const cost = lean.far + (3 - seen) * WELL;
      if (best === null || cost < best.cost) best = { by: lean.by.clone(), cost };
    }
    return best?.by ?? null;
  }

  /** Whether there is room for a head, and nothing between where it is and where it goes. The bonnet is always open and what comes off only makes more room. */
  #fits(lean: Lean, own: Vector3): boolean {
    let room = this.#room.get(lean);
    if (room === undefined) {
      const eye = own.clone().add(lean.by);
      room = !this.#metal.crosses(own, eye) && [RIGHT, AHEAD, new Vector3(0, 1, 0)].every((way) => !this.#metal.crosses(eye.clone().addScaledVector(way, -HEAD), eye.clone().addScaledVector(way, HEAD)));
      this.#room.set(lean, room);
    }
    return room;
  }
}
