/** Keys one holds, for hands that would rather not: crouch and hurry. */

/** Seconds: a shorter press is a tap. */
const TAP = 0.28;

export interface Latch {
  readonly isOn: boolean;
  press(): void;
  /** `isLost`: the page has lost the key, so it was no tap. */
  release(isLost?: boolean): void;
  /** Off, whatever is held. */
  clear(): void;
  frame(dt: number): void;
}

/**
 * On while the key is held. If `stays()`, a tap switches it on until the next one; if `always()`, any press does, and
 * the key need not be held at all.
 */
export function createLatch(stays: () => boolean, always: () => boolean): Latch {
  let [isOn, isHeld, wasOn, seconds] = [false, false, false, 0];
  return {
    get isOn() {
      return isOn;
    },
    press() {
      [wasOn, isOn, isHeld, seconds] = [isOn, true, true, 0];
      if (wasOn && (stays() || always())) isOn = false;
    },
    release(isLost = false) {
      if (!isHeld) return;
      isHeld = false;
      const isTap = !isLost && seconds < TAP;
      if (always() || (stays() && isTap)) return;
      isOn = false;
    },
    clear() {
      [isOn, isHeld] = [false, false];
    },
    frame(dt) {
      if (isHeld) seconds += dt;
    },
  };
}
