// The rules of the game. Everything that decides anything is asked here.

export * from './types.ts';
export { grid, type Grid } from './grid.ts';
export { derive, lineTo, parts } from './world.ts';
export { step, reach, path, approach } from './feet.ts';
export { slots } from './slips.ts';
export { act, begin, done, fish, key, legal, why } from './acts.ts';
export { parse, print, read, write } from './text.ts';
