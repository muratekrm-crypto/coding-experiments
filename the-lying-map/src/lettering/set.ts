// Turns text into strokes on the page: words, lines, curves, letters far apart.
import { clamp, random, seedOf, sway, type Pt, type Random } from '../ink/index.ts';
import { Setting, type Hand, type Letter, type Word } from './setting.ts';
import { handOf, type Style } from './styles.ts';
import { moved, type Stroke } from './strokes.ts';

export interface SetOptions {
  style: Style;
  /** cap height in pixels, in every style */
  size: number;
  /** The same seed gives the same strokes. Without one it follows from the text. */
  seed?: number;
  /** Which of the redrawings this is: the letters stay, the tremble changes. */
  frame?: number;
  /** paper added between letters, in cap heights */
  spacing?: number;
  /** Lines are broken to this many pixels. */
  width?: number;
  align?: 'left' | 'middle' | 'right';
  /** distance of lines, 1 is the style's own */
  leading?: number;
  /** Breaks lines so that they come out about equally long. */
  even?: boolean;
  /** 1 is a normal hand, 0 a ruler */
  tremble?: number;
}

/** Characters as people count them: a letter with its accents is one. */
export function charsOf(text: string): string[] {
  const out: string[] = [];
  for (const c of text.normalize('NFC')) {
    if (/[\p{M}\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]/u.test(c)) {
      if (out.length && /\p{M}/u.test(c) && c !== '\ufe0f') out[out.length - 1] += c;
    } else out.push(c);
  }
  return out;
}

interface Piece {
  word: Word;
  /** width with its last letter, in units */
  wide: number;
}

/** Everything that depends on chance starts from here. */
const dice = (text: string, { seed, size, style }: SetOptions): Random =>
  random(seed ?? seedOf(`${typeof style === 'string' ? style : style.name} ${Math.round(size)} ${text}`));

function words(hand: Hand, line: string, r: Random, spacing: number): Piece[] {
  return line.split(/\s+/).filter(Boolean).map((text, i, all) => {
    const word = hand.word(charsOf(text), r.fork(i + 1), { spacing, first: i === 0, last: i === all.length - 1 });
    return { word, wide: word.end };
  });
}

/** Where to break: greedy, or so that no line is much shorter than the others. */
function broken(pieces: readonly Piece[], space: number, room: number, even: boolean): Piece[][] {
  const fill = (most: number) => {
    const lines: Piece[][] = [];
    let line: Piece[] = [];
    let x = 0;
    for (const p of pieces) {
      if (line.length && x + space + p.wide > most) {
        lines.push(line);
        line = [];
      }
      x = line.length ? x + space + p.wide : p.wide;
      line.push(p);
    }
    if (line.length) lines.push(line);
    return lines;
  };
  const lines = fill(room);
  if (!even || lines.length < 2) return lines;
  let low = room / 3;
  let high = room;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (fill(mid).length > lines.length) low = mid;
    else high = mid;
  }
  return fill(high);
}

/** The small life of a line that a hand has drawn: it wanders, and never the same way twice. */
function shiver(r: Random, size: number, tremble: number) {
  const p = r() * 1000;
  // One movement as long as a letter, one as long as a few strokes. They grow slower than the letters: a big letter is
  // drawn with the arm, and the arm is steady.
  const far = 0.24 * Math.pow(size / 28, 0.45) * tremble;
  const slow = 1 / (size * 0.9);
  const quick = 1 / (4 + size * 0.16);
  return (x: number, y: number): [number, number] => [
    x + far * (sway(p + x * slow + y * slow * 0.7) + 0.45 * sway(p + 200 + (x - y) * quick)),
    y + far * (sway(p + 400 + x * slow * 0.8 - y * slow) + 0.45 * sway(p + 600 + (x + y) * quick)),
  ];
}

/** Text in lines. Zero is the start, the middle or the end of the first baseline, as `align` says. */
export function set(text: string, o: SetOptions): Setting {
  const { size, width = Infinity, align = 'left', spacing = 0, leading = 1, even = false, frame = 0, tremble = 1 } = o;
  const hand = handOf(o.style, size);
  const k = size / 100;
  const r = dice(text, o);
  const shake = shiver(r.fork(9000 + frame), size, tremble);
  const strokes: Stroke[] = [];
  const of: number[] = [];
  const letters: Letter[] = [];
  let row = 0;
  // Letters let out need words let out further, or nobody sees where one ends.
  const space = hand.space + spacing * 200;
  text.split('\n').forEach((para, n) => {
    const lines = broken(words(hand, para, r.fork(100 + n), spacing * 100), space, width / k, even);
    if (!lines.length) row++;
    for (const line of lines) {
      const whole = line.reduce((sum, p, i) => sum + p.wide + (i ? space : 0), 0);
      let x = align === 'left' ? 0 : align === 'middle' ? -whole / 2 : -whole;
      const phase = r() * 1000;
      // A line may climb, but a long one does not end in the line above.
      const climb = r.between(-0.2, 1) * hand.drift * Math.min(0.0045, 2.6 / whole);
      const start = x;
      for (const { word, wide } of line) {
        const base = row * hand.leading * leading;
        const first = letters.length;
        const lift = (u: number) => hand.drift * sway(phase + u * 0.011) + (u - start) * climb;
        word.strokes.forEach((s, i) => {
          strokes.push(moved(s, (u, v) => shake((x + u) * k, (base - v - lift(x + u)) * k)));
          of.push(first + word.of[i]);
        });
        for (const { char, x0, x1 } of word.letters) {
          letters.push({ char, x: (x + (x0 + x1) / 2) * k, y: (base - lift(x + (x0 + x1) / 2)) * k, left: (x + x0) * k, right: (x + x1) * k, line: row });
        }
        x += wide + space;
      }
      row++;
    }
  });
  return new Setting(strokes, of, letters, row);
}

/** How large text will be, without keeping it. */
export function measure(text: string, o: SetOptions): { width: number; height: number; left: number; top: number; right: number; bottom: number; lines: number } {
  const s = set(text, o);
  return { ...s.box, width: s.width, height: s.height, lines: s.lines };
}

export interface AlongOptions extends Omit<SetOptions, 'width' | 'leading' | 'even'> {
  /** Lets the letters out until the text fills this share of the line. */
  fill?: number;
  /** pixels the text floats over the line (under it, if negative) */
  off?: number;
}

/** Text that follows a line, as the name of a river does. Points are in pixels, and so is what comes back. */
export function setAlong(text: string, line: readonly Pt[], o: AlongOptions): Setting {
  const { size, align = 'middle', fill, off = 0, frame = 0, tremble = 1 } = o;
  const hand = handOf(o.style, size);
  const k = size / 100;
  const r = dice(text, o);
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const long = at[at.length - 1];
  const lay = (spacing: number) => {
    const pieces = words(hand, text.replace(/\n/g, ' '), r.fork(100), spacing);
    const space = hand.space + spacing * 2;
    return { pieces, space, whole: pieces.reduce((sum, p, i) => sum + p.wide + (i ? space : 0), 0) };
  };
  let spacing = (o.spacing ?? 0) * 100;
  let set = lay(spacing);
  const gaps = charsOf(text).length - 1;
  if (fill && gaps > 0 && !hand.joined) {
    spacing = Math.max(-4, spacing + ((long * fill) / k - set.whole) / gaps);
    set = lay(spacing);
  }
  const from = align === 'left' ? 0 : align === 'middle' ? (long / k - set.whole) / 2 : long / k - set.whole;

  /** a spot on the line, and which way it runs there: averaged over a letter's width, for a line has corners and a word has not */
  const spot = (s: number): [number, number] => {
    const c = clamp(s, 0, long);
    let i = 1;
    while (i < at.length - 1 && at[i] < c) i++;
    const u = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * u, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * u];
  };
  const reach = size * 0.55;
  const frameAt = (s: number) => {
    const [ax, ay] = spot(s - reach);
    const [bx, by] = spot(s + reach);
    const [mx, my] = spot(s);
    const l = Math.hypot(bx - ax, by - ay) || 1;
    return { x: (ax + bx + 2 * mx) / 4, y: (ay + by + 2 * my) / 4, c: (bx - ax) / l, s: (by - ay) / l };
  };
  const shake = shiver(r.fork(9000 + frame), size, tremble);
  const strokes: Stroke[] = [];
  const of: number[] = [];
  const letters: Letter[] = [];
  let x = from;
  for (const { word, wide } of set.pieces) {
    const first = letters.length;
    const mids = word.letters.map(({ x0, x1 }) => (x0 + x1) / 2);
    const rigid = mids.map((m) => frameAt((x + m) * k));
    word.strokes.forEach((s, i) => {
      const n = word.of[i];
      strokes.push(moved(s, (u, v) => {
        const f = hand.joined ? frameAt((x + u) * k) : rigid[n];
        const du = hand.joined ? 0 : (u - mids[n]) * k;
        const dv = -v * k - off;
        return shake(f.x + du * f.c - dv * f.s, f.y + du * f.s + dv * f.c);
      }));
      of.push(first + n);
    });
    word.letters.forEach(({ char, x0, x1 }, n) => letters.push({ char, x: rigid[n].x, y: rigid[n].y, left: (x + x0) * k, right: (x + x1) * k, line: 0 }));
    x += wide + set.space;
  }
  return new Setting(strokes, of, letters, 1);
}

export interface Spot {
  /** where the middle of the letter stands on its baseline, in pixels */
  x: number;
  y: number;
  /** turned by this much, in radians */
  angle?: number;
}

/** One letter to each spot: NOWHERE, one letter to a cell of the map. Letters without a spot are left out. */
export function setSpread(text: string, spots: readonly Spot[], o: Omit<SetOptions, 'width' | 'align' | 'spacing' | 'leading' | 'even'>): Setting {
  const { size, frame = 0, tremble = 1 } = o;
  const hand = handOf(o.style, size);
  const k = size / 100;
  const r = dice(text, o);
  const shake = shiver(r.fork(9000 + frame), size, tremble);
  const strokes: Stroke[] = [];
  const of: number[] = [];
  const letters: Letter[] = [];
  charsOf(text.replace(/\s+/g, '')).slice(0, spots.length).forEach((char, n) => {
    const word = hand.word([char], r.fork(n + 1), { spacing: 0, first: true, last: true });
    const { x, y, angle = 0 } = spots[n];
    const mid = word.end / 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (const stroke of word.strokes) {
      strokes.push(moved(stroke, (u, v) => {
        const du = (u - mid) * k;
        const dv = -v * k;
        return shake(x + du * c - dv * s, y + du * s + dv * c);
      }));
      of.push(n);
    }
    letters.push({ char, x, y, left: x - mid * k, right: x + mid * k, line: 0 });
  });
  return new Setting(strokes, of, letters, 1);
}
