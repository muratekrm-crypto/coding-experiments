import { arc, ell, pathOf, type Painter, type Pts } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';

/** What all pictures of parts are drawn with: three widths of line, the mixed inks, rods and strings. */
export const L = 6.5;
export const M = 4.8;
export const F = 3.2;
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.2);
export const DEEP = mix(TURQUOISE, INK, 0.4);
export const MINT = mix(TURQUOISE, PAPER, 0.58);
export const TIN = mix(PAPER, TURQUOISE, 0.34);
export const DEEP_RED = mix(TOMATO, INK, 0.36);
export const GOLD = mix(SUNFLOWER, TOMATO, 0.3);
export const STRAW = mix(SUNFLOWER, PAPER, 0.45);
export const COAL = mix(INK, PINK, 0.2);
export const GLASS = mix(PAPER, TURQUOISE, 0.2);
export const TEA = mix(TOMATO, INK, 0.18);

export const within = (p: Painter, shape: Pts, draw: () => void): void => {
  p.g.save();
  p.g.clip(pathOf(shape));
  draw();
  p.g.restore();
};
/** A rod or rope with an ink edge. */
export const rod = (p: Painter, s: Pts, w: number, color: number, edge = L): void => void p.line(s, w + edge, { ends: [1, 1], uneven: 0.06 }).line(s, w - edge * 0.35, { ends: [1, 1], uneven: 0.06, color });
/** The loop of string that holds a part on its hook, tied at the given places. */
export const string = (p: Painter, ...to: number[]): void => {
  for (let i = 0; i < to.length; i += 2) p.line([0, 0, to[i]! * 0.55, to[i + 1]! * 0.42, to[i]!, to[i + 1]!], 3.6, { ends: [1, 1] });
  p.line(arc(0, 1, 5, 6, 0, Math.PI * 2, 9), 3.2, { ends: [1, 1] });
};
export const coin = (p: Painter, x: number, y: number, r: number, squash = 1): void => {
  p.solid(ell(x, y, r, r * squash), SUNFLOWER, M - 0.6, { shade: 0.4, slip: 0.3 });
  if (squash > 0.7) p.line(ell(x, y, r * 0.55, r * 0.55 * squash), 1.8, { closed: true, color: GOLD, press: 0 });
};
export const shine = (p: Painter, s: Pts, w = F): void => void p.line(s, w, { color: PAPER, ends: [0.3, 0.3] });

/** Moves and scales what a picture draws. */
export const at = (x: number, y: number, s: number, draw: (p: Painter) => void, rot = 0) => (p: Painter): void => {
  p.g.save();
  p.g.translate(x, y);
  p.g.rotate(rot);
  p.g.scale(s, s);
  draw(p);
  p.g.restore();
};
export const hung = (draw: (p: Painter) => void, ...to: number[]) => (p: Painter): void => {
  string(p, ...to);
  draw(p);
};

export const foot = (p: Painter, x: number, y: number, h: number): void => rod(p, [x, y, x, y + h], 6, TIN, M);
