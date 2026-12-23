import type { Pigment } from '../paints.ts';
import { stuff, type Stuff } from '../people/look.ts';
import { curve, mix, placed, press, type Hand, type Pt } from './hand.ts';

export interface Feathers {
  feathers?: number;
  /** the wing on the far side: darker, without detail */
  far?: boolean;
  patch?: Pigment;
  /** pointed like a swallow's, or fingered like a crow's */
  tip?: 'round' | 'sharp' | 'fingers';
  /** Bent at the wrist: 0 straight. Positive: the tip hangs. */
  bent?: number;
}

/** An open wing from its root, `angle` up (negative) or down, `long` to the tip. Light falls through its feathers. */
export function wing(h: Hand, x: number, y: number, angle: number, long: number, wide: number, paint: Stuff, { feathers = 7, far = false, patch, tip = 'round', bent = 0.2 }: Feathers = {}): void {
  // Drawn as if stretched backwards and up, root at zero, leading edge above.
  const put = (points: readonly Pt[]) => placed(points.map(([a, b]): Pt => [-a, b]), x, y, -angle);
  const lead = (t: number): Pt => [t * long, -wide * 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + bent * long * Math.pow(t, 2.4)];
  const ends: Pt[] = [];
  const gaps: Pt[] = [];
  for (let i = 0; i < feathers; i++) {
    const t = 1 - i / feathers;
    const [a, b] = lead(t);
    // Long at the tip, where they point outward; shorter towards the body, where they point back.
    const out = t > 0.55 ? mix(0.1, 0.34, (t - 0.55) / 0.45) : 0;
    const size = wide * (tip === 'sharp' ? mix(0.98, 0.16, t * t) : mix(0.92, 0.78, t));
    ends.push([a * 0.97 + size * out, b + size * (1 - out * 0.8)]);
    const cut = tip === 'fingers' && t > 0.5 ? 0.45 : 0.82;
    const [c, d] = lead(1 - (i + 0.62) / feathers);
    gaps.push([c + size * out * cut, d + size * cut]);
  }
  const edge: Pt[] = [];
  for (let i = 0; i < feathers; i++) edge.push(ends[i], gaps[i]);
  const front = Array.from({ length: 9 }, (_, i) => lead(i / 8));
  const shape = put([...front, ...curve(edge, false, 3), [0, wide * 0.5]]);
  h.mass([shape], far ? { ...paint, ground: paint.ground.map((v) => v * 0.86) as unknown as Stuff['ground'] } : paint, { w: 0.85, shade: far ? 0 : 1.2 });
  if (far) return;
  if (patch) {
    const bar = put([...[0.24, 0.5].map((t): Pt => [lead(t)[0], lead(t)[1] + wide * 0.62]), ...[0.5, 0.24].map((t): Pt => [lead(t)[0], lead(t)[1] + wide * 0.86])]);
    h.fill([bar], stuff(patch, 0.95));
    h.stroke(bar, { closed: true, curved: false, w: 0.4 });
  }
  // Coverts: one line along the arm; then the quills
  h.stroke(put([0.06, 0.25, 0.45, 0.66, 0.84].map((t): Pt => [lead(t)[0], lead(t)[1] + wide * mix(0.42, 0.24, t)])), { w: 0.55, press: press.swell });
  for (let i = 0; i < feathers - 1; i++) {
    const [gx, gy] = gaps[i];
    const t = 1 - (i + 0.62) / feathers;
    const [lx, ly] = lead(t * 0.94);
    const [a, b] = put([[gx, gy], [mix(gx, lx, 0.62), mix(gy, ly, 0.62)]]);
    h.touch(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0], b[1], { w: 0.5, press: press.taper });
  }
}
