import { Texture, type TextureSource } from 'pixi.js';
import { DISTRICTS } from '../../core/data/act4.ts';
import type { RuleId } from '../../core/acts/cityrules.ts';
import { paintFarGiants, type GiantKind } from '../../render/giants/index.ts';
import { arc, curve, ell, type Painter, PicAtlas, type Pic, poly, rrect } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { widthOf } from '../prints.ts';

/** What hangs in the picture only at night: enamel as dark as the sky, and paper that shines in it. */
export const NAVY = mix(mix(INK, TURQUOISE, 0.24), PINK, 0.04);
export const DEEP = mix(INK, TURQUOISE, 0.1);
export const CREAM = mix(PAPER, SUNFLOWER, 0.16);
export const DIM = mix(PAPER, INK, 0.42);
export const FIGURE = 60;
/** The plate with the clock, and its dial in it. */
export const PLATE = { w: 340, h: 124, dial: { x: -112, y: 0, r: 42 } } as const;
export const TICKET = { w: 324, h: 48 } as const;
export const CARD = { w: 384, h: 500 } as const;
/** Their grounds, from left to right. */
const GROUNDS = [TURQUOISE, PINK, SUNFLOWER] as const;

export interface NightArt {
  source: TextureSource;
  pic: Record<string, Pic>;
  giants: TextureSource;
  giant: Record<GiantKind, Pic>;
  /** Width of the figures at FIGURE px. */
  advance: Map<string, number>;
  destroy(): void;
}

type Draw = (p: Painter) => void;

/** A crescent, open to the right. */
export const crescent = (x: number, y: number, r: number): number[] => [...arc(x, y, r, r, 0.75, Math.PI * 2 - 0.75, 18), ...arc(x + r * 0.42, y, r * 0.74, r * 0.74, Math.PI * 2 - 1.12, 1.12, 14)];
export const star = (x: number, y: number, r: number, points = 5, inner = 0.46): number[] => Array.from({ length: points * 2 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / points;
  const q = i % 2 ? r * inner : r;
  return [x + q * Math.cos(a), y + q * Math.sin(a)];
}).flat();
const zed = (p: Painter, x: number, y: number, s: number, w: number, color = INK): void => void p.line([x, y, x + s, y, x, y + s * 1.1, x + s, y + s * 1.1], w, { color, ends: [1, 1] });

/** Whoever comes along with the rule of a place, as a pictogram in a round tin, r = 24. */
const SIGNS: Partial<Record<RuleId, Draw>> = {
  slosh: (p) => {
    p.line(curve([-15, -5, -8, -11, 0, -5, 8, 1, 15, -5], false), 5, { ends: [1, 1] }).line(curve([-15, 7, -8, 1, 0, 7, 8, 13, 15, 7], false), 5, { ends: [1, 1] });
  },
  carpet: (p) => {
    p.solid(poly(-15, -8, 9, -8, 16, 9, -8, 9), TOMATO, 4, { slip: 0.3 }).line([-9, 0, 11, 0], 3, { color: SUNFLOWER });
    for (const x of [-15, -9]) p.line([x, -10, x - 2, -15], 2.4);
  },
  wave: (p) => {
    p.solid(ell(0, 1, 7, 8), PAPER, 4, { slip: 0.2 }).line(curve([-7, 6, -14, -2, -12, -15], false), 5, { ends: [1, 1] }).line(curve([7, 6, 14, -2, 12, -15], false), 5, { ends: [1, 1] }).line([0, 9, 0, 17], 6);
  },
  asleep: (p) => {
    zed(p, -14, -2, 13, 5);
    zed(p, 2, -14, 10, 4);
  },
  band: (p) => {
    p.fill(ell(-8, 10, 7, 5, -0.4), INK).fill(ell(9, 6, 7, 5, -0.4), INK).line([-2, 9, -2, -12, 15, -16, 15, 5], 4.4);
  },
  whistle: (p) => {
    p.solid(rrect(-6, -2, 13, 18, 3), SUNFLOWER, 4, { slip: 0.3 }).solid(poly(-9, -5, 10, -5, 5, -14, -4, -14), SUNFLOWER, 4, { slip: 0.3 }).line([12, -9, 18, -13], 4).line([-11, -9, -17, -13], 4);
  },
  stamps: (p) => {
    p.solid(rrect(-6, -17, 12, 16, 5), TOMATO, 4, { slip: 0.3 }).solid(rrect(-13, 0, 26, 9, 3), PAPER, 4, { slip: 0.2 }).line([-12, 15, 12, 15], 4.4);
  },
};

/** Somebody on the way home, seen from the side, running to the left: feet at (0, 0), 100 high. `step` = which leg is in front. */
function runner(p: Painter, step: number, coat: number, skin: number, what: number): void {
  const w = 5;
  const [f, b] = step ? [1, -1] : [-1, 1];
  // Legs, then the coat, a scarf that flies, a nose.
  p.line(curve([4, -30, 4 + 13 * f, -16, 4 + 22 * f, -3 - 6 * (f > 0 ? 1 : 0)], false), 9, { ends: [1, 1] }).line(curve([4, -30, 4 + 12 * b, -18, 4 + 24 * b, -2 - 12 * (b > 0 ? 1 : 0)], false), 9, { ends: [1, 1] });
  p.solid(curve([-20, -60, -22, -34, -8, -24, 14, -25, 25, -38, 20, -64, 0, -76], true), coat, w, { shade: 0.45, slip: 0.5 });
  p.solid(curve([-22, -70, -23, -88, -4, -98, 14, -90, 15, -72, -4, -62], true), skin, w, { shade: 0.25, slip: 0.5 });
  p.solid(ell(-23, -77, 9, 7), mix(skin, TOMATO, 0.4), 4, { slip: 0.2 });
  p.fill(ell(-10, -84, 3, 4), INK);
  p.line(curve([-16, -68, -8, -65, 0, -69], false), 3.4, { ends: [1, 1] });
  if (what === 0) p.solid(curve([2, -70, 18, -70, 44, -78, 52, -68, 30, -60, 6, -61], true), SUNFLOWER, 4, { slip: 0.4 });
  else if (what === 1) p.solid(rrect(-44, -40, 26, 20, 4), mix(TOMATO, INK, 0.3), 4, { slip: 0.4 }).line([-37, -41, -35, -47, -28, -47, -26, -41], 3.4);
  else if (what === 2) p.solid(poly(-20, -90, 16, -92, 12, -108, -14, -106), mix(INK, TURQUOISE, 0.4), 4, { slip: 0.4 }).line([-30, -88, 20, -93], 6, { ends: [1, 1] });
  else {
    // A key in the hand already.
    p.line(curve([-18, -52, -34, -52, -46, -62], false), 7, { ends: [1, 1] }).solid(ell(-52, -70, 7, 7), SUNFLOWER, 3.6, { slip: 0.2 }).line([-57, -75, -68, -86, -64, -90], 4, { color: INK });
  }
}
export const RUNNERS = 4;

/** Ordered here, painted by the print shop. */
export function paintNight(): NightArt {
  const at = new PicAtlas<string>();

  // -- the plate: a clock, and what the night has brought so far
  at.add('plate', [-PLATE.w / 2 - 12, -PLATE.h / 2 - 12, PLATE.w / 2 + 16, PLATE.h / 2 + 16], (p) => {
    const { w, h } = PLATE;
    p.solid(rrect(-w / 2, -h / 2, w, h, 20), NAVY, 7, { shade: 0.5, slip: 1 });
    p.line(rrect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 13), 3.4, { color: SUNFLOWER, closed: true });
    for (const [x, y] of [[-w / 2 + 19, -h / 2 + 19], [w / 2 - 19, -h / 2 + 19], [-w / 2 + 19, h / 2 - 19], [w / 2 - 19, h / 2 - 19]] as const) p.fill(ell(x, y, 3.4, 3.4), DIM);
    p.flecks(-w / 2, -h / 2, w, h, 0.6);
  }, 1.4);
  at.add('dial', [-54, -54, 56, 56], (p) => {
    p.solid(ell(0, 0, 46, 46, 0, 24), PAPER, 6, { shade: 0.3, slip: 0.8 });
    // Midnight is at the top and six at the foot: half a round is a night.
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 6;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      p.line([c * (i % 3 ? 36 : 32), s * (i % 3 ? 36 : 32), c * 40, s * 40], i % 3 ? 3.4 : 5.4);
    }
    // The other half is not of this shift: the moon has it.
    p.solid(crescent(-20, 0, 15), mix(SUNFLOWER, PAPER, 0.15), 4, { slip: 0.4 });
  }, 1.6);
  at.add('hand', [-8, -36, 8, 10], (p) => void p.line([0, 6, 0, -30], 7, { ends: [1, 0.5] }).fill(ell(0, 0, 6.4, 6.4), INK), 1.8);
  at.add('house', [-22, -26, 24, 20], (p) => void p.solid(poly(-13, 15, -13, -4, -18, -4, 0, -20, 18, -4, 13, -4, 13, 15), mix(TOMATO, PINK, 0.25), 4.4, { slip: 0.4 }).solid(rrect(-6, -3, 12, 11, 2), SUNFLOWER, 3.2, { slip: 0 }), 1.6);

  // -- three wishes
  const ticket = (color: number, line: number): Draw => (p) => {
    const [w, h] = [TICKET.w / 2, TICKET.h / 2];
    const notch = (x: number, from: number, to: number): number[] => arc(x, 0, 9, 9, from, to, 7);
    p.solid([-w, -h, w, -h, ...notch(w, -Math.PI / 2, -Math.PI * 1.5), w, h, -w, h, ...notch(-w, Math.PI / 2, -Math.PI / 2)], color, 5, { shade: 0.3, slip: 0.7 });
    for (let y = -h + 8; y < h - 4; y += 8) p.fill(ell(w - 62, y, 1.8, 1.8), line);
  };
  const box = [-TICKET.w / 2 - 10, -TICKET.h / 2 - 10, TICKET.w / 2 + 14, TICKET.h / 2 + 14] as const;
  at.add('ticket', box, ticket(CREAM, INK), 1.4);
  at.add('granted', box, ticket(SUNFLOWER, INK), 1.4);
  at.add('lost', box, ticket(mix(NAVY, PAPER, 0.3), INK), 1.4);
  at.add('star', [-34, -36, 36, 34], (p) => void p.solid(star(0, 0, 24), TOMATO, 5, { shade: 0.4, slip: 0.8 }), 1.6);
  at.add('strike', [-150, -10, 150, 10], (p) => void p.line(curve([-128, 3, -50, -3, 20, 2, 128, -4], false), 6, { ends: [0.6, 0.3], color: TOMATO }), 1.2);

  // -- three cards: where to?
  GROUNDS.forEach((ground, i) => {
    const { w, h } = CARD;
    const parts: Draw[] = [
      (p) => {
        // A string over the edge of the picture, through a hole with a ring.
        p.line([0, -h / 2 + 14, 0, -h / 2 - 60], 7, { color: INK }).line([0, -h / 2 + 14, 0, -h / 2 - 60], 3, { color: SUNFLOWER });
        p.solid(rrect(-w / 2, -h / 2, w, h, 22), CREAM, 8, { shade: 0.22, slip: 1.4 });
      },
      (p) => {
        const [l, t, pw, ph] = [-w / 2 + 18, -h / 2 + 18, w - 36, 238];
        const pane = rrect(l, t, pw, ph, 14);
        p.fill(pane, ground);
        const { g } = p;
        g.save();
        g.beginPath();
        g.rect(l + 2, t + 2, pw - 4, ph - 4);
        g.clip();
        for (let k = 0; k < 18; k += 2) {
          const [a, b] = [Math.PI + (k * Math.PI) / 18, Math.PI + ((k + 1) * Math.PI) / 18];
          p.fill([0, t + ph - 26, 420 * Math.cos(a), t + ph - 26 + 420 * Math.sin(a), 420 * Math.cos(b), t + ph - 26 + 420 * Math.sin(b)], mix(ground, PAPER, 0.32));
        }
        p.fill([l, t + ph - 30, l + pw, t + ph - 34, l + pw, t + ph, l, t + ph], mix(ground, INK, 0.62));
        g.restore();
        p.tone(pane, mix(ground, INK, 0.5), (_x, y) => Math.max(0, (t + 70 - y) / 220));
        p.line(pane, 5, { closed: true });
      },
      (p) => {
        p.solid(ell(0, -h / 2 + 15, 9, 9), SUNFLOWER, 4, { slip: 0 }).fill(ell(0, -h / 2 + 15, 3.4, 3.4), INK);
        p.line([-w / 2 + 34, h / 2 - 108, w / 2 - 34, h / 2 - 109], 3, { color: mix(CREAM, INK, 0.3) });
        p.flecks(-w / 2, -h / 2, w, h, 0.5);
      },
    ];
    at.add(`card${i}`, [-w / 2 - 14, -h / 2 - 64, w / 2 + 18, h / 2 + 18], parts, 1.15);
  });
  at.add('glow', [-CARD.w / 2 - 34, -CARD.h / 2 - 34, CARD.w / 2 + 34, CARD.h / 2 + 34], (p) => void p.line(rrect(-CARD.w / 2 - 14, -CARD.h / 2 - 14, CARD.w + 28, CARD.h + 28, 32), 14, { color: SUNFLOWER, closed: true }), 0.6);
  for (const n of ['1', '2', '3']) at.add(`tin${n}`, [-27, -27, 27, 27], (p) => void p.solid(rrect(-20, -20, 40, 40, 9), PAPER, 5, { shade: 0.35, slip: 0.4 }).text(n, 0, 10, 28, INK, { font: 'Tabela Text', slip: 0 }), 1.6);
  at.add('fire', [-24, -30, 24, 24], (p) => void p.solid(star(0, 0, 21, 8, 0.5), SUNFLOWER, 4, { slip: 0.4 }).fill(star(0, 0, 11, 6, 0.5), PAPER), 1.4);
  for (const d of DISTRICTS) {
    const draw = SIGNS[d.rule as RuleId];
    if (draw) at.add(`rule.${d.rule}`, [-30, -30, 32, 32], (p) => {
      p.solid(ell(0, 0, 24, 24, 0, 18), PAPER, 4.6, { shade: 0.22, slip: 0.5 });
      draw(p);
    }, 1.6);
  }
  at.add('crescent', [-26, -26, 26, 26], (p) => void p.solid(crescent(0, 0, 19), SUNFLOWER, 4.4, { slip: 0.4 }), 1.6);

  // -- who gets off
  const coats = [TOMATO, TURQUOISE, PINK, mix(SUNFLOWER, TOMATO, 0.3)];
  const skins = [mix(PAPER, TOMATO, 0.34), mix(PAPER, TOMATO, 0.2), mix(TOMATO, INK, 0.42), mix(PAPER, SUNFLOWER, 0.4)];
  for (let i = 0; i < RUNNERS; i++) for (const step of [0, 1]) at.add(`run${i}${step}`, [-76, -116, 60, 10], (p) => runner(p, step, coats[i]!, skins[i]!, i), 1);

  const advance = new Map<string, number>();
  for (const c of '0123456789,') {
    const w = widthOf(c, FIGURE, 'Tabela Display');
    advance.set(c, w);
    at.add(`n${c}`, [-4, -52, w + 6, 16], (p) => void p.text(c, 0, 0, FIGURE, PAPER, { font: 'Tabela Display', align: 'left', slip: 0 }), 1.2);
  }

  const sheet = at.print(2048, 1);
  const far = paintFarGiants(2);
  const [a, b] = [Texture.from(sheet), Texture.from(far.canvas)];
  for (const t of [a, b]) Object.assign(t.source, { scaleMode: 'linear', autoGenerateMipmaps: true });
  return {
    source: a.source, pic: at.pics, giants: b.source, giant: far.pics, advance,
    destroy: () => {
      a.destroy(true);
      b.destroy(true);
    },
  };
}
