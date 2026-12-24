import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';

/** A tomato dusk. Only mixes of the six inks. The street is one warm print from apricot to wine, so that bus and giant keep the clean colours; what shines is sunflower. */
export const WINE = mix(TOMATO, INK, 0.62);
export const BRICK = mix(TOMATO, INK, 0.3);
export const RUST = mix(mix(TOMATO, SUNFLOWER, 0.12), INK, 0.16);
export const ROSE = mix(mix(PINK, TOMATO, 0.48), INK, 0.12);
export const BLUSH = mix(PINK, TOMATO, 0.22);
export const APRICOT = mix(TOMATO, SUNFLOWER, 0.4);
export const SAND = mix(mix(PAPER, TOMATO, 0.3), SUNFLOWER, 0.18);
export const CREAM = mix(PAPER, TOMATO, 0.12);
export const SEAWEED = mix(TURQUOISE, INK, 0.42);
export const LAGOON = mix(TURQUOISE, INK, 0.16);
/** Behind a window where nobody is. */
export const DARK = mix(INK, TOMATO, 0.2);
/** And where somebody is. */
export const LIT = SUNFLOWER;
/** The line of the street: near ink, so that ink itself stays with the bus. */
export const LINE = mix(INK, TOMATO, 0.1);
/** The town in the middle, and the skyline. */
export const TOWN = mix(TOMATO, INK, 0.44);
export const TOWN_LINE = mix(TOMATO, INK, 0.62);
export const FAR = mix(mix(TOMATO, INK, 0.24), PINK, 0.1);
export const FAR_LINE = mix(TOMATO, INK, 0.42);
export { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE };
