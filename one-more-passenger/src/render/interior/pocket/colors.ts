import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';

/** The pocket: ink-plum satin and turquoise thread, lit by matches. Only mixes of the six inks. */
export const SATIN = mix(INK, PINK, 0.16);
export const FOLD = mix(INK, TURQUOISE, 0.34);
export const SHEEN = mix(TURQUOISE, INK, 0.2);
/** What hangs in the air down here. */
export const DUSK = mix(mix(INK, TURQUOISE, 0.42), PINK, 0.12);
export const FAR_INK = mix(INK, TURQUOISE, 0.1);
export const POCKET_INK = mix(INK, TURQUOISE, 0.04);

export const SEA = mix(TURQUOISE, INK, 0.26);
export const DEEP = mix(TURQUOISE, INK, 0.5);
export const MINT = mix(TURQUOISE, PAPER, 0.52);
export const ICE = mix(PAPER, TURQUOISE, 0.24);
export const LILAC = mix(mix(INK, PINK, 0.62), PAPER, 0.16);
export const PLUM = mix(INK, PINK, 0.36);
export const BUTTER = mix(PAPER, SUNFLOWER, 0.5);
export const GOLD = mix(SUNFLOWER, TOMATO, 0.16);
export const BRASS = mix(SUNFLOWER, INK, 0.26);
export const CRUST = mix(mix(SUNFLOWER, TOMATO, 0.42), INK, 0.12);
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.3), PAPER, 0.3);
export const ROSE = mix(PINK, TOMATO, 0.34);
export const SHADE = mix(INK, TOMATO, 0.2);
export { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE };
