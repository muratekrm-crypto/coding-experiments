import type { CityGlance } from '../../core/index.ts';
import type { InkBatch } from '../../render/ink.ts';
import { approach } from '../../engine/spring.ts';
import { clamp01, inRect, type Rect, slice } from '../kit.ts';
import { FIGURE, type MapArt } from './art.ts';

/** Whole numbers with commas, right in the middle of `x`. */
export function drawCount(b: InkBatch, art: MapArt, n: number, x: number, y: number, size: number, hop: (i: number) => number = () => 0): void {
  const text = Math.max(0, Math.round(n)).toLocaleString('en-US');
  const k = size / FIGURE;
  let w = 0;
  for (const c of text) w += art.advance.get(c) ?? 0;
  let at = x - (w * k) / 2;
  [...text].forEach((c, i) => {
    b.pic(art.pic[`n${c}`]!, { x: at, y: y - hop(i), sx: k });
    at += (art.advance.get(c) ?? 0) * k;
  });
}

/**
 * The map when it is folded: a small plate for the corner that can always be seen. Ten houses, one for each district, as high as it has
 * people and as bright as many of them are still at home; and the number of all who are outside. A click on it opens the map.
 */
export class OutsidePlate {
  /** Its middle, in the units of the Hud, and its size against 1080p. */
  readonly at = { x: 0, y: 0, scale: 1 };
  hot = false;
  /** The tin with its key hangs on it: not while it is held up at the end, for there is nothing to open. */
  key = true;
  private shown = NaN;
  private bump = 0;
  private readonly full: number[] = [];

  get rect(): Rect {
    const { x, y, scale } = this.at;
    return { x: x - 158 * scale, y: y - 54 * scale, width: 316 * scale, height: 108 * scale };
  }
  over(x: number, y: number): boolean {
    return inRect(this.rect, x, y);
  }
  update(dt: number, city: CityGlance): void {
    if (Number.isNaN(this.shown)) this.shown = city.outside;
    if (city.outside < this.shown - 50) this.bump = 1;
    this.shown = Math.abs(this.shown - city.outside) < 1 ? city.outside : approach(this.shown, city.outside, 0.12, dt);
    this.bump = Math.max(0, this.bump - dt * 3);
    city.map.forEach((p, i) => (this.full[i] = approach(this.full[i] ?? 1 - p.aboard / p.people, 1 - p.aboard / p.people, 0.15, dt)));
  }
  draw(b: InkBatch, art: MapArt, city: CityGlance): void {
    const { x, y } = this.at;
    const s = this.at.scale * (this.hot ? 1.05 : 1) * (1 + 0.03 * this.bump);
    b.pic(art.pic.plate!, { x, y, sx: s });
    city.map.forEach((p, i) => {
      const at = { x: x + (-132 + i * 12.6) * s, y: y + 34 * s, sx: 0.54 * s, sy: s * (0.16 + 0.52 * Math.sqrt(p.people / 210_000)) };
      b.pic(art.pic.houseDark!, at);
      const full = clamp01(this.full[i] ?? 0);
      if (full > 0.002) b.pic(slice(art.pic.houseLit!, 1 - full, 1), at);
    });
    drawCount(b, art, this.shown, x + 66 * s, y + 5 * s, 39 * s);
    b.pic(art.pic.plateText!, { x: x + 66 * s, y: y + 34 * s, sx: s });
    if (this.key) b.pic(art.pic.plateKey!, { x: x + 154 * s, y: y + 48 * s, sx: s, rot: 0.06 });
  }
}
