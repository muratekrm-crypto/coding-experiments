/**
 * The look of the game: a puppet film. Everything on screen was made by hand on a table, a sixth of
 * its size, by people whose fingers, brushes and wool were not, and filmed with a real camera.
 * docs/style.md says how to build for it.
 */
import type { Look } from '../render/look.ts';
import { CRAFTS } from './crafts.ts';
import { SHADE } from './shade.ts';
import { SURFACE } from './surface.ts';

export const PUPPET_FILM: Look = {
  name: 'puppet film',
  pictures: 'assets/tex/craft/',
  crafts: CRAFTS,
  surface: SURFACE,
  shade: SHADE,
  lens: { bloom: 0.6, bloomFrom: 1.1, bloomWidth: 0.7, vignette: 0.32, grain: 0.25, fringe: 0, blur: 0.012 },
  tone: { contrast: 1.12, middle: 0.2, straight: 0.36, toe: 1.12, keepHue: 0.65, bleachFrom: 3.2 },
  // Used to a bonnet at noon, the hour in which everything can be told apart.
  eye: { level: 0.43, white: [1.1, 0.99, 0.86], iris: 0.34, balance: 0.45, most: [0.5, 0.25] },
};
