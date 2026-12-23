/** Words into lines: small marks inside strings, measuring, dividing, line breaking. Knows nothing about ink. */
import type { C2D } from '../render/kit.ts';
import { cssFont, FACES, fontFile } from './fonts.ts';
import type { Tab } from './types.ts';

// ───────────────────────────────────────────────────────────── marks inside strings

/** A stretch of text that is set in one way. */
export interface Span { text: string; id?: string; struck?: boolean; i?: boolean; b?: boolean; c?: boolean }
/**
 * {id|words} its own region · {id~|words} the same, crossed out · {~|words} crossed out · _italic_ (underlined in handwriting) · *bold* · ^small capitals^
 * A backslash before a sign takes its meaning away.
 */
export function parse(s: string): Span[] {
  const out: Span[] = []; let cur: Span = { text: '' }, id: string | undefined, struck = false, i = false, b = false, c = false;
  const flush = () => { if (cur.text) out.push(cur); cur = { text: '', ...(id ? { id } : {}), ...(struck ? { struck } : {}), ...(i ? { i } : {}), ...(b ? { b } : {}), ...(c ? { c } : {}) }; };
  for (let n = 0; n < s.length; n++) {
    const ch = s[n]!;
    if (ch === '\\' && n + 1 < s.length) { cur.text += s[++n]!; continue; }
    if (ch === '{') { const m = /^\{([a-z0-9._-]*)(~?)\|/i.exec(s.slice(n)); if (m) { id = m[1] || undefined; struck = !!m[2]; flush(); n += m[0].length - 1; continue; } }
    if (ch === '}' && (id || struck)) { id = undefined; struck = false; flush(); continue; }
    if (ch === '_') { i = !i; flush(); continue; }
    if (ch === '*') { b = !b; flush(); continue; }
    if (ch === '^') { c = !c; flush(); continue; }
    cur.text += ch;
  }
  if (cur.text) out.push(cur); return out;
}
/** The words alone. */
export const plain = (s: string) => parse(s).map(p => p.text).join('').replace(/\u00ad/g, '');

// ───────────────────────────────────────────────────────────── measuring

let ruler: C2D | undefined;
const pen = () => (ruler ??= (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')).getContext('2d') as C2D);
const widths = new Map<string, number>();
/** `single`: every letter stands alone, as in spaced and typed words. Otherwise "fi" is one sign in many fonts, and narrower. */
export function measure(font: string, px: number, text: string, track = 0, single = false): number {
  const key = `${single ? '1' : ''}${font}|${text}`; let w = widths.get(key);
  if (w == null) {
    const c = pen(); c.font = cssFont(font, 100);
    if (!single) w = c.measureText(text).width / 100; else if ('letterSpacing' in c) { c.letterSpacing = '0.01px'; w = c.measureText(text).width / 100; c.letterSpacing = '0px'; } else w = [...text].reduce((a, ch) => a + (c as C2D).measureText(ch).width, 0) / 100;
    if (widths.size > 20000) widths.clear(); widths.set(key, w);
  }
  return w * px + track * [...text].length;
}
/** Widths measured before a font was there are wrong; called by the paper before it sets anything. */
const seen = new Set<string>();
export function needFont(font: string) { if (seen.has(font)) return; if (!pen().canvas || !(globalThis as { fonts?: FontFaceSet }).fonts && typeof document === 'undefined') return; const set = (typeof document !== 'undefined' ? document.fonts : (globalThis as unknown as { fonts: FontFaceSet }).fonts); if (![...set].some(f => f.family.replace(/["']/g, '') === `paper-${font}` && f.status === 'loaded')) throw new Error(`font ${font} is not loaded: await loadFonts() first`); seen.add(font); }
/** Signs of a text that a font does not have. */
export const missing = (font: string, text: string) => { const m = fontFile(font).missing; return [...new Set([...text].filter(ch => m.includes(ch) || (ch > '\u024f' && !/[\u2010-\u2033\u2044\u2116\u215b-\u215e\u2190-\u2193]/.test(ch))))].join(''); };

// ───────────────────────────────────────────────────────────── dividing words

const HEADS = /^(?:under|over|inter|trans|super|counter|com|con|dis|mis|sub|per|pre|un|ex|in(?=[bcdfgjlmpqstvw][aeiou]))(?=[a-z]{4})/;
const TAILS = /(?:tions?|sions?|ments?|ness|less|fully?|ly|ables?|ward|ship|hood|tures?|ings?)$/;
const TIGHT = /^(?:ch|sh|th|ph|gh|ck|wh|qu|ng|nk|[bcdfgkpt]r|[bcfgkpst]l|s[ckpt]|dg|tch|rh|kn|gn|mb|wr|tw)/;
/** Where an English word may be divided. Careful rather than complete: a missed place costs nothing, a wrong one is embarrassing. A soft hyphen in the string always wins. */
export function divide(word: string): number[] {
  const w = word.toLowerCase(); if (!/^[a-z]+$/.test(w) || w.length < 6 || /[A-Z]/.test(word)) return [];
  const out = new Set<number>(), vowel = /[aeiouy]/, good = (n: number) => n >= 2 && w.length - n >= 3 && vowel.test(w.slice(0, n)) && vowel.test(w.slice(n).replace(/e?s?$/, ''));
  const h = HEADS.exec(w); if (h && good(h[0].length) && w.length > 7) out.add(h[0].length);
  const t = TAILS.exec(w); if (t) { let n = w.length - t[0].length; if (/^ing/.test(t[0]) && /([bdgmnprt])\1$/.test(w.slice(0, n))) n--; if (n >= 3 && vowel.test(w.slice(0, n)) && (/^(?:ly|less|ness)/.test(t[0]) ? w.length - n >= 2 : w.length - n >= 3)) out.add(n); }
  for (let n = 2; n < w.length - 2; n++) {
    const a = w[n - 1]!, b = w[n]!; if (vowel.test(a) || vowel.test(b) || !vowel.test(w[n - 2]!) || !vowel.test(w[n + 1]!)) continue;
    if (TIGHT.test(w.slice(n - 1)) || /^.(?:ed|er|ers|es|ing|ings|able|est|y)$/.test(w.slice(n)) || !good(n)) continue;
    if (a === b || (/[lmnrbcdgpt]/.test(a) && /[bcdfgjklmnpstvz]/.test(b))) out.add(n);
  }
  return [...out].sort((x, y) => x - y);
}

// ───────────────────────────────────────────────────────────── lines

/** One way of setting letters, worked out: which font at which size. `kind` is free for the caller. */
export interface Style { font: string; px: number; track: number; wide: number; space: number }
export interface Part { text: string; st: Style; id?: string; struck?: boolean; under?: boolean }
export interface Word extends Part { x: number; w: number }
export interface Line { words: Word[]; x: number; w: number; /** 0-based number in the text. */ n: number; over: number }
export const partW = (st: Style, text: string) => measure(st.font, st.px, text, 0, st.track !== 0 || st.font === FACES.typewriter) * st.wide + st.track * [...text].length;

interface Frag { parts: Part[]; w: number; start: boolean; hy: number; sp: number; /** Tied to the word before it. */ nb: boolean }
interface BreakOpts { width: (line: number) => number; align?: 'left' | 'center' | 'right' | 'justify' | undefined; fit?: boolean; hyphen?: boolean; indent?: (line: number) => number; tabs?: Tab[] | undefined }

function frags(parts: Part[], hyphen: boolean): Frag[] {
  const out: Frag[] = []; let cur: Frag | null = null, sp = 0, fresh = true, tied = false;
  const open = (start: boolean, hy: number) => { if (cur) { cur.hy = hy; } cur = { parts: [], w: 0, start, hy: 0, sp: start ? sp : 0, nb: start && tied }; out.push(cur); };
  for (const p of parts) for (const bit of p.text.split(/([ \u00a0]+)/)) {
    if (!bit) continue;
    if (/^[ \u00a0]+$/.test(bit)) { fresh = true; tied = bit.includes('\u00a0') && out.length > 0; sp = p.st.space * (p.st.wide ?? 1) * bit.length + p.st.track * bit.length; continue; }
    const cuts: [number, number][] = [], bare = bit.replace(/\u00ad/g, ''); let k = 0;
    if (bit.includes('\u00ad')) { let at = 0; for (const s of bit.split('\u00ad').slice(0, -1)) { at += s.length; cuts.push([at, 1]); } }
    else if (hyphen) { const m = /[A-Za-z]+/.exec(bare); if (m && m[0].length > 5 && !/[-–—’'][a-z]/.test(bare)) for (const c of divide(m[0])) cuts.push([m.index + c, 1]); }
    for (const m of bare.matchAll(/(?:[A-Za-z]{2,}[-–]|[\w.,?!”’]—)(?=[A-Za-z“‘]{2})/g)) cuts.push([m.index + m[0].length, 0]);
    cuts.sort((a, b) => a[0] - b[0]);
    if (fresh || !cur) { open(true, 0); fresh = false; }
    for (const [at, hy] of [...cuts, [bare.length, -1] as [number, number]]) { const t = bare.slice(k, at); k = at; if (t) { const w = partW(p.st, t); cur!.parts.push({ ...p, text: t }); cur!.w += w; } if (hy >= 0) open(false, hy); }
  }
  return out;
}

/** Spaces at which nobody breaks a line: Mr Noakes, J. Mott, 4s. 6d., No. 7, size 10. */
export const bind = (t: string) => t.replace(/\b(Mr|Mrs|Miss|Dr|St|No\.|Nos\.|Col\.|Capt\.|Messrs\.?|Sir|[A-Z]\.) (?=[A-Z0-9])/g, '$1\u00a0').replace(/(\d[¼½¾]?[sd]\.) (?=\d)/g, '$1\u00a0').replace(/\b(Car|Box|Form|size|page) (?=\d)/g, '$1\u00a0');

/** Break one paragraph (no line feeds inside) into lines. */
export function lines(parts: Part[], o: BreakOpts): Line[] {
  const F = frags(parts, !!o.hyphen), N = F.length; if (!N) return [];
  const hyW = (f: Frag) => (f.hy ? partW(f.parts[f.parts.length - 1]!.st, '-') : 0), P = new Float64Array(N + 1), G = new Float64Array(N + 1);
  F.forEach((f, i) => { P[i + 1] = P[i]! + f.w; G[i + 1] = G[i]! + (f.start ? f.sp : 0); });
  const ink = (i: number, j: number) => P[j]! - P[i]! + (j < N && !F[j]!.start ? hyW(F[j - 1]!) : 0), gaps = (i: number, j: number) => G[j]! - G[i + 1]!;
  const ends: number[] = [];
  const greedy = (i: number, line: number) => { let j = i + 1; while (j < N && ink(i, j + 1) + gaps(i, j + 1) <= o.width(line) + .01) j++; let b = j; while (b > i + 1 && b < N && F[b]!.nb) b--; return b < N && F[b]!.nb ? j : b; };
  let from = 0, line = 0;
  if (o.fit) {
    while (from < N && o.width(line) !== o.width(line + 9)) { from = greedy(from, line++); ends.push(from); } // lines beside a large first letter
    const W = o.width(line), M = N - from, cost = new Float64Array(M + 1).fill(Infinity), prev = new Int32Array(M + 1); cost[0] = 0;
    for (let a = 0; a < M; a++) {
      if (cost[a]! === Infinity) continue;
      const W1 = W - (a ? 0 : (o.indent?.(line) ?? 0) - (o.indent?.(line + 1) ?? 0));
      for (let b = a + 1; b <= M; b++) {
        const w = ink(from + a, from + b), g = gaps(from + a, from + b), last = b === M, min = o.align === 'justify' ? w + g * .86 : w + g;
        if (min > W1 + .01 && b > a + 1) break; if (!last && F[from + b]!.nb && b > a + 1) continue;
        let c: number;
        if (last) c = w + g < W1 * .18 ? 40 : 0;
        else if (o.align === 'justify') { const r = (W1 - w - g) / (g || F[from + a]!.parts[0]!.st.px * .12); c = 10 + 40 * Math.abs(r < 0 ? r * 4 : r) ** 2.6; }
        else { const r = (W1 - w - g) / W1; c = 10 + 900 * r * r; }
        if (!last && !F[from + b]!.start) c += F[from + b - 1]!.hy ? 45 : 8;
        c = cost[a]! + c + 4; if (c < cost[b]!) { cost[b] = c; prev[b] = a; }
      }
    }
    const e: number[] = []; for (let b = M; b > 0; b = prev[b]!) e.push(from + b); ends.push(...e.reverse());
  } else while (from < N) { from = greedy(from, line++); ends.push(from); }

  const out: Line[] = []; let i = 0;
  ends.forEach((j, n) => {
    const W = o.width(n), ws: Word[] = []; let x = 0; const g = gaps(i, j), w = ink(i, j), last = j === N;
    const just = o.align === 'justify' && !last && g > 0, signs = just ? F.slice(i, j).reduce((a, f) => a + f.parts.reduce((b, p) => b + p.text.length, 0), 1) : 0, px = F[i]!.parts[0]!.st.px;
    const open = just ? Math.min(px * .035, Math.max(0, (W - w - g * 1.7) / Math.max(1, signs))) : 0, wider = open > px * .004 ? new Map<Style, Style>() : null; // very loose lines are also spaced a little, as compositors did
    const alone = wider ? F.slice(i, j).reduce((a, f) => a + f.parts.reduce((b, p) => b + partW({ ...p.st, track: p.st.track + 1e-6 }, p.text) - partW(p.st, p.text), 0), 0) : 0; // "fi" is wider in two letters
    const stretch = just ? Math.max(.8, (W - w - alone - (wider ? open * signs : 0)) / g) : 1, as = (st: Style) => { if (!wider) return st; let v = wider.get(st); if (!v) wider.set(st, (v = { ...st, track: st.track + open })); return v; };
    for (let f = i; f < j; f++) {
      const q = F[f]!; if (q.start && f > i) x += q.sp * stretch;
      for (const p0 of q.parts) { const p = wider ? { ...p0, st: as(p0.st) } : p0, l = ws[ws.length - 1]; if (l && l.st === p.st && l.id === p.id && l.struck === p.struck && l.under === p.under && !(q.start && p0 === q.parts[0])) { l.text += p.text; const nw = partW(p.st, l.text); x = l.x + nw; l.w = nw; } else { const pw = partW(p.st, p.text); ws.push({ ...p, x, w: pw }); x += pw; } }
    }
    if (!last && !F[j]!.start && F[j - 1]!.hy) { const l = ws[ws.length - 1]!; l.text += '-'; const nw = partW(l.st, l.text); x = l.x + nw; l.w = nw; }
    const ind = o.indent?.(n) ?? 0, off = ind + (o.align === 'center' ? (W - x) / 2 : o.align === 'right' ? W - x : 0);
    ws.forEach(q => (q.x += off)); out.push({ words: ws, x: off, w: x, n, over: x > W + 1 ? x - W : 0 }); i = j;
  });
  return out;
}

/** A line with tabs in it: no breaking, every piece goes to its stop. `dots` gets the gaps that are to be filled. */
export function tabbed(pieces: Part[][], tabs: Tab[], width: number, n: number): { line: Line; dots: [number, number][] } {
  const ws: Word[] = [], dots: [number, number][] = []; let x = 0;
  pieces.forEach((ps, k) => {
    const flat = lines(ps, { width: () => 1e9 })[0], w = flat?.w ?? 0, t = k ? tabs[k - 1] : undefined; let at = x;
    if (k) { const stop = t?.x ?? x + 24; at = t?.align === 'right' ? stop - w : t?.align === 'center' ? stop - w / 2 : stop; if (t?.dots && at - x > 12) dots.push([x + 5, at - 5]); }
    flat?.words.forEach(q => ws.push({ ...q, x: q.x + at })); x = at + w;
  });
  return { line: { words: ws, x: ws[0]?.x ?? 0, w: x - (ws[0]?.x ?? 0), n, over: Math.max(0, x - width - .5) }, dots };
}
