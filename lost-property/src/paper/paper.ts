/** A document description and the strings in, plates and regions out. Setting happens here; ink, sheets and stamps have their own files. */
import { poly, rng, type C2D, type Kit } from '../render/kit.ts';
import { cssFont, faceFont, FACES, fontFile, VARIANTS } from './fonts.ts';
import { hand as handOf, handStyle, write } from './hands.ts';
import { impress, rgb } from './ink.ts';
import { cutOut, drawRuled, drawSheet, finishSheet, folds, inkOn, STOCKS, turned, unevenPrint } from './sheet.ts';
import { drawStamp, stampShape } from './stamp.ts';
import { bind, lines, measure, missing, needFont, parse, partW, plain, tabbed, type Line, type Part, type Style } from './text.ts';
import type { Block, Doc, FaceId, Field, Flow, Issue, Paper, PaperOptions, Para, RegionRect, Run, Say, Setting, Side, Stamp, Table, Wear } from './types.ts';

// ───────────────────────────────────────────────────────────── what a block turns into

/** One line of words, ready to be written. x, y: start of the base line inside its block. */
interface Item { line: Line; x: number; y: number; size: number; set: Setting; dots?: [number, number][] }
interface Mark { x0: number; y0: number; x1: number; y1: number; width: number; dotted?: boolean; ink?: string | undefined }
interface Laid { x: number; y: number; items: Item[]; marks: Mark[]; regions: RegionRect[]; over: RegionRect[]; /** Lower end, from the block's own y. */ bottom: number; rot?: number }
interface Ctx { doc: Doc; say: Say; s: number; gx: number; W: number; issues: Issue[]; side: string; quiet?: boolean }

const last = (key?: string) => key?.split('.').pop();
const words = (cx: Ctx, q: { key?: string; raw?: string; value?: string }) => { const key = q.key ?? q.value; if (q.raw != null) return q.raw; if (!key) return ''; const t = cx.say(key); if (t == null) throw new Error(`no string for "${key}" in ${cx.doc.id}`); return t; };
export const isRun = (b: Block): b is Run => 'size' in b && !('flow' in b) && !('table' in b) && !('stamp' in b) && !('field' in b || 'value' in b) && ('key' in b || 'raw' in b);
const isField = (b: Block): b is Field => 'field' in b || 'value' in b;

function scaled<T extends Setting>(q: T, cx: Ctx): T {
  const { s, gx } = cx, o = { ...q }; if (o.size != null) o.size *= s; if (o.lead != null) o.lead *= s; if (o.track != null) o.track *= s; if (o.press != null) o.press *= Math.sqrt(s); if (o.indent != null) o.indent *= gx; if (o.hang != null) o.hang *= gx; if (o.tabs) o.tabs = o.tabs.map(t => ({ ...t, x: t.x * gx })); return o;
}
const bigger = (q: Setting) => (q.hand ? 1.35 : 1.28);

/** The words of one setting as parts with their styles. */
function partsOf(cx: Ctx, text: string, q: Setting, squeeze: number, id: string): Part[] {
  const size = q.size!, h = q.hand ? handOf(q.hand) : null, base: FaceId = q.face ?? 'form', st = new Map<string, Style>();
  const style = (k: string): Style => {
    let v = st.get(k); if (v) return v;
    if (h) v = handStyle(h, size, squeeze);
    else { const V = VARIANTS[base] ?? {}, f: FaceId = (k.includes('c') && V.c) || (k.includes('b') && V.b) || (k.includes('i') && V.i) || base, font = FACES[f]; v = { font, px: size, track: (q.track ?? 0) + (f === 'formCaps' && base !== 'formCaps' ? size * .035 : 0), wide: 1, space: 0 }; needFont(font); v.space = measure(font, size, ' '); }
    if (h) { needFont(v.font); v = { ...v, track: v.track + (q.track ?? 0) }; } st.set(k, v); return v;
  };
  const caps = q.caps || h?.caps;
  return parse(h ? text : bind(text)).map(p => { const v = style(h ? '' : `${p.i ? 'i' : ''}${p.b ? 'b' : ''}${p.c ? 'c' : ''}`), t = caps ? p.text.toUpperCase() : p.text, miss = missing(v.font, t.replace(/[\n\t\u00ad\u00a0]/g, '')); if (miss) issue(cx, id, 'sign missing', miss.length, miss); return { text: t, st: v, ...(p.id ? { id: p.id } : {}), ...(p.struck || q.struck ? { struck: true } : {}), ...((h && p.i) || q.underline ? { under: true } : {}) }; });
}
const issue = (cx: Ctx, id: string, kind: Issue['kind'], by: number, text: string) => { if (!cx.quiet) cx.issues.push({ side: cx.side, id, kind, by: Math.round(by), text: text.slice(0, 80) }); };

/** Split parts at a sign. */
function split(parts: Part[], sign: string): Part[][] { const out: Part[][] = [[]]; for (const p of parts) p.text.split(sign).forEach((t, i) => { if (i) out.push([]); if (t) out[out.length - 1]!.push({ ...p, text: t }); }); return out; }

/** Set a text into lines of a given width. */
function setText(cx: Ctx, text: string, q: Setting, id: string, width: (n: number) => number, squeeze = 1, first = 0): { line: Line; dots?: [number, number][]; end: boolean }[] {
  const parts = partsOf(cx, text, q, squeeze, id), out: { line: Line; dots?: [number, number][]; end: boolean }[] = [];
  for (const para of split(parts, '\n')) {
    const n0 = out.length + first;
    if (!para.length) { out.push({ line: { words: [], x: 0, w: 0, n: n0, over: 0 }, end: true }); continue; }
    const cells = split(para, '\t');
    if (cells.length === 2 && q.hang && !q.tabs) { // a number, then a paragraph that hangs beside it
      const a = lines(cells[0]!, { width: () => 1e6 })[0], L = lines(cells[1]!, { width: n => width(n + n0) - q.hang!, indent: () => q.hang!, align: q.align, fit: !q.hand, hyphen: q.hyphen ?? (!q.hand && q.align === 'justify') });
      if (a && L[0]) { L[0].words.unshift(...a.words); L[0].w += L[0].x; L[0].x = 0; } L.forEach((line, i) => out.push({ line, end: i === L.length - 1 })); continue;
    }
    if (cells.length > 1) { const { line, dots } = tabbed(cells, q.tabs ?? [], width(n0), n0); out.push({ line, dots, end: true }); continue; }
    const ind = (n: number) => (n ? q.hang ?? 0 : q.indent ?? 0), L = lines(para, { width: n => width(n + n0) - ind(n), indent: ind, align: q.align, fit: !q.hand, hyphen: q.hyphen ?? (!q.hand && q.align === 'justify') });
    L.forEach((line, i) => out.push({ line, end: i === L.length - 1 }));
  }
  return out;
}

/** Regions of one line of words. The first line has the id, the following id.2, id.3 … */
function lineRegions(out: Laid, line: Line, id: string, n: number, x: number, y: number, size: number, lead: number) {
  const f = 4, h = Math.min(lead, size * 1.75), top = y - Math.min(size * .98, h * .76); if (!line.words.length) return;
  out.regions.push({ id: n ? `${id}.${n + 1}` : id, x: x + line.x - f, y: top, w: line.w + 2 * f, h });
  const named = new Map<string, [number, number]>(); for (const w of line.words) if (w.id) { const r = named.get(w.id); named.set(w.id, [Math.min(r?.[0] ?? 1e9, w.x), Math.max(r?.[1] ?? -1e9, w.x + w.w)]); }
  for (const [k, [a, b]] of named) out.over.push({ id: k, x: x + a - 3, y: top, w: b - a + 6, h });
}

// ───────────────────────────────────────────────────────────── the kinds of blocks

const empty = (x: number, y: number): Laid => ({ x, y, items: [], marks: [], regions: [], over: [], bottom: 0 });

function run(cx: Ctx, b: Run): Laid {
  const q = scaled(b, cx), id = b.id ?? last(b.key) ?? 'text', out = empty(b.x * cx.gx, b.y), size = q.size, lead = q.lead ?? size * bigger(q), text = words(cx, b);
  if (b.rot) out.rot = b.rot;
  let w = b.w != null ? b.w * cx.gx : Infinity; if (w === Infinity && cx.gx < cx.s) w = q.align === 'right' ? out.x - 8 : q.align === 'center' ? 2 * Math.min(out.x, cx.W - out.x) - 16 : cx.W - out.x - Math.min(out.x, 24);
  const room = b.h != null ? b.h * cx.s : Infinity; let L: ReturnType<typeof setText> = [], sq = 1;
  for (sq of q.hand ? [1, .94, .88] : [1]) { L = setText(cx, text, { ...q, align: q.align === 'center' || q.align === 'right' ? q.align : q.align }, id, () => (w === Infinity ? 1e6 : w), sq); if ((L.length - 1) * lead + size * 1.2 <= room + 1 && !L.some(l => l.line.over)) break; }
  L.forEach(({ line, dots }, n) => {
    let x = 0; if (b.w == null && w === Infinity) { x = q.align === 'center' ? -line.w / 2 - line.x : q.align === 'right' ? -line.w - line.x : 0; } else if (b.w == null) x = q.align === 'center' ? -w / 2 : q.align === 'right' ? -w : 0;
    const y = n * lead; out.items.push({ line, x, y, size, set: q, ...(dots ? { dots } : {}) }); lineRegions(out, line, id, n, x, y, size, L.length > 1 ? lead : size * 1.5);
    if (line.over) issue(cx, id, 'too wide', line.over, text);
  });
  out.bottom = (L.length - 1) * lead + size * .3; const need = out.bottom + size * .9; if (need > room + 1 && !cx.doc.reflow) issue(cx, id, 'too long', need - room, text); return out;
}

function field(cx: Ctx, b: Field): Laid {
  const { s, gx } = cx, out = empty(b.x * gx, b.y), w = b.w * gx, hs = (b.headSize ?? 20) * s, face = b.headFace ?? 'form', lead = (b.lead ?? 38) * s, id = b.id ?? last(b.value) ?? last(b.field) ?? 'field'; let start = 0;
  if (b.field) { const t = words(cx, { key: b.field }), q: Setting = { face, size: hs }, L = setText(cx, t, q, `${id}.head`, () => 1e6); const l = L[0]!.line; out.items.push({ line: l, x: 0, y: 0, size: hs, set: q }); lineRegions(out, l, `${id}.head`, 0, 0, 0, hs, hs * 1.5); start = l.w + 9 * s; }
  if (b.start != null) start = Math.max(b.start * gx, start); const start2 = (b.start2 ?? 8) * gx; let n = b.lines ?? 1; const dots = b.dots ?? 'dots', text = b.value || b.raw != null ? words(cx, b) : '';
  const size = (b.size ?? 28) * s, q: Setting = { ...(b.hand ? { hand: b.hand } : { face: b.face ?? 'typewriter' }), size, ...(b.ink ? { ink: b.ink } : {}), ...(b.strength != null ? { strength: b.strength } : {}), ...(b.press != null ? { press: b.press } : {}), ...(b.struck ? { struck: true } : {}) };
  let L: ReturnType<typeof setText> = []; const at = (i: number) => (i ? start2 : start + 5 * s);
  if (text) for (const sq of b.hand ? [1, .94, .88, .82] : [1]) { L = setText(cx, text, q, id, i => w - at(i), sq); if (L.length <= n && !L.some(l => l.line.over)) break; }
  if (L.length > n) { if (cx.doc.reflow) n = L.length; else issue(cx, id, 'too long', (L.length - n) * lead, text); }
  for (let i = 0; i < n; i++) { const x0 = i ? 0 : start; if (dots !== 'none') out.marks.push({ x0, y0: i * lead + 2 * s, x1: w, y1: i * lead + 2 * s, width: (dots === 'line' ? .9 : 1.5) * s, dotted: dots === 'dots' }); out.regions.push({ id, x: x0, y: i * lead - Math.min(lead * .8, size * 1.1), w: w - x0, h: Math.min(lead, size * 1.45) }); }
  L.forEach(({ line }, i) => { out.items.push({ line, x: at(i), y: i * lead - 3 * s, size, set: q }); lineRegions(out, line, id, i, at(i), i * lead - 3 * s, size, lead); if (line.over) issue(cx, id, 'too wide', line.over, text); });
  out.bottom = (n - 1) * lead + size * .3; return out;
}

interface Atom { h: number; glue: boolean; gap: number; put?: (x: number, y: number, n: number) => void }
function flow(cx: Ctx, b: Flow): Laid {
  const { s, gx } = cx, out = empty(b.x * gx, b.y), cols = b.cols ?? 1, gap = (b.gap ?? 24) * gx, W = b.w * gx, cw = (W - gap * (cols - 1)) / cols, room = b.h != null ? b.h * s : Infinity, atoms: Atom[] = []; let count = 0;
  for (const p of b.flow) {
    if ('space' in p) { atoms.push({ h: p.space * s, glue: false, gap: 1 }); continue; }
    if ('line' in p) { const be = (p.before ?? 8) * s, af = (p.after ?? 10) * s, inset = p.line === 'short' ? cw * .36 : 0; atoms.push({ h: be, glue: false, gap: 1 }, { h: 3 * s, glue: false, gap: 0, put: (x, y) => { const m = (d: number, width: number, dotted = false) => out.marks.push({ x0: x + inset, x1: x + cw - inset, y0: y + d, y1: y + d, width, dotted }); if (p.line === 'double') { m(0, .8 * s); m(3 * s, .8 * s); } else m(1, (p.line === 'thick' ? 3 : 1) * s, p.line === 'dots'); } }, { h: af, glue: false, gap: 1 }); continue; }
    const base: Setting = { ...(b.face ? { face: b.face } : {}), ...(b.hand ? { hand: b.hand } : {}), ...(b.ink ? { ink: b.ink } : {}), ...(b.align ? { align: b.align } : {}), ...(b.track != null ? { track: b.track } : {}), ...(b.strength != null ? { strength: b.strength } : {}), ...(b.press != null ? { press: b.press } : {}), ...(b.tabs ? { tabs: b.tabs } : {}), ...(b.hyphen != null ? { hyphen: b.hyphen } : {}) };
    const sameSize = p.size == null || p.size === b.size, raw: Setting = { ...base, size: b.size ?? 20, ...(sameSize ? { ...(b.lead != null ? { lead: b.lead } : {}), ...(b.indent != null ? { indent: b.indent } : {}), ...(b.hang != null ? { hang: b.hang } : {}) } : {}), ...clean(p) }; if (p.face) delete (raw as { hand?: string }).hand;
    const q = scaled(raw, cx), size = q.size!, lead = q.lead ?? size * bigger(q), id = p.id ?? last(p.key) ?? `p${++count}`; let text = words(cx, p), first = 0;
    if (p.before) atoms.push({ h: p.before * s, glue: false, gap: 1 });
    let drop: { line: Line; w: number; px: number } | null = null;
    if (p.drop) { const m = /^[“‘"]?./u.exec(text)!, px = (lead * (p.drop - 1) + size * fontFile(FACES[q.face ?? 'form']).cap) / fontFile(FACES[q.face ?? 'form']).cap, l = setText(cx, m[0], { ...q, size: px, align: 'left', indent: 0 }, id, () => 1e6)[0]!.line; text = text.slice(m[0].length); drop = { line: l, w: l.w + size * .1, px }; first = 0; q.indent = 0; }
    const inset = (n: number) => (drop && n < p.drop! ? drop.w : 0), L = setText(cx, text, q, id, n => cw - inset(n), 1, first);
    L.forEach(({ line, dots, end }, n) => {
      if (line.over) issue(cx, id, 'too wide', line.over, text);
      atoms.push({ h: lead, gap: 0, glue: (!!p.keep && n === L.length - 1) || (L.length > 2 && (n === 0 || n === L.length - 2)) || (!!drop && n < p.drop! - 1) || (L.length === 2 && n === 0 && !end), put: (x, y) => { const by = y + lead * .5 + size * .32; out.items.push({ line, x: x + inset(n), y: by, size, set: q, ...(dots ? { dots } : {}) }); if (drop && !n) { out.items.push({ line: drop.line, x, y: by + lead * (p.drop! - 1), size: drop.px, set: { ...q, size: drop.px } }); out.regions.push({ id, x: x - 3, y: y, w: drop.w, h: lead * p.drop! }); } lineRegions(out, line, id, n, x + inset(n), by, size, lead); } });
    });
    if (p.after) atoms.push({ h: p.after * s, glue: false, gap: 1 });
  }
  const pour = (limit: number, put: boolean) => { // fill the columns; true if all of it went in
    let c = 0, y = 0, max = 0; for (let i = 0; i < atoms.length; ) { let j = i; while (j < atoms.length - 1 && atoms[j]!.glue) j++; const h = atoms.slice(i, j + 1).reduce((a, q) => a + q.h, 0); if (y + h > limit + 1 && y > 0 && c < cols - 1 && !(atoms[i]!.gap && i === j)) { c++; y = 0; } if (!y && atoms[i]!.gap) { i = j + 1; if (!c && put) { y += h; } continue; } for (; i <= j; i++) { const a = atoms[i]!; if (put) a.put?.(c * (cw + gap), y, c); y += a.h; if (!a.gap) max = Math.max(max, y); } }
    return { ok: c < cols && y <= limit + 1 && max <= limit + 1, max, y }; };
  let limit = room; const total = atoms.reduce((a, q) => a + q.h, 0);
  if (cols > 1 && (b.even || room === Infinity)) { let lo = total / cols; while (!pour(lo, false).ok && lo < total) lo += 4 * s; limit = Math.min(lo, room === Infinity ? lo : room); }
  const r = pour(limit, true); out.bottom = r.max; if (b.rules) for (let c = 1; c < cols; c++) { const x = c * (cw + gap) - gap / 2; out.marks.push({ x0: x, x1: x, y0: 0, y1: Math.min(room, Math.max(r.max, room === Infinity ? 0 : room)), width: .8 * s }); }
  if (r.max > room + 1 && !cx.doc.reflow) issue(cx, last((b.flow.filter(p => 'key' in p).pop() as { key?: string } | undefined)?.key) ?? 'flow', 'too long', r.max - room, ''); return out;
}
const clean = (p: Para): Setting => { const { id, key, raw, before, after, drop, keep, ...q } = p as Setting & Record<string, unknown>; void id; void key; void raw; void before; void after; void drop; void keep; return q as Setting; };

function table(cx: Ctx, b: Table): Laid {
  const { s, gx } = cx, out = empty(b.x * gx, b.y), xs = [0]; b.table.forEach(c => xs.push(xs[xs.length - 1]! + c.w * gx)); const W = xs[xs.length - 1]!, pad = 7 * gx, hh = b.table.some(c => c.head) ? (b.headH ?? 30) * s : 0, ink = b.ruleInk; let y = hh;
  if (hh) { const q: Setting = { face: b.headFace ?? 'formItalic', size: (b.headSize ?? 17) * s, align: 'center' }; b.table.forEach((c, i) => { if (!c.head) return; const t = words(cx, { key: c.head }), L = setText(cx, t, q, last(c.head)!, () => xs[i + 1]! - xs[i]! - 6), l0 = q.size! * 1.1; L.forEach(({ line }, n) => { if (line.over) issue(cx, last(c.head)!, 'too wide', line.over, t); const by = hh / 2 + q.size! * .32 + (n - (L.length - 1) / 2) * l0; out.items.push({ line, x: xs[i]! + 3, y: by, size: q.size!, set: q }); lineRegions(out, line, last(c.head)!, n, xs[i]! + 3, by, q.size!, l0 * 1.2); }); if (L.length * l0 > hh + 2) issue(cx, last(c.head)!, 'too long', L.length * l0 - hh, t); }); }
  b.rows.forEach((r, ri) => {
    let rh = (r.h ?? b.rowH) * s; const rid = r.id ?? `r${ri + 1}`;
    r.cells.forEach((c, i) => {
      const col = b.table[i]; if (c == null || !col) return; const o = typeof c === 'string' ? { key: c } : c, { w: _w, head: _h, id: _i, ...colSet } = col, { table: _t, rows: _r, x: _x, y: _y, rowH: _rh, headH: _hh, headFace: _hf, headSize: _hs, rules: _ru, ruleInk: _ri, ...tabSet } = b; void [_w, _h, _i, _t, _r, _x, _y, _rh, _hh, _hf, _hs, _ru, _ri];
      const raw: Setting = { size: 24, ...tabSet, ...colSet, ...o }, who = [o, colSet, tabSet].find(l => l.face || l.hand); if (who?.hand) delete raw.face; else delete raw.hand; const q = scaled(raw, cx), size = q.size!, id = (o as { id?: string }).id ?? `${rid}.${col.id ?? `c${i + 1}`}`, text = words(cx, o), w = xs[i + 1]! - xs[i]! - 2 * pad, lead = q.lead ?? Math.min(rh, size * bigger(q)); let L: ReturnType<typeof setText> = []; if (!text) return;
      for (const sq of q.hand ? [1, .92, .85] : [1]) { L = setText(cx, text, q, id, () => w, sq); if (L.length * lead <= rh + 2 && !L.some(l => l.line.over)) break; }
      if (L.length * lead > rh + 2) { if (cx.doc.reflow) rh = L.length * lead + 6 * s; else issue(cx, id, 'too long', L.length * lead - rh, text); }
      L.forEach(({ line }, n) => { if (line.over) issue(cx, id, 'too wide', line.over, text); const by = y + (L.length > 1 ? n * lead + lead * .78 : rh * .5 + size * .30); out.items.push({ line, x: xs[i]! + pad, y: by, size, set: q }); lineRegions(out, line, id, n, xs[i]! + pad, by, size, L.length > 1 ? lead : rh); });
    });
    y += rh; if ((b.rules ?? 'all') === 'all') out.marks.push({ x0: 0, x1: W, y0: y, y1: y, width: .8 * s, ink });
  });
  if (b.rules !== 'none') { for (const x of xs) out.marks.push({ x0: x, x1: x, y0: 0, y1: y, width: (x === 0 || x === W ? 1.4 : .8) * s, ink }); out.marks.push({ x0: 0, x1: W, y0: 0, y1: 0, width: 1.4 * s, ink }); if (hh) { out.marks.push({ x0: 0, x1: W, y0: hh, y1: hh, width: .8 * s, ink }, { x0: 0, x1: W, y0: hh - 3 * s, y1: hh - 3 * s, width: .8 * s, ink }); } }
  out.bottom = y; return out;
}

const lay = (cx: Ctx, b: Block): Laid | null => ('flow' in b ? flow(cx, b) : 'table' in b ? table(cx, b) : 'stamp' in b || 'rule' in b || 'box' in b || 'draw' in b ? null : isField(b) ? field(cx, b) : run(cx, b as Run));
const topOf = (b: Block) => ('rule' in b ? Math.min(b.rule[1], b.rule[3]) : 'box' in b ? b.box[1] : 'draw' in b ? b.at?.[1] ?? 0 : (b as Run).y);
const width = (face: FaceId, px: number, t: string) => { needFont(FACES[face]); return measure(FACES[face], px, t); };

// ───────────────────────────────────────────────────────────── putting it on paper

function setSide(doc: Doc, say: Say, opts: Required<PaperOptions>, name: string, blocks: Block[], wear: Wear[], back: boolean, issues: Issue[]) {
  const s = opts.text, gx = doc.reflow ? Math.min(s, Math.max(opts.maxW, doc.w) / doc.w) : s, W = doc.w * gx, cx: Ctx = { doc, say, s, gx, W, issues, side: name }, small: Ctx = { ...cx, s: 1, gx: 1, W: doc.w, quiet: true };
  // With reflow, whatever stands below a text that has grown moves down by as much.
  const grown: { bottom: number; push: number }[] = [], push = (y: number) => grown.reduce((a, g) => (g.bottom <= y + 2 ? Math.max(a, g.push) : a), 0), map = (y: number) => y * s + push(y);
  const laid = new Map<Block, Laid>();
  for (const b of [...blocks].sort((a, c) => topOf(a) - topOf(c))) {
    const l = lay(cx, b); if (!l) continue; laid.set(b, l); const base = push(topOf(b));
    if (doc.reflow) { const room = 'h' in b && b.h != null ? b.h - (isRun(b) ? b.size * .9 : 0) : null, was = room ?? (s === 1 ? l : lay(small, b)!).bottom, extra = l.bottom - was * s; grown.push({ bottom: topOf(b) + was, push: base + Math.max(0, extra) }); }
    l.y = l.y * s + base;
  }
  const height = map(doc.h), rects: RegionRect[] = [{ id: 'paper', x: 0, y: 0, w: W, h: height }], over: RegionRect[] = [], ids = new Map<string, Block>();
  const count = new Map<string, number>(), nth = (id: string) => { const n = (count.get(id) ?? 0) + 1; count.set(id, n); return n > 1 ? `${id}.${n}` : id; };
  for (const q of wear) {
    if ('stain' in q) { const [x, y, r] = q.stain; rects.push({ id: nth(q.id ?? 'stain'), x: (x - r) * s * gx / s, y: map(y) - r * s, w: 2 * r * s, h: 2 * r * s }); }
    if ('fold' in q) for (const f of folds(q, W, height, gx, s)) { const L = Math.hypot(f[2] - f[0], f[3] - f[1]); rects.push({ id: nth(q.id ?? 'fold'), x: (f[0] + f[2]) / 2 - L / 2, y: (f[1] + f[3]) / 2 - 8, w: L, h: 16, rot: Math.atan2(f[3] - f[1], f[2] - f[0]) * 180 / Math.PI }); }
  }
  const spot = (r: RegionRect, l: Laid): RegionRect => { const o = { ...r, x: r.x + l.x, y: r.y + l.y }; if (l.rot) { const a = l.rot * Math.PI / 180, mx = r.x + r.w / 2, my = r.y + r.h / 2; o.x = l.x + mx * Math.cos(a) - my * Math.sin(a) - r.w / 2; o.y = l.y + mx * Math.sin(a) + my * Math.cos(a) - r.h / 2; o.rot = l.rot; } return o; };
  const stamps: { b: Stamp; x: number; y: number; lines: string[]; size: number }[] = [], M = 3;
  const claim = (id: string, b: Block) => { const o = ids.get(id); if (o && o !== b) issue(cx, id, 'same id twice', 1, id); ids.set(id, b); };
  for (const b of blocks) {
    if ('box' in b) { if (b.id) { const [x, y, w, h] = b.box; claim(b.id, b); rects.push({ id: b.id, x: x * gx, y: map(y), w: w * gx, h: map(y + h) - map(y) }); } continue; }
    if ('draw' in b) { if (b.at) { const id = nth(b.id ?? 'drawing'), [x, y, w, h] = b.at; claim(id, b); rects.push({ id, x: x * gx, y: map(y), w: w * gx, h: h * gx }); } continue; }
    if ('stamp' in b) { const lines = words(cx, b).split('|').map(t => plain(t).trim()), size = (b.size ?? 34) * s, m = stampShape({ style: b.stamp, lines, size }, width), x = b.x * gx, y = map(b.y), id = nth(b.id ?? 'stamp'); claim(id, b); stamps.push({ b, x, y, lines, size }); over.push({ id, x: x - m.w / 2, y: y - m.h / 2, w: m.w, h: m.h, rot: b.rot ?? 0 }); continue; }
    const l = laid.get(b); if (!l) continue; const seen = new Set<string>();
    for (const r of l.regions) { if (!seen.has(r.id)) { claim(r.id, b); seen.add(r.id); } const q = spot(r, l); rects.push(q); }
    for (const it of l.items) { const x0 = l.x + it.x + it.line.x, x1 = x0 + it.line.w, y0 = l.y + it.y; if (!l.rot && it.line.words.length && (x0 < -M || x1 > W + M || y0 > height + M || y0 - it.size * .6 < -M)) issue(cx, l.regions.find(r => r.y <= it.y && r.y + r.h >= it.y)?.id ?? 'text', 'off the sheet', Math.max(-x0, x1 - W, y0 - height, it.size * .6 - y0), it.line.words.map(w => w.text).join(' ')); }
  }
  for (const b of blocks) for (const r of laid.get(b)?.over ?? []) { claim(r.id, b); over.push(spot(r, laid.get(b)!)); }
  if (!cx.quiet) { // two texts of the same kind in the same place
    const T = blocks.flatMap(b => { const l = laid.get(b); return !l || l.rot ? [] : l.items.filter(i => i.line.words.length && !((i.set.strength ?? 1) < .15)).map(i => ({ b, pen: !!i.set.hand, x0: l.x + i.x + i.line.x, x1: l.x + i.x + i.line.x + i.line.w, y0: l.y + i.y - i.size * (i.set.hand ? .55 : .68), y1: l.y + i.y, t: i.line.words.map(w => w.text).join(' ') })); });
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i]!, c = T[j]!; if (a.b === c.b || a.pen !== c.pen) continue; const ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 2 && oy > 2) issue(cx, 'text', 'on another text', Math.min(ox, oy), `${a.t} / ${c.t}`); }
  }
  rects.push(...over); for (const q of wear) if ('hole' in q) { const [x, y, r] = q.hole; rects.push({ id: nth(q.id ?? 'hole'), x: x * gx - r * s - 4, y: map(y) - r * s - 4, w: 2 * r * s + 8, h: 2 * r * s + 8 }); }
  return { name, W, height, cx, laid, blocks, wear, back, rects, stamps, map, push, gx, s, doc };
}
type Set_ = ReturnType<typeof setSide>;

function drawSide(k: Kit, q: Set_, seed: number) {
  const { doc, s, gx, W, blocks, laid } = q, u = s, wearU = q.wear.map((w): Wear => ('stain' in w ? { ...w, stain: [w.stain[0] * gx / s, q.map(w.stain[1]) / s, w.stain[2]] } : 'hole' in w ? { ...w, hole: [w.hole[0], q.map(w.hole[1]) / s, w.hole[2]] } : w)), sheet = cutOut(doc, W, q.height, wearU, u, seed % 97), base = inkOn(doc), r = rng(seed);
  drawSheet(k, doc, sheet, wearU, u, q.back, seed); const wet = q.wear.reduce((a, w) => ('wet' in w ? Math.max(a, w.wet) : a), 0);
  k.within(sheet.shape, () => {
    if (doc.ruled) drawRuled(k, doc.ruled, gx, u, q.map, W, q.height);
    // printed matter
    for (const b of blocks) {
      if ('rule' in b) { const [x0, y0, x1, y1] = b.rule, m: Mark = { x0: x0 * gx, y0: q.map(y0), x1: x1 * gx, y1: q.map(y1), width: (b.width ?? 1.2) * s, ink: b.ink ?? base, ...(b.dotted ? { dotted: true } : {}) }, up = Math.abs(m.x1 - m.x0) < Math.abs(m.y1 - m.y0), at = (d: number, width: number) => rule(k, { ...m, width, ...(up ? { x0: m.x0 + d, x1: m.x1 + d } : { y0: m.y0 + d, y1: m.y1 + d }) }, r); if (b.double) { at(-1.7 * s, m.width); at(1.7 * s, m.width); } else if (b.oxford) { at(0, 3 * s); at(4 * s, .9 * s); } else at(0, m.width); }
      else if ('box' in b) { const [x, y, w, h] = b.box, X = x * gx, Y = q.map(y), X1 = (x + w) * gx, Y1 = q.map(y + h), f = (d: number, width: number, fill?: string) => { const ink = b.ink ?? base, c = ink || fill ? k.col : k.key; c.save(); c.beginPath(); c.roundRect(X + d, Y + d, X1 - X - 2 * d, Y1 - Y - 2 * d, (b.round ?? 0) * s); if (fill) { c.fillStyle = fill; c.fill(); } else { c.strokeStyle = ink ?? KEY(.93); c.lineWidth = width; c.stroke(); } c.restore(); }; if (b.fill) f(0, 0, b.fill); const wd = (b.width ?? 1.2) * s; if (wd > 0) { f(0, wd); if (b.double) f(3.4 * s, wd); if (b.oxford) f(4.6 * s, .8 * s); } }
      else if ('draw' in b) { const y = b.at?.[1] ?? 0; k.push(); k.translate(0, q.map(y) - y * gx); k.scaleBy(gx); b.draw(k); k.pop(); }
    }
    for (const b of blocks) { const l = laid.get(b); if (!l) continue; k.at(l.x, l.y, l.rot ?? 0, () => { for (const m of l.marks) rule(k, { ...m, ink: m.ink ?? base }, r); for (const it of l.items) { if (it.dots) for (const [a, e] of it.dots) rule(k, { x0: it.x + a, x1: it.x + e, y0: it.y - .5, y1: it.y - .5, width: 1.5 * s, dotted: true, ink: it.set.ink ?? base }, r); if (!it.set.hand && it.set.face !== 'typewriter' && !it.set.press) print(k, it, base); } }); }
    unevenPrint(k);
    // what people did with it
    let along = r() * 300; for (const b of blocks) { const l = laid.get(b); if (!l) continue; k.at(l.x, l.y, l.rot ?? 0, () => { for (const it of l.items) { const z = it.set; if (z.hand) along += write(k, handOf(z.hand), it.line, it.x, it.y, it.size, { strength: z.strength, press: z.press, ink: z.ink, run: wet, along, seed: (seed & 63) + 1, rand: r }); else if (z.face === 'typewriter' || z.press) type(k, it, r, base); } }); }
    for (const t of q.stamps) drawStamp(k, { style: t.b.stamp, lines: t.lines, size: t.size, ...(t.b.ink ? { ink: t.b.ink } : {}), ...(t.b.wear != null ? { wear: t.b.wear } : {}) }, t.x, t.y, t.b.rot ?? 0, width, (r() * 1e6) | 0);
  });
  finishSheet(k, doc, sheet, wearU, u, gx, q.back, seed);
  // regions: the kit holds 255. If there are more lines than that, the later lines of a text share its first name.
  const all = q.rects, names = new Set(all.map(a => a.id)), short = names.size > 254 ? (id: string) => id.replace(/\.\d+$/, '') : (id: string) => id, many = new Set<string>();
  for (const a of all) { const id = short(a.id); if (many.size > 253 && !many.has(id)) continue; many.add(id); area(k, id, a); }
}
/** Black is kept in the first channel of the key plate. */
const KEY = (a: number) => `rgba(255,0,0,${a.toFixed(3)})`; // red: allowed, it is a channel and not a colour
/** Kit.region for upright rectangles, without the detour over a mask: a page has hundreds. */
function area(k: Kit, id: string, a: RegionRect) {
  if (a.rot) { k.region(id, corner4(a)); return; } const m = k.regions(); let n = m.names.indexOf(id); if (n < 0) n = m.names.push(id) - 1; const st = m.step, x0 = Math.max(0, Math.round(a.x / st)), x1 = Math.min(m.w, Math.round((a.x + a.w) / st)); if (x1 <= x0) return;
  for (let y = Math.max(0, Math.round(a.y / st)), e = Math.min(m.h, Math.round((a.y + a.h) / st)); y < e; y++) m.map.fill(n, y * m.w + x0, y * m.w + x1);
}
const corner4 = (a: RegionRect) => { const t = (a.rot ?? 0) * Math.PI / 180, c = Math.cos(t), n = Math.sin(t), mx = a.x + a.w / 2, my = a.y + a.h / 2; return poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [mx + x! * a.w / 2 * c - y! * a.h / 2 * n, my + x! * a.w / 2 * n + y! * a.h / 2 * c] as const)); };

function rule(k: Kit, m: Mark, r: () => number) {
  const c: C2D = m.ink ? k.col : k.key; c.save(); c.strokeStyle = c.fillStyle = m.ink ?? KEY(.93); const L = Math.hypot(m.x1 - m.x0, m.y1 - m.y0);
  if (m.dotted) { const st = m.width * 3.1, n = Math.floor(L / st), ex = (m.x1 - m.x0) / L, ey = (m.y1 - m.y0) / L; c.beginPath(); for (let i = 0; i <= n; i++) { const x = m.x0 + ex * i * st, y = m.y0 + ey * i * st, q = m.width * .58; c.moveTo(x + q, y); c.arc(x, y, q, 0, 7); } c.fill(); }
  else { c.lineWidth = m.width; c.lineCap = 'butt'; c.beginPath(); if (m.x0 === m.x1 || m.y0 === m.y1) { const j = (r() - .5) * .3; c.moveTo(m.x0, m.y0); c.lineTo(m.x1, m.y1 + (m.y0 === m.y1 ? j : 0)); } else { c.moveTo(m.x0, m.y0); c.lineTo(m.x1, m.y1); } c.stroke(); }
  c.restore();
}
/** Letterpress: crisp, black, all in one go. */
function print(k: Kit, it: Item, base?: string) {
  const ink = it.set.ink ?? base, c: C2D = ink ? k.col : k.key, a = it.set.strength ?? 1; c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = ink ?? KEY(.95 * a); if (ink) c.globalAlpha = .94 * a; let font = '';
  for (const w of it.line.words) {
    const f = cssFont(w.st.font, w.st.px); if (f !== font) c.font = font = f; const x = it.x + w.x;
    if (w.st.track) { if ('letterSpacing' in c) { c.letterSpacing = `${w.st.track}px`; c.fillText(w.text, x, it.y); c.letterSpacing = '0px'; } else { let done = ''; for (const ch of w.text) { (c as C2D).fillText(ch, x + partW(w.st, done), it.y); done += ch; } } } else c.fillText(w.text, x, it.y);
    if (w.struck) c.fillRect(x - 1, it.y - it.size * .27, w.w + 2, Math.max(1, it.size * .055)); if (w.under) c.fillRect(x, it.y + it.size * .12, w.w, Math.max(1, it.size * .05));
  }
  c.restore();
}
/** Typewriter: every letter struck on its own, a little high or low, a little hard or soft. Also for print that bites into the paper. */
function type(k: Kit, it: Item, r: () => number, base?: string) {
  const z = it.set, tw = z.face === 'typewriter', L = it.line, w0 = L.words[0], w1 = L.words[L.words.length - 1]; if (!w0 || !w1) return; const u = it.size / 26, a = r() * 9 | 0;
  // the same key is always a little out in the same way: that is how one knows a machine
  const off = (ch: string, n: number) => ((Math.imul(ch.charCodeAt(0) + n * 31, 2654435761) >>> 0) / 4294967296 - .5);
  impress(k, [it.x + w0.x - 4, it.y - it.size, it.x + w1.x + w1.w + 4, it.y + it.size * .4], c => {
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    for (const w of L.words) {
      c.font = cssFont(w.st.font, w.st.px); if (!tw && !w.st.track) { c.fillText(w.text, it.x + w.x, it.y); continue; }
      let done = ''; for (const ch of w.text) { const x = it.x + w.x + partW(w.st, done); done += ch; if (tw) { c.globalAlpha = .74 + .26 * r(); c.lineWidth = (.5 + .55 * r()) * u; const X = x + off(ch, 1) * .9 * u, Y = it.y + off(ch, 2) * 1.5 * u + (r() - .5) * .5; c.fillText(ch, X, Y); c.strokeText(ch, X, Y); } else c.fillText(ch, x, it.y); }
      c.globalAlpha = 1; if (w.struck) { let q = ''; for (const ch of w.text) { const x = it.x + w.x + partW(w.st, q); q += ch; if (tw) c.fillText('x', x, it.y); } if (!tw) c.fillRect(it.x + w.x, it.y - it.size * .27, w.w, 1.4 * u); } if (w.under) c.fillRect(it.x + w.x, it.y + 4 * u, w.w, 1.2 * u);
    }
  }, { tool: 'type', ink: rgb(z.ink ?? base ?? (tw ? '#23222c' : '#17161c')), strength: (z.strength ?? 1) * .96, press: z.press ?? .45, wander: .12, wave: 12, shake: tw ? .16 : .06, weight: tw ? .04 : 0, vary: tw ? .2 : .1, seed: a });
}

// ───────────────────────────────────────────────────────────── the call

const seedOf = (t: string) => [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % 100003;
/**
 * Set a document. Needs its fonts (`await loadFonts()`), in the page as in a worker. Cheap: a few ms; the drawing happens in `plate.draw`.
 * `issues` lists every text that does not fit, id that is used twice, sign that a font lacks. It must be empty.
 */
export function paper(doc: Doc, say: Say, o: PaperOptions = {}): Paper {
  const opts = { text: Math.max(.5, o.text ?? 1), maxW: o.maxW ?? 840 }, issues: Issue[] = [], wear = doc.wear ?? [], parts: [string, Block[], boolean][] = doc.pages ? [...(doc.body.length ? [['front', doc.body, false] as [string, Block[], boolean]] : []), ...doc.pages.map((p, i): [string, Block[], boolean] => [`page ${i + 1}`, p, false])] : [['front', doc.body, false]]; if (doc.back) parts.push(['back', doc.back, true]);
  const sets = parts.map(([name, blocks, back]) => setSide(doc, say, opts, name, blocks, back ? turned(wear, doc.w) : wear, back, issues)), H = Math.max(...sets.map(q => q.height));
  const sides = sets.map((q, i): Side => {
    q.height = Math.round(H); q.rects[0]!.h = q.height; const W = Math.round(q.W), seed = seedOf((doc.seed ?? doc.id) + (doc.pages ? i : '')), corners: RegionRect[] = [], u = q.s;
    for (const w of q.wear) { const box = (id: string, at: string, c: number) => corners.push({ id, x: at.includes('r') ? q.W - c : 0, y: at[0] === 'b' ? q.height - c : 0, w: c, h: c }), band = (id: string, sd: string, c: number) => corners.push(sd === 'top' ? { id, x: 0, y: 0, w: q.W, h: c } : sd === 'bottom' ? { id, x: 0, y: q.height - c, w: q.W, h: c } : { id, x: sd === 'left' ? 0 : q.W - c, y: 0, w: c, h: q.height }); if ('dogear' in w) box(w.id ?? 'corner', w.at ?? 'br', (w.dogear === true ? 46 : w.dogear) * u); if ('torn' in w) { if (w.torn === 'corner') box(w.id ?? 'tear', w.at ?? 'tr', (w.depth ?? 90) * u); else band(w.id ?? 'tear', w.torn, (w.depth ?? 16) * u + 6); } if ('burnt' in w) { if (w.burnt === 'corner') box(w.id ?? 'burn', w.at ?? 'tr', (w.depth ?? 110) * u); else band(w.id ?? 'burn', 'bottom', (w.depth ?? 26) * u + 16); } }
    if (corners.length) q.rects.splice(1, 0, ...corners); // below the words, so that these win where they are still there
    const regions = q.rects, hit = (r: RegionRect, x: number, y: number) => { let dx = x - r.x - r.w / 2, dy = y - r.y - r.h / 2; if (r.rot) { const a = -r.rot * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); [dx, dy] = [dx * c - dy * n, dx * n + dy * c]; } return Math.abs(dx) <= r.w / 2 && Math.abs(dy) <= r.h / 2; };
    return { name: q.name, w: W, h: q.height, regions, pick: (x, y) => { for (let n = regions.length - 1; n >= 0; n--) if (hit(regions[n]!, x, y)) return regions[n]!.id; return ''; }, plate: { w: W, h: q.height, draw: k => drawSide(k, q, seed) } };
  });
  const back = doc.back ? sides[sides.length - 1] : undefined; return { doc, text: opts.text, front: sides[0]!, ...(back ? { back } : {}), sides, issues };
}
/** All faults of a document, at normal and at double text size. For tests: must be empty. */
export const check = (doc: Doc, say: Say): (Issue & { text: string; at: number })[] => [1, 1.5, 2].flatMap(text => paper(doc, say, { text }).issues.map(i => ({ ...i, at: text })));
export { STOCKS, faceFont };
