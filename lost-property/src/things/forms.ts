/**
 * The printed forms of the office: claim slip, Registry strip, tie-on tag, Form 9, rubber stamps, and the tag that is the title page.
 * All of them come from the Corporation's own printer: one book face, one display face, plain rules, no ornament.
 * Words: strings/en/forms.json (`form.…`, `ui.label.…`). What somebody writes on a form has its own keys, named with each function.
 */
import { circle, curve, ell, P, poly, type Kit } from '../render/kit.ts';
import { HANDS, STAMP_INKS, type Block, type Doc, type Hand, type HandId, type Stamp } from '../paper/index.ts';

const F = (k: string) => `form.${k}`;
const NUMBER = STAMP_INKS.blue; // the numbering machine has its own pad

/** The same person with another tool in the hand: letters stay, ink and line change. Call it where the paper is described, so that page and worker both know it. */
export function withTool(id: string, of: keyof typeof HANDS, change: Partial<Hand>): HandId { (HANDS as Record<string, Hand>)[id] = { ...HANDS[of], ...change }; return id; }

// ───────────────────────────────────────────────────────────── the knot

/**
 * The knot of this office: two turns and a bar. One drawing for the rules card, the tags and whatever else is tied here, so that it is the same knot everywhere.
 * Middle at 0, 0; about 62 wide and 38 high at `size` 1. The cord comes in from the left and leaves on the right, both turns stand upright, the bar goes through them.
 * `figure`: as a printed cut, black on the paper. Otherwise as real string: its colour and that of its shadow.
 */
export function knot(k: Kit, x: number, y: number, size: number, look: 'figure' | [cord: string, dark: string], rot = 0) {
  const turns = [-8.5, 8.5].map(d => ell(d, 0, 7.2, 17, 7)), bar = curve([[-31, 3.5], [-12, 1], [12, -1], [31, -3.5]]), over = [-8.5, 8.5].map(d => P(`M${d + 1.5} -16.8 C${d + 9.6} -14 ${d + 8} 9 ${d - 1} 16.8`));
  const cord = look === 'figure' ? (s: ReturnType<typeof curve>) => { k.line(s, 7); k.white(s, 3.6); } : (s: ReturnType<typeof curve>) => string(k, s, look, 5.6);
  k.at(x, y, rot, () => { for (const t of turns) cord(t); cord(bar); for (const o of over) cord(o); }, size);
}
/** A length of string lying on something. */
export function string(k: Kit, s: ReturnType<typeof curve>, [cord, dark]: [string, string], w = 5.6) { k.ink(s, dark, w + 2.2); k.form(s, { ink: cord, cut: 'cloth', gloss: 0, stroke: w, base: 5.4, top: 8.6, bevel: w / 2, prof: 'round', flow: 'along' }); }

// ───────────────────────────────────────────────────────────── stamps

export type StampId = 'released' | 'refused' | 'filed' | 'query' | 'heldOver';
/** The clerk has two stamps, the Registry three. The clerk's have a double frame; the Registry's a single one, and are green like its ink. */
const STAMPS: Record<StampId, Omit<Stamp, 'x' | 'y' | 'key'>> = {
  released: { stamp: 'bar', size: 32, ink: STAMP_INKS.violet, wear: .3 },
  refused: { stamp: 'bar', size: 32, ink: STAMP_INKS.black, wear: .4 },
  filed: { stamp: 'box', size: 27, ink: STAMP_INKS.green, wear: .25 },
  query: { stamp: 'box', size: 27, ink: STAMP_INKS.green, wear: .35 },
  heldOver: { stamp: 'box', size: 27, ink: STAMP_INKS.green, wear: .45 },
};
/** A rubber stamp as a block for any paper. x, y is its middle. Region: `stamp`. */
export const stamp = (id: StampId, x: number, y: number, o: Partial<Stamp> = {}): Stamp => ({ ...STAMPS[id], key: F(`stamp.${id}`), id: 'stamp', x, y, rot: -4, ...o });

// ───────────────────────────────────────────────────────────── claim slip

type Heading = 'name' | 'article' | 'where' | 'when' | 'marks';
/** Where things go on a slip, for the desk: frames for the two pictures, middle of the stamp, upper left corner of the Registry's strip. */
export const SLIP = { w: 430, h: 560, frame1: [16, 332, 190, 128], frame2: [224, 332, 190, 128], stamp: [208, 485], strip: [10, 511] } as const;
export interface SlipOptions {
  /** Whose hand. Default: the last part of the slip's id, `c01.sidney` → `sidney`. */
  hand?: HandId;
  /** Lines that somebody else wrote, by heading. */
  hands?: Partial<Record<Heading, HandId>>;
  /** Where the values are. Default `<slipId>.slip`. */
  keys?: string;
  /** Printed number. Default: in the order in which the forms were torn off the pad. */
  serial?: number;
  /** Things put on later: stamp, pasted pictures. */
  more?: Block[];
}
/** The pad, in the order in which people come. Later cases go on here. */
const PAD = ['room.sample', 'c01.sidney', 'c01.silas', 'c02.tom', 'c02.pruett', 'c03.violet', 'c03.nora'], FIRST = 7311;
/** Hands with long loops write smaller here, or their lines run into each other. */
const TALL: Record<string, number> = { violet: .8, oriel: .84, stott: .95, norman: .95 };
const hash = (t: string) => [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const serialOf = (id: string) => { const n = PAD.indexOf(id), c = Number(/\d+/.exec(id)?.[0] ?? 0); return FIRST + (n >= 0 ? n : PAD.length + c * 4 + hash(id) % 4); };

/**
 * The claim slip. 1 plate px = 1 stage px: it lies open on the desk and is read there.
 * Values: `<slipId>.slip.name`, `.article`, `.where`, `.when`, `.marks`. Regions: the same five, their headings `name.head` …, `frame1`, `frame2`, `serial`.
 */
export function claimSlip(slipId: string, o: SlipOptions = {}): Doc {
  const who = o.hand ?? slipId.split('.').pop()!, lead = 30, v = (h: Heading, row: number, lines = 1): Block => ({ field: F(`slip.${h}`), value: `${o.keys ?? `${slipId}.slip`}.${h}`, id: h, hand: o.hands?.[h] ?? who, x: 16, y: 91 + row * lead, w: 398, headSize: 19, size: Math.round(26 * (TALL[o.hands?.[h] ?? who] ?? 1)), lines, lead, start2: 4 });
  return {
    id: `slip:${slipId}`, w: SLIP.w, h: SLIP.h, stock: 'form', seed: slipId,
    body: [
      { key: F('officeLine'), x: 215, y: 24, face: 'formCaps', size: 15.5, align: 'center', track: .3, id: 'office' },
      { key: F('slip.no'), x: 16, y: 52, face: 'formItalic', size: 17, id: 'form' }, { key: F('slip.title'), x: 215, y: 53, face: 'sign', size: 28, align: 'center', track: 5, id: 'title' },
      { raw: String(o.serial ?? serialOf(slipId)).padStart(5, '0'), x: 414, y: 52, face: 'ticketBold', size: 19, align: 'right', track: 1.2, id: 'serial', ink: NUMBER },
      { rule: [16, 61, 414, 61], oxford: true },
      v('name', 0), v('article', 1, 2), v('where', 3), v('when', 4), v('marks', 5, 3),
      { rule: [16, 311, 414, 311], double: true },
      { key: F('slip.ground1'), x: 16, y: 327, face: 'form', size: 16, id: 'ground1' }, { key: F('slip.office'), x: 215, y: 327, face: 'formItalic', size: 16, align: 'center', id: 'use' }, { key: F('slip.ground2'), x: 414, y: 327, face: 'form', size: 16, align: 'right', id: 'ground2' },
      { box: [...SLIP.frame1], width: 1.3, id: 'frame1' }, { box: [...SLIP.frame2], width: 1.3, id: 'frame2' },
      { key: F('slip.foot'), x: 215, y: 548, face: 'formItalic', size: 16, align: 'center', id: 'foot' },
      ...(o.more ?? []),
    ],
  };
}

// ───────────────────────────────────────────────────────────── the Registry's strip

/** As many letters of the Registry's machine go on one line. Longer answers take the strip of two lines. */
export const STRIP_LETTERS = 31;
export const stripLines = (text: string): 1 | 2 => (text.length > STRIP_LETTERS ? 2 : 1);
/** Typed answer of the Registry, torn off the roll. `key`: its text, in capitals as they type them. Region: `text`. */
export function registryStrip(key: string, lines: 1 | 2 = 1): Doc {
  return { id: `strip:${key}`, w: 410, h: lines === 1 ? 46 : 72, stock: 'telegram', tint: '#e6e0c8', wear: [{ torn: 'right', depth: 5, id: 'edge' }],
    body: [{ key, x: 14, y: lines === 1 ? 30 : 30, w: 384, face: 'typewriter', size: 20, lead: 26, id: 'text', press: .6 }] };
}

// ───────────────────────────────────────────────────────────── tie-on tag

type TagLine = 'article' | 'line' | 'day' | 'remark';
/** The office string, white: its colour and that of its shadow. */
export const WHITE_STRING: [string, string] = ['#ece8da', '#6d6652'];
export interface TagOptions { hand?: HandId; /** Lines on which nothing was written. */ blank?: TagLine[]; /** Default: the white ball. */ string?: [cord: string, dark: string]; wear?: Doc['wear'] }
/** Buff tag with the knot. Values: `<thingId>.tag.article`, `.line`, `.day`, `.remark`. Regions: the same, `string`, `eyelet`. */
export function tag(thingId: string, o: TagOptions = {}): Doc {
  const who = o.hand ?? 'post', look = o.string ?? WHITE_STRING, v = (h: TagLine, x: number, y: number, w: number, lines = 1): Block => ({ field: F(`tag.${h}`), ...(o.blank?.includes(h) ? {} : { value: `${thingId}.tag.${h}` }), id: h, hand: who, x, y, w, headSize: 23, size: 31, lines, lead: 42, start2: 4 });
  return {
    id: `tag:${thingId}`, w: 600, h: 290, stock: 'label', seed: thingId, wear: o.wear ?? [],
    body: [
      { draw: k => eyelet(k, 66, 145, 11), at: [40, 119, 52, 52], id: 'eyelet' },
      { draw: k => { string(k, curve([[-8, 118], [16, 130], [44, 141], [66, 146]]), look); string(k, curve([[-8, 178], [16, 163], [44, 152], [66, 147]]), look); knot(k, 24, 147, .8, look, 82); }, at: [0, 112, 58, 72], id: 'string', alt: F('tag.knot') },
      { key: F('officeLine'), x: 342, y: 36, face: 'formCaps', size: 19, align: 'center', track: .2, id: 'office' }, { rule: [108, 50, 576, 50], width: 1.6 },
      v('article', 108, 92, 468, 2), v('line', 108, 178, 218), v('day', 344, 178, 232), v('remark', 108, 222, 468),
      { key: F('tag.foot'), x: 342, y: 266, face: 'formItalic', size: 20, align: 'center', id: 'foot' },
    ],
  };
}
/** Hole with its ring of pasted board. Drawn here and not as wear, so that string can lie over it. */
function eyelet(k: Kit, x: number, y: number, r: number) {
  k.form(circle(x, y, r * 2.15), { ink: '#a87b40', cut: 'paper', gloss: 0, base: 5.3, top: 7, bevel: 2.4, prof: 'round', ang: 0 }); k.ink(circle(x, y, r * 2.15), '#7f5a2a', 1); k.ink(circle(x, y, r * 2.05), '#a87b40'); k.bump(circle(x, y, r * 1.25), .8, r * .5);
  k.form(circle(x, y, r), { base: 0, top: 0, bevel: 0, prof: 'flat', cut: 'paper' }); k.ink(circle(x, y, r), '#1a1712'); k.solid(circle(x, y, r));
}

// ───────────────────────────────────────────────────────────── Form 9

type NineLine = 'article' | 'owner' | 'sign';
export interface Form9Options { hand?: HandId; serial?: number; blank?: NineLine[]; more?: Block[] }
/** Where the picture, the stamp and the strip go on Form 9. */
export const FORM9 = { w: 430, h: 560, frame: [120, 256, 190, 128], stamp: [215, 485], strip: [10, 511] } as const;
/** Surrender of an article. One frame: because. Values: `<id>.form9.article`, `.owner`, `.sign`. Without an id: the empty pad. Regions: `article`, `owner`, `sign`, `because`, `frame1`, `foot`. */
export function form9(id?: string, o: Form9Options = {}): Doc {
  const v = (h: NineLine, y: number, lines = 1): Block => ({ field: F(`nine.${h}`), ...(id && !o.blank?.includes(h) ? { value: `${id}.form9.${h}` } : {}), id: h, hand: o.hand ?? id?.split('.').pop() ?? 'clerk', x: 16, y, w: 398, headSize: 19, size: 27, lines, lead: 31, start2: 4 });
  return {
    id: `form9:${id ?? 'pad'}`, w: FORM9.w, h: FORM9.h, stock: 'form', tint: '#dbe0d0', seed: id ?? 'nine',
    body: [
      { key: F('officeLine'), x: 215, y: 24, face: 'formCaps', size: 15.5, align: 'center', track: .3, id: 'office' },
      { key: F('nine.no'), x: 16, y: 53, face: 'sign', size: 28, track: 1, id: 'form' }, { key: F('nine.title'), x: 414, y: 52, face: 'formBold', size: 23, align: 'right', id: 'title' },
      { rule: [16, 61, 414, 61], oxford: true }, { key: F('nine.head'), x: 215, y: 86, face: 'formItalic', size: 20, align: 'center', id: 'head' },
      v('article', 119, 2), v('owner', 183), { key: F('nine.text'), x: 16, y: 212, w: 398, face: 'form', size: 19, lead: 24, id: 'text' },
      { key: F('nine.because'), x: 16, y: 274, face: 'formItalic', size: 21, id: 'because' }, { box: [...FORM9.frame], width: 1.3, id: 'frame1' },
      v('sign', 424), ...(o.serial == null ? [] : [{ raw: String(o.serial).padStart(4, '0'), x: 414, y: 274, face: 'ticketBold' as const, size: 19, align: 'right' as const, track: 1.2, id: 'serial', ink: NUMBER }]),
      { rule: [16, 442, 414, 442], double: true }, { key: F('nine.foot'), x: 215, y: 525, face: 'formItalic', size: 18, lead: 22, align: 'center', id: 'foot' }, ...(o.more ?? []),
    ],
  };
}

// ───────────────────────────────────────────────────────────── the title page is a tag

/** Lines of the front, from the top. The menu writes on them. */
export const LABEL_LINES = 6;
/** The table on the back: rows, and what can be chosen in each. A number is that many circles; a row without choices is a line to be written on. */
export const LABEL_ROWS: Record<string, readonly string[] | number> = { text: ['100', '125', '150', '200'], speech: ['slow', 'spoken', 'once'], sound: 10, room: 10, music: 10, captions: ['yes', 'no'], still: ['yes', 'no'], plain: ['yes', 'no'], full: ['yes', 'no'], keys: ['list'], language: [] };
/**
 * The large tag of the title page, both sides. Front regions: `title`, `line1` … `line6`, `foot`. Pass keys to have the lines written on.
 * Back regions: a row's heading `speech`, its values `speech.slow` …, its circles `sound.1` … `sound.10`; `language.line` is empty.
 */
export function titleLabel(lines: { key: string; hand?: HandId }[] = []): Doc {
  const W = 620, U = (k: string) => `ui.label.${k}`, X = 254, cut = (k: Kit) => { for (const s of [poly([[-2, -2], [94, -2], [-2, 94]]), poly([[W + 2, -2], [W - 94, -2], [W + 2, 94]])]) k.hole(s); eyelet(k, W / 2, 62, 17); };
  const back: Block[] = [{ draw: cut, at: [W / 2 - 38, 24, 76, 76], id: 'eyelet' }, { key: U('table'), x: W / 2, y: 150, face: 'sign', size: 42, align: 'center', track: 3 }, { key: U('tableNote'), x: W / 2, y: 184, face: 'formItalic', size: 23, align: 'center' }, { rule: [48, 200, W - 48, 200], oxford: true }];
  Object.entries(LABEL_ROWS).forEach(([row, has], i) => {
    const y = 244 + i * 58; back.push({ key: U(`${row}.head`), x: 56, y, face: 'form', size: 25, id: row }, { rule: [48, y + 21, W - 48, y + 21], width: .9 });
    if (typeof has === 'number') { for (let n = 1; n <= has; n++) { const x = X + 13 + (n - 1) * 31.2; back.push({ draw: k => k.line(circle(x, y - 8, 10.5), 1.5, .93), at: [x - 15, y - 26, 30, 36], id: `${row}.${n}` }); } return; }
    if (!has.length) { back.push({ value: undefined, x: X, y, w: W - 56 - X, start: 0, id: `${row}.line` }); return; }
    let x = X; for (const v of has) { back.push({ key: U(`${row}.${v}`), x, y, face: 'form', size: 24, id: `${row}.${v}` }); x += v === 'slow' ? 78 : v === 'spoken' ? 140 : 82; }
  });
  back.push({ rule: [X - 18, 204, X - 18, 244 + 58 * 10 + 21], width: .9 }, { key: U('tableFoot'), x: W / 2, y: 914, face: 'formItalic', size: 21, align: 'center' });
  return {
    id: 'ui.label', w: W, h: 980, stock: 'card', tint: '#d8b67a', round: 3,
    body: [
      { draw: cut, at: [W / 2 - 38, 24, 76, 76], id: 'eyelet' }, { key: U('company'), x: W / 2, y: 152, face: 'formCaps', size: 27, align: 'center', track: 1.4 }, { key: U('office'), x: W / 2, y: 188, face: 'formCaps', size: 27, align: 'center', track: 1.4 }, { rule: [48, 208, W - 48, 208], oxford: true },
      { key: U('title'), x: W / 2, y: 328, face: 'sign', size: 126, lead: 128, align: 'center', track: 3, id: 'title' }, { rule: [48, 486, W - 48, 486], double: true },
      ...Array.from({ length: LABEL_LINES }, (_, i): Block => ({ value: lines[i]?.key, hand: lines[i]?.hand ?? 'clerk', x: 64, y: 548 + i * 62, w: W - 128, size: 40, id: `line${i + 1}`, start: 0 })),
      { key: U('foot'), x: W / 2, y: 930, face: 'formItalic', size: 23, align: 'center' },
    ],
    back,
  };
}
