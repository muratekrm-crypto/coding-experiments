/**
 * Every colour in the game. Six inks, printed flat (design §8); there are no other hues.
 * Shade with halftone dots or with `mix()` of two inks, never with a new colour or with black.
 */
export const TOMATO = 0xe8432e;
export const SUNFLOWER = 0xffc42e;
export const TURQUOISE = 0x12a6a0;
export const PINK = 0xff8fa3;
export const PAPER = 0xfff3dc;
export const INK = 0x2b1638;

export const INKS = { tomato: TOMATO, sunflower: SUNFLOWER, turquoise: TURQUOISE, pink: PINK, paper: PAPER, ink: INK } as const;
export type InkName = keyof typeof INKS;

/** The dominant field of each act: I noon, II seaside, III plush interior, IV dusk. */
export const ACT_FIELD = { 1: SUNFLOWER, 2: TURQUOISE, 3: PINK, 4: TOMATO } as const;

/** Mix two inks, as overprinting would. t = 0 gives a, t = 1 gives b. */
export function mix(a: number, b: number, t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const ch = (shift: number): number => {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    return Math.round(x + (y - x) * k) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}

/** For shader uniforms: [r, g, b], each 0..1. */
export function rgb(color: number): [number, number, number] {
  return [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
}

/** For the 2D canvas and CSS: '#rrggbb'. */
export function css(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}
