/**
 * Which sounds are worth a line just now. A shop is full of noises, and somebody who reads them all reads a log: so what
 * must be known always comes and stays, the good-to-know comes once, and atmosphere now and then, alone.
 */
import type { Caption } from '../../audio/captions';

export interface Line extends Caption {
  key: number;
  /** Seconds since it came, or was said again. */
  age: number;
  stays: number;
}

export interface Lines {
  readonly now: readonly Line[];
  /** True if it gets a line. */
  tell(caption: Caption): boolean;
  /** True if a line has gone. */
  pass(seconds: number): boolean;
  clear(): void;
}

/** How many at once. */
const MOST = 3;
/** By weight, 0 is atmosphere. Seconds a line stays, and seconds more for each letter over a few. */
const STAYS = [2.6, 3.4, 5.5] as const;
const LETTER = 0.04;
const FEW = 14;
/** Seconds until the same words are news again. */
const AGAIN = [150, 40, 5] as const;
/** Seconds between two lines of atmosphere, whatever they say. */
const CALM = 14;

export function createLines(): Lines {
  let now: Line[] = [];
  /** When these words last had a line. */
  const said = new Map<string, number>();
  let [time, keys, calmUntil] = [0, 0, 0];

  return {
    get now() {
      return now;
    },
    tell(caption) {
      const { text, weight } = caption;
      const stays = STAYS[weight] + Math.max(0, text.length - FEW) * LETTER;
      const same = now.find((line) => line.text === text);
      if (same) {
        // Still true, and perhaps from somewhere else.
        now = now.map((line) => (line === same ? { ...line, ...caption, weight: same.weight, age: 0 } : line));
        said.set(text, time);
        return false;
      }
      if (time - (said.get(text) ?? -Infinity) < AGAIN[weight]) return false;
      if (weight === 0 && (time < calmUntil || now.length > 1)) return false;
      if (now.length >= MOST) {
        // The least important one goes, and of those the oldest.
        const least = now.reduce((a, b) => (b.weight < a.weight || (b.weight === a.weight && b.age > a.age) ? b : a));
        if (least.weight > weight) return false;
        now = now.filter((line) => line !== least);
      }
      now = [...now, { ...caption, key: ++keys, age: 0, stays }];
      said.set(text, time);
      if (weight === 0) calmUntil = time + CALM;
      return true;
    },
    pass(seconds) {
      time += seconds;
      for (const line of now) line.age += seconds;
      const left = now.filter(({ age, stays }) => age < stays);
      const hasGone = left.length < now.length;
      if (hasGone) now = left;
      return hasGone;
    },
    clear() {
      now = [];
      said.clear();
      [time, calmUntil] = [0, 0];
    },
  };
}

/** Radians from straight ahead to where it comes from, clockwise as seen from above; null: from here, or from nowhere. */
export function sideOf({ at, pan, distance }: Caption, eye: { x: number; z: number; heading: number } | null): number | null {
  if (at && eye) {
    const [dx, dz] = [at.x - eye.x, at.z - eye.z];
    if (Math.hypot(dx, dz) < HERE) return null;
    const [sin, cos] = [Math.sin(eye.heading), Math.cos(eye.heading)];
    // To the right of somebody who looks along +z lies −x.
    return Math.atan2(dz * sin - dx * cos, dx * sin + dz * cos);
  }
  return distance < HERE || Math.abs(pan) < 0.3 ? null : Math.sign(pan) * (Math.PI / 2);
}
/** Metres within which a sound is simply here, and from which on it is far. */
const HERE = 1.3;
export const FAR = 13;
