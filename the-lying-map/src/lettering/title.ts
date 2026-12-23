// THE LYING MAP, as on the title page of an atlas, and its secret: the Y is a V standing on a stem, and the stem can go
// for a walk. One place to the left it is an I.
import { random, sway } from '../ink/index.ts';
import { distance, glyphOf, type Fit, type Glyph } from './fit.ts';
import { OPEN } from './hands.ts';
import { opened, shaded, type Opening } from './open.ts';
import { ROMAN, splitY, type Cut } from './roman.ts';
import { Setting, type Letter } from './setting.ts';
import { moved, type Stroke } from './strokes.ts';

export interface TitleOptions {
  /** cap height of the large letters in pixels */
  size: number;
  /** 0: THE LYING MAP. 1: THE LIVING MAP. Everything between is a place of the stem on its way. */
  living?: number;
  /** `wide`: THE over LYING MAP. `tall`: three lines. `line`: all in one. */
  shape?: 'wide' | 'tall' | 'line';
  seed?: number;
  frame?: number;
  /** solid letters instead of open ones */
  solid?: boolean;
}

export interface Title {
  /** all of it, in the order it is written; zero is the middle of the last baseline */
  whole: Setting;
  /** the stem alone, and all without the stem, for whoever lets a player hold it */
  stem: Setting;
  rest: Setting;
  /** x of the stem now, when it carries the V, and when it is an I; and the baseline it stands on */
  at: { x: number; lying: number; living: number; y: number; top: number };
  /** the small word THE: its middle, its baseline, its size; for whatever stands beside it */
  the: { x: number; y: number; width: number; height: number };
}

const cut = OPEN;
const small: Cut = { stem: 15.5, round: 17, hair: 3.4, foot: 9, slab: 3, rise: 11, brim: 6, beak: 1, over: 1.6 };
const fit: Fit = { air: 33, least: 8, deep: 31, tall: 100 };

interface Placed {
  char: string;
  x: number;
  glyph: Glyph;
}

function row(text: readonly string[], c: Cut, spacing: number): { letters: Placed[]; from: number; to: number } {
  const letters: Placed[] = [];
  let x = 0;
  text.forEach((char, i) => {
    const glyph = glyphOf(ROMAN[char](c));
    if (i) x += distance(letters[i - 1].glyph, glyph, fit) + spacing;
    letters.push({ char, x, glyph });
  });
  return { letters, from: letters[0].glyph.x0, to: x + letters[letters.length - 1].glyph.x1 };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function title({ size, living = 0, shape = 'wide', seed = 1, frame = 0, solid = false }: TitleOptions): Title {
  const t = Math.min(1, Math.max(0, living));
  const k = size / 100;
  const air = 13;
  const lying = row([...'LYING'], cut, air);
  const alive = row([...'LIVING'], cut, air);
  const map = row([...'MAP'], cut, air);
  const the = row([...'THE'], shape === 'line' ? cut : small, shape === 'line' ? air : 34);
  const ks = shape === 'line' ? 1 : 0.4;
  const gap = 74;

  /** middle of the word as it is now: it stays in the middle of the page */
  const wide0 = lying.to - lying.from;
  const wide1 = alive.to - alive.from;
  const wide = mix(wide0, wide1, t);
  const mapWide = map.to - map.from;
  const theWide = (the.to - the.from) * ks;
  let lyingX: number;
  let mapX: number;
  let theX: number;
  let up = 0;
  let theUp = 0;
  if (shape === 'tall') {
    lyingX = -wide / 2;
    mapX = -mapWide / 2;
    theX = -theWide / 2;
    up = 146;
    theUp = 146 + 138;
  } else if (shape === 'wide') {
    lyingX = -(wide + gap + mapWide) / 2;
    mapX = lyingX + wide + gap;
    theX = -theWide / 2;
    theUp = 138;
  } else {
    theX = -(theWide + gap + wide + gap + mapWide) / 2;
    lyingX = theX + theWide + gap;
    mapX = lyingX + wide + gap;
  }

  const strokes: Stroke[] = [];
  const of: number[] = [];
  const isStem: boolean[] = [];
  const letters: Letter[] = [];
  const r = random(seed);
  const p = r() * 900 + frame * 37;
  const far = 0.2 * Math.pow(size / 28, 0.45);
  const shake = (x: number, y: number): readonly [number, number] => [
    x + far * (sway(p + (x + y * 0.7) / size) + 0.35 * sway(p + 200 + (x - y) / (4 + size * 0.2))),
    y + far * (sway(p + 400 + (x * 0.8 - y) / size) + 0.35 * sway(p + 600 + (x + y) / (4 + size * 0.2))),
  ];
  const lit = Math.max(cut.hair * 0.86, 100 / size);
  const opening = { lit, shade: lit * 2.1, head: 7, end: 7, least: 3 };
  // While the stem carries the V, the white of the one runs into the white of the other.
  const parted = Math.min(7, t * 50);

  const put = (char: string, list: readonly Stroke[], x: number, y: number, scale: number, mid: number, open: boolean, how: Opening = opening, stem = false) => {
    const mine = open ? list.map((s) => opened(s, how, -1)) : list;
    const shade: Stroke[] = [];
    for (const s of mine) {
      const placed = moved(s, (u, v) => shake((x + u * scale) * k, -(y + v * scale) * k));
      strokes.push(placed);
      of.push(letters.length);
      isStem.push(stem);
      if (open) shade.push(...shaded(placed, Math.max(2.5, size * 0.027), Math.max(0.75, size * 0.0085), 0.62, seed * 7 + strokes.length));
    }
    for (const s of shade) {
      strokes.push(s);
      of.push(letters.length);
      isStem.push(stem);
    }
    letters.push({ char, x: (x + mid * scale) * k, y: -y * k, left: x * k, right: (x + mid * 2 * scale) * k, line: 0 });
  };
  const word = (w: ReturnType<typeof row>, x: number, y: number, scale: number, open: boolean) => {
    for (const l of w.letters) put(l.char, l.glyph.strokes, x + (l.x - w.from) * scale, y, scale, (l.glyph.x0 + l.glyph.x1) / 2, open);
  };
  const open = !solid;
  word(the, theX, theUp, ks, open && shape === 'line');

  // LYING and LIVING have the same letters but for the stem: each walks from its place in the one to its place in the other.
  const x0 = (i: number) => lyingX + lying.letters[i].x - lying.from;
  const x1 = (i: number) => lyingX + alive.letters[i].x - alive.from;
  const mid = 47;
  put('L', lying.letters[0].glyph.strokes, mix(x0(0), x1(0), t), up, 1, 40, open);
  const armsX = mix(x0(1), x1(2), t);
  const bar = cut.foot + cut.stem / 2;
  const stemX = mix(x0(1) + mid, x1(1) + bar, t);
  const split = splitY(cut, t, armsX + mid - stemX);
  put('Y', split.arms, armsX, up, 1, mid, open, { ...opening, end: parted });
  put('I', split.stem, stemX - mid, up, 1, mid, open, { ...opening, head: parted }, true);
  for (const [i, j] of [[2, 3], [3, 4], [4, 5]]) {
    const l = lying.letters[i];
    put(l.char, l.glyph.strokes, mix(x0(i), x1(j), t), up, 1, (l.glyph.x0 + l.glyph.x1) / 2, open);
  }
  word(map, mapX, 0, 1, open);

  const only = (want: boolean) => {
    const keep = strokes.map((_, i) => i).filter((i) => isStem[i] === want);
    return new Setting(keep.map((i) => strokes[i]), keep.map((i) => of[i]), letters, 1);
  };
  const home = (l: number, u: number) => {
    const w = mix(wide0, wide1, u);
    const at = shape === 'tall' ? -w / 2 : shape === 'wide' ? -(w + gap + mapWide) / 2 : theX + theWide + gap;
    return (at + l) * k;
  };
  return {
    whole: new Setting(strokes, of, letters, 1),
    stem: only(true),
    rest: only(false),
    at: {
      x: stemX * k, y: -up * k, top: -(up + split.top) * k,
      lying: home(lying.letters[1].x - lying.from + mid, 0),
      living: home(alive.letters[1].x - alive.from + bar, 1),
    },
    the: { x: (theX + theWide / 2) * k, y: -theUp * k, width: theWide * k, height: 100 * ks * k },
  };
}
