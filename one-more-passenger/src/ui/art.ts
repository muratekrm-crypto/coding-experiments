import { Texture, type TextureSource } from 'pixi.js';
import { arc, ell, Painter, pathOf, PicAtlas, poly, toned, type FillOpts, type Pic, type Pts } from '../render/ink.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { WOOD } from './parts/pens.ts';
import { HANG, PARCEL, PICTURES } from './parts/pictures.ts';
import { LENT } from './parts/pictures4.ts';

/** Everything of the interface that never changes, painted once on one atlas. Units are design units. */
export interface UiArt {
  source: TextureSource;
  texture: Texture;
  pic: Record<string, Pic>;
  /** Width of the glyphs of the running numbers, at NUMBER px. */
  advance: Map<string, number>;
}

/** Size of the big figures in the atlas, and their step. */
export const BIG = 230;
export const BIG_STEP = BIG * 0.618;
/** Height of the big figures. */
export const BIG_CAP = BIG * 0.75;
export const NUMBER = 64;
export const COIN = '\u20AF';
const GLYPHS = `0123456789,.×+KMBT${COIN}`;
/** Two drawings of each figure, for numbers with a pair. */
export const DRAWINGS = 2;

/**
 * The stall of the garage: a low rail that stands in the road, before the wheels and under every face. Its origin is the middle of its
 * foot. Each part hangs on its hook with its tag beside it, in a place of its own, `step` wide. `body` = up to there it is a shop window, over it
 * is a board with a sign for each place: the key, and in two words what the part does.
 */
export const WALL = { w: 944, h: 138, body: 99, pole: -93, step: 210, hook: 24, hooks: 5 } as const;
/** From the hook to the hole of the tag, and from there to the middle of what is written on it. */
export const TAG = { x: 40, y: 34, mid: 61, wide: 98 } as const;
/** One place, seen from its hook: from here to there. */
export const PLACE = { from: -42, to: 162, last: 58 } as const;

const GOLD = mix(SUNFLOWER, TOMATO, 0.42);
const DEEP = mix(TURQUOISE, INK, 0.4);

/** A print where only the ink has been laid down so far: for what cannot be bought yet. */
class PalePainter extends Painter {
  private pale(c: number): number {
    return c === INK ? INK : mix(PAPER, c, 0.13);
  }
  override fill(shape: Pts, color: number, o?: FillOpts): this {
    return super.fill(shape, this.pale(color), o);
  }
  override tone(shape: Pts, color: number, amount: (x: number, y: number) => number, o?: { pitch?: number; slip?: number }): this {
    return super.tone(shape, this.pale(color), (x, y) => amount(x, y) * 0.7, o);
  }
  override line(p: Pts, w: number, o: Parameters<Painter['line']>[2] = {}): this {
    return super.line(p, w, { ...o, color: this.pale(o.color ?? INK) });
  }
  override blot(shape: Pts, color = INK): this {
    return super.blot(shape, this.pale(color));
  }
}

export function paintUi(): UiArt {
  const at = new PicAtlas<string>();
  figures(at);
  for (const [id, { hang, bolt, free }] of [...Object.entries(PICTURES), ['', PARCEL] as const]) {
    at.add(`hang:${id}`, HANG, hang, 1.2);
    at.add(`pale:${id}`, HANG, (p) => hang(new PalePainter(p.g, p.scale)), 1.2);
    at.add(`dark:${id}`, HANG, (p) => {
      hang(p);
      flood(p, HANG, INK);
    }, 0.7);
    if (bolt) at.add(`bolt:${id}`, bolt.box, bolt.draw, 1.3);
    if (free) at.add(`free:${id}`, free.box, free.draw, 1.6);
  }
  for (const [id, lent] of Object.entries(LENT)) at.add(`free:${id}`, lent.box, lent.draw, 1.6);
  wall(at);
  small(at);
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = `400 ${NUMBER}px "Tabela Display"`;
  const advance = new Map<string, number>();
  for (const c of GLYPHS) {
    const a = probe.measureText(c).width;
    advance.set(c, a);
    at.add(`n${c}`, [-10, -58, a + 13, 20], (p) => void p.text(c, 0, 0, NUMBER, PAPER, { align: 'left', outline: 6.5, shadow: 4.5 }), 1.2);
    at.add(`i${c}`, [-3, -56, a + 3, 14], (p) => void p.text(c, 0, 0, NUMBER, INK, { align: 'left' }), 0.9);
  }
  const canvas = at.print(2048, 1);
  const texture = Texture.from(canvas);
  texture.source.autoGenerateMipmaps = true;
  return { source: texture.source, texture, pic: at.pics, advance };
}

/** Everything that is painted in this box takes one colour. */
function flood(p: Painter, [x0, y0, x1, y1]: readonly [number, number, number, number], color: number): void {
  p.g.save();
  p.g.globalCompositeOperation = 'source-in';
  p.g.fillStyle = css(color);
  p.g.fillRect(x0, y0, x1 - x0, y1 - y0);
  p.g.restore();
}

// ------------------------------------------------------------------------------------------------------------- the big figures

/** Paper letters with tomato sides, cut out with a heavy brush. `d`: whole; `h`: only the face, flushed. */
function figures(at: PicAtlas<string>): void {
  const box = [-20, -BIG_CAP - 20, BIG_STEP + 32, 34] as const;
  for (const [i, c] of [...'0123456789', ','].entries()) {
    const comma = c === ',';
    for (let v = 0; v < (comma ? 1 : DRAWINGS); v++) {
      const name = comma ? ',' : `${i}_${v}`;
      at.add(`d${name}`, box, (p) => {
        const face = cut(c, v, p.scale);
        const paste = (img: HTMLCanvasElement, x: number, y: number): void => void p.g.drawImage(img, x - PAD, y - BIG_CAP - PAD, img.width / p.scale, img.height / p.scale);
        const ink = tint(face, INK);
        const fat = grown(ink, 10.5, p.scale);
        for (let k = 0; k <= 12; k += 2) paste(fat, k, k);
        const side = grown(tint(face, TOMATO), 2.2, p.scale);
        for (let k = 8; k >= 3; k--) paste(side, k, k);
        paste(printed(face, PAPER, mix(PAPER, PINK, 0.75), p.scale), 0, 0);
      });
      at.add(`h${name}`, box, (p) => {
        const face = printed(cut(c, v, p.scale), mix(PINK, TOMATO, 0.35), TOMATO, p.scale);
        p.g.drawImage(face, -PAD, -BIG_CAP - PAD, face.width / p.scale, face.height / p.scale);
      }, 0.6);
    }
  }
}
const PAD = 14;

const canvasOf = (w: number, h: number): CanvasRenderingContext2D => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c.getContext('2d')!;
};

/** One figure alone. The font redraws a figure that repeats, so the second drawing is cut out of a pair. */
function cut(c: string, v: number, k: number): HTMLCanvasElement {
  const g = canvasOf((BIG_STEP + PAD * 2) * k, (BIG_CAP + 60 + PAD * 2) * k);
  g.scale(k, k);
  g.beginPath();
  g.rect(PAD - 2, 0, BIG_STEP + 4, BIG_CAP + 100);
  g.clip();
  g.font = `400 ${BIG}px "Tabela Display"`;
  g.fillText(c.repeat(v + 1), PAD - v * BIG_STEP, BIG_CAP + PAD);
  return g.canvas;
}
function tint(img: HTMLCanvasElement, color: number): HTMLCanvasElement {
  const g = canvasOf(img.width, img.height);
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = css(color);
  g.fillRect(0, 0, img.width, img.height);
  return g.canvas;
}
function grown(img: HTMLCanvasElement, r: number, k: number): HTMLCanvasElement {
  const g = canvasOf(img.width, img.height);
  for (let i = 0; i < 20; i++) g.drawImage(img, Math.cos((i / 20) * Math.PI * 2) * r * k, Math.sin((i / 20) * Math.PI * 2) * r * k);
  g.drawImage(img, 0, 0);
  return g.canvas;
}
function printed(img: HTMLCanvasElement, color: number, dots: number, k: number): HTMLCanvasElement {
  const g = tint(img, color).getContext('2d')!;
  g.scale(k, k);
  g.globalCompositeOperation = 'source-atop';
  const [w, h] = [img.width / k, img.height / k];
  new Painter(g, k).tone(poly(0, 0, w, 0, w, h, 0, h), dots, (_x, y) => 0.75 * Math.max(0, (y - PAD - BIG_CAP * 0.5) / (BIG_CAP * 0.6)), { slip: 0, pitch: 8 });
  return g.canvas;
}

// ----------------------------------------------------------------------------------------------------------------- the wall

export const hookX = (i: number): number => -WALL.w / 2 + 20 + WALL.hook + i * WALL.step;

function wall(at: PicAtlas<string>): void {
  const { w, h, body, pole } = WALL;
  const half = w / 2;
  at.add('wall', [-half - 16, -h - 10, half + 16, 14], (p) => {
    const field = mix(PAPER, SUNFLOWER, 0.16);
    const s = poly(-half + 6, -body, half - 6, -body, half - 4, -3, -half + 4, -2);
    p.fill(s, field).tone(s, toned(field), (_x, y) => 0.4 * Math.max(0, (y + 44) / 44)).line(s, 7, { closed: true });
    // The board over it, of tin as on its roof. The signs lie on it.
    p.solid(poly(-half - 6, -h + 1, half + 6, -h, half + 6, -body + 3, -half - 6, -body + 4), TURQUOISE, 6.4, { shade: 0.3 });
    p.flecks(-half, -h, w, h, 0.7);
  }, 1.25);
  // One place, seen from its hook: nobody can pay for it yet, and the light is out; or it can be bought, and all of it shines.
  const box = [PLACE.from - 2, -body - 2, PLACE.to + 2, 4] as const;
  const pane = poly(PLACE.from, -body + 4, PLACE.to, -body + 4, PLACE.to, -6, PLACE.from, -6);
  at.add('dim', box, (p) => {
    const dark = mix(TURQUOISE, INK, 0.5);
    p.fill(pane, dark, { slip: 0 }).tone(pane, mix(dark, INK, 0.45), (x, y) => 0.6 * Math.max(0, (y + 60) / 60) + 0.3 * Math.max(0, (x - 90) / 70), { slip: 0 });
  }, 1);
  at.add('lit', box, (p) => {
    p.fill(pane, mix(SUNFLOWER, PAPER, 0.42), { slip: 0 });
    // Rays behind the part, as behind the sun of a poster.
    p.g.save();
    p.g.clip(pathOf(pane));
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.12;
      p.fill(poly(0, -48, Math.cos(a) * 260, -48 + Math.sin(a) * 260, Math.cos(a + 0.29) * 260, -48 + Math.sin(a + 0.29) * 260), SUNFLOWER, { slip: 0, under: null });
    }
    p.g.restore();
  }, 1);
  // The pole with its hooks, over all of it.
  at.add('pole', [-half - 4, pole - 10, half + 4, pole + 18], (p) => {
    p.line([-half + 12, pole, half - 12, pole - 1], 14, { ends: [1, 1] }).line([-half + 14, pole, half - 14, pole - 1], 6.4, { ends: [1, 1], color: WOOD });
    for (let i = 0; i < WALL.hooks; i++) {
      const x = hookX(i);
      p.line([x - 5, pole - 2, x - 5, pole + 7, x, pole + 12, x + 6, pole + 7], 6, { ends: [1, 0.8] });
    }
  }, 1.25);
  at.add('post', [-6, -body, 6, 0], (p) => void p.line([0, -body + 4, 0, -4], 6.4, { ends: [1, 1] }), 1);
}

// --------------------------------------------------------------------------------------------------------------- small things

const inside = (p: Painter, shape: Pts, draw: () => void): void => {
  p.g.save();
  p.g.clip(pathOf(shape));
  draw();
  p.g.restore();
};
export const starry = (n: number, r1: number, r0: number, wild = 0): number[] => {
  const s: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? r0 : r1 * (1 + wild * Math.sin(i * 2.3));
    s.push(Math.sin(a) * r, -Math.cos(a) * r, Math.sin(a) * r, -Math.cos(a) * r);
  }
  return s;
};

function small(at: PicAtlas<string>): void {
  at.add('coin', [-32, -32, 34, 34], (p) => {
    p.solid(ell(0, 0, 25), SUNFLOWER, 6, { shade: 0.6, slip: 0.5 });
    p.line(ell(0, 0, 17), 2, { closed: true, color: GOLD, press: 0 }).text(COIN, 0, 10.5, 29, INK).line(arc(0, 0, 20, 20, -2.9, -1.9, 5), 3.4, { color: PAPER, ends: [0.3, 0.3] });
  }, 1.2);
  // The price tag. The hole is the origin; it lies to its right. What is written on it needs calm paper: the shade keeps to its edge.
  at.add('tag', [-16, -50, 128, 52], (p) => {
    const s = [-9, 0, 9, -41, 9, -41, 116, -43, 116, -43, 118, 42, 118, 42, 9, 43, 9, 43];
    p.solid(s, PAPER, 5.4, { shade: 0 }).line([14, 38, 60, 38.6, 113, 37.4], 3, { color: mix(PAPER, TOMATO, 0.28), ends: [0.4, 0.4] });
    p.solid(ell(3, 0, 4), WOOD, 3, { shade: 0, slip: 0 }).blot(ell(3, 0, 1.7));
  }, 1.25);
  // A small hand that shows how it is done. The finger tip is the origin.
  at.add('finger', [-34, -14, 50, 104], (p) => {
    const s = [0, -4, 9, 2, 12, 16, 13, 32, 24, 28, 32, 34, 40, 36, 43, 46, 41, 64, 34, 80, 34, 80, -4, 82, -4, 82, -14, 66, -24, 50, -24, 40, -14, 40, -8, 46, -9, 16, -7, 2];
    p.solid(s, PAPER, 6, { shade: 0.35, slip: 0.5 });
    p.line([13, 32, 13, 46], 4, { ends: [0.8, 0.4] }).line([27, 34, 27, 47], 4, { ends: [0.8, 0.4] });
    p.solid([-9, 80, -9, 80, 38, 78, 38, 78, 39, 95, 39, 95, -9, 97, -9, 97], TOMATO, 5.4, { shade: 0.4 });
  }, 1.4);
  // The mechanic, who sells these things, as they look over the rail. The origin is the edge that they hold on to.
  at.add('seller', [-76, -128, 80, 22], (p) => {
    const skin = mix(mix(TOMATO, PAPER, 0.62), SUNFLOWER, 0.25);
    p.solid([-46, 20, -52, -30, -44, -74, -18, -98, 16, -99, 44, -76, 52, -32, 46, 20], skin, 6.6, { shade: 0.6 });
    // Blue-green cap, with oil on it.
    p.solid([-52, -66, -46, -96, -16, -118, 20, -117, 46, -96, 52, -68, 20, -78, -20, -78], DEEP, 6.4, { shade: 0.4 }).solid([14, -80, 44, -78, 70, -66, 66, -58, 38, -62, 12, -68], DEEP, 5.6, { shade: 0.2 });
    p.fill(ell(-14, -98, 8, 6), INK, { slip: 0, under: null }).solid(ell(2, -119, 5), SUNFLOWER, 3.6, { shade: 0 });
    for (const x of [-20, 18]) {
      p.solid(ell(x, -46, 13, 14), PAPER, 4.6, { shade: 0, slip: 0 }).blot(ell(x + 4, -43, 5.4));
      p.line([x - 13, -64 - (x < 0 ? 4 : 0), x, -69, x + 14, -63], 8, { ends: [0.5, 0.5] });
    }
    p.solid([-10, -40, 4, -44, 16, -32, 16, -18, 0, -10, -14, -18], mix(skin, TOMATO, 0.35), 5, { shade: 0.4 });
    // The moustache does the talking.
    p.solid([0, -14, 18, -20, 40, -12, 54, -20, 44, 0, 20, 6, 0, -2, -20, 6, -44, 0, -54, -20, -40, -12, -18, -20], INK, 3, { shade: 0, slip: 0 });
    for (const x of [-60, 60]) p.solid([x - 15, 14, x - 15, -8, x - 5, -14, x + 6, -13, x + 15, -7, x + 15, 14], PAPER, 5.4, { shade: 0.3 }).line([x - 4, -8, x - 4, 6], 3, { ends: [0.5, 0.5] }).line([x + 5, -8, x + 5, 6], 3, { ends: [0.5, 0.5] });
  }, 1.2);
  // The tin bus that runs along the road sign.
  at.add('toy', [-34, -44, 36, 6], (p) => {
    p.solid([-28, -8, -28, -8, -29, -30, -20, -37, 4, -37, 12, -32, 18, -22, 28, -18, 30, -8, 30, -8], TOMATO, 4.8, { shade: 0.45, slip: 0.5 });
    p.solid(poly(-22, -31, -6, -31, -6, -19, -22, -19), PAPER, 3, { shade: 0, slip: 0 }).solid([0, -31, 0, -31, 6, -31, 12, -20, 12, -20, 0, -20, 0, -20], PAPER, 3, { shade: 0, slip: 0 });
    p.solid(ell(26, -14, 3.6), SUNFLOWER, 2.4, { shade: 0, slip: 0 });
    // The key it is wound up with.
    p.line([-29, -18, -33, -18], 4, { ends: [1, 1] });
    for (const x of [-16, 16]) p.blot(ell(x, -5, 8)).blot(ell(x, -5, 3), PAPER);
  }, 1.4);
  // The purse: the back with its clasp, then coins, then the front. The origin is the middle of its foot.
  const bag = [-52, -70, -62, -46, -68, -20, -56, -2, -28, 4, 0, 5, 28, 4, 56, -2, 68, -20, 62, -46, 52, -70];
  at.add('purseBack', [-78, -112, 80, 12], (p) => {
    p.solid([-54, -66, -48, -84, -24, -94, 0, -97, 24, -94, 48, -84, 54, -66, 30, -58, -30, -58], mix(TOMATO, INK, 0.5), 6, { shade: 0 });
    p.line(arc(0, -68, 53, 31, Math.PI, Math.PI * 2, 13), 13, { ends: [1, 1] }).line(arc(0, -68, 53, 31, Math.PI, Math.PI * 2, 13), 5.6, { ends: [1, 1], color: SUNFLOWER });
    p.solid(ell(6, -102, 8), SUNFLOWER, 4.6, { shade: 0.3, slip: 0.3 });
  }, 1.25);
  at.add('purseFront', [-78, -92, 80, 14], (p) => {
    const s = [...bag, 26, -60, 0, -57, -26, -60];
    p.solid(s, TOMATO, 7, { shade: 0.65 });
    inside(p, s, () => { for (const [x, y] of [[-40, -24], [-14, -34], [14, -20], [42, -32], [-24, -8], [36, -4]] as const) p.fill(ell(x, y, 6), PAPER, { under: null, slip: 0.3 }); });
    p.line(s, 7, { closed: true });
    p.line([-52, -70, -26, -60, 0, -57, 26, -60, 52, -70], 14, { ends: [1, 1] }).line([-52, -70, -26, -60, 0, -57, 26, -60, 52, -70], 6, { ends: [1, 1], color: SUNFLOWER });
    for (const x of [-52, 52]) p.solid(ell(x, -70, 7), SUNFLOWER, 4.4, { shade: 0.2, slip: 0.2 });
    p.line([-34, -46, -30, -34], 3.4, { ends: [0.3, 0.8] }).line([32, -46, 29, -34], 3.4, { ends: [0.3, 0.8] }).line([-2, -44, -1, -36], 3.4, { ends: [0.3, 0.8] });
  }, 1.25);
  // What the driver dreams of.
  at.add('cloud', [-172, -104, 176, 104], (p) => {
    const lobes = [[-150, 8, -140, -40, -98, -52], [-98, -52, -72, -92, -20, -76], [-20, -76, 30, -100, 66, -66], [66, -66, 124, -74, 132, -28], [132, -28, 168, 4, 134, 38], [134, 38, 112, 84, 62, 66], [62, 66, 16, 98, -30, 72], [-30, 72, -84, 92, -112, 52], [-112, 52, -156, 52, -150, 8]];
    const s: number[] = [];
    for (const [a, b, c, d, e, f] of lobes as [number, number, number, number, number, number][]) s.push(a, b, a, b, (a + c) / 2 + (c - (a + e) / 2) * 0.32, (b + d) / 2 + (d - (b + f) / 2) * 0.32, c * 0.98, d * 0.98, (e + c) / 2 + (c - (a + e) / 2) * 0.32, (f + d) / 2 + (d - (b + f) / 2) * 0.32);
    p.fill(s, PAPER, { slip: 1.4, under: PAPER }).tone(s, mix(PAPER, PINK, 0.7), (x, y) => 0.6 * Math.max(0, (x * 0.3 + y - 6) / 90)).line(s, 7, { closed: true, press: 0.35 });
  }, 1.1);
  at.add('blob', [-30, -30, 32, 32], (p) => void p.solid(ell(0, 0, 22, 19, 0.3), PAPER, 5.6, { shade: 0.3, slip: 0.4 }));
  at.add('star', [-62, -62, 64, 64], (p) => void p.solid(starry(13, 54, 41, 0.06), TOMATO, 6, { shade: 0.5, slip: 0.7 }), 1.25);
  // The horn, and the wooden pear at the end of its cord. The cord comes out at the origin of the first, and ends at that of the second.
  at.add('horn', [-92, -46, 66, 26], (p) => {
    p.line([-8, -60, -8, -12], 15, { ends: [1, 1] }).line([-8, -60, -8, -12], 6, { ends: [1, 1], color: PAPER });
    p.solid([14, -24, 34, -34, 52, -24, 56, -10, 46, 4, 28, 6, 14, -2], INK, 6, { shade: 0, slip: 0 }).line([24, -22, 36, -26, 44, -22], 4, { color: mix(INK, PINK, 0.5), ends: [0.3, 0.3] });
    const s = [-76, -38, -76, -38, -50, -24, -20, -20, 18, -20, 18, -20, 18, -4, 18, -4, -20, -4, -50, 0, -76, 14, -76, 14];
    p.solid(s, SUNFLOWER, 6.5, { shade: 0.65 }).solid(ell(-77, -12, 9, 27), GOLD, 6, { shade: 0.4 }).line([-46, -16, -20, -13, 6, -13], 3.4, { color: PAPER, ends: [0.3, 0.3] });
  }, 1.2);
  at.add('pear', [-50, -14, 52, 104], (p) => {
    const s = [0, 0, 11, 5, 15, 22, 33, 42, 40, 64, 30, 86, 0, 94, -30, 86, -40, 64, -33, 42, -15, 22, -11, 5];
    p.solid(s, TOMATO, 7, { shade: 0.6 }).line([-25, 48, -29, 62, -23, 75], 5, { color: mix(TOMATO, PAPER, 0.75), ends: [0.3, 0.3] });
    p.line([-13, 20, 0, 24, 13, 20], 8, { color: SUNFLOWER, ends: [1, 1] }).line([-13, 15, 0, 19, 14, 15], 2.6, { ends: [1, 1] }).line([-16, 26, 0, 30, 17, 26], 2.6, { ends: [1, 1] });
    p.text('GO!', 1, 73, 36, PAPER, { outline: 3, shadow: 2.6 });
  }, 1.35);
  at.add('pause', [-44, -44, 46, 46], (p) => {
    p.solid(ell(0, 0, 34, 34, 0, 18), TURQUOISE, 6.5, { shade: 0.5 }).line(ell(0, 0, 25.5, 25.5, 0, 18), 3.4, { closed: true, press: 0, color: PAPER });
    for (const x of [-7.5, 7.5]) p.line([x, -11, x, 11], 8.5, { ends: [1, 1], color: PAPER });
  }, 1.4);
  // The brush stroke under the big number.
  at.add('stroke', [-150, -28, 150, 28], (p) => {
    const s = [-138, -10, -90, -18, 20, -19, 132, -15, 141, -2, 134, 12, 60, 17, -60, 18, -130, 15, -142, 4];
    p.fill(s, TOMATO, { slip: 0 }).tone(s, toned(TOMATO), (x) => 0.5 * Math.max(0, x / 140), { slip: 0 });
    for (const [x, y, l] of [[-140, -4, 22], [118, -8, 24], [104, 8, 36], [-120, 11, 26]] as const) p.line([x, y, x + l, y - 1], 3, { color: PAPER, ends: [0.2, 0.2] });
  }, 0.9);
  // And what of it is not painted yet: the bus has room.
  at.add('trough', [-154, -32, 154, 32], (p) => {
    const s = [-140, -11, -90, -20, 20, -21, 134, -17, 144, -2, 136, 14, 60, 19, -60, 20, -132, 17, -145, 4];
    p.solid(s, DEEP, 5, { shade: 0, slip: 0 });
  }, 0.9);
  at.add('drop', [-13, -22, 14, 16], (p) => void p.solid([0, -16, 5, -5, 8, 3, 0, 10, -8, 3, -5, -5], mix(TURQUOISE, PAPER, 0.62), 4, { shade: 0.3, slip: 0.3 }).line([-3, 0, -3, 4], 2.4, { color: PAPER, ends: [0.4, 0.4] }));
  at.add('glint', [-28, -28, 28, 28], (p) => {
    const s = [0, -22, 0, -22, 5, -5, 22, 0, 22, 0, 5, 5, 0, 22, 0, 22, -5, 5, -22, 0, -22, 0, -5, -5];
    p.fill(s, PAPER, { slip: 0 }).line(s, 4, { closed: true, press: 0 });
  });
  // Round whatever has the focus of the keyboard: a stroke of chalk, not quite closed.
  at.add('ring', [-78, -78, 80, 80], (p) => {
    const s = arc(0, 0, 62, 62, -2.2, 4.25, 22).map((v, i) => v * (1 + 0.03 * Math.sin(i * 1.7)));
    p.line(s, 12, { ends: [0.5, 0.3] }).line(s, 6.4, { ends: [0.4, 0.2], color: SUNFLOWER });
  });
  at.add('nail', [-9, -9, 10, 10], (p) => void p.solid(ell(0, 0, 5), DEEP, 3, { shade: 0, slip: 0 }));
}
