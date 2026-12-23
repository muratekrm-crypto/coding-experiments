/** The inks of the palette as the shaders know them: a number, and a colour in linear light. */
import { palette } from '../../data/index';
import type { Ink } from '../../data/types';

const names = Object.keys(palette) as Ink[];
const numbers = new Map<Ink, number>(names.map((name, i) => [name, i]));

/** "No ink chosen": the material keeps its own. */
export const NO_INK = -1;

/** Room for inks in the shaders. */
export const INKS = 40;

export function inkNumber(ink: Ink): number {
  const number = numbers.get(ink);
  if (number === undefined) throw new Error(`There is no ink "${ink}"`);
  return number;
}

/** "#RRGGBB" as red, green and blue in linear light. */
export function linear(hex: string): [number, number, number] {
  const part = (at: number) => {
    const share = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

export function inkColour(ink: Ink): [number, number, number] {
  return linear(palette[ink]);
}

/** Red, green, blue of all inks in the order of their numbers, for the uniforms `uInks` and `uShades`. */
export function inkColours(hexes: Readonly<Record<Ink, string>> = palette): Float32Array {
  const colours = new Float32Array(INKS * 3);
  names.forEach((name, i) => colours.set(linear(hexes[name]), i * 3));
  return colours;
}
