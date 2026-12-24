// Text in the world (signs, the tickets on the rail, the flag by the last
// sprinkle) is drawn into one canvas and used as a texture, in the type roles'
// own stacks (src/content/type.ts). The canvas is redrawn when the fonts have
// loaded (src/ui/fonts.ts) and whenever the language changes.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { TICKETS } from '../content/tickets.ts';
import { FONT_STACK } from '../content/type.ts';
import { aCentOrMore } from '../i18n/format.ts';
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
 * Lettering in the world has one size for each place it is written (docs/SPEC.md: "If a string does not
 * fit, shorten the string rather than shrinking the font"; LOC-011). Nothing here makes a size
 * smaller to fit a string: each layout below sets its lines at the size its design gives it and says
 * whether they fit. tests/content/signfit.test.ts measures every string that can be written in each place,
 * in both languages, with the bundled font files, and a string that does not fit is shortened in the
 * string table. (The pseudo-locale's longer strings may run past the edge: that is what it is for.)
 */

/** A string's width in px in a canvas font ("500 15px <stack>"): the canvas measures it in the game, the bundled font files in the test. */
export type Measure = (font: string, text: string) => number;

function canvasMeasure(g: CanvasRenderingContext2D): Measure {
  return (font, text) => {
    g.font = font;
    return g.measureText(text).width;
  };
}

/** Lettering set at its one size: the canvas font, its lines, and whether every line fits its room. */
export interface Lettering {
  font: string;
  size: number;
  lines: string[];
  fits: boolean;
}

/** The canvas font of a style ("500", "italic 500"), a size in px and a family stack. */
export const fontOf = (o: { style: string; size: number; family: string }): string => `${o.style} ${o.size}px ${o.family}`;

/**
 * Set `text` at `size` px in `style` ("500", "italic 500") of `family`: on its own lines (split at "\n"),
 * or wrapped at spaces to the room when `wrap` is set. It fits when every line, with `beside` px next to
 * it, is no wider than `room`, and there are no more than `most` lines.
 */
export function letter(
  measure: Measure,
  o: { style: string; family: string; size: number; text: string; room: number; most?: number; wrap?: boolean; beside?: number },
): Lettering {
  const font = fontOf(o);
  const lines = o.wrap ? wrapWords(measure, font, o.text, o.room) : o.text.split('\n');
  const fits = lines.length <= (o.most ?? Infinity) && lines.every((l) => measure(font, l) + (o.beside ?? 0) <= o.room);
  return { font, size: o.size, lines, fits };
}

/** How a sign's lettering is set: its face, weight and one size, the padding inside the board and the line spacing. */
export interface SignType {
  font: string;
  weight: number;
  size: number;
  pad?: number;
  lineGap?: number;
}

/** A sign's lettering: centred lines at the sign's size, inside its padding; it fits when the lines fit across and down. */
export function signLettering(measure: Measure, text: string, w: number, h: number, o: SignType): Lettering {
  const pad = o.pad ?? 8;
  const gap = o.lineGap ?? 1.12;
  return letter(measure, { style: String(o.weight), family: o.font, size: o.size, text, room: w - pad * 2, most: Math.floor((h - pad * 2) / (o.size * gap) + 1e-9) });
}

/** Draw a sign's lettering (signLettering), centred down the box. */
export function signText(g: CanvasRenderingContext2D, text: string, w: number, h: number, opts: SignType & { color: string; align?: 'center' | 'left' }): void {
  const l = signLettering(canvasMeasure(g), text, w, h, opts);
  const pad = opts.pad ?? 8;
  const gap = opts.lineGap ?? 1.12;
  g.fillStyle = opts.color;
  g.textBaseline = 'middle';
  g.textAlign = opts.align ?? 'center';
  g.font = l.font;
  const total = l.lines.length * l.size * gap;
  const x = (opts.align ?? 'center') === 'center' ? w / 2 : pad;
  for (let i = 0; i < l.lines.length; i++) g.fillText(l.lines[i], x, h / 2 - total / 2 + (i + 0.5) * l.size * gap);
}

/** An enamel plate's lettering, `size` px: heavy condensed, inside the chocolate border. */
export function plateType(h: number, size: number): SignType {
  return { font: FONT_DISPLAY, weight: 800, size, pad: Math.max(4, Math.round(h * 0.07)) + 6 };
}

/** An enamel sign plate: flat colour, chocolate outline, heavy condensed lettering at `size` px. */
export function enamelPlate(text: () => string, bg: string, fg: string, size: number): DrawFn {
  return (g, w, h) => {
    g.fillStyle = '#3B2218';
    g.fillRect(0, 0, w, h);
    g.fillStyle = bg;
    const b = Math.max(4, Math.round(h * 0.07));
    g.fillRect(b, b, w - b * 2, h - b * 2);
    fired(g, w, h, b);
    signText(g, text(), w, h, { ...plateType(h, size), color: fg });
  };
}

/** What the kiln and the years leave on an enamel plate: the colour a little deeper toward its foot, a thin light line where the coats meet, and a screw in each corner. */
function fired(g: CanvasRenderingContext2D, w: number, h: number, b: number): void {
  const down = g.createLinearGradient(0, b, 0, h - b);
  down.addColorStop(0, 'rgba(255,255,255,0.1)');
  down.addColorStop(0.45, 'rgba(255,255,255,0)');
  down.addColorStop(1, 'rgba(59,34,24,0.12)');
  g.fillStyle = down;
  g.fillRect(b, b, w - b * 2, h - b * 2);
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = 1;
  g.strokeRect(b + 0.5, b + 0.5, w - b * 2 - 1, h - b * 2 - 1);
  const r = Math.max(2.6, h * 0.026);
  const [x0, y0] = [b + r * 2.1, b + r * 2.1];
  for (const [x, y, turn] of [[x0, y0, 0.5], [w - x0, y0, 1.9], [x0, h - y0, 2.6], [w - x0, h - y0, 1.1]]) {
    g.fillStyle = 'rgba(59,34,24,0.4)';
    g.beginPath();
    g.arc(x, y + r * 0.35, r * 1.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#B9BEC6';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#4A4038';
    g.lineWidth = Math.max(0.9, r * 0.34);
    g.beginPath();
    g.moveTo(x - Math.cos(turn) * r * 0.8, y - Math.sin(turn) * r * 0.8);
    g.lineTo(x + Math.cos(turn) * r * 0.8, y + Math.sin(turn) * r * 0.8);
    g.stroke();
  }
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

/**
 * The type on a guest check of w x h, by line (one size for each, as a typewriter has): the table across
 * the top, the typed lines (an order, a ticket's ask, wrapped to `ASK_LINES` on the rail), the zone of a
 * colour ticket, the tip, the customer's own words in italics (wrapped to five lines), and the stamp.
 */
export const CHECK_TYPE = {
  head: (h: number) => ({ style: '700', family: FONT_MONO, size: Math.floor(h * 0.1) }),
  line: (h: number) => ({ style: '500', family: FONT_MONO, size: Math.floor(h * 0.058) }),
  zone: (h: number) => ({ style: '400', family: FONT_MONO, size: Math.floor(h * 0.048) }),
  tip: (h: number) => ({ style: '500', family: FONT_MONO, size: Math.floor(h * 0.075) }),
  quote: (h: number) => ({ style: 'italic 500', family: FONT_MONO, size: Math.floor(h * 0.085) }),
  stamp: (h: number) => ({ style: '800', family: FONT_DISPLAY, size: Math.floor(h * 0.072) }),
} as const;

/** The room across a check for a typed line, and for the stamp's word. */
export const checkRoom = (w: number): number => w - 16;
export const stampRoom = (w: number): number => w * 0.82;
/** The most lines of a ticket's ask on the rail, and of the customer's words on the last ticket. */
export const ASK_LINES = 3;
export const QUOTE_LINES = 5;

/** A guest check: pale green paper, red rules, typewritten lines, optionally a red stamp across it. */
export function guestCheck(lines: () => string[], stamp?: () => string): DrawFn {
  return (g, w, h) => {
    checkPaper(g, w, h);
    const ls = lines();
    g.fillStyle = '#3B2218';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = fontOf(CHECK_TYPE.head(h));
    g.fillText(ls[0] ?? '', w / 2, h * 0.11);
    g.font = fontOf(CHECK_TYPE.line(h));
    for (let i = 1; i < ls.length; i++) g.fillText(ls[i], w / 2, h * (0.28 + i * 0.13));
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
    const l = letter(canvasMeasure(g), { ...CHECK_TYPE.stamp(h), text, room: stampRoom(w) });
    const s = l.size;
    g.font = l.font;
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

/** The customer's words on a check of w x h: italics, wrapped, at most five lines. */
export function quoteLettering(measure: Measure, quote: string, w: number, h: number): Lettering {
  return letter(measure, { ...CHECK_TYPE.quote(h), text: quote, room: w - 20, wrap: true, most: QUOTE_LINES });
}

/** A guest check with the table across the top and a line in the customer's own words below, wrapped, in italics. */
export function quoteCheck(table: () => string, quote: () => string): DrawFn {
  return (g, w, h) => {
    checkPaper(g, w, h);
    g.fillStyle = '#3B2218';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = fontOf(CHECK_TYPE.head(h));
    g.fillText(table(), w / 2, h * 0.11);
    const q = quoteLettering(canvasMeasure(g), quote(), w, h);
    g.font = q.font;
    for (let i = 0; i < q.lines.length; i++) g.fillText(q.lines[i], w / 2, h * (0.34 + i * 0.13));
    tornEdge(g, w, h);
  };
}

/** Words of `text` in lines no wider than `max` in `font` (a word longer than a line stands alone). */
function wrapWords(measure: Measure, font: string, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(font, next) > max) {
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

/** A ticket on the rail, as written: its table, its ask, a colour ticket's zone, and the tip beside its star. */
export interface RailLettering {
  head: Lettering;
  ask: Lettering;
  zone: Lettering | null;
  tip: Lettering;
  /** The star's radius before the tip, px. */
  star: number;
}

/**
 * A rail ticket's lettering on a check of w x h, in the language of the moment: the table, the ask
 * (wrapped to three lines), a colour ticket's zone, and the tip's amount (or "no tip") beside the star,
 * which says what the amount is (the ticket screen spells it out).
 */
export function railLettering(measure: Measure, rt: Pick<RailTicket, 'k' | 'tip' | 'count' | 'zone' | 'variant'>, w: number, h: number): RailLettering {
  const def = TICKETS[rt.k];
  const room = checkRoom(w);
  const star = h * 0.045;
  return {
    head: letter(measure, { ...CHECK_TYPE.head(h), text: def.table === 0 ? t('ticket.mgmt') : t('ticket.table', { n: def.table }), room }),
    ask: letter(measure, { ...CHECK_TYPE.line(h), text: ticketOrderText(rt), room, wrap: true, most: ASK_LINES }),
    zone: def.kind === 'colour' ? letter(measure, { ...CHECK_TYPE.zone(h), text: t(zoneNameKey(rt.zone)), room }) : null,
    tip: letter(measure, { ...CHECK_TYPE.tip(h), text: aCentOrMore(rt.tip) ? fmtMoney(rt.tip) : t('ticket.noTip'), room, beside: star * 2.6 }),
    star,
  };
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
    const l = railLettering(canvasMeasure(g), rt, w, h);
    checkPaper(g, w, h);
    g.fillStyle = '#3B2218';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = l.head.font;
    g.fillText(l.head.lines[0], w / 2, h * 0.11);
    g.font = l.ask.font;
    for (let i = 0; i < l.ask.lines.length; i++) g.fillText(l.ask.lines[i], w / 2, h * (0.31 + i * 0.11));
    if (l.zone) {
      g.font = l.zone.font;
      g.fillText(l.zone.lines[0], w / 2, h * (0.31 + l.ask.lines.length * 0.11 + 0.01));
    }
    // the reward along the bottom: a star, then the tip
    g.font = l.tip.font;
    const tip = l.tip.lines[0];
    const tw = g.measureText(tip).width;
    const left = (w - (tw + l.star * 2.6)) / 2;
    drawStar(g, left + l.star, h * 0.82, l.star);
    g.fillStyle = '#3B2218';
    g.textAlign = 'left';
    g.fillText(tip, left + l.star * 2.6, h * 0.82);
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

/** The chalkboard's title and its rule names, as set on a board of w x h. */
export const BOARD_TYPE = {
  title: (h: number): SignType => ({ font: FONT_DISPLAY, weight: 800, size: Math.floor(h * 0.095), pad: 10 }),
  /** The title's band down the top of the board, px. */
  band: (h: number): number => h * 0.17,
  name: (h: number) => ({ style: '700', family: FONT_DISPLAY, size: Math.floor(((h * 0.6) / BOARD_LINES) * 0.62) }),
  nameRoom: (w: number): number => w - 40,
} as const;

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
    signText(g, t('sign.perks'), w, BOARD_TYPE.band(h), { ...BOARD_TYPE.title(h), color: chalk });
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
    g.font = fontOf(BOARD_TYPE.name(h));
    for (let i = 0; i < names.length; i++) {
      const y = top + (i + 0.5) * step;
      g.fillStyle = chalk;
      g.beginPath();
      g.arc(18, y, 3, 0, Math.PI * 2);
      g.fill();
      g.fillText(names[i], 28, y + 1);
    }
  };
}

/** A paper note's lettering on a note of height h: condensed, a quarter of the note's height (room for two lines). */
export const noteType = (h: number): SignType => ({ font: FONT_DISPLAY, weight: 700, size: Math.floor(h * 0.25), pad: 8 });

/** A paper flag or notice: white, condensed lettering. */
export function paperNote(text: () => string, color = '#3B2218', bg = '#FAFAF7'): DrawFn {
  return (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // it was folded once each way
    for (const [x, y, dx, dy] of [[w * 0.52, 0, 0, h], [0, h * 0.5, w, 0]]) {
      for (const [off, tone] of [[0, 'rgba(59,34,24,0.1)'], [1.5, 'rgba(255,255,255,0.7)']] as const) {
        g.strokeStyle = tone;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + (dy ? off : 0), y + (dx ? off : 0));
        g.lineTo(x + dx + (dy ? off : 0), y + dy + (dx ? off : 0));
        g.stroke();
      }
    }
    signText(g, text(), w, h, { ...noteType(h), color });
  };
}
