import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';

/** Sunflower noon, from far to near. Only mixes of the six inks. */
export const SKY = SUNFLOWER;
export const RAY = mix(SUNFLOWER, PAPER, 0.34);
export const HILL = mix(SUNFLOWER, TOMATO, 0.15);
export const HILL2 = mix(SUNFLOWER, TOMATO, 0.2);
export const TOWN = mix(SUNFLOWER, TOMATO, 0.32);
export const TOWN2 = mix(SUNFLOWER, TOMATO, 0.4);
export const LIT = mix(SUNFLOWER, PAPER, 0.28);
/** The line of the row of houses: a brown, so that ink stays with the bus and its people. */
export const ROW_INK = mix(TOMATO, INK, 0.6);

export const APRICOT = mix(SUNFLOWER, TOMATO, 0.4);
export const BUTTER = mix(PAPER, SUNFLOWER, 0.5);
export const SALMON = mix(PINK, SUNFLOWER, 0.42);
export const BRICK = mix(TOMATO, SUNFLOWER, 0.2);
export const SHUTTER = mix(TURQUOISE, PAPER, 0.3);
export const MINT = mix(TURQUOISE, PAPER, 0.58);
export const DEEP = mix(TURQUOISE, INK, 0.38);
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.24);
export const SHADE = mix(TOMATO, INK, 0.62);
export const PLUM = mix(INK, PINK, 0.17);
export { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE };
