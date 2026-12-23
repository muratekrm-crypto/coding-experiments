// Letters cut into stone. The chisel leaves two walls that meet at the bottom: with the sun in the upper left, the wall
// on its side lies in shadow and the one across catches the light.
import { LIGHT } from '../ink/index.ts';
import { points, wound, type Stroke } from './strokes.ts';

/** One stroke as its two walls: layer 0 in shadow, layer 1 in the light. Letters as they are drawn, y up. */
export function chiselled(s: Stroke): Stroke[] {
  const n = points(s);
  const out: Stroke[] = [];
  /** How squarely a wall stands to the sun: positive when edge `a` is the one on its side. */
  const facing = (i: number) => {
    const x = s.b[i * 2] - s.a[i * 2];
    const y = s.b[i * 2 + 1] - s.a[i * 2 + 1];
    return -(x * LIGHT[0] - y * LIGHT[1]) / (Math.hypot(x, y) || 1);
  };
  for (let from = 0; from < n - 1; ) {
    const side = facing(from + 1) > 0;
    let to = from + 1;
    while (to < n - 1 && facing(to + 1) > 0 === side) to++;
    const dark: number[] = [];
    const ridge: number[] = [];
    const light: number[] = [];
    for (let i = from; i <= to; i++) {
      const [d, l] = side ? [s.a, s.b] : [s.b, s.a];
      // Where a stroke runs with the light neither wall is dark: the shadow thins out to a point and comes back across.
      const f = facing(i) * (side ? 1 : -1);
      const u = 0.52 * Math.min(1, Math.max(0, f) / 0.5);
      for (const k of [0, 1]) {
        const p = d[i * 2 + k];
        const q = l[i * 2 + k];
        dark.push(p);
        ridge.push(p + (q - p) * u);
        light.push(q);
      }
    }
    out.push(wound({ a: dark, b: ridge.slice(), layer: 0 }), wound({ a: ridge, b: light, layer: 1, quick: 0.3 }));
    from = to;
  }
  return out;
}
