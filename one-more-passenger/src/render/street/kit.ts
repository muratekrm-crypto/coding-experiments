import { away, type Brush, curve, ell, LIGHT, noise1, Painter, pathOf, poly, type Pts, rrect, toned } from '../ink.ts';
import { css, INK, mix, PAPER, SUNFLOWER, TOMATO } from '../palette.ts';

/**
 * The brush of `ink.ts` in longer strides: the same hand and weight, ten times as fast. A street has thousands of lines, and
 * most of them are far away.
 */
class StreetPainter extends Painter {
  private lines = 3;
  override line(pts: Pts, w: number, o: Omit<Brush, 'w'> & { color?: number } = {}): this {
    const { closed = false, uneven = 0.2, press = closed ? 0.28 : 0, seed = this.lines++, color = INK } = o;
    const ends = closed ? null : (o.ends ?? [0.55, 0.45]);
    const raw = curve(pts, closed, 8);
    if (closed) raw.push(raw[0]!, raw[1]!);
    // Drop points that lie closer than one stride, but never a corner.
    const stride = Math.max(1.6, w * 0.55);
    const s: number[] = [raw[0]!, raw[1]!];
    for (let i = 2; i < raw.length; i += 2) {
      const [ax, ay] = [s[s.length - 2]!, s[s.length - 1]!];
      const [dx, dy] = [raw[i]! - ax, raw[i + 1]! - ay];
      const d = Math.hypot(dx, dy);
      const next = i + 2 < raw.length ? Math.abs(Math.atan2(raw[i + 3]! - raw[i + 1]!, raw[i + 2]! - raw[i]!) - Math.atan2(dy, dx)) : 9;
      if (d < stride && next < 0.3) continue;
      const n = Math.max(1, Math.round(d / (w * 2.4)));
      for (let k = 1; k <= n; k++) s.push(ax + (dx * k) / n, ay + (dy * k) / n);
    }
    let total = 0;
    for (let i = 2; i < s.length; i += 2) total += Math.hypot(s[i]! - s[i - 2]!, s[i + 1]! - s[i - 1]!);
    const { g } = this;
    g.beginPath();
    const reach = Math.min(total * 0.45, w * 6);
    const n = s.length / 2;
    let [dist, px, py, pr, pa] = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const [x, y] = [s[i * 2]!, s[i * 2 + 1]!];
      if (i) dist += Math.hypot(x - px, y - py);
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      const [tx, ty] = [s[b * 2]! - s[a * 2]!, s[b * 2 + 1]! - s[a * 2 + 1]!];
      const len = Math.hypot(tx, ty) || 1;
      let r = 0.5 * w * (1 + uneven * noise1(dist / (w * 5), seed));
      if (press) r *= 1 - press * ((ty / len) * LIGHT.x - (tx / len) * LIGHT.y);
      if (ends) r *= (ends[0] + (1 - ends[0]) * Math.sqrt(Math.min(1, dist / reach))) * (ends[1] + (1 - ends[1]) * Math.sqrt(Math.min(1, Math.max(0, total - dist) / reach)));
      const dir = i ? Math.atan2(y - py, x - px) : 0;
      if (i) {
        const [ux, uy] = [-Math.sin(dir), Math.cos(dir)];
        g.moveTo(px + ux * pr, py + uy * pr);
        g.lineTo(px - ux * pr, py - uy * pr);
        g.lineTo(x - ux * r, y - uy * r);
        g.lineTo(x + ux * r, y + uy * r);
        g.closePath();
        // A round joint only where the line turns.
        if (i > 1 && Math.abs(Math.sin((dir - pa) / 2)) > 0.04) {
          g.moveTo(px + pr, py);
          g.arc(px, py, pr, 0, Math.PI * 2);
        }
      }
      if (i === 0 || i === n - 1) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
      [px, py, pr, pa] = [x, y, r, dir];
    }
    g.fillStyle = css(color);
    g.fill();
    return this;
  }
}

/**
 * Parts for drawing streets with a Painter. A `Hand` holds the ink of a layer: things further away are drawn with a lighter,
 * thinner line, so that the bus keeps the darkest ink of the picture.
 */
export class Hand {
  readonly p: Painter;
  constructor(
    p: Painter,
    readonly ink = INK,
    readonly w = 6,
    readonly slip = 1,
  ) {
    this.p = new StreetPainter(p.g, p.scale);
  }

  line(pts: Pts, w = this.w * 0.6, ends: readonly [number, number] = [0.7, 0.6], color = this.ink): this {
    this.p.line(pts, w, { ends, color });
    return this;
  }
  edge(pts: Pts, w = this.w): this {
    this.p.line(pts, w, { closed: true, color: this.ink });
    return this;
  }
  flat(pts: Pts, color: number, slip = 0): this {
    this.p.fill(pts, color, { slip: slip * this.slip, under: null });
    return this;
  }
  /** Colour, shade, outline. */
  block(pts: Pts, color: number, o: { w?: number; shade?: number; slip?: number; tone?: (x: number, y: number) => number } = {}): this {
    this.p.fill(pts, color, { slip: (o.slip ?? 1) * this.slip });
    const tone = o.tone ?? away(pts, o.shade ?? 0.45);
    if (o.shade !== 0) this.p.tone(pts, toned(color), tone, { slip: (o.slip ?? 1) * this.slip });
    return this.edge(pts, o.w ?? this.w);
  }
  box(x: number, y: number, w: number, h: number, color: number, o: Parameters<Hand['block']>[2] = {}): this {
    return this.block(quad(x, y, w, h), color, o);
  }
  within(pts: Pts, draw: () => void): this {
    const { g } = this.p;
    g.save();
    g.clip(pathOf(pts));
    draw();
    g.restore();
    return this;
  }
  hole(pts: Pts): this {
    const { g } = this.p;
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.fill(pathOf(pts));
    g.restore();
    return this;
  }
  /** Letters as wide as fits, up to `size`. */
  text(s: string, x: number, y: number, size: number, max: number, color: number, o: { shadow?: number; outline?: number; font?: string; ink?: number } = {}): this {
    const { p } = this;
    p.g.font = `400 ${size}px "${o.font ?? 'Tabela Display'}"`;
    const k = Math.min(1, max / p.g.measureText(s).width);
    if (o.shadow && o.ink !== undefined) {
      // A shadow in the layer's own ink.
      p.text(s, x + o.shadow, y + o.shadow, size * k, o.ink, { font: o.font });
      p.text(s, x + o.shadow * 0.5, y + o.shadow * 0.5, size * k, o.ink, { font: o.font });
      p.text(s, x, y, size * k, color, { font: o.font });
    } else p.text(s, x, y, size * k, color, { ...o, slip: 0.3 });
    return this;
  }
  /** One colour over all that is painted, thinly: air between us and there. */
  haze(x: number, y: number, w: number, h: number, color: number, k: number): this {
    const { g } = this.p;
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = k;
    g.fillStyle = css(color);
    g.fillRect(x, y, w, h);
    g.restore();
    return this;
  }

  // -------------------------------------------------------------------------------------------------- things on houses

  window(x: number, y: number, w: number, h: number, o: { glass: number; frame: number; shutters?: number; arch?: boolean; pot?: number; curtain?: number; sill?: boolean }): this {
    const s = o.arch ? [x, y + h, x, y + h, x, y + h * 0.28, x + w * 0.16, y + h * 0.06, x + w / 2, y - h * 0.03, x + w * 0.84, y + h * 0.06, x + w, y + h * 0.28, x + w, y + h, x + w, y + h] : quad(x, y, w, h);
    if (o.shutters !== undefined) {
      const sw = w * 0.46;
      for (const sx of [x - sw - 1, x + w + 1]) {
        this.block(quad(sx, y + (o.arch ? h * 0.12 : 0), sw, h * (o.arch ? 0.88 : 1)), o.shutters, { w: this.w * 0.7, shade: 0.3, slip: 0.6 });
        for (let i = 1; i < 5; i++) this.line([sx + 4, y + h * (0.12 + i * 0.16), sx + sw - 4, y + h * (0.12 + i * 0.16)], this.w * 0.32, [1, 1]);
      }
    }
    this.flat(s, o.glass).within(s, () => {
      // A slanted light on the glass, as sign painters do it.
      this.flat(poly(x + w * 0.1, y + h, x + w * 0.55, y - 4, x + w * 0.8, y - 4, x + w * 0.35, y + h), mix(o.glass, PAPER, 0.45));
      if (o.curtain !== undefined) for (const k of [0, 1]) {
        const c = k ? [x + w + 2, y - 4, x + w * 0.52, y - 4, x + w * 0.62, y + h * 0.4, x + w * 0.88, y + h * 0.7, x + w + 2, y + h * 0.72] : [x - 2, y - 4, x + w * 0.48, y - 4, x + w * 0.38, y + h * 0.4, x + w * 0.12, y + h * 0.7, x - 2, y + h * 0.72];
        this.flat(c, o.curtain).line(c, this.w * 0.4, [1, 1]);
      }
    });
    this.p.line(s, this.w * 1.5, { closed: true, press: 0, color: this.ink }).line(s, this.w * 0.55, { closed: true, press: 0, color: o.frame });
    if (!o.curtain) this.line([x + w / 2, y + 4, x + w / 2, y + h - 2], this.w * 0.5, [1, 1]).line([x + 3, y + h * 0.42, x + w - 3, y + h * 0.42], this.w * 0.5, [1, 1]);
    if (o.sill !== false) this.block(quad(x - 7, y + h, w + 14, 9), o.frame, { w: this.w * 0.7, shade: 0 });
    if (o.pot !== undefined) {
      for (let i = 0; i < 3; i++) {
        const px = x + w * (0.2 + i * 0.3);
        this.flat(ell(px, y + h - 13, 10, 9), o.pot, 0.5).p.line(ell(px, y + h - 13, 10, 9), this.w * 0.5, { closed: true, color: this.ink });
        this.block(poly(px - 8, y + h - 7, px + 8, y + h - 7, px + 6, y + h + 3, px - 6, y + h + 3), mix(TOMATO, SUNFLOWER, 0.4), { w: this.w * 0.5, shade: 0 });
      }
    }
    return this;
  }

  /** Striped cloth over a shop window, with a scalloped edge. (x, y) = upper left. */
  awning(x: number, y: number, w: number, h: number, n: number, a: number, b: number): this {
    const flare = h * 0.22;
    const step = (w + flare * 2) / n;
    const lip = y + h - step * 0.42;
    const at = (i: number, low: boolean): number => (low ? x - flare + i * step : x + (i * w) / n);
    for (let i = 0; i < n; i++) {
      const s = [at(i, false), y, at(i, false), y, at(i + 1, false), y, at(i + 1, false), y, at(i + 1, true), lip, at(i + 1, true), lip, at(i + 0.5, true), lip + step * 0.5, at(i, true), lip, at(i, true), lip];
      const c = i % 2 ? b : a;
      this.flat(s, c, 0.4).p.tone(s, toned(c), (_x, yy) => 0.55 * Math.max(0, (yy - y - h * 0.35) / (h * 0.7)), { slip: 0 });
      if (i) this.line([at(i, false), y, at(i, true), lip], this.w * 0.4, [1, 1]);
    }
    const o = [x, y, x, y, x + w, y, x + w, y, x + w + flare, lip, x + w + flare, lip];
    for (let i = n - 1; i >= 0; i--) o.push(at(i + 0.5, true), lip + step * 0.5, at(i, true), lip, at(i, true), lip);
    return this.edge(o);
  }

  /** Rows of round tiles; (x, y) = lower left of the eaves, `lean` = how much the slope draws in at the top. */
  tiles(x: number, y: number, w: number, h: number, lean: number, color: number): this {
    const s = poly(x, y, x + lean, y - h, x + w - lean, y - h, x + w, y);
    this.p.fill(s, color, { slip: 0.6 });
    this.p.tone(s, toned(color), (_x, yy) => 0.15 + 0.4 * Math.max(0, (yy - y + h) / h), { slip: 0.6 });
    this.within(s, () => {
      const n = Math.round(h / 17);
      for (let r = 0; r < n; r++) {
        const yy = y - h + (r + 1) * (h / n);
        const wave: number[] = [];
        for (let i = -1; i < w / 20 + 1; i++) wave.push(x + i * 20 + (r % 2) * 10, yy - 7, x + i * 20 + 10 + (r % 2) * 10, yy);
        this.line(wave, this.w * 0.42, [1, 1]);
      }
    });
    return this.edge(s);
  }

  dish(x: number, y: number, r: number, color: number, dir = -1): this {
    this.line([x, y, x, y - r * 0.9], this.w * 0.8, [1, 1]);
    const c = [x + dir * r * 0.1, y - r * 1.9];
    this.block(ell(c[0]!, c[1]!, r * 0.62, r, dir * 0.5, 12), color, { w: this.w * 0.8, shade: 0.5 });
    return this.line([c[0]! + dir * r * 0.1, c[1]! + r * 0.1, c[0]! + dir * r * 0.95, c[1]! - r * 0.25], this.w * 0.5, [1, 1]).flat(ell(c[0]! + dir * r, c[1]! - r * 0.28, r * 0.14), this.ink);
  }

  tank(x: number, y: number, w: number, h: number, color: number): this {
    for (const k of [0.15, 0.85]) this.line([x + w * k, y + 2, x + w * k, y - 14], this.w * 0.7, [1, 1]);
    this.block(rrect(x, y - 12 - h, w, h, h * 0.3), color, { w: this.w * 0.8, shade: 0.55 });
    for (const k of [0.3, 0.7]) this.line([x + w * k, y - 10 - h, x + w * k, y - 14], this.w * 0.35, [1, 1]);
    return this;
  }

  aerial(x: number, y: number, h: number): this {
    this.line([x, y, x + 2, y - h], this.w * 0.6, [1, 0.8]);
    for (let i = 0; i < 4; i++) this.line([x - 18 + i * 3, y - h + 4 + i * 9, x + 22 - i * 3, y - h + 1 + i * 9], this.w * 0.42, [1, 1]);
    return this;
  }

  /** Air conditioner. */
  cooler(x: number, y: number, color: number): this {
    this.box(x, y, 46, 30, color, { w: this.w * 0.7, shade: 0.3, slip: 0.5 });
    this.p.line(ell(x + 17, y + 15, 9), this.w * 0.45, { closed: true, color: this.ink });
    return this.line([x + 32, y + 8, x + 41, y + 8], this.w * 0.35).line([x + 32, y + 15, x + 41, y + 15], this.w * 0.35).line([x + 32, y + 22, x + 41, y + 22], this.w * 0.35);
  }

  balcony(x: number, y: number, w: number, h: number, color: number, slab: number): this {
    for (let i = 0; i <= Math.round(w / 15); i++) {
      const xx = x + (i * w) / Math.round(w / 15);
      this.line([xx, y, xx + (i % 2 ? 4 : -4), y + h * 0.5, xx, y + h], this.w * 0.5, [1, 1], color);
    }
    this.line([x - 4, y, x + w + 4, y], this.w * 0.95, [1, 1]);
    return this.box(x - 8, y + h, w + 16, 12, slab, { w: this.w * 0.75, shade: 0 });
  }

  /** Painted board. */
  board(x: number, y: number, w: number, h: number, color: number, o: { r?: number; w?: number; shade?: number } = {}): this {
    const s = plate(x, y, w, h, o.r ?? 8);
    this.p.fill(s, color, { slip: this.slip * 0.8 });
    if (o.shade) this.p.tone(s, toned(color), away(s, o.shade), { slip: 0.8 });
    this.edge(s, o.w ?? this.w);
    return this;
  }

  /** Cracks, bricks and patches that make a wall old. */
  wear(x: number, y: number, w: number, h: number, seed: number, color: number): this {
    for (let i = 0; i < Math.round((w * h) / 9000); i++) {
      const bx = x + (noise1(i * 1.7 + 0.3, seed) * 0.5 + 0.5) * (w - 40);
      const by = y + (noise1(i * 2.1 + 0.6, seed + 3) * 0.5 + 0.5) * (h - 20);
      for (let k = 0; k < 2; k++) this.line([bx + k * 11, by + k * 10, bx + 20 + k * 11, by + k * 10], this.w * 0.42, [0.8, 0.5], color);
    }
    return this;
  }
}

export const quad = (x: number, y: number, w: number, h: number): number[] => poly(x, y, x + w, y, x + w, y + h, x, y + h);

/** A board with round corners. `rrect` swings out at the corners when one side is very long; this does not. */
export function plate(x: number, y: number, w: number, h: number, r: number): number[] {
  const k = r * 0.3;
  const e = Math.min(r * 1.8, w / 2.2, h / 2.2);
  const [a, b] = [x + w, y + h];
  const twice = (px: number, py: number): number[] => [px, py, px, py];
  return [
    ...twice(x + e, y), ...twice(a - e, y), a - k, y + k, ...twice(a, y + e), ...twice(a, b - e), a - k, b - k,
    ...twice(a - e, b), ...twice(x + e, b), x + k, b - k, ...twice(x, b - e), ...twice(x, y + e), x + k, y + k,
  ];
}

/** A lumpy round outline: crowns of trees, clouds, bushes. */
export function lumps(cx: number, cy: number, rx: number, ry: number, n: number, seed: number, depth = 0.12): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
    const step = (Math.PI * 2) / n;
    const k = 1 + 0.1 * noise1(i * 1.37 + 0.5, seed);
    const valley = 1 - depth;
    out.push(cx + Math.cos(a0) * rx * valley, cy + Math.sin(a0) * ry * valley, cx + Math.cos(a0) * rx * valley, cy + Math.sin(a0) * ry * valley);
    for (const t of [0.25, 0.5, 0.75]) {
      const a = a0 + step * t;
      const r = k * (t === 0.5 ? 1.05 : 0.99);
      out.push(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r);
    }
  }
  return out;
}

export { ell, poly, rrect };
