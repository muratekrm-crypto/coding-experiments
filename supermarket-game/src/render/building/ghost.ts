/** The place where a picture hung for years: a little paler than the wall, in a haze of dust that settled around its frame. */
import type { Surface } from '../writing/onsurface';
import { cross, type MeshBuilder, type Paint, type Shade } from './mesh';
import { on } from './plates';

/** So far around a frame the wall is dusty. */
const HAZE = 0.12;
/** Lines of the mesh from the edge outwards and inwards: close together where the tone turns. */
const LINES = [HAZE, 0.062, 0.03, 0.011, -0.005, -0.02] as const;
/** How much of its second ink the paint holds: where light never came, and in the dust. */
const PALE = 0.11;
const DUSTY = 0.09;
/** The light a dusty wall sends back. */
const DIM = 0.3;
/** Paint on paint. */
const LIFT = 0.0006;

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** `at` of the surface is the middle of the place; `nail` how far above it what the picture hung on still is. */
export function buildGhost(mesh: MeshBuilder, surface: Surface, [wide, high]: readonly [number, number], nail: number | null, wall: Paint, shade: Shade): void {
  const front = cross(surface.along, surface.up);
  const [a, b] = [wide / 2, high / 2];
  const usual = wall.mix ?? 0;
  /** The second ink's share and the dimness of a point, both as they are on the wall far from it. */
  const toneAt = (x: number, y: number): [mix: number, dim: number] => {
    const [dx, dy] = [Math.abs(x) - a, Math.abs(y) - b];
    const beside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
    const pale = smooth((0.006 - beside) / 0.024);
    // Most of it lies on top of a frame and falls down beside it.
    const settled = 0.75 + 0.25 * Math.sin(x * 21 + y * 9 + 1) + 0.2 * smooth((y - b + 0.03) / 0.06);
    const dust = (1 - pale) * Math.max(0, 1 - Math.max(0, beside - 0.008) / (HAZE - 0.008)) ** 1.7 * settled;
    return [usual + (PALE - usual) * pale + DUSTY * dust, DIM * dust];
  };
  const point = (x: number, y: number, lift: number, more = 0) => {
    const where = on(surface, x, y, lift);
    const [mix, dim] = toneAt(x, y);
    return mesh.vertex(where, front, shade(...where) * (1 - dim) * (1 - more), [x, y], wall, Math.max(0.004, mix + more * 0.3));
  };
  const lines = (half: number) => [...LINES.map((out) => -half - out), 0, ...LINES.toReversed().map((out) => half + out)];
  const rows = lines(b).map((y) => lines(a).map((x) => point(x, y, LIFT)));
  for (let j = 1; j < rows.length; j++) {
    const [low, up] = [rows[j - 1], rows[j]] as [number[], number[]];
    for (let i = 1; i < low.length; i++) mesh.quad(low[i - 1] as number, low[i] as number, up[i] as number, up[i - 1] as number);
  }

  // A thin line where the lower edge of the frame touched the wall and held the dust.
  const steps = 8;
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const x = -a + 0.008 + ((wide - 0.016) * i) / steps;
    const much = i === 0 || i === steps ? 0 : 0.2 + 0.07 * Math.sin(i * 2.3);
    return [[-0.003, 0], [0.0012, much], [0.0075, 0]].map(([y, more]) => point(x, (y as number) - b, LIFT + 0.0004, more));
  });
  for (let i = 1; i < line.length; i++) {
    const [left, right] = [line[i - 1], line[i]] as [number[], number[]];
    for (let k = 1; k < 3; k++) mesh.quad(left[k - 1] as number, right[k - 1] as number, right[k] as number, left[k] as number);
  }
  if (nail === null) return;
  // The shadow of the nail falls down and a little aside.
  const [x, y] = [0.004, nail - 0.009];
  const turn = (k: number, wideness: number, more: number) => point(x + wideness * Math.cos((k / 10) * 2 * Math.PI), y + wideness * 1.5 * Math.sin((k / 10) * 2 * Math.PI), LIFT + 0.0004, more);
  const middle = point(x, y + 0.003, LIFT + 0.0004, 0.5);
  const [near, far] = [[0.0065, 0.34], [0.019, 0]].map(([wideness, more]) => Array.from({ length: 10 }, (_, k) => turn(k, wideness as number, more as number))) as [number[], number[]];
  for (let k = 0; k < 10; k++) {
    const next = (k + 1) % 10;
    mesh.triangle(middle, near[k] as number, near[next] as number);
    mesh.quad(near[k] as number, far[k] as number, far[next] as number, near[next] as number);
  }
}
