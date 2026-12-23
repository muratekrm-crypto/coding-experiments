import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';

/** Turquoise seaside, from far to near. Only mixes of the six inks. Coral and sunflower are for small things: the large red one is the bus. */
export const SKY = mix(TURQUOISE, PAPER, 0.3);
export const RAY = mix(TURQUOISE, PAPER, 0.47);
export const HILL = mix(TURQUOISE, PAPER, 0.14);
export const HILL2 = mix(TURQUOISE, INK, 0.04);
/** The bay, from the horizon to the quay. */
export const SEA = [mix(TURQUOISE, INK, 0.2), mix(TURQUOISE, INK, 0.12), mix(TURQUOISE, INK, 0.05), mix(TURQUOISE, PAPER, 0.04), mix(TURQUOISE, PAPER, 0.13), mix(TURQUOISE, PAPER, 0.24)] as const;
/** The line of the promenade: a deep sea colour, so that ink stays with the bus and its people. */
export const SHORE_INK = mix(TURQUOISE, INK, 0.72);
export const FAR_INK = mix(TURQUOISE, INK, 0.46);

export const CORAL = mix(TOMATO, PINK, 0.42);
export const SAND = mix(mix(PAPER, SUNFLOWER, 0.36), PINK, 0.1);
export const BUTTER = mix(PAPER, SUNFLOWER, 0.5);
export const STONE = mix(PAPER, TURQUOISE, 0.12);
export const MINT = mix(TURQUOISE, PAPER, 0.58);
export const DEEP = mix(TURQUOISE, INK, 0.38);
export const LEAF = mix(TURQUOISE, INK, 0.24);
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.24);
export const SHADE = mix(TURQUOISE, INK, 0.78);
export const PLUM = mix(INK, PINK, 0.17);
export { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE };
