/**
 * Everything that moves on paper. Time comes from the game's loop, so a test can stop it, and one
 * switch makes all of it calm: then things are simply where they belong.
 */
export type Ease = (t: number) => number;

/** Comes in fast and stops dead, as something does that is put down. */
export const lands: Ease = (t) => 1 - (1 - t) ** 3;
/** Falls, hits and gives a little. */
export const drops: Ease = (t) => (t < 0.7 ? (t / 0.7) ** 2 : 1 - 0.09 * Math.sin(((t - 0.7) / 0.3) * Math.PI));
export const leaves: Ease = (t) => t * t;
export const steady: Ease = (t) => t;

/** Nothing the player waits for takes longer. */
export const LONGEST = 200;

interface Tween {
  key: object;
  name: string;
  left: number;
  readonly ms: number;
  readonly ease: Ease;
  readonly step: (t: number) => void;
  readonly done: (() => void) | undefined;
}

export class Motion {
  calm = false;
  #tweens: Tween[] = [];

  get busy(): boolean {
    return this.#tweens.length > 0;
  }

  /**
   * Runs `step` from 0 to 1. A second movement of the same thing under the same name takes the place
   * of the first, whose `done` is still called, because somebody may wait for it.
   */
  run(key: object, name: string, ms: number, ease: Ease, step: (t: number) => void, done?: () => void): void {
    const before = this.#tweens.find((tween) => tween.key === key && tween.name === name);
    if (before !== undefined) {
      this.#tweens = this.#tweens.filter((tween) => tween !== before);
      before.done?.();
    }
    if (this.calm || ms <= 0) {
      step(ease(1));
      done?.();
      return;
    }
    step(ease(0));
    this.#tweens.push({ key, name, left: ms, ms, ease, step, done });
  }

  stop(key: object): void {
    this.#tweens = this.#tweens.filter((tween) => tween.key !== key);
  }

  /** As if its time had passed already. Whatever comes of that comes at once. */
  finish(key: object): void {
    for (const tween of this.#tweens.filter((one) => one.key === key)) {
      this.#tweens = this.#tweens.filter((other) => other !== tween);
      tween.step(tween.ease(1));
      tween.done?.();
    }
  }

  frame(dt: number): void {
    for (const tween of [...this.#tweens]) {
      if (!this.#tweens.includes(tween)) continue;
      tween.left -= dt * 1000;
      const t = Math.min(1, Math.max(0, 1 - tween.left / tween.ms));
      tween.step(tween.ease(t));
      if (tween.left > 0) continue;
      this.#tweens = this.#tweens.filter((other) => other !== tween);
      tween.done?.();
    }
  }
}
