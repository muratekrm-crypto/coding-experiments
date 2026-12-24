import { CanvasSource, type TextureSource } from 'pixi.js';
import { STAMPS, type StampId } from '../../core/data/stamps.ts';
import { ell, Painter, poly, printShop, type Pic } from '../../render/ink.ts';
import { css, INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { Desk, WINDOW } from './desk.ts';
import { STAMP_ART } from './pictures.ts';
import { ScrapBox } from './scraps.ts';

/** A whole stamp with its teeth, round about (0, 0). */
export const STAMP = { w: 212, h: 232 } as const;
/** Pixels for each unit, of the stamps and of the silhouettes. */
const FINE = 1.1;
const COARSE = 0.6;
const GAP = 4;
const W = 2048;

export interface StampSheet {
  source: TextureSource;
  stamp: Record<StampId, Pic>;
  /** What is on it, without its ground: washed in one colour (`InkBatch.wash`) it is a silhouette. */
  shape: Record<StampId, Pic>;
  /** Three postmarks, to lie over them, and the star for new ones. */
  marks: readonly Pic[];
  fresh: Pic;
}

export const NEW = [-46, -46, 46, 46] as const;
/** The little star on what has not been looked at yet. */
export function paintNew(p: Painter): void {
  const s: number[] = [];
  for (let i = 0; i < 20; i++) {
    const [a, r] = [(i / 20) * 6.283, i % 2 ? 27 : 40];
    s.push(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r);
  }
  p.solid(s, SUNFLOWER, 5.5, { shade: 0.4 }).text('!', 0, 15, 42, TOMATO);
}

const MARK = [-62, -46, 112, 46] as const;
/** A postmark: two rings with a wave behind them, printed thin. In the middle three buses, or what three strokes make of them. */
function paintMark(p: Painter, i: number): void {
  const c = mix(INK, TURQUOISE, 0.2);
  p.line(ell(0, 0, 40, 40, 0, 18), 4.6, { closed: true, press: 0, uneven: 0.7, color: c }).line(ell(0, 0, 25, 25, 0, 14), 3, { closed: true, press: 0, uneven: 0.7, color: c });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * 6.283 + i;
    p.line([Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * 35, Math.sin(a) * 35], 3.4, { ends: [1, 1], color: c });
  }
  for (let k = -2; k <= 2; k++) p.line([42, k * 11, 58, k * 11 - 5, 74, k * 11 + 5, 90, k * 11 - 5, 106, k * 11], 3.2, { uneven: 0.7, ends: [1, 0.2], color: c });
  p.line([-14, 7, -14, -8, 4, -8, 8, 0, 14, 1, 14, 7, -14, 7], 3.2, { ends: [1, 1], color: c }).blot(ell(-7, 9, 3.4), c).blot(ell(8, 9, 3.4), c);
}

/** The outline with its teeth: bites all round, and a thin line, so that it stands out from the paper it is stuck on. */
function teeth(p: Painter): void {
  const { g } = p;
  const [w, h, r] = [STAMP.w / 2 - 4, STAMP.h / 2 - 4, 5.2];
  g.beginPath();
  g.moveTo(-w, -h);
  // Along one side; the bites go inwards.
  const side = (x0: number, y0: number, dx: number, dy: number, long: number, n: number): void => {
    const a = Math.atan2(dy, dx);
    for (let i = 0; i < n; i++) {
      const d = ((i + 0.5) * long) / n;
      g.lineTo(x0 + dx * (d - r), y0 + dy * (d - r));
      g.arc(x0 + dx * d, y0 + dy * d, r, a + Math.PI, a, true);
    }
    g.lineTo(x0 + dx * long, y0 + dy * long);
  };
  side(-w, -h, 1, 0, 2 * w, 12);
  side(w, -h, 0, 1, 2 * h, 13);
  side(w, h, -1, 0, 2 * w, 12);
  side(-w, h, 0, -1, 2 * h, 13);
  g.closePath();
  g.save();
  g.translate(3, 3.4);
  g.fillStyle = css(mix(INK, SUNFLOWER, 0.4));
  g.fill();
  g.restore();
  g.fillStyle = css(PAPER);
  g.fill();
  g.strokeStyle = css(mix(INK, SUNFLOWER, 0.3));
  g.lineWidth = 2;
  g.stroke();
}

/** All stamps and their silhouettes on one sheet. It is painted by the print shop, one stamp for each job (`printShop.apart` to do it with patience). */
export function paintStamps(): StampSheet {
  const cell = [Math.ceil(STAMP.w * FINE) + GAP, Math.ceil(STAMP.h * FINE) + GAP] as const;
  const small = [Math.ceil(WINDOW.w * COARSE) + GAP, Math.ceil(WINDOW.h * COARSE) + GAP] as const;
  const across = Math.floor((W - GAP) / cell[0]);
  const many = Math.floor((W - GAP) / small[0]);
  // Two cells more, for what lies on the stamps.
  const top = Math.ceil((STAMPS.length + 2) / across) * cell[1] + GAP;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = Math.ceil((top + Math.ceil(STAMPS.length / many) * small[1]) / 64) * 64;
  const g = canvas.getContext('2d')!;
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true });
  const extra = (n: number, box: readonly [number, number, number, number], draw: (p: Painter) => void): Pic => {
    const i = STAMPS.length + Math.floor(n / 2);
    const [x, y] = [GAP + (i % across) * cell[0], GAP + Math.floor(i / across) * cell[1] + (n % 2) * Math.floor(cell[1] / 2)];
    const [w, h] = [(box[2] - box[0]) * FINE, (box[3] - box[1]) * FINE];
    printShop.order(() => {
      g.save();
      g.translate(x - box[0] * FINE, y - box[1] * FINE);
      g.scale(FINE, FINE);
      draw(new Painter(g, FINE));
      g.restore();
    });
    return { box, uv: [x / W, y / canvas.height, (x + w) / W, (y + h) / canvas.height] };
  };
  const out: StampSheet = { source, stamp: {} as Record<StampId, Pic>, shape: {} as Record<StampId, Pic>, marks: [0, 1, 2].map((i) => extra(i, MARK, (p) => paintMark(p, i))), fresh: extra(3, NEW, paintNew) };

  // Orders its own sheets first.
  const box = new ScrapBox();
  // The picture without its ground comes on a sheet of its own first: so it gives the stamp and the silhouette at one go.
  let aside: CanvasRenderingContext2D | null = null;
  const [ww, wh] = [Math.ceil(WINDOW.w * FINE), Math.ceil(WINDOW.h * FINE)];
  printShop.order(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [ww, wh];
    aside = c.getContext('2d')!;
  });
  STAMPS.forEach(({ id }, i) => {
    const [x, y] = [GAP + (i % across) * cell[0], GAP + Math.floor(i / across) * cell[1]];
    const [w, h] = [STAMP.w * FINE, STAMP.h * FINE];
    out.stamp[id] = { box: [-STAMP.w / 2, -STAMP.h / 2, STAMP.w / 2, STAMP.h / 2], uv: [x / W, y / canvas.height, (x + w) / W, (y + h) / canvas.height] };
    const [sx, sy] = [GAP + (i % many) * small[0], top + Math.floor(i / many) * small[1]];
    const [sw, sh] = [WINDOW.w * COARSE, WINDOW.h * COARSE];
    out.shape[id] = { box: [-WINDOW.w / 2, -WINDOW.h / 2, WINDOW.w / 2, WINDOW.h / 2], uv: [sx / W, sy / canvas.height, (sx + sw) / W, (sy + sh) / canvas.height] };
    printShop.order(() => {
      const art = STAMP_ART[id];
      const a = aside!;
      a.setTransform(1, 0, 0, 1, 0, 0);
      a.clearRect(0, 0, ww, wh);
      a.setTransform(FINE, 0, 0, FINE, (WINDOW.w / 2) * FINE, (WINDOW.h / 2) * FINE);
      art.draw(new Desk(new Painter(a, FINE), box));

      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.translate(x + w / 2, y + h / 2);
      g.scale(FINE, FINE);
      const p = new Painter(g, FINE);
      teeth(p);
      const [hw, hh] = [WINDOW.w / 2, WINDOW.h / 2];
      g.save();
      g.beginPath();
      g.rect(-hw, -hh, WINDOW.w, WINDOW.h);
      g.clip();
      art.ground(new Desk(p, box));
      g.drawImage(a.canvas, -hw, -hh, WINDOW.w, WINDOW.h);
      g.restore();
      p.line(poly(-hw, -hh, hw, -hh, hw, hh, -hw, hh), 4.5, { closed: true, press: 0 });
      g.restore();

      g.drawImage(a.canvas, sx, sy, sw, sh);
    });
  });
  printShop.order(() => {
    box.close();
    aside = null;
    source.update();
  });
  return out;
}
