import { CanvasSource, type TextureSource } from 'pixi.js';
import { arc, ell, type Painter, PicAtlas, type Pic, poly, printShop, pathOf, rrect, toned } from '../../render/ink.ts';
import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { NEW, paintNew, STAMP } from './sheet.ts';

/** One page of the book, in its own units: it begins at the spine, at x = 0, and `h` is the whole height round about 0. */
export const PAGE = { w: 770, h: 880, edge: 24 } as const;
/** Six places on each page: three columns, two rows. */
export const GRID = { x: 144, y: -204, dx: 236, dy: 280, size: 0.93 } as const;
export const LEAF = mix(PAPER, SUNFLOWER, 0.2);
export const COVER = mix(TOMATO, INK, 0.3);
export const MUTED = mix(LEAF, INK, 0.82);
/** One colour for each chapter: its index tab and its headline. */
export const CHAPTER = [TOMATO, mix(PINK, TOMATO, 0.2), TURQUOISE, SUNFLOWER, mix(INK, PINK, 0.24)] as const;
export const TAB = { w: 214, h: 58 } as const;

export interface AlbumArt {
  source: TextureSource;
  pic: Record<string, Pic>;
}

const LINE = mix(LEAF, mix(SUNFLOWER, INK, 0.45), 0.42);

function page(p: Painter): void {
  const { w, h } = PAGE;
  const leaf = [0, -h / 2, 0, -h / 2, w * 0.5, -h / 2 + 2, w - 18, -h / 2, w, -h / 2 + 16, w + 2, 0, w, h / 2 - 16, w - 18, h / 2, w * 0.5, h / 2 - 2, 0, h / 2, 0, h / 2];
  p.g.fillStyle = css(LEAF);
  p.g.fill(pathOf(leaf));
  // Old paper: darker towards the edge and in the fold.
  p.tone(leaf, toned(LEAF, 0.4), (x, y) => 0.34 * Math.max(0, (Math.abs(y) / (h / 2) - 0.82) / 0.18) + 0.5 * Math.max(0, 1 - x / 60) + 0.3 * Math.max(0, (x / w - 0.93) / 0.07), { slip: 0 });
  p.line(leaf, 6, { closed: true, press: 0.2 });
}

function places(p: Painter): void {
  for (let i = 0; i < 6; i++) {
    const [x, y] = [GRID.x + (i % 3) * GRID.dx, GRID.y + Math.floor(i / 3) * GRID.dy];
    const [w, h] = [STAMP.w * GRID.size - 10, STAMP.h * GRID.size - 10];
    p.g.fillStyle = css(mix(LEAF, mix(SUNFLOWER, INK, 0.3), 0.13));
    p.g.fillRect(x - w / 2, y - h / 2, w, h);
    p.g.save();
    p.g.strokeStyle = css(LINE);
    p.g.lineWidth = 3.4;
    p.g.lineCap = 'round';
    p.g.setLineDash([10, 9]);
    p.g.strokeRect(x - w / 2, y - h / 2, w, h);
    p.g.restore();
  }
}

/** The front of the book: a ticket seller's cloth cover with a paper label. */
function cover(p: Painter): void {
  const { w, h, edge } = PAGE;
  const [x1, y1] = [w + edge, h / 2 + edge];
  const board = [-10, -y1, -10, -y1, x1 - 26, -y1, x1 - 6, -y1 + 6, x1, -y1 + 26, x1 + 2, 0, x1, y1 - 26, x1 - 6, y1 - 6, x1 - 26, y1, -10, y1, -10, y1];
  p.fill(board, COVER, { slip: 0 });
  p.tone(board, toned(COVER), (x, y) => 0.16 + 0.5 * Math.max(0, (x / x1 + y / y1 - 1) / 1), { slip: 0 });
  for (const [cx, cy, s, t] of [[x1, -y1, -1, 1], [x1, y1, -1, -1]] as const) p.solid(poly(cx, cy, cx + s * 92, cy, cx, cy + t * 92), SUNFLOWER, 6, { shade: 0.4, slip: 0 });
  p.line(board, 9, { closed: true, press: 0.2 }).line([46, -y1, 46, y1], 5, { ends: [1, 1], color: mix(COVER, INK, 0.5) });
}
function label(p: Painter): void {
  const cx = PAGE.w / 2 + 26;
  p.solid(rrect(cx - 280, -300, 560, 330, 26), PAPER, 9, { shade: 0.3 }).line(rrect(cx - 262, -282, 524, 294, 18), 4, { closed: true, press: 0, color: TOMATO });
  p.text('STAMPS', cx, -140, 116, TOMATO, { outline: 5, shadow: 6, slip: 0.4 });
  p.text('Not valid as a ticket', cx, -50, 38, INK, { font: 'Tabela Text' });
  // A bus for whoever does not read.
  p.solid([cx - 118, 250, cx - 118, 250, cx - 122, 150, cx - 96, 122, cx + 60, 122, cx + 88, 150, cx + 96, 188, cx + 124, 196, cx + 130, 250, cx + 130, 250], SUNFLOWER, 8, { shade: 0.4 });
  for (let i = 0; i < 3; i++) p.solid(rrect(cx - 100 + i * 58, 144, 46, 40, 8), mix(TURQUOISE, INK, 0.4), 5, { shade: 0, slip: 0 });
  for (const x of [-68, 74]) p.solid(ell(cx + x, 252, 26), INK, 4, { shade: 0, slip: 0 }).blot(ell(cx + x, 252, 11), PAPER);
}

function small(at: PicAtlas<string>): void {
  // Index tabs, one colour each. They stick out at the top; the foot is hidden behind the pages.
  CHAPTER.forEach((color, i) => at.add(`tab${i}`, [-TAB.w / 2 - 6, -TAB.h - 6, TAB.w / 2 + 8, 44], (p) => {
    const [w, h] = [TAB.w / 2, TAB.h];
    p.solid([-w, 60, -w, 60, -w + 4, -h + 16, -w + 18, -h, 0, -h - 2, w - 18, -h, w - 4, -h + 16, w, 60, w, 60], color, 6.5, { shade: 0.35, slip: 0.4 });
  }));
  at.add('tabshut', [-TAB.w / 2 - 6, -TAB.h - 6, TAB.w / 2 + 8, 44], (p) => {
    const [w, h] = [TAB.w / 2, TAB.h];
    p.solid([-w, 60, -w, 60, -w + 4, -h + 16, -w + 18, -h, 0, -h - 2, w - 18, -h, w - 4, -h + 16, w, 60, w, 60], mix(LEAF, INK, 0.3), 6.5, { shade: 0.35, slip: 0.4 });
  });
  at.add('new', NEW, paintNew, 1.2);
  at.add('frame', [-STAMP.w / 2 - 14, -STAMP.h / 2 - 14, STAMP.w / 2 + 14, STAMP.h / 2 + 14], (p) => void p.line(rrect(-STAMP.w / 2 - 5, -STAMP.h / 2 - 5, STAMP.w + 10, STAMP.h + 10, 12), 8, { closed: true, press: 0, uneven: 0.4, color: TOMATO }));
  at.add('secret', [-44, -62, 44, 40], (p) => void p.text('?', 0, 32, 112, mix(LEAF, mix(SUNFLOWER, INK, 0.45), 0.55)));
  at.add('close', [-36, -36, 38, 38], (p) => void p.solid(ell(0, 0, 29), TOMATO, 6.5, { shade: 0.4 }).line([-11, -11, 11, 11], 8, { ends: [1, 1], color: PAPER }).line([11, -11, -11, 11], 8, { ends: [1, 1], color: PAPER }), 1.2);
  // To the next pages. Mirrored: back.
  at.add('next', [-50, -34, 50, 36], (p) => void p.solid(poly(-40, -11, 6, -11, 6, -28, 42, 1, 6, 30, 6, 13, -40, 13), TOMATO, 6, { shade: 0.4 }), 1.2);
  // Brown paper over pages that are not to be seen yet: one strip, and the knot in the middle.
  at.add('wrap', [-20, -70, 20, 70], (p) => {
    const c = mix(mix(SUNFLOWER, TOMATO, 0.4), PAPER, 0.35);
    p.g.fillStyle = css(c);
    p.g.fillRect(-20, -58, 40, 116);
    for (const y of [-58, 58]) p.line([-30, y, 0, y, 30, y], 6, { ends: [1, 1], uneven: 0 });
    for (const y of [-34, 34]) p.line([-30, y, 0, y, 30, y], 4, { ends: [1, 1], uneven: 0, color: mix(c, INK, 0.3) });
  });
  // The booklet at the edge of the screen.
  at.add('book', [-58, -62, 60, 56], (p) => {
    p.solid(poly(-42, -44, 40, -50, 48, 42, -34, 48), mix(COVER, INK, 0.3), 6.5, { shade: 0.3 });
    p.solid(poly(-38, -38, 36, -45, 42, 34, -30, 41), LEAF, 4, { shade: 0.1, slip: 0 });
    p.solid(poly(-48, -44, 32, -51, 38, 38, -40, 46), TOMATO, 6.5, { shade: 0.45 }).line([-36, -43, -29, 43], 4.5, { ends: [1, 1] });
    p.g.save();
    p.g.translate(4, -4);
    p.g.rotate(-0.07);
    p.solid(poly(-23, -26, 23, -26, 23, 26, -23, 26), PAPER, 4, { shade: 0, slip: 0 });
    p.solid([-15, 11, -15, 11, -16, -7, -11, -12, 6, -12, 11, -3, 16, 0, 16, 11, 16, 11], SUNFLOWER, 3.6, { shade: 0.3, slip: 0 }).blot(ell(-8, 12, 5)).blot(ell(9, 12, 5));
    p.g.restore();
  }, 1.4);
  // What a new one is stamped on: the corner of a page, held into the picture.
  at.add('slip', [-10, -66, 344, 80], (p) => {
    const s = [0, -54, 0, -54, 160, -57, 318, -53, 330, -40, 332, 50, 332, 90, 332, 90, 0, 90, 0, 90];
    p.solid(s, LEAF, 6.5, { shade: 0.2, toneColor: toned(LEAF, 0.5) });
    p.g.save();
    p.g.strokeStyle = css(LINE);
    p.g.lineWidth = 3;
    p.g.setLineDash([8, 7]);
    p.g.strokeRect(17, -43, 86, 95);
    p.g.restore();
  }, 1.3);
  at.add('thump', [-90, -90, 90, 90], (p) => {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + 0.2; const r = i % 2 ? 66 : 74; p.line([Math.cos(a) * r, Math.sin(a) * r * 1.05, Math.cos(a) * (r + 13), Math.sin(a) * (r + 13) * 1.05], 6, { ends: [1, 0.4] }); }
  }, 1.1);
  at.add('pip', [-15, -17, 15, 17], (p) => void p.solid(poly(-10, -12, 10, -12, 10, 12, -10, 12), SUNFLOWER, 3.6, { shade: 0.3, slip: 0.2 }), 1.3);
  at.add('nopip', [-15, -17, 15, 17], (p) => void p.line(poly(-10, -12, 10, -12, 10, 12, -10, 12), 2.8, { closed: true, press: 0, color: LINE }), 1.3);
  at.add('swirl', [-90, -12, 90, 12], (p) => { for (const s of [-1, 1]) p.line([s * 8, 0, s * 34, -5, s * 60, 4, s * 82, -3], 4.4, { color: LINE }).blot(ell(s * 86, -3, 2), LINE); p.line(arc(0, 0, 5, 5, 0, 6.2, 9), 3, { color: LINE }); });
}

/** Everything of the book but the stamps. Painted by the print shop, in steps. */
export function paintBook(): AlbumArt {
  const at = new PicAtlas<string>();
  const { w, h, edge } = PAGE;
  at.add('page', [-4, -h / 2 - 5, w + 6, h / 2 + 5], [page, places]);
  at.add('blank', [-4, -h / 2 - 5, w + 6, h / 2 + 5], [page], 0.5);
  at.add('cover', [-16, -h / 2 - edge - 8, w + edge + 8, h / 2 + edge + 8], [cover, label]);
  at.add('board', [-16, -h / 2 - edge - 8, w + edge + 8, h / 2 + edge + 8], [cover], 0.5);
  small(at);
  const canvas = at.print(2048, 1.15);
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true });
  printShop.order(() => source.update());
  return { source, pic: at.pics };
}
