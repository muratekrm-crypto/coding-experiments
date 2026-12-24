import { arc, ell, pathOf, poly, rrect, toned, type Painter, type Pts } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { rod } from '../parts/pens.ts';
import type { ScrapBox, Stuck } from './scraps.ts';

/** The picture of a stamp is drawn in a window of this size, round about (0, 0); what sticks out is cut off. */
export const WINDOW = { w: 180, h: 200 } as const;

export type Gesture = 'push' | 'point' | 'open' | 'grab';
/** The glove of `hand.ts` for the pen: fingers from the thumb on, palm in three lumps, wrist, the spot that touches. It reaches to the right. */
const GLOVES: Record<Gesture, { fingers: readonly (readonly number[])[]; palm: readonly number[]; wrist: readonly [number, number]; hot: readonly [number, number]; order: readonly number[] }> = {
  push: { fingers: [[6, 26, 30, 62, 24, 96], [16, -32, 30, -84, 26, -134], [0, -34, 8, -90, 6, -146], [-18, -28, -14, -78, -14, -122]], palm: [-40, 14, 34, -10, 6, 45, 4, -8, 43], wrist: [-92, 24], hot: [47, -14], order: [3, 2, 0, 1] },
  point: { fingers: [[-20, 26, 18, 50, 52, 34], [30, -24, 92, -34, 154, -40], [34, 2, 78, 2, 44, 22], [22, 26, 60, 34, 26, 46]], palm: [-46, 10, 35, -8, 2, 44, 14, 0, 42], wrist: [-92, 20], hot: [166, -41], order: [1, 3, 2, 0] },
  open: { fingers: [[-22, -28, -14, -74, 14, -104], [26, -30, 70, -58, 112, -72], [38, -2, 88, -14, 136, -20], [28, 28, 74, 34, 116, 40]], palm: [-46, 10, 35, -8, 2, 45, 16, 0, 44], wrist: [-92, 20], hot: [96, -36], order: [0, 1, 3, 2] },
  grab: { fingers: [[-6, 26, 38, 74, 92, 50], [18, -32, 74, -76, 120, -42], [32, -18, 98, -52, 130, -10], [34, 6, 88, -14, 116, 18]], palm: [-46, 6, 35, -10, 0, 45, 14, -4, 44], wrist: [-94, 10], hot: [88, 8], order: [1, 2, 0, 3] },
};

export type Mood = 'glad' | 'worried' | 'scream' | 'asleep' | 'gone';
const DARK = mix(TURQUOISE, INK, 0.62);
export const NIGHT = mix(INK, TURQUOISE, 0.26);
export const SKY = mix(PAPER, TURQUOISE, 0.42);
export const ROSE = mix(PINK, PAPER, 0.35);
export const DEEP = mix(TURQUOISE, INK, 0.42);
export const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.2);
export const BUTTER = mix(SUNFLOWER, PAPER, 0.5);

/** What the pictures are made with: the pen, the scrap box, and the three things that every other stamp needs: glove, bus, and a heap of people. */
export class Desk {
  constructor(
    readonly p: Painter,
    private readonly box: ScrapBox,
  ) {}

  /** Sticks a scrap on. */
  s(name: string, x: number, y: number, k = 1, o: Omit<Stuck, 'k'> = {}): this {
    this.box.stick(this.p, name, x, y, { k, ...o });
    return this;
  }
  /** Draws with the origin at (x, y), turned and scaled. */
  at(x: number, y: number, k: number, rot: number, draw: () => void, flip = false): this {
    const { g } = this.p;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(flip ? -k : k, k);
    draw();
    g.restore();
    return this;
  }
  within(shape: Pts, draw: () => void): this {
    const { g } = this.p;
    g.save();
    g.clip(pathOf(shape));
    draw();
    g.restore();
    return this;
  }

  /** The hand of the game; the spot that touches lies at (x, y). `k` = 0.5: about 130 long with its sleeve. */
  glove(gesture: Gesture, x: number, y: number, k = 0.5, rot = 0, flip = false): this {
    const { fingers, palm, wrist, hot, order } = GLOVES[gesture];
    const { p } = this;
    const edge = 5.4 / k;
    return this.at(x, y, k, rot, () => {
      p.g.translate(-hot[0], -hot[1]);
      const [wx, wy] = wrist;
      const back = Math.atan2(wy - palm[1]!, wx - palm[0]!);
      const far = [wx + Math.cos(back) * 150, wy + Math.sin(back) * 150];
      rod(p, [far[0]!, far[1]!, wx, wy], 60, DEEP, edge);
      rod(p, [wx - 10, wy, wx + 6, wy - 1], 74, TOMATO, edge);
      const thick = [44, 41, 43, 37];
      const hand = (i: number): void => rod(p, fingers[i]!, thick[i]!, PAPER, edge);
      for (const i of order.slice(0, -1)) hand(i);
      for (let i = 0; i < 9; i += 3) p.blot(ell(palm[i]!, palm[i + 1]!, palm[i + 2]! + edge * 0.5, palm[i + 2]! + edge * 0.5, 0, 16));
      for (let i = 0; i < 9; i += 3) p.blot(ell(palm[i]!, palm[i + 1]!, palm[i + 2]! - edge * 0.4, palm[i + 2]! - edge * 0.4, 0, 16), PAPER);
      p.blot([palm[0]! - 4, palm[1]! - 22, palm[3]!, palm[4]! - 34, palm[6]! + 14, palm[7]! - 22, palm[6]! + 16, palm[7]! + 24, palm[3]!, palm[4]! + 34, palm[0]! - 4, palm[1]! + 24], PAPER);
      p.tone(ell(palm[3]!, palm[4]!, 40, 40, 0, 14), toned(PAPER), (_x, yy) => 0.5 * Math.max(0, yy / 40), { pitch: 7.5 / k / 1.6 });
      hand(order[3]!);
      for (const d of [-12, 4, 20]) p.line([palm[3]! - 22, palm[4]! + d - 6, palm[3]! + 2, palm[4]! + d - 9], edge * 0.6);
    }, flip);
  }

  /** The dolmus, small and bold, about 130 long at k = 1; (x, y) = the road under its middle. `fat` 0..1 blows it up, `folk` = rows of faces in it. */
  bus(x: number, y: number, k = 1, o: { mood?: Mood; fat?: number; folk?: boolean; rot?: number; flip?: boolean; inside?: () => void } = {}): this {
    const { p } = this;
    const { mood = 'glad', fat = 0, folk = true, rot = 0, flip = false } = o;
    return this.at(x, y, k, rot, () => {
      const f = fat * 26;
      const wall = [-66 - f, -14, -66 - f, -14, -64 - f * 1.3, -50 - f, -56 - f, -78 - f * 1.2, -20, -84 - f * 1.7, 22, -78 - f, 24, -14, 24, -14, -20, -10 + f * 0.1];
      p.solid(wall, DARK, 7, { shade: 0, slip: 0.4 });
      this.within(wall, () => {
        if (o.inside) o.inside();
        else if (folk) for (let i = 0; i < 9 + fat * 12; i++) this.s(`f${(i * 5 + 2) % 14}_${mood === 'scream' ? 'scream' : 'calm'}`, -52 - f + (i % 5) * (18 + fat * 7), -24 - Math.floor(i / 5) * 17 + (i % 2) * 4, 0.27);
      });
      p.line(wall, 8, { closed: true, press: 0 }).line(wall, 3.4, { closed: true, press: 0, color: TOMATO });
      p.solid(poly(-70 - f, -20, 26, -20, 26, -4, -66 - f, -4), TOMATO, 5, { shade: 0.3, slip: 0.4 });
      // The cab, and the face of it.
      p.solid([18, -4, 18, -4, 18, -84, 24, -92, 48, -91, 58, -66, 58, -66, 80, -62, 90, -48, 90, -12, 86, -4, 86, -4], TOMATO, 6, { shade: 0.3 });
      p.solid(poly(27, -82, 45, -82, 53, -62, 27, -62), mood === 'gone' ? DARK : SKY, 4, { shade: 0, slip: 0 });
      if (mood !== 'gone') p.blot(ell(38, -66, 6.5, 8), mix(SUNFLOWER, TOMATO, 0.35)).blot([29, -72, 32, -79, 44, -79, 47, -72], INK);
      p.solid([56, -8, 54, -44, 60, -57, 80, -57, 90, -46, 90, -14, 84, -6], SUNFLOWER, 5, { shade: 0.5 });
      for (const [ex, r] of [[63, 9], [82, 8]] as const) {
        if (mood === 'asleep') p.line([ex - 8, -43, ex, -39, ex + 8, -43], 4, { ends: [1, 1] });
        else {
          p.solid(ell(ex, -44, r, r * (mood === 'scream' ? 1.35 : 1.1)), PAPER, 4, { shade: 0, slip: 0 });
          p.blot(ell(ex + (mood === 'worried' ? -3 : 2), -43, mood === 'scream' ? 2.4 : 3.8));
        }
      }
      if (mood === 'scream') p.solid(ell(73, -20, 8, 8.5), DARK, 3.6, { shade: 0, slip: 0 });
      else if (mood === 'worried') p.line([62, -19, 68, -23, 74, -19, 82, -23], 4, { ends: [1, 1] });
      else p.line([61, -26, 71, -18, 84, -25], 4.4, { ends: [1, 1] });
      for (const wx of [-38, 40]) p.solid(ell(wx, -2, 13), mix(INK, PINK, 0.12), 4, { shade: 0, slip: 0 }).blot(ell(wx, -2, 6), PAPER).blot(ell(wx, -2, 2.6), TOMATO);
    }, flip);
  }

  /** A row of people, or a heap: `n` faces from x0 to x1, each a bit different. */
  row(y: number, x0: number, x1: number, n: number, k: number, feel = 'calm', from = 0, theme = ''): this {
    for (let i = 0; i < n; i++) this.s(`${theme}f${(from + i * 5) % 14}_${feel}`, x0 + ((x1 - x0) * i) / Math.max(1, n - 1), y + ((i * 7) % 3) * 3 * k, k);
    return this;
  }

  /** Large letters as on the posters. */
  word(text: string, x: number, y: number, size: number, color = SUNFLOWER, rot = 0): this {
    return this.at(x, y, 1, rot, () => void this.p.text(text, 0, 0, size, color, { outline: 4.5, shadow: 3.5 }));
  }

  // ------------------------------------------------------------------------------------------------------------- grounds

  /** The whole window in one colour, with a pattern in another. */
  ground(color: number, how: 'flat' | 'rays' | 'dots' | 'stripes' | 'checks' | 'stars' = 'flat', second = mix(color, PAPER, 0.3), cx = 0, cy = 10): this {
    const { p } = this;
    const [w, h] = [WINDOW.w / 2 + 6, WINDOW.h / 2 + 6];
    const all = poly(-w, -h, w, -h, w, h, -w, h);
    p.blot(all, color);
    if (how === 'rays') for (let i = 0; i < 12; i++) {
      const [a, b] = [(i / 12) * Math.PI * 2 + 0.12, ((i + 0.5) / 12) * Math.PI * 2 + 0.12];
      p.blot(poly(cx, cy, cx + Math.cos(a) * 280, cy + Math.sin(a) * 280, cx + Math.cos(b) * 280, cy + Math.sin(b) * 280), second);
    }
    if (how === 'dots') p.tone(all, second, (_x, y) => 0.12 + 0.5 * Math.max(0, (y + h) / (2 * h)), { pitch: 13, slip: 0 });
    if (how === 'stripes') for (let i = -7; i < 8; i += 2) p.blot(poly(i * 26 - 40, -h, i * 26 - 14, -h, i * 26 + 40, h, i * 26 + 14, h), second);
    if (how === 'checks') for (let i = 0; i < 8; i++) for (let j = i % 2; j < 9; j += 2) p.blot(poly(-w + i * 26, -h + j * 26, -w + i * 26 + 26, -h + j * 26, -w + i * 26 + 26, -h + j * 26 + 26, -w + i * 26, -h + j * 26 + 26), second);
    if (how === 'stars') for (let i = 0; i < 15; i++) this.at(-w + ((i * 67) % 186), -h + ((i * 41) % 150), 0.35 + ((i * 13) % 5) * 0.12, i, () => void p.blot(poly(0, -10, 2.5, -2.5, 10, 0, 2.5, 2.5, 0, 10, -2.5, 2.5, -10, 0, -2.5, -2.5), second));
    p.tone(all, toned(color), (x, y) => 0.55 * Math.max(0, (Math.hypot(x / w, y / h) - 0.75) / 0.7), { slip: 0 });
    return this;
  }
  /** The road, or a floor, from `y` down. */
  floor(y: number, color: number): this {
    const w = WINDOW.w / 2 + 6;
    this.p.blot(poly(-w, y, w, y, w, 110, -w, 110), color);
    this.p.line([-w - 6, y, 0, y + 1, w + 6, y], 5, { ends: [1, 1] });
    return this;
  }
  clock(x: number, y: number, r: number, hour: number, minute = 0): this {
    const { p } = this;
    p.solid(ell(x, y, r, r, 0, 18), PAPER, 6.5, { shade: 0.35 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.line([x + Math.sin(a) * r * 0.8, y - Math.cos(a) * r * 0.8, x + Math.sin(a) * r * 0.68, y - Math.cos(a) * r * 0.68], i % 3 ? 2.6 : 5, { ends: [1, 1] });
    }
    for (const [a, l, w] of [[((hour + minute / 60) / 12) * Math.PI * 2, 0.42, 7], [(minute / 60) * Math.PI * 2, 0.62, 5]] as const) p.line([x, y, x + Math.sin(a) * r * l, y - Math.cos(a) * r * l], w, { ends: [1, 0.8], uneven: 0.05 });
    p.blot(ell(x, y, 5), TOMATO);
    return this;
  }
  /** An air bubble or a soap bubble. */
  bubble(x: number, y: number, r: number, color = mix(PAPER, TURQUOISE, 0.25)): this {
    this.p.solid(ell(x, y, r, r, 0, 14), color, Math.min(5, 2 + r * 0.1), { shade: 0.3, slip: 0.3 }).line(arc(x, y, r * 0.62, r * 0.62, Math.PI * 1.05, Math.PI * 1.5), Math.max(2, r * 0.13), { color: PAPER });
    return this;
  }
  /** Strokes that say that something is moving or loud, round about a place. */
  dashes(x: number, y: number, r0: number, r1: number, from: number, to: number, n: number, w = 4.5, color = INK): this {
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / Math.max(1, n - 1);
      this.p.line([x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1], w, { ends: [1, 0.5], color });
    }
    return this;
  }
  board(x: number, y: number, w: number, h: number, color: number, r = 8): this {
    this.p.solid(rrect(x - w / 2, y - h / 2, w, h, r), color, 5.5, { shade: 0.35 });
    return this;
  }
}
