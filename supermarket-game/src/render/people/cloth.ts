/**
 * Aprons, skirts and coats round legs that do what no clip has foreseen. A thigh that comes forward pushes the front of the
 * cloth, one that goes back the back of it, each side for itself; then it falls, a little late. The same rule and the same
 * numbers as in art/people/clips/act.py (`hang`), so that a walk looks as it does in the workshop. No three.js here.
 */

/** One piece of cloth: its angle from straight down in radians, and how fast that changes. */
export interface Fold {
  angle: number;
  speed: number;
  /** Where it was pushed to a moment ago. */
  push: number;
}

/** Radians that a leg swings inside the cloth before it touches it. */
const SLACK = (5 * Math.PI) / 180;
/** How cloth falls: rounds per second times 2π, and how soon it is quiet. */
const QUICK = 9;
const DAMPED = 0.8;
/** How much of the way that a leg goes aside the cloth goes too. */
const ASIDE = 0.8;
/** Seconds. */
const STEP = 1 / 180;
const LONGEST = 0.25;

const newFold = (): Fold => ({ angle: 0, speed: 0, push: 0 });

export class Cloth {
  readonly front = newFold();
  readonly back = newFold();
  readonly aside = newFold();

  /** `swing` is how far the thigh is forwards from straight down, `wide` how far it is outwards, in radians. */
  update(dt: number, swing: number, wide: number): void {
    const seconds = Math.min(LONGEST, dt);
    fall(this.front, swing - SLACK, seconds);
    fall(this.back, -swing - SLACK, seconds);
    fall(this.aside, ASIDE * wide, seconds);
  }

  /** At once where a leg has it. */
  reset(swing: number, wide: number): void {
    for (const [fold, push] of [[this.front, swing - SLACK], [this.back, -swing - SLACK], [this.aside, ASIDE * wide]] as const) Object.assign(fold, { angle: Math.max(0, push), speed: 0, push });
  }
}

/** Nothing pushes cloth back: it is at least as far out as the leg, and otherwise falls. */
function fall(fold: Fold, push: number, seconds: number): void {
  const steps = Math.ceil(seconds / STEP - 1e-6);
  const from = fold.push;
  fold.push = push;
  if (steps <= 0) return;
  const step = seconds / steps;
  for (let k = 1; k <= steps; k++) {
    fold.speed += (-QUICK * QUICK * fold.angle - 2 * DAMPED * QUICK * fold.speed) * step;
    fold.angle += fold.speed * step;
    const wall = from + ((push - from) * k) / steps;
    if (fold.angle >= wall) continue;
    fold.angle = wall;
    fold.speed = Math.max(fold.speed, (push - from) / seconds);
  }
}
