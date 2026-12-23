// From the letters a style has to every letter anyone may type: accents, joined letters, small figures, strangers.
import { random } from '../ink/index.ts';
import { ACCENTS, SIGNS } from './signs.ts';
import { along, moved, type Stroke } from './strokes.ts';

export interface Alphabet {
  /** The letters the style draws itself. Undefined for all others. */
  own(char: string): readonly Stroke[] | undefined;
  /** thick and thin strokes for points, signs and accents */
  t: number;
  h: number;
  /** width of the bar across Ø, Đ, Ł */
  bar: number;
  /** how round the ends of signs are cut */
  nose: number;
}

/** Letters that lose their dot when something else sits there */
export const DOTLESS: Record<string, string> = { i: 'ı', j: 'ȷ' };
/** Letters of other alphabets that look the same as one of ours are ours. */
export const SAME = pairs('АAВBЕEЗ3КKМMНHОOРPСCТTУYХXЅSІIЈJаaеeоoрpсcуyхxѕsіiјjΑAΒBΕEΖZΗHΙIΚKΜMΝNΟOΡPΤTΥYΧXοoνv‐-‑-‒–―—′\'″"⁄/−-˙·ˈ\'ʼ’ʻ‘ẞßſs');
function pairs(text: string): Record<string, string> {
  const chars = [...text];
  return Object.fromEntries(chars.flatMap((c, i) => (i % 2 ? [] : [[c, chars[i + 1]]])));
}
/** Small raised figures and letters */
export const RAISED: Record<string, string> = { '¹': '1', '²': '2', '³': '3', 'ª': 'a', 'º': 'o', '⁴': '4', '⁰': '0', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
export const BROKEN: Record<string, [string, string]> = { '¼': ['1', '4'], '½': ['1', '2'], '¾': ['3', '4'], '⅓': ['1', '3'], '⅔': ['2', '3'], '⅛': ['1', '8'] };
/** Written as two letters where a style has no drawing of its own */
export const TWO: Record<string, string> = { Æ: 'AE', Œ: 'OE', æ: 'ae', œ: 'oe', ß: 'ss', ĳ: 'ij', Ĳ: 'IJ', ﬁ: 'fi', ﬂ: 'fl', '™': 'TM', '№': 'No' };
/** What a letter is without the bar that runs through it, and where that bar goes: x as a share of its width */
export const BARRED: Record<string, readonly [string, readonly [number, number, number, number]]> = {
  Ø: ['O', [-0.04, -6, 1.04, 106]], ø: ['o', [-0.08, -7, 1.08, 57]],
  Ð: ['D', [-0.06, 51, 0.48, 51]], Đ: ['D', [-0.06, 51, 0.48, 51]], đ: ['d', [0.42, 80, 1.22, 80]],
  Ł: ['L', [-0.04, 36, 0.62, 66]], ł: ['l', [-0.5, 42, 1.5, 66]], Ħ: ['H', [0, 76, 1, 76]], ħ: ['h', [-0.2, 80, 0.56, 80]], Ŧ: ['T', [0.2, 50, 0.8, 50]], ŧ: ['t', [0, 30, 1, 30]],
};

export function boundsOfStrokes(strokes: readonly Stroke[]) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const { a, b } of strokes) {
    for (const e of [a, b]) {
      for (let i = 0; i < e.length; i += 2) {
        x0 = Math.min(x0, e[i]);
        x1 = Math.max(x1, e[i]);
        y0 = Math.min(y0, e[i + 1]);
        y1 = Math.max(y1, e[i + 1]);
      }
    }
  }
  return x0 > x1 ? { x0: 0, x1: 0, y0: 0, y1: 0 } : { x0, x1, y0, y1 };
}

const at = (strokes: readonly Stroke[], dx: number, dy: number, k = 1) => strokes.map((s) => moved(s, (x, y) => [x * k + dx, y * k + dy]));

const drawn = (a: Alphabet, text: string): Stroke[] =>
  text.trim() ? along(text, 2).map((s) => ({ ...s, nose: a.nose })) : [];

export const sign = (a: Alphabet, char: string): Stroke[] | undefined => {
  const s = SIGNS[char];
  return s && drawn(a, s(a.t, a.h));
};

/** Any character at all. Nothing is ever a box: what nobody here can read is drawn as a letter nobody here can read. */
export function letter(a: Alphabet, given: string): readonly Stroke[] {
  const char = SAME[given] ?? given;
  const own = a.own(char) ?? sign(a, char);
  if (own) return own;

  const split = [...char.normalize('NFD')];
  if (split.length > 1) {
    const marks = split.slice(1).filter((m) => ACCENTS[m]);
    const above = marks.some((m) => !ACCENTS[m].below);
    const base = letter(a, (above && DOTLESS[split[0]]) || split[0]);
    return marks.length ? accented(a, base, marks) : base;
  }
  if (RAISED[char]) return at(letter(a, RAISED[char]), 0, 44, 0.56);
  if (BROKEN[char]) {
    const [over, under] = BROKEN[char];
    const top = at(letter(a, over), 0, 46, 0.54);
    const x = boundsOfStrokes(top).x1;
    return [...top, ...drawn(a, `${x + 26},102/${a.h} ${x - 14},-2/${a.h}`), ...at(letter(a, under), x + 12, 0, 0.54)];
  }
  const two = TWO[char];
  if (two) {
    const first = letter(a, two[0]);
    const second = letter(a, two[1]);
    // The two letters share the stroke where they touch.
    const shared = two === 'ss' || two === 'TM' || two === 'ij' || two === 'No' || two === 'IJ' ? -a.t * 0.9 : a.t * 1.1;
    return [...first, ...at(second, boundsOfStrokes(first).x1 - shared - boundsOfStrokes(second).x0, 0)];
  }
  const barred = BARRED[char];
  if (barred) {
    const base = letter(a, barred[0]);
    const { x0, x1 } = boundsOfStrokes(base);
    const [ax, ay, bx, by] = barred[1];
    const wide = x1 - x0;
    return [...base, ...drawn(a, `${x0 + ax * wide},${ay}/${a.bar} ${x0 + bx * wide},${by}/${a.bar}`)];
  }
  if (char === 'Þ') {
    const [stem] = letter(a, 'I');
    const p = letter(a, 'P');
    return [...letter(a, 'I'), ...at(p.filter((_, i) => i === p.length - 1), stem ? 0 : 0, -22)];
  }
  if (char === 'þ') return [...letter(a, 'l'), ...letter(a, 'p')];
  if (char === 'ð') return accented(a, letter(a, 'o'), ['\u0301']);
  return stranger(a, char);
}

function accented(a: Alphabet, base: readonly Stroke[], marks: readonly string[]): Stroke[] {
  const out = [...base];
  const box = boundsOfStrokes(base);
  let top = box.y1 + 7;
  for (const m of marks) {
    const { below, draw } = ACCENTS[m];
    const strokes = drawn(a, draw(a.t * 0.9, a.h));
    const x = (box.x0 + box.x1) / 2;
    if (below) out.push(...at(strokes, m === '\u0328' ? box.x1 - 9 : x, 0));
    else {
      out.push(...at(strokes, x, top));
      top += 24;
    }
  }
  return out;
}

/** A letter from an alphabet nobody in the valley can read: always the same one for the same character. */
function stranger(a: Alphabet, char: string): Stroke[] {
  const code = char.codePointAt(0) ?? 0;
  const { t, h } = a;
  if (/[\p{S}\p{P}\p{Extended_Pictographic}]/u.test(char)) {
    // Signs and small pictures become a printer's flower.
    return drawn(a, `30,-2@96/${h} 27,30@84/${h * 1.3} 36,58@60/${h} | ${[[30, 30, 150], [31, 38, 30], [34, 54, 112], [36, 58, 34]].map(([x, y, turn]) => {
      const c = Math.cos((turn * Math.PI) / 180);
      const s = Math.sin((turn * Math.PI) / 180);
      return `${x},${y}/${h * 0.8} ${x + c * 15 - s * 5},${y + s * 15 + c * 5}/${t} ${x + c * 32},${y + s * 32}/${h * 0.6}`;
    }).join(' | ')}`);
  }
  const r = random(code * 7919);
  if (!/\S/u.test(char) || /[\p{C}\p{M}\p{Z}]/u.test(char)) return [];
  const wide = r.between(38, 62);
  const high = r.pick([62, 76, 100]);
  const n = (v: number) => v.toFixed(1);
  // Built from what our own letters are made of: a stem that swells, an arch, a sweep, a bar.
  const stem = (x: number, lean: number) => `${n(x + lean - 5)},${n(high - 7)}@40/${h} ${n(x + lean)},${n(high)}/${h}! ${n(x + lean * 0.6)},${n(high * 0.55)}/${n(t)} ${n(x)},9@-84/${n(t * 0.8)} ${n(x + 8)},0@8/${h}`;
  const hook = (x: number, y: number, w: number) => `${n(x)},${n(y - 14)}@66/${h} ${n(x + w * 0.55)},${n(y)}@0/${h} ${n(x + w)},${n(y - w * 0.5)}@-90/${n(t * 0.9)} ${n(x + w * 0.62)},${n(Math.max(2, y - w * 1.15))}@-140/${h}`;
  const cross = (y: number) => `-3,${n(y)}@16/${h * 1.3} ${n(wide * 0.5)},${n(y + 3)}@0/${n(h + (t - h) * 0.25)} ${n(wide)},${n(y + 6)}@16/${h * 1.3}`;
  const sweep = `${n(wide)},${n(high * 0.86)}@120/${n(h + (t - h) * 0.4)} ${n(wide * 0.6)},${n(high)}@180/${h} 2,${n(high * 0.45)}@-90/${n(t)} ${n(wide * 0.55)},0@0/${h} ${n(wide * 0.95)},14@44/${h}`;
  const parts = r.chance(0.55)
    ? [stem(r.between(8, 14), r.between(0, 5)), hook(r.between(12, 18), high * r.between(0.72, 0.98), wide * r.between(0.55, 0.75)), ...(r.chance(0.45) ? [stem(wide + r.between(4, 10), r.between(-3, 3))] : [])]
    : [sweep, r.chance(0.5) ? cross(high * r.between(0.42, 0.6)) : hook(wide * 0.35, high * 0.62, wide * 0.5)];
  return drawn(a, parts.join(' | '));
}
