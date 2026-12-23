/**
 * What is left of the paper of the year in which the shop was opened: herring boats between rows of waves, in two inks.
 * It is torn, one corner has come off the wall, and whoever painted the room later was not careful where it began.
 */
import type { Surface } from '../writing/onsurface';
import { cross, type MeshBuilder, type Paint, type Shade, type Vec3 } from './mesh';
import { on } from './plates';

/** The second ink is what light makes of the first: more of it towards the window. */
const GROUND: Paint = { material: 'wallpaper_old', ink: 'oat', second: 'butter', isWorn: true };
const HULL: Paint = { material: 'wallpaper_old', ink: 'coral', second: 'oat', isWorn: true };
const SAIL: Paint = { material: 'wallpaper_old', ink: 'sea', second: 'oat', isWorn: true };
const CORE: Paint = { material: 'paper', ink: 'milk' };

type Spot = readonly [x: number, y: number];
/** A boat, a hand wide, its waterline at 0; every part counter-clockwise and without hollows. */
const HULLS: readonly (readonly Spot[])[] = [
  [[-0.052, 0.022], [-0.038, 0], [-0.02, 0.018]], [[-0.038, 0], [0.034, 0], [0.03, 0.019], [-0.02, 0.018]], [[0.034, 0], [0.056, 0.026], [0.03, 0.019]],
];
const SAILS: readonly (readonly Spot[])[] = [
  [[-0.004, 0.026], [-0.004, 0.104], [-0.043, 0.03]],
  [[0.004, 0.026], [0.043, 0.032], [0.004, 0.09]],
];
/** Width of the pattern and height of a row; every other row is moved by half. */
const REPEAT = { x: 0.19, y: 0.178 } as const;

/** Where the right edge runs, by height: down to the boards it is whole, above it was pulled off in one go. Shares of the width. */
const TEAR: readonly Spot[] = [[0.945, 0], [0.975, 0.22], [0.92, 0.46], [0.955, 0.66], [0.67, 0.97], [0.56, 1.02], [0.4, 1.13], [0.315, 1.27], [0.37, 1.42], [0.29, 1.54], [0.34, 1.66]];
/** The stretch of it that curls: numbers of its two ends. */
const FOLD = [3, 4] as const;
/** Radius of the curl, and how much paper is in it. Nothing of it may stand out of the wall further than a frame does. */
const CURL = { radius: 0.0114, long: 0.066, turns: 12, steps: 16 } as const;
/** Smaller remains of a shape look like a mistake: square metres. */
const CRUMB = 0.00015;
/** A scrap that stayed where the rest was pulled off, around a place in the wall. */
const SCRAP = { x: 0.8, y: 1.16 } as const;
const RAGGED: readonly Spot[] = [[-0.075, -0.058], [-0.03, -0.05], [0.004, -0.083], [0.052, -0.05], [0.041, -0.012], [0.058, 0.03], [0.034, 0.062], [0.03, 0.108], [-0.004, 0.074], [-0.031, 0.083], [-0.05, 0.03], [-0.082, 0.004]];

/** The end of a stroke of the brush: shares of its breadth, and metres that are missing there. */
const END: readonly Spot[] = [[0, 0.017], [0.1, 0.007], [0.3, 0.001], [0.55, 0], [0.8, 0.003], [0.93, 0.01], [1, 0.02]];

/** Heights above the wall: paper, print, and the paint that came later. */
const PAPER = 0.0012;
const PRINT = 0.0018;
const PAINT = 0.0025;

/** The same uneven number every time, -1 to 1. */
const uneven = (i: number) => 2 * ((((i * 0.6180339887) % 1) + 1) % 1) - 1;

/** The part of a shape on the left of a line that goes up from `a` to `b`. */
function leftOf(shape: readonly Spot[], a: Spot, b: Spot): Spot[] {
  const side = ([x, y]: Spot) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  return shape.flatMap((to, i) => {
    const from = shape.at(i - 1) as Spot;
    const [s, t] = [side(from), side(to)];
    const cut: Spot = [from[0] + ((to[0] - from[0]) * s) / (s - t), from[1] + ((to[1] - from[1]) * s) / (s - t)];
    return [...(s > 0 !== t > 0 ? [cut] : []), ...(t > 0 ? [to] : [])];
  });
}

const areaOf = (shape: readonly Spot[]) => shape.reduce((sum, [x, y], i) => {
  const [a, b] = shape.at(i - 1) as Spot;
  return sum + (a * y - x * b) / 2;
}, 0);

/** `at` of the surface is the lower left corner of the place, whose left end is the one towards the window; `wall` is the paint around it. */
export function buildWallpaper(mesh: MeshBuilder, surface: Surface, [wide, high]: readonly [number, number], wall: Paint, shade: Shade): void {
  const front = cross(surface.along, surface.up);
  const corner = (share: Spot): Spot => [share[0] * wide, share[1]];
  const [foldFrom, foldTo] = [corner(TEAR[FOLD[0]] as Spot), corner(TEAR[FOLD[1]] as Spot)];
  const foldLong = Math.hypot(foldTo[0] - foldFrom[0], foldTo[1] - foldFrom[1]);
  /** Along the fold, and away from the paper. */
  const along: Spot = [(foldTo[0] - foldFrom[0]) / foldLong, (foldTo[1] - foldFrom[1]) / foldLong];
  const away: Spot = [along[1], -along[0]];
  const curled = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.45;
  /** The curl takes light from the paper below it. */
  const underCurl = (x: number, y: number) => {
    const t = ((x - foldFrom[0]) * along[0] + (y - foldFrom[1]) * along[1]) / foldLong;
    const below = -((x - foldFrom[0]) * away[0] + (y - foldFrom[1]) * away[1]);
    return 1 - 0.55 * curled(t) * Math.max(0, 1 - Math.abs(below) / 0.055);
  };
  const faded = (x: number) => 1 - x / wide;
  const point = (x: number, y: number, lift: number, paint: Paint, mix = 0) => {
    const where = on(surface, x, y, lift);
    return mesh.vertex(where, front, shade(...where) * (paint === wall ? 1 : underCurl(x, y)), [x, y], paint, mix);
  };
  const ground = (x: number, y: number) => point(x, y, PAPER, GROUND, 0.42 - 0.26 * faded(x));
  const fan = (points: readonly number[]) => {
    for (let k = 2; k < points.length; k++) mesh.triangle(points[0] as number, points[k - 1] as number, points[k] as number);
  };
  const strip = (rows: readonly (readonly number[])[]) => {
    for (let i = 1; i < rows.length; i++) {
      const [low, up] = [rows[i - 1], rows[i]] as [number[], number[]];
      for (let k = 1; k < low.length; k++) mesh.quad(low[k - 1] as number, low[k] as number, up[k] as number, up[k - 1] as number);
    }
  };

  // The edges, row by row. Between the corners of the tear it is ragged, except where it curls.
  const isFold = (y: number) => y > foldFrom[1] - 1e-6 && y < foldTo[1] + 1e-6;
  const edgeAt = (y: number): number => {
    const next = Math.min(TEAR.length - 1, Math.max(1, TEAR.findIndex(([, up]) => up >= y)));
    const [a, b] = [corner(TEAR[next - 1] as Spot), corner(TEAR[next] as Spot)];
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  };
  const heights = [...Array.from({ length: 41 }, (_, i) => (high * i) / 40).filter((y) => Math.abs(y - foldFrom[1]) > 0.014 && Math.abs(y - foldTo[1]) > 0.014), foldFrom[1], foldTo[1]].toSorted((a, b) => a - b);
  const torn = heights.map((y, i): Spot => [edgeAt(y) + (isFold(y) ? 0 : 0.012 * uneven(i * 3) + 0.006 * uneven(i * 7 + 2)), y]);
  const painted = (y: number, i: number) => 0.02 + 0.006 * Math.sin(y * 9 + i);
  strip(torn.map(([x, y], i) => [painted(y, i), Math.max(painted(y, i) + 0.02, x - 0.055), x].map((to) => ground(to, y))));
  // Its white core shows where it was torn.
  strip(torn.map(([x, y], i) => [x, x + (isFold(y) ? 0.0005 : 0.007 + 0.005 * uneven(i * 5 + 1))].map((to) => point(to, y, PAPER - 0.0004, CORE))));

  /** Prints a shape, cut off where the paper ends. */
  const print = (shape: readonly Spot[], px: number, py: number, paint: Paint) => {
    const moved = shape.map(([x, y]): Spot => [px + x, py + y]);
    const [low, up] = [py - 0.004, py + 0.108];
    const least = Math.min(0, ...torn.filter(([, y]) => y > low && y < up).map(([x, y]) => x - (edgeAt(low) + ((edgeAt(up) - edgeAt(low)) * (y - low)) / (up - low)))) - 0.002;
    const left = leftOf(moved, [edgeAt(low) + least, low], [edgeAt(up) + least, up]).filter(([, y]) => y < high);
    if (areaOf(left) > CRUMB) fan(left.map(([x, y]) => point(x, y, PRINT, paint, 0.16 + 0.5 * faded(x))));
  };
  const fits = (px: number, py: number, half: number) => px - half > 0.02 && py + 0.02 < high && px + half < Math.min(edgeAt(py), edgeAt(py + 0.015)) - 0.02;
  const boat = (px: number, py: number) => {
    for (const part of HULLS) print(part, px, py, HULL);
    for (const part of SAILS) print(part, px, py, SAIL);
  };
  for (let row = 0; row * REPEAT.y < high - 0.1; row++) {
    const py = 0.03 + row * REPEAT.y;
    for (let k = 0; k * REPEAT.x < wide + REPEAT.x; k++) {
      const px = 0.06 + (k - (row % 2) * 0.5) * REPEAT.x;
      if (px > 0.05 && py + 0.11 < high) boat(px, py);
      // Three waves between two boats.
      for (const by of [-0.026, 0, 0.026]) {
        const middle = px + REPEAT.x / 2 + by;
        if (!fits(middle, py, 0.013)) continue;
        const wave = [-0.013, -0.0065, 0, 0.0065, 0.013].map((x, i): Spot => [middle + x, py + 0.008 - 0.007 * Math.sin((i / 4) * Math.PI)]);
        const mix = 0.2 + 0.5 * faded(middle);
        const [under, over] = [0, 0.0042].map((up) => wave.map(([x, y]) => point(x, y + up, PRINT, SAIL, mix))) as [number[], number[]];
        strip([under, over]);
      }
    }
  }

  // The curl, from both sides: the print on the wall's side, the bare back towards the room.
  const lines = Array.from({ length: CURL.steps + 1 }, (_, i) => {
    const t = i / CURL.steps;
    const foot: Spot = [foldFrom[0] + along[0] * foldLong * t, foldFrom[1] + along[1] * foldLong * t];
    // Torn unevenly, so no two places have the same length.
    const long = (CURL.long * curled(t) * (0.86 + 0.14 * uneven(i * 3))) / CURL.radius;
    return Array.from({ length: CURL.turns + 1 }, (__, k) => {
      const turn = (long * k) / CURL.turns;
      const [out, up] = [CURL.radius * Math.sin(turn), PAPER + CURL.radius * (1 - Math.cos(turn))];
      const where = on(surface, foot[0] + away[0] * out, foot[1] + away[1] * out, up);
      const lean = on({ ...surface, at: [0, 0, 0] }, -away[0] * Math.sin(turn), -away[1] * Math.sin(turn), Math.cos(turn));
      const deep = shade(...where) * (turn > Math.PI ? 1 - 0.3 * Math.min(1, turn - Math.PI) : 1);
      return {
        print: mesh.vertex(where, lean, deep, foot, GROUND, 0.3),
        back: mesh.vertex(where, lean.map((part) => -part) as unknown as Vec3, deep * (turn < 1.2 ? 0.5 : 0.62 + 0.38 * Math.sin(Math.min(Math.PI, (turn - 0.9) * 0.9))), foot, CORE),
      };
    });
  });
  for (let i = 1; i < lines.length; i++) {
    const [a, b] = [lines[i - 1], lines[i]] as [typeof lines[0], typeof lines[0]];
    for (let k = 1; k < a.length; k++) {
      const [p, q, r, s] = [a[k - 1], a[k], b[k], b[k - 1]] as [typeof a[0], typeof a[0], typeof a[0], typeof a[0]];
      mesh.quad(p.print, q.print, r.print, s.print);
      mesh.quad(p.back, s.back, r.back, q.back);
    }
  }
  // And its shade on the wall that it has laid bare.
  strip([0, 0.5, 1].map((far) => Array.from({ length: CURL.steps + 1 }, (_, i) => {
    const t = 1 - i / CURL.steps;
    const out = 0.05 * far;
    const [x, y] = [foldFrom[0] + along[0] * foldLong * t + away[0] * out, foldFrom[1] + along[1] * foldLong * t + away[1] * out];
    const where = on(surface, x, y, 0.0006);
    return mesh.vertex(where, front, shade(...where) * (1 - 0.62 * curled(t) * (1 - far) ** 1.4), [x, y], wall);
  })));

  // The scrap, with as much of a boat as was on it.
  const middle: Spot = [SCRAP.x * wide, SCRAP.y];
  const around = (rim: readonly Spot[], put: (x: number, y: number) => number) => {
    const [heart, ...ring] = [[0, 0] as Spot, ...rim].map(([x, y]) => put(middle[0] + x, middle[1] + y)) as [number, ...number[]];
    ring.forEach((one, i) => mesh.triangle(heart, ring.at(i - 1) as number, one));
  };
  around(RAGGED.map(([x, y], i): Spot => [x * (1.1 + 0.05 * uneven(i)), y * (1.08 + 0.06 * uneven(i * 3))]), (x, y) => point(x, y, PAPER - 0.0004, CORE));
  around(RAGGED, ground);
  for (const [parts, paint] of [[HULLS, HULL], [SAILS, SAIL]] as const) {
    for (const part of parts) {
      const left = leftOf(part.map(([x, y]): Spot => [x + 0.012, y - 0.042]), [0.041, -0.1], [0.041, 0.1]);
      fan(left.map(([x, y]) => point(middle[0] + x, middle[1] + y, PRINT, paint, 0.2 + 0.5 * faded(middle[0]))));
    }
  }

  // The newer coat: strokes that began on the wall and ran out on the paper, each with a round end and a few dry hairs.
  const stroke = (from: Spot, across: Spot, broad: number, long: number, number: number) => {
    // Its way is `across` turned to the right.
    const way: Spot = [across[1], -across[0]];
    const place = (side: number, far: number) => point(from[0] + across[0] * side + way[0] * far, from[1] + across[1] * side + way[1] * far, PAINT, wall, wall.mix);
    const lean = 0.008 * uneven(number * 3);
    const end = END.map(([side, short], i) => place(side * broad, Math.max(0.008, long - short + lean * (side - 0.5) + 0.0025 * uneven(number * 5 + i))));
    fan([place(0, 0), ...end, place(broad, 0)]);
    for (let i = 0; i < 2; i++) {
      const [side, far] = [broad * (0.28 + 0.4 * i + 0.1 * uneven(number + i * 7)), long + 0.004];
      const more = 0.012 + 0.011 * uneven(number * 7 + i * 4);
      fan([place(side - 0.0014, far - 0.006), place(side, far + more), place(side + 0.0016, far - 0.006)]);
    }
  };
  let y = -0.01;
  for (let i = 0; y < high; i++) {
    const broad = 0.05 + 0.018 * uneven(i * 3 + 1);
    stroke([0.004, y], [0, 1], Math.min(broad, high - y), 0.05 + 0.028 * uneven(i * 7 + 4) + 0.034 * Math.sin(i * 0.9 + 1), i);
    y += broad;
  }
  // Under the rail the brush was held upright.
  const top = edgeAt(high) + 0.03;
  let x = 0.03;
  for (let i = 0; x < top; i++) {
    const broad = 0.042 + 0.012 * uneven(i * 5);
    stroke([x, high], [1, 0], broad, 0.045 + 0.03 * uneven(i * 3 + 2), 40 + i);
    x += broad;
  }
}
