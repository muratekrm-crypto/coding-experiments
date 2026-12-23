import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { SKIN } from '../people/look.ts';
import { ell, type Hand } from '../street/kit.ts';

const SKINS = [SKIN.rose, SKIN.peach, SKIN.olive, SKIN.tan, SKIN.brown, SKIN.deep, SKIN.peach, SKIN.rose] as const;
const CLOTHS = [TOMATO, TURQUOISE, SUNFLOWER, PINK, PAPER, mix(TURQUOISE, PAPER, 0.5), mix(SUNFLOWER, TOMATO, 0.5)] as const;
const HAIRS = [mix(INK, PINK, 0.12), mix(mix(INK, TOMATO, 0.46), SUNFLOWER, 0.1), mix(PAPER, INK, 0.2), mix(INK, PINK, 0.12), mix(TOMATO, INK, 0.34)] as const;

export interface BeanOpts {
  /** Where they look, each -1..1. */
  look?: readonly [number, number];
  /** Pressed flat from above and below: 1 = not at all. */
  flat?: number;
  /** Eyes: open, shut tight, or shut in peace. */
  eyes?: 'open' | 'shut' | 'calm';
  /** What air does to all colours. */
  air?: (c: number) => number;
  /** Shoulders and clothes below the head. */
  body?: boolean;
  /** Turned upside down, or lying. */
  rot?: number;
}

/** 0..1 from a whole number, for ever the same. */
export const dice = (n: number, k = 0): number => {
  const v = Math.sin(n * 127.1 + k * 311.7 + 1.3) * 43758.5453;
  return v - Math.floor(v);
};

/** One small passenger, painted in few strokes: for crowds that nobody will ever talk to. (x, y) = middle of the face, r = half its width. */
export function bean(o: Hand, x: number, y: number, r: number, n: number, opts: BeanOpts = {}): void {
  const { look = [0, 0.2], flat = 1, eyes = 'open', air = (c) => c, body = true, rot = 0 } = opts;
  const { g } = o.p;
  const w = o.w;
  const d = (k: number): number => dice(n, k);
  const pick = <T>(list: readonly T[], k: number): T => list[Math.floor(d(k) * list.length)]!;
  const skin = air(pick(SKINS, 1));
  const cloth = air(pick(CLOTHS, 2));
  const hair = air(pick(HAIRS, 3));
  let hatColor = pick(CLOTHS, 4);
  if (air(hatColor) === cloth) hatColor = CLOTHS[(CLOTHS.indexOf(hatColor) + 3) % CLOTHS.length]!;
  const hat = air(hatColor);
  const ink = o.ink;
  const kind = Math.floor(d(5) * 8);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(1 / Math.sqrt(flat), flat);
  if (body) o.block([-r * 1.12, r * 2.1, -r * 1.16, r * 1.05, -r * 0.7, r * 0.6, r * 0.7, r * 0.6, r * 1.16, r * 1.05, r * 1.12, r * 2.1], cloth, { w, shade: 0.4 });
  // Head: a squarish bean.
  const wide = 0.94 + 0.12 * d(6);
  const head = [0, -r * 1.12, r * 0.72 * wide, -r * 0.94, r * wide, -r * 0.1, r * 0.92 * wide, r * 0.72, 0, r * 1.04, -r * 0.92 * wide, r * 0.72, -r * wide, -r * 0.1, -r * 0.72 * wide, -r * 0.94];
  if (kind === 6) o.block([-r * 1.16, r * 0.9, -r * 1.2, -r * 0.4, 0, -r * 1.4, r * 1.2, -r * 0.4, r * 1.16, r * 0.9, 0, r * 1.24], hat, { w, shade: 0.4 });
  o.block(kind === 6 ? ell(0, r * 0.06, r * 0.84, r * 0.86, 0, 10) : head, skin, { w, shade: 0.45 });
  // What is on top of it.
  if (kind <= 1) o.block([-r * 1.02, -r * 0.42, -r * 0.94, -r * 1.02, 0, -r * 1.4, r * 0.94, -r * 1.02, r * 1.02, -r * 0.42, 0, -r * 0.62], hat, { w, shade: 0.4 }).line([-r * 0.98, -r * 0.62, 0, -r * 0.84, r * 0.98, -r * 0.62], w * 0.8, [1, 1]);
  else if (kind === 2) o.block([-r * 0.96, -r * 0.56, -r * 0.9, -r * 1.06, r * 0.1, -r * 1.34, r * 0.96, -r * 0.9, r * 1.36, -r * 0.6, r * 0.9, -r * 0.5], hat, { w, shade: 0.4 });
  else if (kind === 3) o.flat([-r * 0.98, -r * 0.1, -r * 1.02, -r * 0.8, 0, -r * 1.26, r * 1.02, -r * 0.8, r * 0.98, -r * 0.1, r * 0.7, -r * 0.66, 0, -r * 0.72, -r * 0.7, -r * 0.66], hair);
  else if (kind === 4) o.block(ell(0, -r * 1.22, r * 0.42, r * 0.36), hair, { w, shade: 0 }).flat([-r * 0.92, -r * 0.4, -r * 0.8, -r * 1, 0, -r * 1.16, r * 0.8, -r * 1, r * 0.92, -r * 0.4, 0, -r * 0.82], hair);
  else if (kind === 5) o.flat([-r * 1.04, 0, -r * 1.0, -r * 0.5, -r * 0.8, -r * 0.3], hair).flat([r * 1.04, 0, r * 1.0, -r * 0.5, r * 0.8, -r * 0.3], hair);
  // Eyes.
  const er = r * (0.25 + 0.07 * d(7));
  const ey = -r * 0.14;
  const paper = air(PAPER);
  for (const s of [-1, 1]) {
    const ex = s * r * 0.36;
    if (eyes === 'open') {
      o.p.g.fillStyle = `#${ink.toString(16).padStart(6, '0')}`;
      disc(g, ex, ey, er + w * 0.42);
      o.p.g.fillStyle = `#${paper.toString(16).padStart(6, '0')}`;
      disc(g, ex, ey, er);
      o.p.g.fillStyle = `#${ink.toString(16).padStart(6, '0')}`;
      disc(g, ex + look[0] * er * 0.45, ey + look[1] * er * 0.45, er * 0.46);
      if (d(8) > 0.45) o.flat([ex - er * 1.1, ey - er * 0.35, ex - er * 0.7, ey - er * 1.1, ex + er * 0.7, ey - er * 1.1, ex + er * 1.1, ey - er * 0.35], skin).line([ex - er * 1.1, ey - er * 0.35, ex + er * 1.1, ey - er * 0.35], w * 0.6, [1, 1]);
    } else if (eyes === 'shut') o.line([ex - s * er * 0.9, ey - er * 0.7, ex + s * er * 0.6, ey, ex - s * er * 0.9, ey + er * 0.7], w * 0.8, [0.8, 0.8]);
    else o.line([ex - er, ey, ex, ey + er * 0.6, ex + er, ey], w * 0.8, [0.7, 0.7]);
    o.line([ex - er * 1.1, ey - er * (1.5 + 0.4 * s * (d(9) - 0.5)), ex + er * 1.1, ey - er * (1.5 - 0.4 * s * (d(9) - 0.5))], w * 1.15, [0.7, 0.7], kind === 6 ? ink : hair);
  }
  // Mouth, moustache, and before them the nose.
  if (d(10) < 0.45 && kind !== 6 && kind !== 4) o.flat([-r * 0.6, r * 0.62, -r * 0.3, r * 0.34, 0, r * 0.44, r * 0.3, r * 0.34, r * 0.6, r * 0.62, r * 0.2, r * 0.66, -r * 0.2, r * 0.66], hair);
  else if (d(11) < 0.4) o.flat(ell(0, r * 0.66, r * 0.15, r * 0.18, 0, 8), ink);
  else o.line([-r * 0.24, r * 0.64, 0, r * (0.6 + 0.12 * d(12)), r * 0.24, r * 0.64], w * 0.8, [0.6, 0.6]);
  o.block(ell(0, r * 0.2, r * (0.17 + 0.09 * d(13)), r * 0.25, 0, 9), skin, { w: w * 0.75, shade: 0.5 });
  g.restore();
}

function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
