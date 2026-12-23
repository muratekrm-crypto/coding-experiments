import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';

/** Pink-and-tomato plush, from far to near. Only mixes of the six inks. Daylight is turquoise and always outside. */
export const WALL = mix(PINK, PAPER, 0.1);
export const CEILING = mix(PINK, TOMATO, 0.5);
export const CREASE = mix(TOMATO, INK, 0.4);
/** What hangs in the air of a full bus. */
export const HAZE = mix(PINK, PAPER, 0.42);
/** Lines: far away, in the row of houses. Ink itself stays with the bus and its people. */
export const FAR_INK = mix(mix(TOMATO, INK, 0.45), PINK, 0.25);
export const PLUSH_INK = mix(TOMATO, INK, 0.66);

export const DAY = mix(TURQUOISE, PAPER, 0.32);
export const DAY_RAY = mix(TURQUOISE, PAPER, 0.5);
export const DAY_INK = mix(TURQUOISE, INK, 0.66);

export const ROSE = mix(PINK, TOMATO, 0.3);
export const CORAL = mix(TOMATO, PINK, 0.4);
export const BLUSH = mix(PINK, PAPER, 0.55);
export const BUTTER = mix(PAPER, SUNFLOWER, 0.5);
export const GOLD = mix(SUNFLOWER, TOMATO, 0.2);
export const BRASS = mix(SUNFLOWER, mix(TOMATO, INK, 0.3), 0.3);
export const MINT = mix(TURQUOISE, PAPER, 0.58);
export const TEAL = mix(TURQUOISE, INK, 0.16);
export const DEEP = mix(TURQUOISE, INK, 0.42);
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.24);
export const LEATHER = mix(mix(TOMATO, SUNFLOWER, 0.3), INK, 0.3);
export const WINE = mix(TOMATO, INK, 0.46);
export const SHADE = mix(TOMATO, INK, 0.72);
export const PLUM = mix(INK, PINK, 0.17);
export { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE };
