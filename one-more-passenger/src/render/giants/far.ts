import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import { curve, ell, noise1, Painter, PicAtlas, type Pic } from '../ink.ts';
import { INK, PAPER } from '../palette.ts';
import { artOf } from './art/index.ts';
import { townsfolk } from './folk.ts';
import { Kit, opening, openAt, W } from './kit.ts';
import { GIANTS, type EyeArt, type GiantArt, type GiantKind, type Stage } from './types.ts';

/**
 * The ten giants far away, on the horizon or on a map: one still of each, about 200 units long, from the same drawings with bolder lines
 * and larger eyes. Nothing in them moves; bob, lean or squash the whole picture instead. All ten on one sheet.
 */
export const FAR_LONG = 200;

type Out = { x: number; y: number };

/** Flags and masts beyond the box of a giant, in its units. */
const SPARE = 120;

/** Draws one giant round about the middle of its foot. `q` = how small it is. */
class Still {
  private readonly k: Kit;
  private readonly aside: HTMLCanvasElement;

  constructor(
    private readonly p: Painter,
    private readonly art: GiantArt,
    private readonly bold: number,
  ) {
    this.k = new Kit(p, bold);
    this.aside = document.createElement('canvas');
  }

  /** Faces are small and full of lines: thinner ones for them. */
  private get fine(): number {
    return this.bold * 0.62;
  }

  /** On a sheet of its own first: windows are holes, and may not go through what lies behind. */
  private over(draw: (k: Kit) => void, x = 0, y = 0, sx = 1, sy = sx, rot = 0, bold = this.bold): void {
    const { g } = this.p;
    const m = g.getTransform();
    const { aside } = this;
    // No larger than the giant and what hangs on it: the sheet has nine others.
    const [l, t, r, b] = this.art.box;
    const corners = [[l - SPARE, t - SPARE], [r + SPARE, t - SPARE], [r + SPARE, b + SPARE], [l - SPARE, b + SPARE]].map(([u, v]) => m.transformPoint({ x: u!, y: v! }));
    const [xs, ys] = [corners.map((c) => c.x), corners.map((c) => c.y)];
    const [x0, y0] = [Math.max(0, Math.floor(Math.min(...xs))), Math.max(0, Math.floor(Math.min(...ys)))];
    aside.width = Math.max(1, Math.min(g.canvas.width, Math.ceil(Math.max(...xs))) - x0);
    aside.height = Math.max(1, Math.min(g.canvas.height, Math.ceil(Math.max(...ys))) - y0);
    const h = aside.getContext('2d')!;
    h.setTransform(new DOMMatrix([m.a, m.b, m.c, m.d, m.e - x0, m.f - y0]));
    h.translate(x, y);
    h.rotate(rot);
    h.scale(sx, sy);
    draw(new Kit(new Painter(h, this.p.scale), bold));
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(aside, x0, y0);
    g.restore();
  }

  paint(): void {
    const { art, k } = this;
    const asleep = art.kind === 'campus';
    const stage = this.stage(asleep);
    art.under?.(stage);
    for (const d of art.back) d(k);
    this.folk(false);
    this.over((q) => art.front.forEach((d) => d(q)));
    k.p.line(curve(art.outline, true, 6), W * 1.1, { closed: true, press: 0.3 });
    art.mid?.(stage);
    this.folk(true);
    for (const h of art.hangs ?? []) this.more(h.pic, h.x, h.y);
    const m = art.mouth;
    this.over((q) => m.draw(q, asleep ? 'sleep' : (art.manner?.mouth ?? 'smile')), m.x, m.y, 1.12, 1.12, 0, this.fine);
    art.eyes.forEach((e, i) => this.eye(e, i, asleep));
    art.over?.(stage);
  }

  private eye(e: EyeArt, i: number, asleep: boolean): void {
    const { art } = this;
    const { top = 0.16, brow = 0, tilt = 0, cocked = 0 } = art.manner ?? {};
    const own = 1.16;
    const lid = asleep ? 0.98 : top;
    const side = i ? 1 : -1;
    this.over((q) => {
      art.eye.glass(q);
      const { g } = q.p;
      g.save();
      g.translate(e.rx * 0.22, e.ry * 0.12);
      art.pupil(q);
      g.restore();
      const edge = -e.ry + 2 * e.ry * lid;
      if (lid > 0.03) {
        g.save();
        g.beginPath();
        g.rect(-e.rx * 1.2, -e.ry * 1.2, e.rx * 2.4, e.ry * 0.2 + 2 * e.ry * lid);
        g.clip();
        art.eye.lid(q);
        g.restore();
        const half = openAt(e.shape, edge / e.ry) * e.rx;
        q.line([-half, edge, 0, edge + 2, half, edge], 8, [1, 1]);
      }
      // What hangs over the frame is cut off before the frame comes.
      const o = opening(e.shape, e.rx * 1.06, e.ry * 1.06);
      g.globalCompositeOperation = 'destination-in';
      q.flat(o, INK);
      g.globalCompositeOperation = 'source-over';
    }, e.x, e.y, own, own, 0, this.fine);
    this.over(art.eye.rim, e.x, e.y, own, own, 0, this.fine);
    this.over(art.brow, e.x, e.y + art.browAt * own + brow - (i ? cocked : 0), -side, 1, tilt * side, this.fine);
  }

  /** Only faces: a skin, two eyes, sometimes something on the head. */
  private folk(over: boolean): void {
    const { art, k } = this;
    let who = 0;
    for (const r of art.rows) {
      who += 5;
      for (let i = 0; i < r.n; i++) {
        who++;
        if ((r.over ?? false) !== over || r.skip?.includes(i) || r.r < 5) continue;
        const t = r.n > 1 ? i / (r.n - 1) : 0.5;
        const x = r.at[0] + (r.at[2] - r.at[0]) * t;
        const y = r.at[1] + (r.at[3] - r.at[1]) * t + (r.sag ?? 0) * 4 * t * (1 - t);
        const look = townsfolk(art.theme, (who * 5) % 14);
        const [a, b] = [r.r * 0.98, r.r * 1.06];
        k.flat(ell(x, y, a + 5, b + 5, 0, 10), INK).flat(ell(x, y, a, b, 0, 10), look.skin);
        k.flat([x - a, y + b * 0.3, x - a, y + b * 0.3, x + a, y + b * 0.3, x + a, y + b * 0.3, x + a * 0.7, y + b, x - a * 0.7, y + b], look.clothes.a);
        if (look.hat || look.hair) k.flat([x - a * 1.05, y - b * 0.42, x - a * 1.05, y - b * 0.42, x - a * 0.7, y - b * 1.1, x, y - b * 1.26, x + a * 0.7, y - b * 1.1, x + a * 1.05, y - b * 0.42, x + a * 1.05, y - b * 0.42], look.hat ? look.hat.a : look.hairColor);
        const turn = noise1(who * 1.7 + 0.4, 5) * r.r * 0.3;
        for (const e of [-1, 1]) k.flat(ell(x + turn + e * r.r * 0.36, y - r.r * 0.12, r.r * 0.32, r.r * 0.36, 0, 8), PAPER).dot(x + turn * 1.3 + e * r.r * 0.36, y - r.r * 0.08, r.r * 0.17);
      }
    }
  }

  private more(name: string, x: number, y: number, o: { sx?: number; sy?: number; rot?: number } = {}): void {
    const m = this.art.more?.[name];
    if (m) this.over(m.draw, x, y, o.sx ?? 1, o.sy ?? o.sx ?? 1, o.rot ?? 0);
  }

  /** The stage of a giant that stands still: things lie where they belong, and nothing flies. */
  private stage(asleep: boolean): Stage {
    const lay = (n: string, x: number, y: number, o?: { sx?: number; sy?: number; rot?: number }): void => this.more(n, x, y, o);
    return {
      time: 0.3, dt: 0, pose: { x: 0, y: 0 }, mood: asleep ? 'asleep' : 'calm',
      body: { at: (x: number, y: number, o: Out) => void ((o.x = x), (o.y = y)), spot: (x: number, y: number, o: Out & { angle: number }) => void ((o.x = x), (o.y = y), (o.angle = 0)) } as unknown as Stage['body'],
      lay, pin: lay, put: (n, x, y, rot, size) => this.more(n, x, y, { rot, sx: size }),
      bend: () => {}, fly: () => {}, every: () => false,
      rope: (pts, w, color) => void this.k.line(pts, w, [1, 1], color),
      glide: (_id, to) => to,
    };
  }
}

/** How much of the full size: every giant is as long as the others, towers as high. */
export function farSize(kind: GiantKind): number {
  const [x0, y0, x1, y1] = artOf(kind).box;
  return FAR_LONG / Math.max(x1 - x0 - 100, (y1 - y0 - 60) * 0.82);
}

/** Orders all ten; `scale` = pixels per unit. The canvas is finished when the print shop is. */
export function paintFarGiants(scale = 2): { canvas: HTMLCanvasElement; pics: Record<GiantKind, Pic> } {
  const atlas = new PicAtlas<GiantKind>();
  for (const kind of GIANTS) {
    const art = artOf(kind);
    const q = farSize(kind);
    const box = art.box.map((v) => v * q) as [number, number, number, number];
    atlas.add(kind, box, (p) => {
      p.g.scale(q, q);
      new Still(new Painter(p.g, p.scale * q), art, 0.35 / q).paint();
    });
  }
  return { canvas: atlas.print(1024, scale), pics: atlas.pics };
}

let cache: Record<GiantKind, Texture> | null = null;
/** One texture each, for sprites: they stand on the middle of their foot. Order them while the print shop is open. */
export function farGiants(): Readonly<Record<GiantKind, Texture>> {
  if (cache) return cache;
  const scale = 2;
  const { canvas, pics } = paintFarGiants(scale);
  const source = new CanvasSource({ resource: canvas, resolution: 1, scaleMode: 'linear', autoGenerateMipmaps: true });
  cache = {} as Record<GiantKind, Texture>;
  for (const kind of GIANTS) {
    const { box, uv } = pics[kind];
    const [w, h] = [canvas.width, canvas.height];
    const frame = new Rectangle(uv[0] * w, uv[1] * h, (uv[2] - uv[0]) * w, (uv[3] - uv[1]) * h);
    cache[kind] = new Texture({ source, frame, orig: new Rectangle(0, 0, box[2] - box[0], box[3] - box[1]), defaultAnchor: { x: -box[0] / (box[2] - box[0]), y: -box[1] / (box[3] - box[1]) } });
  }
  return cache;
}
