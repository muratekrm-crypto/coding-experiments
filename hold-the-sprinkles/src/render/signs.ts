// Text in the world (signs, the tickets on the rail, the flag by the last
// sprinkle) is drawn into one canvas and used as a texture. The canvas is
// redrawn when the fonts have loaded and whenever the language changes.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

export interface AtlasRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

type DrawFn = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export const FONT_DISPLAY = '"Barlow Condensed"';
export const FONT_BODY = '"Atkinson Hyperlegible Next"';
export const FONT_MONO = '"IBM Plex Mono"';

const SIZE = 1024;

export class SignAtlas {
  readonly canvas: HTMLCanvasElement;
  readonly texture: CanvasTexture;
  private readonly g: CanvasRenderingContext2D;
  private readonly entries: { x: number; y: number; w: number; h: number; draw: DrawFn }[] = [];
  private shelfX = 2;
  private shelfY = 2;
  private shelfH = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    const g = this.canvas.getContext('2d');
    if (!g) throw new Error('no 2D canvas for the sign atlas');
    this.g = g;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.anisotropy = 4;
  }

  /** Forget every entry (the world, and so the signs, are being rebuilt). */
  clear(): void {
    this.entries.length = 0;
    this.shelfX = 2;
    this.shelfY = 2;
    this.shelfH = 0;
  }

  /** Reserve a rectangle of w x h pixels and remember how to draw it. */
  add(w: number, h: number, draw: DrawFn): AtlasRect {
    if (this.shelfX + w + 2 > SIZE) {
      this.shelfX = 2;
      this.shelfY += this.shelfH + 4;
      this.shelfH = 0;
    }
    if (this.shelfY + h + 2 > SIZE) throw new Error('sign atlas is full');
    const x = this.shelfX;
    const y = this.shelfY;
    this.shelfX += w + 4;
    if (h > this.shelfH) this.shelfH = h;
    this.entries.push({ x, y, w, h, draw });
    // v runs upward in the texture; the canvas has its origin at the top.
    return { u0: x / SIZE, v0: 1 - (y + h) / SIZE, u1: (x + w) / SIZE, v1: 1 - y / SIZE };
  }

  redraw(): void {
    const g = this.g;
    g.clearRect(0, 0, SIZE, SIZE);
    for (const e of this.entries) {
      g.save();
      g.translate(e.x, e.y);
      g.beginPath();
      g.rect(0, 0, e.w, e.h);
      g.clip();
      e.draw(g, e.w, e.h);
      g.restore();
    }
    this.texture.needsUpdate = true;
  }
}

/**
 * Draw centred lines of text as large as fits the box (signs are objects in
 * the world, so they size their lettering to the board).
 */
export function fitText(
  g: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number,
  opts: { font: string; weight: number; color: string; maxSize: number; pad?: number; lineGap?: number; firstBold?: boolean; align?: 'center' | 'left' },
): void {
  const lines = text.split('\n');
  const pad = opts.pad ?? 8;
  const gap = opts.lineGap ?? 1.12;
  let size = opts.maxSize;
  for (; size > 6; size -= 1) {
    g.font = `${opts.weight} ${size}px ${opts.font}`;
    let widest = 0;
    for (const l of lines) widest = Math.max(widest, g.measureText(l).width);
    if (widest <= w - pad * 2 && lines.length * size * gap <= h - pad * 2) break;
  }
  g.fillStyle = opts.color;
  g.textBaseline = 'middle';
  g.textAlign = opts.align ?? 'center';
  const total = lines.length * size * gap;
  const x = (opts.align ?? 'center') === 'center' ? w / 2 : pad;
  for (let i = 0; i < lines.length; i++) {
    g.font = `${opts.weight} ${size}px ${opts.font}`;
    g.fillText(lines[i], x, h / 2 - total / 2 + (i + 0.5) * size * gap);
  }
}

/** An enamel sign plate: flat colour, chocolate outline, heavy condensed lettering. */
export function enamelPlate(text: () => string, bg: string, fg: string): DrawFn {
  return (g, w, h) => {
    g.fillStyle = '#3B2218';
    g.fillRect(0, 0, w, h);
    g.fillStyle = bg;
    const b = Math.max(4, Math.round(h * 0.07));
    g.fillRect(b, b, w - b * 2, h - b * 2);
    fitText(g, text(), w, h, { font: FONT_DISPLAY, weight: 800, color: fg, maxSize: h * 0.62, pad: b + 6 });
  };
}

/** A guest check: pale green paper, red rules, typewritten lines, optionally a red stamp across it. */
export function guestCheck(lines: () => string[], stamp?: () => string): DrawFn {
  return (g, w, h) => {
    g.fillStyle = '#DCEBD3';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#D7263D';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(8, h * 0.2);
    g.lineTo(w - 8, h * 0.2);
    g.moveTo(8, h * 0.2 + 5);
    g.lineTo(w - 8, h * 0.2 + 5);
    g.stroke();
    g.strokeStyle = 'rgba(31,122,120,0.35)';
    g.lineWidth = 1;
    for (let y = h * 0.34; y < h - 10; y += h * 0.13) {
      g.beginPath();
      g.moveTo(8, y);
      g.lineTo(w - 8, y);
      g.stroke();
    }
    const ls = lines();
    g.fillStyle = '#3B2218';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = Math.floor(h * 0.1);
    g.font = `700 ${size}px ${FONT_MONO}`;
    g.fillText(ls[0] ?? '', w / 2, h * 0.11);
    for (let i = 1; i < ls.length; i++) {
      size = Math.floor(h * 0.085);
      for (; size > 6; size--) {
        g.font = `500 ${size}px ${FONT_MONO}`;
        if (g.measureText(ls[i]).width <= w - 16) break;
      }
      g.fillText(ls[i], w / 2, h * (0.28 + i * 0.13));
    }
    if (stamp) {
      g.save();
      g.translate(w / 2, h * 0.72);
      g.rotate(-0.16);
      const text = stamp();
      let s = Math.floor(h * 0.12);
      for (; s > 6; s--) {
        g.font = `800 ${s}px ${FONT_DISPLAY}`;
        if (g.measureText(text).width <= w * 0.82) break;
      }
      const tw = g.measureText(text).width;
      g.strokeStyle = '#D7263D';
      g.fillStyle = '#D7263D';
      g.lineWidth = 3;
      g.strokeRect(-tw / 2 - 8, -s * 0.7, tw + 16, s * 1.4);
      g.fillText(text, 0, 1);
      g.restore();
    }
    // The torn zigzag edge along the bottom.
    g.fillStyle = '#000';
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    const teeth = 12;
    g.moveTo(0, h);
    for (let i = 0; i <= teeth; i++) g.lineTo((i / teeth) * w, h - (i % 2 === 0 ? 0 : 7));
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
  };
}

/** A paper flag or notice: white, mono lettering. */
export function paperNote(text: () => string, color = '#3B2218', bg = '#FAFAF7'): DrawFn {
  return (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    fitText(g, text(), w, h, { font: FONT_DISPLAY, weight: 700, color, maxSize: h * 0.5, pad: 8 });
  };
}

/** Wait for the bundled fonts the signs use, so that the first drawing is not in a fallback face. */
export async function loadSignFonts(): Promise<void> {
  if (!document.fonts) return;
  const sample = 'AĞİŞÇÖÜ ağışçöü 0123456789';
  await Promise.all([
    document.fonts.load(`800 32px ${FONT_DISPLAY}`, sample),
    document.fonts.load(`700 32px ${FONT_DISPLAY}`, sample),
    document.fonts.load(`500 32px ${FONT_MONO}`, sample),
    document.fonts.load(`700 32px ${FONT_MONO}`, sample),
  ]).catch(() => undefined);
}
