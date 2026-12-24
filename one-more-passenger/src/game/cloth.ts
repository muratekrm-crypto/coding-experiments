import { AFTER } from '../core/data/text.ts';
import { INSIDE_AFTER } from '../core/data/text3.ts';
import { Spring } from '../engine/spring.ts';
import { ell, InkBatch, PicAtlas, poly, type Painter } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { Texture } from 'pixi.js';

/** The first two belong to Act I, one to Act II, the last to Act III. */
export type Writing = 'hundred' | 'road' | 'thousands' | 'ferry';

const PIXELS = 1.4;
const SIZE: Record<Writing, readonly [number, number]> = { hundred: [450, 168], road: [660, 138], thousands: [560, 168], ferry: [820, 138] };
/** Room round the cloth for the fringe and the ink. */
const EDGE = 34;

const star = (x: number, y: number, r: number, turn = 0): number[] => {
  const out: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + turn + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.46 : r;
    // Twice the same point: a corner.
    out.push(x + Math.cos(a) * k, y + Math.sin(a) * k, x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  return out;
};

function paint(p: Painter, id: Writing): void {
  const [w, h] = SIZE[id];
  const [x0, x1] = [-w / 2, w / 2];
  // Fringe first: it hangs from under the hem.
  const n = Math.round(w / 26);
  for (let i = 0; i < n; i++) {
    const x = x0 + (w * (i + 0.5)) / n;
    p.solid(poly(x - 9, h - 6, x + 9, h - 6, x + 6.5, h + 15, x, h + 21, x - 6.5, h + 15), i % 3 === 1 ? PINK : i % 3 === 2 ? TOMATO : SUNFLOWER, 4, { shade: 0.35, slip: 0.4 });
  }
  p.solid(poly(x0, 0, x1, 0, x1 - 4, h * 0.5, x1, h, x0, h, x0 + 4, h * 0.5), TURQUOISE, 7.5, { shade: 0.45 });
  // The hem with its stitches.
  for (const y of [14, h - 14]) for (let x = x0 + 20; x < x1 - 24; x += 19) p.line([x, y, x + 10, y], 3.2, { color: PAPER, ends: [1, 1] });
  for (const x of [x0 + 13, x1 - 13]) for (let y = 22; y < h - 24; y += 19) p.line([x, y, x, y + 10], 3.2, { color: PAPER, ends: [1, 1] });
  if (id === 'hundred' || id === 'thousands') {
    const far = id === 'hundred' ? 0 : 56;
    p.text(id === 'hundred' ? '100' : '2,000', 0, 116, 122, PAPER, { shadow: 7, outline: 4, slip: 0.5 });
    p.text(AFTER.cloth, 0, 149, 32, SUNFLOWER, { shadow: 3 });
    for (const s of [-1, 1]) for (const [x, y, r, t] of [[168, 62, 25, 0.2], [184, 118, 14, -0.3], [136, 112, 10, 0.5]] as const) p.solid(star(s * (x + far), y, r, s * t), r > 20 ? TOMATO : SUNFLOWER, 4, { shade: 0.4, slip: 0.4 });
  } else {
    const words = id === 'road' ? AFTER : INSIDE_AFTER;
    p.text(words.name, 0, 76, id === 'road' ? 63 : 50, PAPER, { shadow: 6, outline: 3, slip: 0.5 });
    p.text(words.note, 0, 112, 29, mix(SUNFLOWER, PAPER, 0.35), { font: 'Tabela Text' });
  }
  for (const x of [x0 + 16, x1 - 16]) p.blot(ell(x, 12, 6)).fill(ell(x, 12, 3), PAPER, { slip: 0, under: null });
  p.flecks(x0, 0, w, h, 0.8);
}

/**
 * A painted cloth on two ropes over the street, as for a wedding or a mayor. It comes down on its ropes, waves in the wind, and goes up
 * again. Place and size are the caller's.
 */
export class Cloth {
  readonly view: InkBatch['view'];
  private readonly batch: InkBatch;
  private readonly atlas = new PicAtlas<Writing>();
  private readonly drop = new Spring(0, { freq: 1.35, damping: 0.36 });
  /** Wind: 1 = a mild day. A burst blows through it. */
  private readonly wind = new Spring(1, { freq: 0.8, damping: 0.5 });
  private which: Writing | null = null;
  private time = 0;

  constructor() {
    for (const id of ['hundred', 'road', 'thousands', 'ferry'] as const) {
      const [w, h] = SIZE[id];
      this.atlas.add(id, [-w / 2 - 12, -10, w / 2 + 12, h + EDGE], (p) => paint(p, id));
    }
    const texture = Texture.from(this.atlas.print(2048, PIXELS));
    texture.source.autoGenerateMipmaps = true;
    this.batch = new InkBatch(texture.source, 'cloth');
    this.batch.boil = 0.4;
    this.view = this.batch.view;
    this.view.visible = false;
  }

  /** What hangs there, or is on its way. */
  get writing(): Writing | null {
    return this.drop.target > 0 ? this.which : null;
  }
  size(id: Writing): readonly [number, number] {
    return SIZE[id];
  }

  hang(id: Writing): void {
    if (this.which !== id) this.drop.snap(0);
    this.which = id;
    this.drop.target = 1;
  }
  lift(): void {
    this.drop.target = 0;
  }
  gone(): void {
    this.drop.snap(0);
    this.which = null;
  }
  blow(k: number): void {
    this.wind.kick(k * 22);
  }

  /** `x, y`: the middle of its upper edge when it hangs. `k`: its size there. */
  update(dt: number, x: number, y: number, k: number): void {
    const { batch: b, drop, wind } = this;
    this.time += dt;
    drop.step(dt);
    wind.step(dt);
    if (!this.which || (drop.target === 0 && drop.value < 0.02)) {
      if (this.view.visible) {
        this.which = null;
        this.view.visible = false;
      }
      return;
    }
    const t = this.time;
    const [w, h] = SIZE[this.which];
    const up = (1 - drop.value) * (h + EDGE + 190);
    const blow = Math.max(0.4, wind.value);
    const lean = 0.012 * Math.sin(t * 0.9) * blow;
    const map = (px: number, py: number, o: { x: number; y: number }): void => {
      const u = (2 * px) / w;
      const v = Math.max(0, py) / h;
      // Heavy cloth: it hangs through between the ropes, and a wave runs along the lower edge.
      const sag = 15 * (1 - u * u);
      const wave = Math.sin(px * 0.013 - t * 2.3) * 7 * v * blow + Math.sin(px * 0.031 - t * 3.7 + 1) * 2.4 * v * blow;
      const side = Math.sin(py * 0.02 + t * 1.9) * 4 * v * blow + lean * py * 3;
      o.x = x + (px + side) * k;
      o.y = y + (py + sag + wave - up + u * 6 * lean * 60) * k;
    };
    b.begin(x, y);
    const p = { x: 0, y: 0 };
    for (const s of [-1, 1]) {
      map(s * (w / 2 - 16), 12, p);
      const rope = [p.x + s * 120 * k, p.y - 330 * k, p.x + s * 50 * k, p.y - 140 * k, p.x, p.y];
      b.ribbon(rope, 5.5 * k, INK);
      b.ribbon(rope, 2.4 * k, mix(PAPER, SUNFLOWER, 0.5));
    }
    b.bent(this.atlas.pics[this.which], 20, 3, map);
    b.end(t);
  }

  destroy(): void {
    this.batch.destroy();
  }
}
