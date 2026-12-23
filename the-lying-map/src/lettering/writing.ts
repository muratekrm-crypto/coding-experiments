// A running hand: letters flow into words, the pen lifts where the writer would lift it.
import { random, sway, type Medium, type Pigment, type Random } from '../ink/index.ts';
import { ACCENTS, SIGNS } from './signs.ts';
import { BARRED, letter, SAME, TWO, type Alphabet } from './compose.ts';
import { CAPITALS, LOW_CAPITALS, SCRIPT, WRITTEN_FIGURES, type Form, type Forms } from './forms.ts';
import { distance, glyphOf, type Glyph } from './fit.ts';
import type { Hand, Word } from './setting.ts';
import { knotsOf, track, type Knot } from './spline.ts';
import { moved, ribbon, wound, type Stroke } from './strokes.ts';

/** Somebody who writes. Lengths are hundredths of the cap height. */
export interface Writer {
  name: string;
  /** degrees from upright, leaning right */
  slant: number;
  /** width of the letters, 1 is as drawn */
  wide: number;
  /** extra room between letters */
  gap: number;
  /** paper between letters that do not join, averaged over their height */
  air?: number;
  /** height of an x, of an l, and depth of a g */
  x: number;
  tall: number;
  deep: number;
  /** share of the possible joins that are made */
  joined: number;
  /** The nib. `point` swells with pressure on the way down, `broad` is thick across its angle, `ball` hardly changes. */
  nib: { kind: 'point' | 'broad' | 'ball'; thick: number; thin: number; angle?: number };
  /** how much taller capitals stand than they should, 1 is not at all */
  grow?: number;
  /** how far knots miss their places */
  careless: number;
  /** how much letters differ in height, and lines in direction */
  drift: number;
  /** a quick shake of the hand */
  shaky?: number;
  /** ends of strokes thin out, as a hand in a hurry lifts early: 0 to 1 */
  flick?: number;
  /** room between words */
  space?: number;
  /** from one line to the next */
  leading?: number;
  small?: Forms;
  capitals?: Forms;
  figures?: Forms;
  /** stems end level, as a graver leaves them, not round as a pen does */
  level?: boolean;
  /** letters that are cut, not written: contours, upright, in place of forms */
  cast?: (char: string) => readonly Stroke[] | undefined;
  /** use only these forms of a letter, by number */
  only?: Readonly<Record<string, readonly number[]>>;
  ink?: Pigment;
  medium?: Medium;
}

/** One letter of a word as it will be written */
interface Sign {
  /** which character of the word */
  of: number;
  form?: Form;
  capital?: boolean;
  /** accents and bars, as combining characters */
  marks?: string[];
  bar?: readonly [number, number, number, number];
  /** already strokes: nothing a pen could run through */
  block?: readonly Stroke[];
  text?: string;
}

export function writing(w: Writer): Hand {
  const { nib } = w;
  const lean = Math.tan((w.slant * Math.PI) / 180);
  const lx = -Math.sin((w.slant * Math.PI) / 180);
  const ly = -Math.cos((w.slant * Math.PI) / 180);
  const small = w.small ?? SCRIPT;
  const capitals = w.capitals ?? CAPITALS;
  const figures = w.figures ?? WRITTEN_FIGURES;
  const mid = (nib.thick + nib.thin) / 2;
  // However thin the nib: a full stop that nobody sees stops nobody.
  const dot = Math.max(11.5, nib.thick * (nib.kind === 'ball' ? 1.25 : 1.1));
  const angle = nib.angle ?? 0.7;

  const grow = w.grow ?? 1;
  const level = (y: number, capital: boolean) =>
    capital ? y * grow : y <= 0 ? (y * w.deep) / 50 : y <= 50 ? (y * w.x) / 50 : w.x + ((y - 50) * (w.tall - w.x)) / 50;
  const steep = (y: number, capital: boolean) => (capital ? grow : y < 0 ? w.deep / 50 : y <= 50 ? w.x / 50 : (w.tall - w.x) / 50);

  /** Alphabet for everything the writer has no form for: their pen, but letter by letter. */
  const alone: Alphabet = {
    t: dot, h: nib.thin, bar: mid * 0.8, nose: 3,
    own: (c) => {
      const cast = w.cast?.(c);
      if (cast) return cast;
      const form = find(c, random(1), new Map());
      return form && pen(knotsOf(form.line).map((k) => ({ knots: place(k, 0, !!capitals[c] || !!figures[c], random(1), 0, 0), of: [] })), 0).map((s) => s.stroke);
    },
  };

  function find(char: string, r: Random, last: Map<string, number>): Form | undefined {
    const forms = small[char] ?? capitals[char] ?? figures[char];
    if (!forms) return undefined;
    const allowed = w.only?.[char] ?? forms.map((_, i) => i);
    let i = r.pick(allowed);
    if (allowed.length > 1 && last.get(char) === i) i = allowed[(allowed.indexOf(i) + 1) % allowed.length];
    last.set(char, i);
    return forms[Math.min(i, forms.length - 1)];
  }

  /** Knots of a form, moved to their place in the word and through the writer's habits */
  function place(knots: readonly Knot[], x: number, capital: boolean, r: Random, careless = w.careless, slant = lean): Knot[] {
    return knots.map((k) => {
      const y = level(k.y, capital) + r.between(-1, 1) * careless;
      const px = k.x * w.wide * (capital ? 0.5 + 0.5 * grow : 1) + r.between(-1, 1) * careless;
      const out: Knot = { ...k, x: x + px + y * slant, y };
      if (k.dir !== undefined) {
        const s = Math.sin(k.dir) * steep(k.y, capital);
        out.dir = Math.atan2(s, Math.cos(k.dir) * w.wide + s * slant) + r.between(-1, 1) * careless * 0.03;
      }
      return out;
    });
  }

  const press = (dx: number, dy: number) => {
    if (nib.kind === 'broad') return nib.thin + (nib.thick - nib.thin) * Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle));
    const down = Math.max(0, dx * lx + dy * ly);
    return nib.thin + (nib.thick - nib.thin) * Math.pow(down, nib.kind === 'point' ? 1.7 : 1);
  };

  /** Between a light knot and a common one the finger comes down by and by. */
  const hold = (width: number, a: Knot, b: Knot, u: number) => {
    if (!a.light && !b.light) return width;
    const share = a.light && b.light ? 0 : a.light ? u * u : (1 - u) * (1 - u);
    return Math.min(width, nib.thin) + Math.max(0, width - nib.thin) * share;
  };

  /** Letters that are not joined stand as close as their shapes allow: the shape of each form, measured once, upright. */
  const shapes = new Map<Form, Glyph>();
  const shapeOf = (form: Form, capital: boolean): Glyph => {
    let g = shapes.get(form);
    if (!g) {
      const lines = [...knotsOf(form.line), ...(form.after ? knotsOf(form.after).filter((k) => Math.abs(k[k.length - 1].x - k[0].x) > 12) : [])];
      shapes.set(form, (g = glyphOf(pen(lines.map((k) => ({ knots: place(k, 0, capital, random(1), 0, 0), of: [] })), 0).map((s) => s.stroke))));
    }
    return g;
  };
  const kern = (a: Glyph, b: Glyph, high: boolean, point = false, figure = false) =>
    distance(a, b, { air: (w.air ?? 21) + (figure ? 13 : high ? 3 : 0), least: point ? 7 + nib.thick * 0.75 : 3.5 + nib.thick * 0.35, deep: high ? 32 : 24, tall: high ? 100 : w.x * 1.05 });

  /** `of` tells, by knot, where a new letter begins */
  interface Line {
    knots: Knot[];
    of: { from: number; letter: number }[];
  }

  function pen(lines: readonly Line[], phase: number): { stroke: Stroke; letter: number }[] {
    const out: { stroke: Stroke; letter: number }[] = [];
    for (const { knots, of } of lines) {
      if (knots.length < 2) continue;
      const t = track(knots, 3.4);
      const n = t.x.length;
      // A dot is a line that hardly went anywhere.
      if (knots.length === 2 && Math.hypot(knots[1].x - knots[0].x, knots[1].y - knots[0].y) < 6 && knots[0].w === undefined) t.w.fill(dot);
      if (w.shaky) {
        for (let i = 0; i < n; i++) {
          t.x[i] += w.shaky * sway(phase + i * 0.9 + t.x[i] * 0.03);
          t.y[i] += w.shaky * sway(phase + 400 + i * 0.8 + t.x[i] * 0.04);
        }
      }
      for (let k = 1; k < t.turns.length; k++) {
        const from = t.turns[k - 1];
        const to = t.turns[k];
        if (to <= from) continue;
        // Pressure follows the direction, but a finger takes a moment to follow.
        const wide: number[] = [];
        let next = 1;
        for (let i = from; i <= to; i++) {
          while (next < knots.length - 1 && i > t.at[next]) next++;
          const p = Math.max(from, i - 1);
          const q = Math.min(to, i + 1);
          const dx = t.x[q] - t.x[p];
          const dy = t.y[q] - t.y[p];
          const l = Math.hypot(dx, dy) || 1;
          const asked = t.w[i];
          const v = Number.isNaN(asked) ? hold(press(dx / l, dy / l), knots[next - 1], knots[next], (i - t.at[next - 1]) / (t.at[next] - t.at[next - 1] || 1)) * (1 + 0.13 * sway(phase + 700 + (t.x[i] + t.y[i]) * 0.045)) : asked;
          wide.push(v);
        }
        const eased = wide.map((_, i) => {
          const a = wide[Math.max(0, i - 2)];
          const b = wide[Math.max(0, i - 1)];
          const c = wide[Math.min(wide.length - 1, i + 1)];
          const d = wide[Math.min(wide.length - 1, i + 2)];
          return (a + 2 * b + 2 * wide[i] + 2 * c + d) / 8;
        });
        if (w.flick && k === t.turns.length - 1) {
          const reach = Math.min(9, eased.length - 1);
          for (let j = 0; j < reach; j++) eased[eased.length - 1 - j] *= 1 - w.flick * (1 - j / reach) * 0.75;
        }
        const { a, b } = ribbon(t, from, to, (_x, _y, _w, i) => eased[i - from]);
        // One stroke for each letter it passes through, sharing the rung where they meet.
        const cuts = of.map((o) => ({ at: t.at[o.from], letter: o.letter })).sort((p, q) => p.at - q.at);
        let start = from;
        for (let c = 0; c < Math.max(1, cuts.length); c++) {
          const end = c + 1 < cuts.length ? Math.min(to, cuts[c + 1].at) : to;
          if (end <= start) continue;
          const cut = (e: number[]) => e.slice((start - from) * 2, (end - from + 1) * 2);
          // Where a graver turns, the thin cut ends inside the thick one: a round end would show beside its level top.
          const nose = w.level ? (k === 1 ? 1 : 0) + (k === t.turns.length - 1 ? 2 : 0) : 3;
          const stroke = wound({ a: cut(a), b: cut(b), nose });
          if (w.level) flat(stroke, nib.thin * 2);
          out.push({ stroke, letter: cuts[c]?.letter ?? 0 });
          start = end;
          if (end >= to) break;
        }
      }
    }
    return out;
  }

  /** Cuts the ends of steep, thick strokes level. */
  function flat(s: Stroke, least: number): void {
    const n = s.a.length;
    // A dot has no ends.
    if (Math.hypot(s.a[0] - s.a[n - 2], s.a[1] - s.a[n - 1]) < least * 1.6) return;
    for (const [i, j, nose] of [[0, 2, 1], [n - 2, n - 4, 2]]) {
      const wide = Math.hypot(s.a[i] - s.b[i], s.a[i + 1] - s.b[i + 1]);
      const dx = s.a[i] + s.b[i] - s.a[j] - s.b[j];
      const dy = s.a[i + 1] + s.b[i + 1] - s.a[j + 1] - s.b[j + 1];
      if (wide < least || Math.hypot(dx, dy) < 1e-6 || Math.abs(dy) < 0.8 * Math.hypot(dx, dy)) continue;
      const y = (s.a[i + 1] + s.b[i + 1]) / 2;
      for (const e of [s.a, s.b]) {
        e[i] += (dx / dy) * (y - e[i + 1]);
        e[i + 1] = y;
      }
      s.nose = (s.nose ?? 0) & ~nose;
    }
  }

  /** What each character is made of */
  function read(chars: readonly string[], r: Random, last: Map<string, number>): Sign[] {
    const out: Sign[] = [];
    chars.forEach((given, of) => {
      const char = SAME[given] ?? given;
      const cast = w.cast?.(char);
      if (cast) return void out.push({ of, block: cast, capital: true, text: char });
      const own = find(char, r, last);
      const capital = !small[char];
      const one = (c: string): Sign => {
        const cut = w.cast?.(c);
        return cut ? { of, block: cut, capital: true, text: c } : { of, form: find(c, r, last), capital: !small[c], text: c };
      };
      if (own) return void out.push({ of, form: own, capital, text: char });
      if (SIGNS[char]) return void out.push({ of, text: char });
      const [base, ...marks] = [...char.normalize('NFD')];
      if (marks.length) {
        const form = w.cast?.(base) ? undefined : find(base, r, last);
        if (form) return void out.push({ of, form, capital: !small[base], marks: marks.filter((m) => ACCENTS[m]), text: base });
      }
      if (TWO[char]) {
        for (const c of TWO[char]) out.push(one(c));
        return;
      }
      // Whose small letters are low capitals puts the bars where a capital has them.
      const low = small === LOW_CAPITALS && char !== char.toUpperCase();
      const barred = BARRED[low ? char.toUpperCase() : char];
      if (barred && !w.cast?.(barred[0])) {
        const base = low ? barred[0].toLowerCase() : barred[0];
        const [ax, ay, bx, by] = barred[1];
        const tall = low ? w.x / 100 : 1;
        return void out.push({ of, form: find(base, r, last), capital: !small[base], bar: [ax, ay * tall, bx, by * tall], text: base });
      }
      if (low && char === 'þ') return void out.push({ of, block: letter(alone, 'Þ').map((s) => moved(s, (x, y) => [x * 0.86, (y * w.x) / 100])) });
      out.push({ of, block: letter(alone, char) });
    });
    return out;
  }

  return {
    joined: true,
    space: w.space ?? 34,
    leading: w.leading ?? 178,
    drift: w.drift,
    word(chars, r, { spacing }): Word {
      const lines: Line[] = [];
      const after: Line[] = [];
      const done: { stroke: Stroke; letter: number }[] = [];
      let now: Line = { knots: [], of: [] };
      let before: Form | undefined;
      let beforeX = 0;
      let beforeCapital = false;
      /** the last letter at rest, and where it stands */
      let shape: Glyph | undefined;
      /** where the next letter would stand if the pen ran on */
      let x = 0;
      const spans: Word['letters'] = [];
      const signs = read(chars, r, new Map());

      const stop = () => {
        // A pen lifted from its last stroke leaves by the way it would have gone on.
        if (before?.leave && now.knots.length && !before.line.includes('|')) now.knots.push(...place(knotsOf(before.leave)[0], beforeX, beforeCapital, r));
        if (now.knots.length) lines.push(now);
        now = { knots: [], of: [] };
      };
      for (const { of, form, capital = false, marks, bar, block, text } of signs) {
        const hop = r.between(-1, 1) * w.drift * 0.35;
        const lift = (knots: Knot[]) => {
          for (const k of knots) k.y += hop;
          return knots;
        };
        let end = 0;
        if (form) {
          const join = before && !before.lift && !form.fresh && !capital && now.knots.length > 0 && r.chance(w.joined);
          const mine = shapeOf(form, capital);
          if (!join) {
            stop();
            x = shape ? beforeX + kern(shape, mine, capital && beforeCapital, false, /\d/.test(text ?? '')) + w.gap + spacing : -mine.x0;
          }
          const start = now.knots.length;
          const parts = knotsOf(form.line);
          if (join) {
            if (form.low && !before!.high) now.knots.push(...lift(place(knotsOf(form.low)[0], x, capital, r)));
          } else if (w.joined > 0 && form.enter) now.knots.push(...lift(place(knotsOf(form.enter)[0], x, capital, r)));
          parts.forEach((part, i) => {
            now.knots.push(...lift(place(part, x, capital, r)));
            now.of.push({ from: i ? 0 : start, letter: of });
            if (i < parts.length - 1) {
              lines.push(now);
              now = { knots: [], of: [] };
            }
          });
          const own = parts.flat();
          const crowned = (marks ?? []).some((m) => !ACCENTS[m].below);
          if (form.after && !(crowned && (text === 'i' || text === 'j'))) {
            for (const k of knotsOf(form.after)) after.push({ knots: lift(place(k, x, capital, r)), of: [{ from: 0, letter: of }] });
          }
          let top = Math.max(...own.map((k) => level(k.y, capital))) + 9;
          const middle = (mine.x0 + mine.x1) / 2;
          for (const m of marks ?? []) {
            const { below, draw } = ACCENTS[m];
            const y = below ? 0 : top;
            if (!below) top += 24;
            for (const k of knotsOf(draw(dot * 0.86, nib.thin))) {
              after.push({
                knots: k.map((q) => ({ ...q, x: x + middle + q.x * 0.82 + (y + q.y) * lean + r.between(-1, 1) * w.careless * 0.5, y: y + q.y * 0.82 + hop })),
                of: [{ from: 0, letter: of }],
              });
            }
          }
          if (bar) {
            const [ax, ay, bx, by] = bar;
            const wide = mine.x1 - mine.x0;
            after.push({ knots: place([{ x: (mine.x0 + ax * wide) / w.wide, y: ay }, { x: (mine.x0 + bx * wide) / w.wide, y: by }], x, true, r), of: [{ from: 0, letter: of }] });
          }
          before = form;
          beforeX = x;
          beforeCapital = capital;
          shape = mine;
          end = x + mine.x1;
          x += form.w * w.wide + w.gap + spacing;
        } else {
          stop();
          const drawn: Stroke[] = [];
          if (block) drawn.push(...block);
          else if (text) {
            for (const k of knotsOf(SIGNS[text](dot, nib.thin * 1.1) || '0,0')) {
              drawn.push(...pen([{ knots: k.map((q) => ({ ...q, x: q.x * Math.min(1, w.wide), y: q.y + r.between(-1, 1) * w.careless * 0.5 })), of: [] }], r() * 900).map((s) => s.stroke));
            }
          }
          const mine = glyphOf(drawn);
          x = shape ? beforeX + kern(shape, mine, beforeCapital && (capital || !/[.,…]/.test(text ?? '')), /[.,:;!?…]/.test(text ?? '')) + w.gap + spacing : -mine.x0;
          // The last letter goes on a little way after its shape ends: a full stop must not be run over.
          if (before?.leave && !before.lift && /[.,:;!?…]/.test(text ?? '')) {
            // A way out at half height passes above the point, so the point may come a little closer.
            x = Math.max(x, beforeX + knotsOf(before.leave)[0][0].x * w.wide + (before.high ? -3 : 3 + nib.thick * 0.6));
          }
          const at = x;
          for (const s of drawn) done.push({ stroke: moved(s, (u, v) => [at + u + v * lean, v + hop]), letter: of });
          before = undefined;
          beforeX = x;
          beforeCapital = capital;
          shape = mine;
          end = x + mine.x1;
        }
        const last = spans[of];
        if (last) last.x1 = end;
        else spans.push({ char: chars[of], x0: of ? spans[of - 1].x1 : 0, x1: end });
      }
      // The way out of the last letter needs its room too.
      if (before?.leave && !before.lift && spans.length) spans[spans.length - 1].x1 = Math.max(spans[spans.length - 1].x1, beforeX + knotsOf(before.leave)[0][0].x * w.wide);
      stop();
      const phase = r() * 900;
      const all = [...pen(lines, phase), ...pen(after, phase + 50), ...done];
      return { strokes: all.map((s) => s.stroke), of: all.map((s) => s.letter), letters: spans, end: spans.length ? spans[spans.length - 1].x1 : 0 };
    },
  };
}
