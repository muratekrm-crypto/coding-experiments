/**
 * Look A, puppet film: everything on screen was made by hand on a table, a sixth of its size, by
 * people whose fingers, brushes and wool were not, and filmed with a real camera.
 */
import type { Look } from '../../render/look.ts';
import { CRAFTS } from './crafts.ts';
import { FINISH } from './finish.ts';
import { SURFACE } from './surface.ts';
import { shade } from './shade.ts';
import type { Opening } from './shade.ts';

/** `opening` is where the sun comes into the place. */
export function puppetFilm(opening: Opening): Look {
  return {
    name: 'puppet film',
    pictures: 'assets/looks/a/craft/',
    crafts: CRAFTS,
    surface: SURFACE,
    shade: shade(opening),
    finish: FINISH,
    lens: { bloom: 0.75, bloomFrom: 0.95, bloomWidth: 0.75, vignette: 0.42, grain: 0.35, fringe: 0, blur: 0.021 },
    tone: { contrast: 1.18, middle: 0.2, straight: 0.3, toe: 1.3, keepHue: 0.6, bleachFrom: 3 },
    // Cold in the shadows: the gold in the door is only gold because something isn't.
    grade: (grade) => ({ ...grade, shadows: [-0.003, 0.002, 0.012], lights: [1.02, 1, 0.96], saturation: grade.saturation * 1.1 }),
  };
}
