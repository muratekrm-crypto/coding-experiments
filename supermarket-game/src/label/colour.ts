/** Inks as numbers. */
import { palette } from '../data';
import type { Ink } from '../data/types';

export type Rgb = readonly [number, number, number];

/** 0 to 255, as on the screen. */
export function rgbOf(ink: Ink): Rgb {
  const code = Number.parseInt(palette[ink].slice(1), 16);
  return [code >> 16, (code >> 8) & 255, code & 255];
}

/** From a value on the screen (0 to 255) to the amount of light (0 to 1). */
export function toLight(value: number): number {
  const part = value / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
}

/** And back. */
export function toScreen(light: number): number {
  const part = Math.min(1, Math.max(0, light));
  return 255 * (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055);
}

export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * toLight(r) + 0.7152 * toLight(g) + 0.0722 * toLight(b);
}

/** Contrast as defined for web pages, from 1 to 21. Type needs 4.5. */
export function contrast(a: Rgb, b: Rgb): number {
  const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}
