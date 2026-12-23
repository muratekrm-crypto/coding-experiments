/** The paper of the year in which the shop was opened: herring boats between rows of waves, in two inks. Drawn, so that one can read it from across the room. */
import type { Span } from '../../shared/grid';
import type { Surface } from '../writing/onsurface';
import type { MeshBuilder, Paint, Shade } from './mesh';
import { on } from './plates';
import { cross } from './mesh';

const GROUND: Paint = { material: 'wallpaper_old', ink: 'oat', second: 'butter', mix: 0.25 };
const CORE: Paint = { material: 'paper', ink: 'milk' };
const HULL: Paint = { material: 'wallpaper_old', ink: 'coral', second: 'clay', mix: 0.35 };
const SAIL: Paint = { material: 'wallpaper_old', ink: 'sea', second: 'oat', mix: 0.3 };

type Shape = readonly (readonly [number, number])[];
/** A boat, a hand wide, counter-clockwise, its waterline at 0. */
const HULLS: Shape = [[-0.052, 0.022], [-0.038, 0], [0.034, 0], [0.056, 0.026], [0.03, 0.019], [-0.02, 0.018]];
const SAILS: readonly Shape[] = [
  [[-0.004, 0.026], [-0.004, 0.104], [-0.043, 0.03]],
  [[0.004, 0.026], [0.043, 0.032], [0.004, 0.09]],
];
/** Width of the pattern and height of a row; every other row is moved by half. */
const REPEAT = { x: 0.19, y: 0.178 } as const;

/**
 * A strip of it on a wall: `at` of the surface is its lower left corner. Its right edge has been torn off by hand, and
 * there the white core of the paper shows.
 */
export function buildWallpaper(mesh: MeshBuilder, surface: Surface, [wide, high]: readonly [number, number], shade: Shade): void {
  const front = cross(surface.along, surface.up);
  const point = (x: number, y: number, lift: number, paint: Paint) => {
    const where = on(surface, x, y, lift);
    return mesh.vertex(where, front, shade(...where), [x, y], paint);
  };
  // Where it was torn: long pulls upwards, and a corner that came away.
  const steps = 26;
  const torn = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const y = (high * i) / steps;
    const pull = 0.035 * Math.sin(y * 5.1 + 0.6) + 0.016 * Math.sin(y * 17 + 1) + 0.007 * (((i * 7) % 5) / 2 - 1);
    const corner = Math.max(0, y - (high - 0.24)) ** 1.35 * 1.15;
    return [wide - 0.075 + pull - corner, y];
  });
  const edgeAt = (y: number): number => {
    const at = Math.min(steps - 1, Math.max(0, Math.floor((y / high) * steps)));
    const [a, b] = [torn[at], torn[at + 1]] as [[number, number], [number, number]];
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  };
  const band = (left: (i: number) => number, right: (i: number) => number, lift: number, paint: Paint) => {
    const rows = torn.map(([, y], i) => [point(left(i), y, lift, paint), point(right(i), y, lift, paint)] as const);
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1], rows[i]] as [readonly [number, number], readonly [number, number]];
      mesh.quad(a[0], a[1], b[1], b[0]);
    }
  };
  const x = (i: number) => (torn[i] as [number, number])[0];
  band(() => 0, x, 0.0012, GROUND);
  band(x, (i) => x(i) + 0.006 + 0.007 * (((i * 5) % 7) / 6), 0.0008, CORE);

  const fits = (px: number, py: number, half: Span) => px + half[0] > 0.004 && py > 0.004 && py + 0.11 < high && px + half[1] < edgeAt(py) - 0.004 && px + half[1] < edgeAt(py + 0.1) - 0.004;
  const fill = (shape: Shape, px: number, py: number, paint: Paint) => {
    const corners = shape.map(([a, b]) => point(px + a, py + b, 0.0018, paint));
    // From the corner where a hull turns up: a fan would cross its hollow deck.
    if (shape.length > 4) {
      for (const [a, b, c] of [[0, 1, 5], [1, 2, 5], [5, 2, 4], [4, 2, 3]] as const) mesh.triangle(corners[a] as number, corners[b] as number, corners[c] as number);
    } else mesh.triangle(corners[0] as number, corners[1] as number, corners[2] as number);
  };
  for (let row = 0; row * REPEAT.y < high; row++) {
    const py = 0.03 + row * REPEAT.y;
    for (let k = 0; k * REPEAT.x < wide + REPEAT.x; k++) {
      const px = 0.06 + (k - (row % 2) * 0.5) * REPEAT.x;
      if (fits(px, py, [-0.052, 0.056])) {
        fill(HULLS, px, py, HULL);
        for (const sail of SAILS) fill(sail, px, py, SAIL);
      }
      // Three waves between two boats.
      const between = px + REPEAT.x / 2;
      for (const by of [-0.026, 0, 0.026]) {
        const middle = between + by;
        if (!fits(middle, py - 0.002, [-0.013, 0.013])) continue;
        const wave = [-0.013, -0.0065, 0, 0.0065, 0.013].map((a, i) => [middle + a, py + 0.008 - 0.007 * Math.sin((i / 4) * Math.PI)] as const);
        const line = wave.map(([a, b]) => [point(a, b, 0.0018, SAIL), point(a, b + 0.0042, 0.0018, SAIL)] as const);
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1], line[i]] as [readonly [number, number], readonly [number, number]];
          mesh.quad(a[0], b[0], b[1], a[1]);
        }
      }
    }
  }
}
