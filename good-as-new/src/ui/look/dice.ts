/** Chance that comes out the same every time, so a paper keeps its creases when it is drawn again. */
export type Dice = () => number;

export function dice(seed: number): Dice {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (roll: Dice, low: number, high: number): number => low + (high - low) * roll();

/** The same number for the same text. */
export function seedOf(text: string): number {
  let sum = 7;
  for (let i = 0; i < text.length; i++) sum = (Math.imul(sum, 31) + text.charCodeAt(i)) >>> 0;
  return sum % 100003;
}

/** Noise along a line: smooth, without a period, from -1 to 1. */
export function wander(roll: Dice, step: number): (x: number) => number {
  const values = Array.from({ length: 64 }, () => roll() * 2 - 1);
  return (x) => {
    const at = x / step;
    const i = Math.floor(at);
    const f = at - i;
    const s = f * f * (3 - 2 * f);
    const a = values[((i % 64) + 64) % 64]!;
    const b = values[(((i + 1) % 64) + 64) % 64]!;
    return a + (b - a) * s;
  };
}
