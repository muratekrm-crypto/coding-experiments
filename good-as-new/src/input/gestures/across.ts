/** The two gestures that go over a surface: `sweep` collects things, `rub` works on one place. */
import { Vector2 } from 'three';
import type { MakeRecogniser, Recogniser, RubReport, Sample, SweepReport } from './types.ts';

/** Bolts are never smaller than this on the screen. */
const LOOK_EVERY = 5;

export const sweep: MakeRecogniser<'sweep'> = ({ pick }, press, pointer): Recogniser<SweepReport> => {
  const over: unknown[] = [];
  let entered: unknown[] = [];
  let current: unknown = null;
  let last: Sample = press;
  const touch = (thing: unknown) => {
    current = thing;
    if (thing === null || over.includes(thing)) return;
    over.push(thing);
    entered.push(thing);
  };
  touch(pick(press.ray));
  return {
    get begun() {
      return last !== press;
    },
    get sure() {
      return over.length > 1;
    },
    get complete() {
      return last !== press;
    },
    over: false,
    add(sample) {
      const steps = Math.ceil(sample.at.distanceTo(last.at) / LOOK_EVERY);
      for (let i = 1; i <= steps; i++) {
        const at = i === steps ? sample.at : new Vector2().lerpVectors(last.at, sample.at, i / steps);
        touch(pick(pointer.rayAt(at.x, at.y)));
      }
      last = sample;
      return true;
    },
    report(base) {
      const fresh = entered;
      entered = [];
      return { ...base, over: [...over], entered: fresh, current };
    },
  };
};

/** Going back by less than this is a trembling hand. */
const BACK = 10;
const CELL = 6;

export const rub: MakeRecogniser<'rub'> = ({ radius = 18 }, press): Recogniser<RubReport> => {
  const touched = new Set<number>();
  /** Marks the squares of a fine grid that lie under the hand anywhere between two places. */
  const cover = (from: Vector2, to: Vector2) => {
    const steps = Math.max(1, Math.ceil(from.distanceTo(to) / CELL));
    const reach = Math.ceil(radius / CELL);
    for (let i = 0; i <= steps; i++) {
      const { x, y } = new Vector2().lerpVectors(from, to, i / steps);
      const [column, row] = [Math.round(x / CELL), Math.round(y / CELL)];
      for (let a = -reach; a <= reach; a++) {
        for (let b = -reach; b <= reach; b++) {
          if (Math.hypot(a * CELL, b * CELL) <= radius) touched.add((row + b + 1000) * 10000 + column + a + 1000);
        }
      }
    }
  };

  let last: Sample = press;
  let path: Sample[] = [press];
  let travel = 0;
  let told = 0;
  let strokes = 0;
  // The stroke in progress: where it began, and the furthest it has got.
  let begin = press.at;
  let furthest = press.at;
  let moved = false;
  return {
    get begun() {
      return moved;
    },
    get sure() {
      return strokes >= 1;
    },
    get complete() {
      return moved;
    },
    over: false,
    add(sample) {
      moved = true;
      travel += sample.at.distanceTo(last.at);
      cover(last.at, sample.at);
      path.push(sample);
      last = sample;
      const out = furthest.distanceTo(begin);
      const along = out === 0 ? sample.at.distanceTo(begin)
        : sample.at.clone().sub(begin).dot(furthest.clone().sub(begin)) / out;
      if (along >= out) furthest = sample.at;
      else if (out - along > BACK) {
        strokes++;
        [begin, furthest] = [furthest, sample.at];
      }
      return true;
    },
    report(base) {
      const [delta, went] = [travel - told, path];
      told = travel;
      path = [last];
      return { ...base, strokes, travel, delta, area: touched.size * CELL * CELL, path: went };
    },
  };
};
