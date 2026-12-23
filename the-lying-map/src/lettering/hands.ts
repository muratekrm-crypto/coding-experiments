// The styles, made ready for a size: letters measured and put side by side into words.
import { letter, type Alphabet } from './compose.ts';
import { distance, glyphOf, type Fit, type Glyph } from './fit.ts';
import { opened, shaded } from './open.ts';
import { FIGURES, ROMAN, type Cut } from './roman.ts';
import { chiselled } from './stone.ts';
import type { Hand, Word } from './setting.ts';
import { moved, type Stroke } from './strokes.ts';

/** How much one letter may differ from its twin. All in hundredths of the cap height, but `turn` in radians. */
export interface Life {
  turn: number;
  hop: number;
  swell: number;
}

/**
 * Capitals for a cap height in pixels. Small letters are not big letters made small: their hairlines are cut thicker,
 * their serifs longer, and they stand further apart, or the paper would swallow them.
 */
export function engraverCut(size: number): Cut {
  const small = Math.min(1, 14 / size);
  return {
    stem: 14.2 + 2.2 * small,
    round: 15.8 + 2 * small,
    hair: Math.max(2.35, 96 / size),
    foot: 8 + 2 * small,
    slab: Math.max(2.1, 88 / size),
    rise: 12 - 3 * small,
    brim: 6.6 - 1.4 * small,
    beak: 1 + 0.1 * small,
    over: 1.6,
  };
}

/** Letters made once for each size and style, and measured once. */
class Case {
  #glyphs = new Map<string, Glyph>();
  #gaps = new Map<string, number>();
  readonly #make: (char: string) => readonly Stroke[];
  readonly #fit: Fit;
  constructor(make: (char: string) => readonly Stroke[], fit: Fit) {
    this.#make = make;
    this.#fit = fit;
  }
  get(char: string): Glyph {
    let g = this.#glyphs.get(char);
    if (!g) this.#glyphs.set(char, (g = glyphOf(this.#make(char))));
    return g;
  }
  gap(a: string, b: string): number {
    const key = `${a}${b}`;
    let d = this.#gaps.get(key);
    if (d === undefined) this.#gaps.set(key, (d = distance(this.get(a), this.get(b), this.#fit)));
    return d;
  }
}

/** A style whose letters stand by themselves. */
function standing(make: (char: string) => readonly Stroke[], fit: Fit, life: Life, rest: Pick<Hand, 'space' | 'leading' | 'drift'>): Hand {
  const all = new Case(make, fit);
  return {
    ...rest,
    joined: false,
    word(chars, r, { spacing }): Word {
      const strokes: Stroke[] = [];
      const of: number[] = [];
      const letters: Word['letters'] = [];
      let x = 0;
      let end = 0;
      chars.forEach((char, i) => {
        const g = all.get(char);
        x = i ? x + all.gap(chars[i - 1], char) + spacing : -g.x0;
        const mid = (g.x0 + g.x1) / 2;
        const turn = r.between(-1, 1) * life.turn;
        const hop = r.between(-1, 1) * life.hop;
        const c = Math.cos(turn) * (1 + r.between(-1, 1) * life.swell);
        const s = Math.sin(turn);
        const at = x;
        for (const stroke of g.strokes) {
          strokes.push(moved(stroke, (px, py) => [at + mid + (px - mid) * c - py * s, hop + (px - mid) * s + py * c]));
          of.push(i);
        }
        letters.push({ char, x0: end, x1: at + g.x1 });
        end = at + g.x1;
      });
      return { strokes, of, letters, end };
    },
  };
}

/** Title letters: fat enough to have white inside. */
export const OPEN: Cut = { stem: 19.5, round: 21.5, hair: 2.3, foot: 9, slab: 2.2, rise: 13, brim: 7, beak: 1.06, over: 1.6 };
/** Brush letters on a board, for people on horseback. */
const BOARD: Cut = { stem: 21, round: 22.5, hair: 8.6, foot: 7.5, slab: 6.4, rise: 9, brim: 6, beak: 0.9, over: 1.4 };
/** Letters for a chisel: strong thin strokes, for a hairline would crumble. */
const STONE: Cut = { stem: 18.5, round: 20, hair: 8, foot: 8.5, slab: 5.4, rise: 11, brim: 7, beak: 0.95, over: 1.6 };

/** An alphabet of capitals, with small capitals where others have small letters. */
function capitals(big: Cut, low: Cut, scale: number, finish: (s: readonly Stroke[], k: number) => readonly Stroke[] = (s) => s) {
  const of = (c: Cut): Alphabet => ({ t: c.stem, h: c.hair, bar: c.hair * 1.4, nose: 3, own: (char) => (ROMAN[char.toUpperCase()] ?? FIGURES[char])?.(c) });
  const tall = of(big);
  const short = of(low);
  return (char: string): readonly Stroke[] => {
    const up = char.toUpperCase();
    if (up === char) return finish(letter(tall, char), 1);
    // Whatever becomes two capitals (ß) is taken apart further down.
    const strokes = letter(short, [...up].length > 1 ? char : up);
    return finish(strokes.map((s) => moved(s, (x, y) => [x * scale, y * scale])), scale);
  };
}

const ready = new Map<string, Hand>();
/** Letters are cut for a size; sizes a hair apart share one set. */
const step = (size: number) => Math.round(Math.log2(size) * 8);

/** A style that is cut anew for every size, and kept. */
export const bySize = (name: string, make: (size: number) => Hand) => (size: number): Hand => {
  const key = `${name} ${step(size)}`;
  let hand = ready.get(key);
  if (!hand) ready.set(key, (hand = make(2 ** (step(size) / 8))));
  return hand;
};

export const engraver = bySize('engraver', (size) => {
  const tight = Math.min(1, 14 / size);
  // Small letters are small capitals here, as on every map: an engraver had no others in this style.
  return standing(capitals(engraverCut(size), engraverCut(size * 0.8), 0.8), { air: 27 + 5 * tight, least: 7 + 2 * tight, deep: 25, tall: 100 },
    { turn: 0.006, hop: 0.5, swell: 0.008 }, { space: 42, leading: 165, drift: 0 });
});

/** Outlined and hatched, for titles. Below 30 pixels there is no room for the white, and the letters close. */
export const open = bySize('open', (size) => {
  const wall = Math.max(OPEN.hair * 0.86, 100 / size);
  const how = { lit: wall, shade: wall * 2.1, head: 7, end: 7, least: 3 };
  const gap = Math.max(2.7, 250 / size);
  const thick = Math.max(0.85, 75 / size);
  let n = 0;
  const cut = (s: readonly Stroke[]) => {
    const mine = s.map((k) => opened(k, how, -1));
    return [...mine, ...mine.flatMap((k) => shaded(k, gap, thick, 0.62, ++n * 7))];
  };
  const small: Cut = { ...OPEN, stem: 21, round: 23, hair: Math.max(2.8, 100 / size) };
  return standing(capitals({ ...OPEN, hair: Math.max(OPEN.hair, 90 / size), slab: Math.max(OPEN.slab, 86 / size) }, small, 0.8, cut), { air: 33, least: 8, deep: 31, tall: 100 },
    { turn: 0.003, hop: 0.3, swell: 0.004 }, { space: 52, leading: 160, drift: 0 });
});

export const sign = bySize('sign', () =>
  standing(capitals(BOARD, { ...BOARD, stem: 23, round: 24.5, hair: 9.8, slab: 7.2 }, 0.8), { air: 29, least: 7, deep: 26, tall: 100 },
    { turn: 0.016, hop: 1.4, swell: 0.02 }, { space: 44, leading: 160, drift: 0.6 }));

export const stone = bySize('stone', () =>
  standing(capitals(STONE, { ...STONE, stem: 20, round: 21.5, hair: 9 }, 0.8, (s) => s.flatMap(chiselled)), { air: 33, least: 9, deep: 28, tall: 100 },
    { turn: 0.007, hop: 0.7, swell: 0.008 }, { space: 48, leading: 160, drift: 0 }));

/** Capitals to go with slanted small letters: narrower and lighter than those that stand alone. */
export const slanted = (cut: Cut, narrow: number) => (char: string): readonly Stroke[] | undefined =>
  (ROMAN[char] ?? FIGURES[char])?.(cut).map((s) => moved(s, (x, y) => [x * narrow, y]));
