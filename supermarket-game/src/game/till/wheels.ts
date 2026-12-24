/** The front of the till: five wheels with figures, the bar for the total and the crank; and the glass of the scanner with its lamp. */
import type { Solid } from '../../render/solids/solids';

const FULL = 2 * Math.PI;
const NAMES = ['wheel_100', 'wheel_10', 'wheel_1', 'wheel_d', 'wheel_c'] as const;
/** What one figure of each wheel is worth, in cents. */
const WORTH = [10_000, 1_000, 100, 10, 1] as const;
/** Seconds in which a wheel gets to its figure, and how much later each one to the left of the last does. */
const ROLLS = 0.15;
const LATER = 0.018;
/** Metres the bar goes down, and seconds of a press. */
const BAR = { deep: 0.006, seconds: 0.18 };
const CRANK = 0.42;

export interface Wheels {
  /** Rolls to this sum of cents, forwards for more and back for less. */
  show(cents: number): void;
  /** The bar goes down, and the crank round once. */
  total(): void;
  /** Without a movement. */
  put(cents: number): void;
  frame(dt: number): void;
}

const soft = (part: number) => part * part * (3 - 2 * part);

export function createWheels(solid: Solid): Wheels {
  const wheels = NAMES.map((name, i) => ({ name, worth: WORTH[i] as number, late: (NAMES.length - 1 - i) * LATER, from: 0, to: 0, passed: Infinity }));
  let sum = 0;
  let pressed = Infinity;

  const figure = (cents: number, worth: number) => (Math.floor(cents / worth) % 10) * (FULL / 10);
  const nowOf = ({ from, to, late, passed }: (typeof wheels)[number]) => {
    const part = Math.min(1, Math.max(0, (passed - late) / ROLLS));
    // A tooth too far, and back into its notch.
    return from + (to - from) * (soft(part) + 0.12 * Math.sin(Math.PI * part) * part);
  };

  return {
    show(cents) {
      if (cents === sum) return;
      const way = cents > sum ? 1 : -1;
      sum = cents;
      for (const wheel of wheels) {
        const now = nowOf(wheel);
        const wanted = figure(cents, wheel.worth);
        const apart = (((wanted - now) * way) % FULL + FULL) % FULL;
        // Nearly all the way round is only what is left of the last movement.
        const goes = FULL - apart < 0.12 ? apart - FULL : apart;
        Object.assign(wheel, { from: now, to: now + goes * way, passed: 0 });
      }
    },
    total() {
      pressed = 0;
    },
    put(cents) {
      sum = cents;
      for (const wheel of wheels) {
        const at = figure(cents, wheel.worth);
        Object.assign(wheel, { from: at, to: at, passed: Infinity });
        solid.move(wheel.name, at);
      }
    },
    frame(dt) {
      for (const wheel of wheels) {
        if (wheel.passed === Infinity) continue;
        wheel.passed += dt;
        const at = nowOf(wheel);
        solid.move(wheel.name, ((at % FULL) + FULL) % FULL);
        if (wheel.passed >= wheel.late + ROLLS) wheel.passed = Infinity;
      }
      if (pressed === Infinity) return;
      pressed += dt;
      solid.move('total', BAR.deep * Math.sin(Math.PI * Math.min(1, pressed / BAR.seconds)));
      solid.move('crank', FULL * soft(Math.min(1, pressed / CRANK)) % FULL);
      if (pressed >= CRANK) pressed = Infinity;
    },
  };
}

/** Light of the lamp under the glass: nobody serves, somebody does, and at the note. */
const LIGHT = { off: 0.12, on: 0.45, note: 4.5 };
/** How soon the light of a note is gone, per second. */
const FADES = 7;
/** Radians per second, and for each note. */
const TURNS = 0.5;
const JUMPS = FULL / 8;

export interface Glass {
  /** Something has gone over it. */
  note(): void;
  frame(dt: number, isServed: boolean): void;
}

export function createGlass(solid: Solid): Glass {
  let light = LIGHT.off;
  let angle = 0;
  let jump = 0;
  return {
    note() {
      light = LIGHT.note;
      jump = JUMPS;
    },
    frame(dt, isServed) {
      const rest = isServed ? LIGHT.on : LIGHT.off;
      if (Math.abs(light - rest) > 0.004) {
        light = rest + (light - rest) * Math.exp(-FADES * dt);
        solid.glow(light);
      }
      if (!isServed && jump <= 0) return;
      const step = Math.min(jump, dt * JUMPS * 8);
      jump -= step;
      angle = (angle + step + (isServed ? TURNS * dt : 0)) % FULL;
      solid.move('scan', angle);
    },
  };
}
