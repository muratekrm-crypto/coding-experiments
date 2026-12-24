/** Steam and smoke: tufts of cotton wool that somebody moves up a little, pulls apart and swaps for new ones, on twos. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { Many } from '../../render/instances.ts';
import type { Stage } from '../../render/stage.ts';
import { fibres } from './fibres.ts';
import { made } from './made.ts';
import type { Points } from './made.ts';
import { Twos, luck } from './twos.ts';

/** A tuft one metre across. */
function tuft(): Points {
  const points: Points = { position: [], normal: [], uv: [], index: [] };
  const [rings, round] = [8, 12];
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= round; i++) {
      const [a, b] = [(i / round) * 2 * Math.PI, (j / rings) * Math.PI];
      const n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)] as const;
      const r = 0.36 + 0.09 * Math.sin(3 * a + 5 * b) * Math.sin(b) + 0.07 * Math.sin(2 * a - 4 * b + 1) * Math.sin(b);
      points.position.push(n[0] * r, n[1] * r * 1.15, n[2] * r);
      points.normal.push(...n);
      points.uv.push((i / round) * 0.09, (j / rings) * 0.05);
      if (i === round || j === rings) continue;
      const o = j * (round + 1) + i;
      points.index.push(o, o + 1, o + round + 1, o + 1, o + round + 2, o + round + 1);
    }
  }
  return points;
}

/** How many poses a tuft lives, and how many tufts there are at once. */
const LIFE = 40;
const TUFTS = 5;

export class Steam {
  readonly #parts: Many[];
  readonly #twos = new Twos();
  readonly #from: Vector3;
  readonly #high: number;

  /** Rises from a place, `high` metres. */
  constructor(stage: Stage, from: Vector3, high: number) {
    this.#from = from;
    this.#high = high;
    const wool = made(tuft(), 'felt', 'white');
    // Hairs are as long as they are on a coat, and the tuft is made one metre wide and then shrunk.
    const hair = fibres(wool, 5, { many: 0.011, long: 11 });
    this.#parts = [wool, hair].flatMap((geometry) => geometry === null ? [] : new Many(geometry, stage.materials.set(), TUFTS, stage.book));
    for (const part of this.#parts) {
      for (let i = 0; i < TUFTS; i++) part.put(new Matrix4());
      part.frustumCulled = false;
      stage.join(part, { casts: false });
    }
    this.#move(0);
  }

  #move(step: number): void {
    for (let i = 0; i < TUFTS; i++) {
      const since = step + i * (LIFE / TUFTS);
      const [t, who] = [(since % LIFE) / LIFE, Math.floor(since / LIFE) * TUFTS + i];
      const lean = 0.18 * this.#high * Math.sin(t * 5 + luck(who) * 6) * t;
      const at = new Vector3(lean, this.#high * t, lean * 0.6).add(this.#from);
      const wide = this.#high * (0.10 + 0.24 * t) * Math.min(1, (1 - t) * 3.2);
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0.3, 1, 0.2).normalize(), luck(who, 2) * 6.28 + t * 2);
      const pose = new Matrix4().compose(at, turn, new Vector3(wide, wide * (1 + t * 0.6), wide));
      for (const part of this.#parts) part.move(i, pose);
    }
  }

  pass(dt: number): void {
    this.#twos.pass(dt, (step) => this.#move(step));
  }

  dispose(): void {
    for (const part of this.#parts) {
      part.removeFromParent();
      part.dispose();
    }
  }
}
