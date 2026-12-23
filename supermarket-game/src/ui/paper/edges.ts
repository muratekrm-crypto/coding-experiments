/** Lines that no ruler drew: torn edges and strokes of a pen. The same name always gives the same line. */
import { createRng, range } from '../../shared/rng';

const YEAR = 1974;
const short = (value: number) => String(Math.round(value * 100) / 100);

export type Tear = 'cut' | 'torn';

/**
 * A clip-path whose upper and lower edges were cut by the teeth of a till (`cut`) or torn along holes by hand (`torn`).
 * `null` leaves an edge straight. Works at any size: along the edge in percent, across it in rem.
 */
export function tornOutline(name: string, { top, bottom, teeth = 36 }: { top: Tear | null; bottom: Tear | null; teeth?: number }): string {
  const rng = createRng(YEAR, name);
  const edge = (how: Tear | null, y: (depth: number) => string): string[] => {
    if (how === null) return [`0% ${y(0)}`, `100% ${y(0)}`];
    const points: string[] = [];
    if (how === 'cut') {
      for (let i = 0; i <= teeth * 2; i++) {
        const depth = i % 2 ? 0.02 : 0.3 + range(rng, -0.05, 0.05);
        points.push(`${short((i / teeth) * 50)}% ${y(depth)}`);
      }
      return points;
    }
    // By hand: each bridge between two holes leaves a little fringe.
    let drift = 0.12;
    for (let i = 0; i <= teeth; i++) {
      drift = Math.min(0.26, Math.max(0.06, drift + range(rng, -0.05, 0.05)));
      const at = (share: number) => short(Math.min(100, Math.max(0, ((i + share) / (teeth + 1)) * 100)));
      points.push(`${at(0.02)}% ${y(drift + 0.14)}`, `${at(0.3)}% ${y(drift + range(rng, 0.12, 0.18))}`);
      points.push(`${at(0.42)}% ${y(drift - range(rng, 0, 0.06))}`, `${at(0.72)}% ${y(drift - range(rng, 0, 0.05))}`, `${at(0.86)}% ${y(drift + 0.13)}`);
    }
    points[0] = points[0]?.replace(/^\S+/, '0%') ?? '';
    points.push(`100% ${y(drift + 0.1)}`);
    return points;
  };
  const upper = edge(top, (depth) => (depth === 0 ? '0%' : `${short(depth)}rem`));
  const lower = edge(bottom, (depth) => (depth === 0 ? '100%' : `calc(100% - ${short(depth)}rem)`));
  return `polygon(${[...upper, ...lower.toReversed()].join(',')})`;
}

/**
 * The outline of one stroke of a broad pen as an SVG path, from (0, middle) to (`length`, middle): it begins wet,
 * wavers a little and gets thinner before the pen is lifted.
 */
export function penStroke(name: string, length: number, thickness: number, middle = 0): string {
  const rng = createRng(YEAR, name);
  const steps = Math.max(4, Math.round(length / 14));
  type Point = [number, number];
  const upper: Point[] = [];
  const lower: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * length;
    const body = 0.46 - 0.08 * t + range(rng, -0.035, 0.035);
    const sway = range(rng, -0.05, 0.05);
    upper.push([x, middle + (sway - body) * thickness]);
    lower.push([x, middle + (sway + body) * thickness]);
  }
  const smooth = (points: Point[]) =>
    points
      .slice(1)
      .map(([x, y], i) => {
        const [px, py]: Point = points[i] ?? [x, y];
        const half = (x - px) / 2;
        return `C${short(px + half)} ${short(py)} ${short(x - half)} ${short(y)} ${short(x)} ${short(y)}`;
      })
      .join('');
  const first: Point = upper[0] ?? [0, 0];
  const back = lower.toReversed();
  const [end] = back;
  const tip = thickness * 0.45;
  return [
    `M${short(first[0])} ${short(first[1])}`,
    smooth(upper),
    `Q${short(length + tip)} ${short(middle - thickness * 0.1)} ${short(end?.[0] ?? length)} ${short(end?.[1] ?? middle)}`,
    smooth(back),
    `Q${short(-tip * 0.8)} ${short(middle + thickness * 0.05)} ${short(first[0])} ${short(first[1])}Z`,
  ].join('');
}
