import { garageAt } from '../noon/things.ts';
import { COAT } from '../noon/animals.ts';
import type { Setting } from '../types.ts';
import { APRICOT, BRICK, CREAM, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE, WINE } from './colors.ts';
import { DuskLife } from './life.ts';
import { paintSkyline } from './skyline.ts';
import { paintStreet } from './street.ts';

const FOOT = 938;
const MOON = mix(mix(PAPER, TURQUOISE, 0.35), INK, 0.12);

/**
 * Act IV: a tomato dusk that empties, window by window, to paper. One street for all ten districts and for the empty stop after them;
 * which is where, and how much of it is still lit, comes in `SceneState.city` (see `light.ts`).
 */
export const dusk: Setting = {
  id: 'dusk',
  sky: {
    field: TOMATO, ray: APRICOT, heat: mix(TOMATO, INK, 0.3), covers: false, rays: 26, center: [326, 600], sun: 196,
    hours: [
      { at: 0, field: mix(TOMATO, SUNFLOWER, 0.36), ray: mix(TOMATO, SUNFLOWER, 0.6), sunk: 0, glare: mix(SUNFLOWER, TOMATO, 0.2) },
      { at: 0.35, field: mix(TOMATO, PINK, 0.3), ray: mix(TOMATO, SUNFLOWER, 0.3), sunk: 130, glare: mix(SUNFLOWER, TOMATO, 0.35) },
      { at: 0.65, field: mix(PINK, TOMATO, 0.3), ray: mix(PINK, SUNFLOWER, 0.24), sunk: 340, glare: mix(PINK, TOMATO, 0.3) },
      { at: 0.88, field: mix(PINK, PAPER, 0.52), ray: mix(PINK, PAPER, 0.7), sunk: 620, glare: mix(PINK, PAPER, 0.4) },
      { at: 1, field: mix(PAPER, PINK, 0.2), ray: PAPER, sunk: 30, glare: mix(PINK, SUNFLOWER, 0.7) },
      // Night Shift: from midnight, when the paper sun is a moon, to six.
      { at: 2, field: mix(mix(INK, TURQUOISE, 0.3), PINK, 0.05), ray: mix(mix(INK, TURQUOISE, 0.44), PINK, 0.06), sunk: -130, glare: MOON },
      { at: 2.5, field: mix(mix(INK, TURQUOISE, 0.24), PINK, 0.12), ray: mix(mix(INK, TURQUOISE, 0.36), PINK, 0.14), sunk: -260, glare: MOON },
      { at: 2.78, field: mix(mix(INK, PINK, 0.26), TURQUOISE, 0.12), ray: mix(mix(INK, PINK, 0.36), TURQUOISE, 0.14), sunk: 40, glare: MOON },
      { at: 2.88, field: mix(PINK, INK, 0.5), ray: mix(PINK, INK, 0.4), sunk: 660, glare: MOON },
      { at: 2.89, field: mix(PINK, INK, 0.48), ray: mix(PINK, INK, 0.36), sunk: 660, glare: mix(SUNFLOWER, TOMATO, 0.4) },
      { at: 3, field: mix(PINK, TOMATO, 0.28), ray: mix(PINK, SUNFLOWER, 0.42), sunk: 130, glare: mix(SUNFLOWER, TOMATO, 0.3) },
    ],
  },
  ground: {
    walk: mix(PAPER, PINK, 0.42), road: mix(TOMATO, INK, 0.5), back: mix(WINE, BRICK, 0.5), mark: mix(CREAM, SUNFLOWER, 0.4),
    late: { walk: PAPER, road: mix(PAPER, INK, 0.24), back: mix(PAPER, PINK, 0.24), mark: PAPER },
    night: { walk: mix(mix(TURQUOISE, INK, 0.52), PINK, 0.16), road: mix(mix(INK, TURQUOISE, 0.26), PINK, 0.06), back: mix(INK, TURQUOISE, 0.18), mark: mix(mix(PAPER, TURQUOISE, 0.3), INK, 0.14) },
  },
  city: { paint: paintSkyline, width: 2048, scale: 1 },
  street: { paint: paintStreet, width: 2048, scale: 0.8 },
  life: { coat: COAT, rope: INK },
  leg: 9000,
  folk: 1,
  extra: (rng) => new DuskLife(rng),
  // Clouds and quarters are drawn by `DuskLife`: they lose their colours with the rest.
  far: { depth: 0.07, period: 3600, items: [] },
  town: { depth: 0.26, period: 2600, items: [] },
  rowDepth: 0.84,
  passing: { depth: 1.5, items: [{ pic: 'bushNear', x: -820, y: 1150 }, { pic: 'postNear', x: 120, y: 1160 }, { pic: 'bushNear', x: 700, y: 1170, flip: true }] },
  garage: garageAt(2690, FOOT),
  stops: [{ name: '', row: [], things: [], cat: { x: 540, y: FOOT - 2 }, pigeons: { x: 1716, y: 990, w: 330 } }],
};
