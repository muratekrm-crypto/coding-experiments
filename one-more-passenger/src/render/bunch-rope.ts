import type { InkBatch } from './ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from './palette.ts';

const HEMP = mix(mix(PAPER, SUNFLOWER, 0.35), INK, 0.1);

export interface RopeDraw {
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** How far it hangs through in the middle. */
  sag: number;
  /** It sings: how far it swings sideways, and the clock for that. */
  hum: number;
  time: number;
  /** Half its thickness. */
  w: number;
  /** So far it has been filled with colour, from the far end on: 0..1. */
  full: number;
  /** 0..1: now! */
  glow: number;
}

/** A rope from one cord to the other, with the twist of a rope. It fills with yellow as the bus at its far end does. */
export function tieRope(b: InkBatch, { from, to, sag, hum, time, w, full, glow }: RopeDraw): void {
  const N = 30;
  const line: number[] = [];
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const l = Math.hypot(dx, dy) || 1;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const belly = 4 * u * (1 - u);
    const swing = hum * Math.sin(u * Math.PI * 2) * Math.sin(time * 46) + 0.12 * sag * belly * Math.sin(time * 1.7);
    line.push(from.x + dx * u - (dy / l) * swing, from.y + dy * u + (dx / l) * swing + sag * belly);
  }
  b.ribbon(line, w + 4.5, INK);
  b.ribbon(line, w, HEMP);
  const at = Math.round((1 - full) * N) * 2;
  if (full > 0.02 && line.length - at >= 4) b.ribbon(line.slice(at), w, mix(SUNFLOWER, PAPER, 0.55 * glow));
  // The twist.
  const long = Math.hypot(l, sag * 1.4);
  const n = Math.floor(long / (w * 3.4));
  for (let i = 1; i < n; i++) {
    const t = (i / n) * N;
    const j = Math.min(N - 1, Math.floor(t)) * 2;
    const f = t - j / 2;
    const x = line[j]! * (1 - f) + line[j + 2]! * f;
    const y = line[j + 1]! * (1 - f) + line[j + 3]! * f;
    const a = Math.atan2(line[j + 3]! - line[j + 1]!, line[j + 2]! - line[j]!) + 0.95;
    b.ribbon([x - Math.cos(a) * w * 0.95, y - Math.sin(a) * w * 0.95, x + Math.cos(a) * w * 0.95, y + Math.sin(a) * w * 0.95], 1.5, INK);
  }
  for (const p of [from, to]) knot(b, p.x, p.y, w * 1.9);
}

/** A bow, tied by somebody in a hurry. */
function knot(b: InkBatch, x: number, y: number, r: number): void {
  for (const d of [-1, 1]) {
    const loop: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      loop.push(x + d * r * (0.9 - 0.9 * Math.cos(a)), y - r * 0.4 * (i / 10) * d * 0.4 + Math.sin(a) * r * 0.6);
    }
    b.ribbon(loop, r * 0.26 + 3, INK);
    b.ribbon(loop, r * 0.26, HEMP);
  }
  b.disc(x, y, r * 0.52, TOMATO, 3.4, 0, 0.3);
}
