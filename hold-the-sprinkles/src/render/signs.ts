// Text in the world (signs, the tickets on the rail, the flag by the last
// sprinkle) is drawn into one canvas and used as a texture, in the type roles'
// own stacks (src/content/type.ts). The canvas is redrawn when the fonts have
// loaded (src/ui/fonts.ts) and whenever the language changes.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { TICKETS } from '../content/tickets.ts';
import { FONT_STACK } from '../content/type.ts';
import { fmtInt, fmtMoney, perkKey, t, ticketOrderText, zoneNameKey } from '../i18n/index.ts';
import type { RailTicket } from '../sim/state.ts';

export interface AtlasRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

type DrawFn = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** The signage face's stack and the monospace's, as a canvas font names them. */
export const FONT_DISPLAY = FONT_STACK.display;
export const FONT_MONO = FONT_STACK.mono;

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

/** Pale green guest-check paper with its red double rule under the header and faint ruled lines. */
function checkPaper(g: CanvasRenderingContext2D, w: number, h: number): void {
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
}

/** The torn zigzag edge along the bottom: the teeth are cut out of the paper (left transparent). */
function tornEdge(g: CanvasRenderingContext2D, w: number, h: number, teeth = 12): void {
  g.fillStyle = '#000';
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.moveTo(0, h);
  for (let i = 0; i <= teeth; i++) g.lineTo((i / teeth) * w, h - (i % 2 === 0 ? 0 : 7));
  g.lineTo(w, h);
  g.closePath();
  g.fill();
  g.globalCompositeOperation = 'source-over';
}

/** A guest check: pale green paper, red rules, typewritten lines, optionally a red stamp across it. */
export function guestCheck(lines: () => string[], stamp?: () => string): DrawFn {
  return (g, w, h) => {
    checkPaper(g, w, h);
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
    if (stamp) checkStamp(stamp)(g, w, h);
    tornEdge(g, w, h);
  };
}

/** The red stamp across a guest check of w x h, alone (a new shift's cold open lands it on the order). */
export function checkStamp(stamp: () => string): DrawFn {
  return (g, w, h) => {
    g.save();
    g.translate(w / 2, h * STAMP_AT);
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
    g.lineWidth = 3 * Math.max(1, w / 180);
    g.strokeRect(-tw / 2 - 8, -s * 0.7, tw + 16, s * 1.4);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 0, 1);
    g.restore();
  };
}

/** Where the stamp's centre sits down a guest check, as a share of its height from the top. */
export const STAMP_AT = 0.72;

/** A guest check with the table across the top and a line in the customer's own words below, wrapped, in italics. */
export function quoteCheck(table: () => string, quote: () => string): DrawFn {
  return (g, w, h) => {
    checkPaper(g, w, h);
    g.fillStyle = '#3B2218';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${Math.floor(h * 0.1)}px ${FONT_MONO}`;
    g.fillText(table(), w / 2, h * 0.11);
    const text = quote();
    let lines: string[] = [];
    for (let size = Math.floor(h * 0.085); size > 6; size--) {
      g.font = `italic 500 ${size}px ${FONT_MONO}`;
      lines = wrapWords(g, text, w - 20);
      if (lines.length <= 5 && lines.every((l) => g.measureText(l).width <= w - 20)) break;
    }
    for (let i = 0; i < lines.length; i++) g.fillText(lines[i], w / 2, h * (0.34 + i * 0.13));
    tornEdge(g, w, h);
  };
}

/** Words of `text` in lines no wider than `max` at the current font (a word longer than a line stands alone). */
function wrapWords(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > max) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** A five-pointed star centred at (x, y) with outer radius r: butter yellow, chocolate outline. */
function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = '#FFD25A';
  g.fill();
  g.strokeStyle = '#3B2218';
  g.lineWidth = Math.max(1.5, r * 0.18);
  g.lineJoin = 'round';
  g.stroke();
}

/**
 * A ticket on the rail at the Pass: the table, what it asks for (wrapped to
 * three lines at most), the zone of a colour ticket, and the reward printed on
 * it. An empty place on the rail draws nothing. The text is written when the
 * atlas is drawn, in the language of that moment.
 */
export function railCheck(get: () => Pick<RailTicket, 'k' | 'tip' | 'count' | 'zone' | 'variant'> | null): DrawFn {
  return (g, w, h) => {
    const rt = get();
    if (!rt) return;
    const def = TICKETS[rt.k];
    checkPaper(g, w, h);
    g.fillStyle = '#3B2218';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 ${Math.floor(h * 0.1)}px ${FONT_MONO}`;
    g.fillText(def.table === 0 ? t('ticket.mgmt') : t('ticket.table', { n: def.table }), w / 2, h * 0.11);
    const order = ticketOrderText(rt);
    let size = Math.floor(h * 0.085);
    let lines: string[] = [];
    for (; size > 6; size--) {
      g.font = `500 ${size}px ${FONT_MONO}`;
      lines = wrapWords(g, order, w - 16);
      if (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= w - 16)) break;
    }
    for (let i = 0; i < lines.length; i++) g.fillText(lines[i], w / 2, h * (0.31 + i * 0.11));
    if (def.kind === 'colour') {
      const where = t(zoneNameKey(rt.zone));
      let ws = Math.floor(h * 0.07);
      for (; ws > 6; ws--) {
        g.font = `400 ${ws}px ${FONT_MONO}`;
        if (g.measureText(where).width <= w - 16) break;
      }
      g.fillText(where, w / 2, h * (0.31 + lines.length * 0.11 + 0.01));
    }
    // the reward along the bottom: a star, then the tip
    const tip = rt.tip > 0 ? t('ticket.tip', { tip: fmtMoney(rt.tip) }) : t('ticket.noTip');
    let ts = Math.floor(h * 0.075);
    const star = h * 0.045;
    for (; ts > 6; ts--) {
      g.font = `500 ${ts}px ${FONT_MONO}`;
      if (g.measureText(tip).width + star * 2.6 <= w - 16) break;
    }
    const tw = g.measureText(tip).width;
    const left = (w - (tw + star * 2.6)) / 2;
    drawStar(g, left + star, h * 0.82, star);
    g.fillStyle = '#3B2218';
    g.textAlign = 'left';
    g.fillText(tip, left + star * 2.6, h * 0.82);
    tornEdge(g, w, h);
  };
}

/** What the house rules chalkboard shows: the stars free to spend and the rules in force (perk indices). */
export interface BoardLive {
  free: number;
  held: number[];
}

/** Rule names written on the chalkboard before the rest are summed up as "+n". */
const BOARD_LINES = 5;

/**
 * The house rules chalkboard at the Pass: the title, a star with the number
 * free to spend, and the names of the rules in force, chalked one under the
 * other. Written when the atlas is drawn, in the language of that moment.
 */
export function chalkBoard(get: () => BoardLive): DrawFn {
  return (g, w, h) => {
    const live = get();
    // slate, a little lighter where it has been wiped
    g.fillStyle = '#2E3B32';
    g.fillRect(0, 0, w, h);
    const wipe = g.createRadialGradient(w * 0.45, h * 0.55, 4, w * 0.45, h * 0.55, w * 0.8);
    wipe.addColorStop(0, 'rgba(255,255,255,0.07)');
    wipe.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = wipe;
    g.fillRect(0, 0, w, h);
    const chalk = 'rgba(244,241,232,0.92)';
    fitText(g, t('sign.perks'), w, h * 0.17, { font: FONT_DISPLAY, weight: 800, color: chalk, maxSize: h * 0.12, pad: 10 });
    g.strokeStyle = 'rgba(244,241,232,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.14, h * 0.165);
    g.lineTo(w * 0.86, h * 0.17);
    g.stroke();
    // the stars there are to spend
    const free = fmtInt(live.free);
    const ss = Math.floor(h * 0.085);
    g.font = `800 ${ss}px ${FONT_DISPLAY}`;
    const star = ss * 0.42;
    const tw = g.measureText(free).width;
    const left = (w - (tw + star * 2.6)) / 2;
    drawStar(g, left + star, h * 0.25, star);
    g.fillStyle = chalk;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(free, left + star * 2.6, h * 0.25 + 1);
    // the rules in force, one per line, each after a chalk dot
    const names = live.held.slice(0, live.held.length > BOARD_LINES ? BOARD_LINES - 1 : BOARD_LINES).map((i) => t(perkKey(i, 'name')));
    if (live.held.length > names.length) names.push('+' + fmtInt(live.held.length - names.length));
    const top = h * 0.36;
    const step = (h * 0.6) / BOARD_LINES;
    let size = Math.floor(step * 0.62);
    for (; size > 6; size--) {
      g.font = `700 ${size}px ${FONT_DISPLAY}`;
      if (names.every((n) => g.measureText(n).width <= w - 40)) break;
    }
    for (let i = 0; i < names.length; i++) {
      const y = top + (i + 0.5) * step;
      g.fillStyle = chalk;
      g.beginPath();
      g.arc(18, y, 3, 0, Math.PI * 2);
      g.fill();
      g.font = `700 ${size}px ${FONT_DISPLAY}`;
      g.fillText(names[i], 28, y + 1);
    }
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
