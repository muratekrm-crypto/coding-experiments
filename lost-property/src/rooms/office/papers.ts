/**
 * Everything printed or written that hangs, stands or lies in the office from the first morning, and the first post.
 * Words: strings/en/room.json (`room.…`) and papers1.json (`letter.…`). Names of papers and regions: docs/things/day-1.md, last section.
 * Several printers: the Corporation's (rules, fares, certificate), an optician's cheap calendar, an enameller, an engraver, and Miss Askew's own pen.
 */
import { circle, curve, ell, P, poly, rect, rng, type Kit } from '../../render/kit.ts';
import { cssFont, HANDS, STAMP_INKS, type Block, type Doc } from '../../paper/index.ts';
import { handStyle } from '../../paper/hands.ts';
import { impress, rgb } from '../../paper/ink.ts';
import { claimSlip, knot, SLIP, stamp, withTool } from '../../things/forms.ts';

const PETROL = STAMP_INKS.petrol, R = (k: string) => `room.${k}`;

// ───────────────────────────────────────────────────────────── on the wall

/** The rules. The figure at the end is the knot every tag hangs from. */
const rules: Doc = {
  id: 'room.rules', w: 760, h: 1120, stock: 'card', round: 0, wear: [{ hole: [30, 30, 6], id: 'pin1' }, { hole: [730, 30, 6], id: 'pin2' }],
  body: [
    { box: [44, 46, 672, 1032], width: 3, oxford: true },
    { key: R('rules.company'), x: 380, y: 104, face: 'formCaps', size: 30, align: 'center', track: 2 }, { key: R('rules.office'), x: 380, y: 142, face: 'formCaps', size: 25, align: 'center', track: 1.4 }, { key: R('rules.head'), x: 380, y: 230, face: 'sign', size: 84, align: 'center', track: 12 }, { rule: [310, 252, 450, 252], double: true },
    { flow: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map(r => ({ key: R(`rules.${r}`), after: 13 })), x: 78, y: 272, w: 604, h: 660, face: 'form', size: 28, lead: 36, hang: 40 },
    { key: R('rules.r7'), x: 78, y: 953, w: 604, face: 'form', size: 28, lead: 36, hang: 40 },
    { draw: k => knot(k, 380, 1010, 2.1, 'figure'), at: [300, 962, 160, 96], id: 'knot', alt: R('rules.knot') },
    { key: R('rules.by'), x: 380, y: 1106, face: 'formItalic', size: 19, align: 'center' },
  ],
};

const fares: Doc = {
  id: 'room.fares', w: 680, h: 900, stock: 'poster', wear: [{ hole: [340, 22, 5], id: 'nail' }],
  body: [
    { box: [28, 44, 624, 828], width: 7, ink: PETROL }, { box: [40, 56, 600, 804], width: 1.4, ink: PETROL },
    { key: R('fares.company'), x: 340, y: 106, face: 'enamel', size: 30, align: 'center', track: 2, ink: PETROL }, { key: R('fares.head'), x: 340, y: 262, face: 'sign', size: 170, align: 'center', track: 10 }, { key: R('fares.from'), x: 340, y: 318, face: 'formItalic', size: 37, align: 'center' },
    { rule: [60, 344, 620, 344], oxford: true }, { key: R('fares.was'), x: 382, y: 380, face: 'formItalic', size: 25, align: 'center', id: 'was' }, { key: R('fares.now'), x: 620, y: 380, face: 'formItalic', size: 25, align: 'right', id: 'now' },
    ...(['single', 'return'] as const).flatMap((f, i): Block[] => { const y = 474 + i * 122; return [{ box: [54, y - 82, 572, 108], width: 0, id: f }, { key: R(`fares.${f}.word`), x: 60, y, face: 'sign', size: 74, track: 2, id: `${f}.word`, ink: PETROL }, { key: R(`fares.${f}.was`), x: 382, y, face: 'formBold', size: 44, align: 'center', id: `${f}.was` }, { key: R(`fares.${f}.now`), x: 620, y: y + 6, face: 'newsFat', size: 104, track: 3, align: 'right', id: `${f}.now` }, { rule: [60, y + 30, 620, y + 30], width: 1.4 }]; }),
    { flow: ['half', 'dogs', 'punch'].map(f => ({ key: R(`fares.${f}`), after: 8 })), x: 50, y: 652, w: 580, h: 160, face: 'form', size: 27, lead: 33, align: 'center' },
    { key: R('fares.by'), x: 340, y: 836, face: 'formCaps', size: 23, align: 'center', track: 1 },
  ],
};

/**
 * The name on the certificate. It is not Vaughan's own: somebody has learned it. The letters are those of the hand `vaughan`, drawn from the same font at the same slope, but
 *   – every loop is closed by an extra stroke: the g's tail runs back up through its stem, and both a's and the g's bowl are tied at the top with a small ring;
 *   – it is slower: ink of a fountain pen, hardly any wander, all letters on one line.
 * Whoever holds it beside a slip in his hand finds the same name and other loops. The strokes hang on the measured places of the letters, in units of the font size.
 */
function learned(k: Kit, x: number, y: number, size: number) {
  const st = handStyle(HANDS.vaughan, size), name = ['E', '.', ' ', 'V', 'a', 'u', 'g', 'h', 'a', 'n'], u = st.px;
  impress(k, [x - 10, y - u * 1.1, x + u * 5.6, y + u * .6], c => {
    c.font = cssFont(st.font, u); c.lineJoin = c.lineCap = 'round'; c.lineWidth = u * .012; c.fillText(name.join(''), x, y); c.strokeText(name.join(''), x, y);
    c.lineWidth = u * .048; const left = (n: number) => x + c.measureText(name.slice(0, n).join('')).width;
    for (const n of [4, 6, 8]) { const X = left(n) + c.measureText(name[n]!).width * .80; c.beginPath(); c.ellipse(X, y - u * .405, u * .062, u * .046, -.5, 0, Math.PI * 2); c.stroke(); }
    const g = left(6), w = c.measureText('g').width; c.beginPath(); c.moveTo(g + w * .24, y + u * .36); c.bezierCurveTo(g - w * .02, y + u * .33, g + w * .10, y + u * .12, g + w * .80, y + u * .02); c.quadraticCurveTo(g + w * .98, y - u * .02, g + w * 1.1, y - u * .07); c.stroke();
  }, { tool: 'fountain', ink: rgb('#1b1a20'), strength: 1, press: .12, wander: .1, wave: 20, shake: .03, weight: 0, vary: .06, seed: 41 });
}
/** Border of the certificate: a rope of small engraved waves, as on shares. */
function border(k: Kit, x: number, y: number, w: number, h: number, ink: string) {
  const side = (ax: number, ay: number, bx: number, by: number) => { const L = Math.hypot(bx - ax, by - ay), ex = (bx - ax) / L, ey = (by - ay) / L, n = Math.round(L / 22); for (let q = 0; q < 6; q++) { const pts: [number, number][] = []; for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6) * L, d = Math.sin(i / 6 * Math.PI + q * Math.PI / 3) * 9; pts.push([ax + ex * t - ey * d, ay + ey * t + ex * d]); } k.ink(poly(pts, false), ink, .9); } };
  side(x + 12, y, x + w - 12, y); side(x + 12, y + h, x + w - 12, y + h); side(x, y + 12, x, y + h - 12); side(x + w, y + 12, x + w, y + h - 12);
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]] as const) { for (let i = 0; i < 12; i++) k.ink(ell(cx, cy, 17, 6.5, i * 15), ink, .8); k.ink(circle(cx, cy, 3), ink); }
}
const certificate: Doc = {
  id: 'room.certificate', w: 900, h: 660, stock: 'card', tint: '#e9e5d6', round: 0,
  body: [
    { draw: k => border(k, 42, 42, 816, 576, PETROL) }, { box: [60, 60, 780, 540], width: 1.4, ink: PETROL },
    { key: R('certificate.number'), x: 84, y: 98, face: 'ticketBold', size: 24, ink: STAMP_INKS.blue, track: 1 }, { key: R('certificate.body'), x: 450, y: 136, face: 'formCaps', size: 27, align: 'center', track: 1.2 }, { key: R('certificate.head'), x: 450, y: 212, face: 'masthead', size: 78, align: 'center' },
    { key: R('certificate.this'), x: 450, y: 260, face: 'formItalic', size: 28, align: 'center' }, { key: R('certificate.bridge'), x: 450, y: 310, face: 'formBold', size: 46, align: 'center', track: 1 },
    { key: R('certificate.text'), x: 120, y: 352, w: 660, face: 'form', size: 27, lead: 35, align: 'center' }, { key: R('certificate.sound'), x: 450, y: 458, face: 'sign', size: 62, align: 'center', track: 9 },
    { key: R('certificate.dateHead'), x: 96, y: 520, face: 'formItalic', size: 24 }, { key: R('certificate.date'), x: 96, y: 554, face: 'typewriter', size: 25 },
    { rule: [516, 564, 804, 564], width: 1.2 }, { draw: k => learned(k, 526, 530, 60), at: [512, 484, 292, 76], id: 'signature', alt: R('certificate.signature') }, { key: R('certificate.inspector'), x: 660, y: 587, face: 'formItalic', size: 22, align: 'center' },
    { stamp: 'round', key: R('certificate.seal'), id: 'seal', x: 436, y: 536, size: 19, rot: -9, ink: PETROL, wear: .2 },
  ],
};

// ───────────────────────────────────────────────────────────── the calendar of J. Silber

/** Half an hour after sunset, for the 30 days of November: lamps are lit then. Minutes after four o'clock. */
const LAMPS = [64, 62, 60, 59, 57, 55, 54, 52, 51, 49, 48, 46, 45, 43, 42, 41, 40, 38, 37, 36, 35, 34, 33, 32, 31, 30, 29, 28, 28, 27], clock = (m: number) => `${4 + Math.floor(m / 60)}.${m % 60}`;
/** One leaf, 300 × 330: what is torn off. Its upper left corner at x, y. `october` for the last leaves before the first morning. */
function leaf(day: number, x: number, y: number, october = false): Block[] {
  const n = (day + (october ? 3 : 6)) % 7 + 1, sunday = n === 7, m = x + 150, ink = sunday ? { ink: PETROL } : {}; // 1 November was a Monday, 1 October a Friday
  return [
    { raw: String(day), id: 'date', x: m, y: y + 232, face: 'newsFat', size: 214, align: 'center', ...ink },
    { key: R(october ? 'calendar.october' : 'calendar.month'), id: 'month', x: m, y: y + 52, face: 'formCaps', size: 33, align: 'center', track: 3, ...ink },
    { key: R(`calendar.weekday.${n}`), id: 'weekday', x: m, y: y + 284, face: 'formBold', size: 38, align: 'center', track: 1.5, ...ink },
    ...(october ? [] : [{ key: R('calendar.lamps'), id: 'lamps', x: x + 16, y: y + 316, face: 'formItalic' as const, size: 20 }, { raw: clock(LAMPS[day - 1]!), id: 'lampsat', x: x + 284, y: y + 316, face: 'formItalic' as const, size: 20, align: 'right' as const }]),
  ];
}
/** The leaf by itself, for tearing off. */
export const calendarLeaf = (day: number, october = false): Doc => ({ id: `room.calendar.leaf.${october ? 'o' : ''}${day}`, w: 300, h: 330, stock: 'newsprint', tint: '#e9e5d8', wear: [{ torn: 'top', depth: 9, id: 'tornedge' }], body: leaf(day, 0, 0, october) });
/** Where the leaf hangs on the card. */
export const LEAF = { x: 60, y: 176, w: 300, h: 330 };
const CHART = [58, 42, 31, 23, 16];
/** The whole calendar with the leaf of a day in November. */
export function calendar(day: number, october = false): Doc {
  let y = 582; const chart = CHART.map((size, i): Block => { if (i) y += CHART[i - 1]! * .28 + size * .86; return { key: R(`calendar.chart${i + 1}`), id: `chart.${i + 1}`, x: 210, y, face: 'formBold', size, align: 'center', track: size * .1 }; });
  return {
    id: 'room.calendar', w: 420, h: 784, stock: 'card', tint: '#cfd3c4', round: 8, seed: 'silber', wear: [{ hole: [210, 26, 7], id: 'nail' }],
    body: [
      { key: R('calendar.maker'), x: 210, y: 92, face: 'masthead', size: 50, align: 'center' }, { key: R('calendar.trade'), id: 'trade', x: 210, y: 128, face: 'formCaps', size: 25, align: 'center', track: 2 }, { key: R('calendar.address'), id: 'address', x: 210, y: 158, face: 'formItalic', size: 21, align: 'center' },
      { draw: k => pad(k, LEAF.x, LEAF.y, LEAF.w, LEAF.h, 30 - (october ? 0 : day)) }, ...leaf(day, LEAF.x, LEAF.y, october),
      { box: [24, 528, 372, 218], width: 0, id: 'chart' }, ...chart, { key: R('calendar.stand'), id: 'stand', x: 210, y: 768, face: 'formItalic', size: 18, align: 'center' },
    ],
  };
}
/** What is left of the pad: the fewer days, the thinner. Two wire staples and the stubs of the torn leaves on top. */
function pad(k: Kit, x: number, y: number, w: number, h: number, left: number) {
  const thick = 2 + left * .28; k.ink(rect(x + 3, y + 4, w + thick * .5, h + thick), '#7d8274'); for (let i = Math.ceil(thick / 2.2); i > 0; i--) k.ink(rect(x + i * .5, y + i * 2.2, w, h), i % 2 ? '#c9c4b2' : '#ddd8c8');
  k.form(rect(x, y, w, h), { ink: '#e9e5d8', cut: 'paper', gloss: 0, base: 5 + thick, top: 5.8 + thick, bevel: 2, prof: 'smooth', ang: 0 });
  const r = rng(77), stub: [number, number][] = [[x, y - 2]]; for (let i = 0; i <= 60; i++) stub.push([x + i / 60 * w, y + 7 + r() * 5]); stub.push([x + w, y - 2]); k.form(poly(stub), { ink: '#d8d2c0', cut: 'paper', gloss: 0, base: 6 + thick, top: 7 + thick, bevel: 1.5, prof: 'smooth' }); k.ink(poly(stub.slice(1, -1), false), '#a8a28e', 1);
  for (const sx of [x + 64, x + w - 92]) k.form(curve([[sx, y + 5], [sx + 28, y + 5]]), { ink: '#8c8f8e', cut: 'metal', stroke: 3, base: 7 + thick, top: 9 + thick, bevel: 1.5 });
}

// ───────────────────────────────────────────────────────────── on the desk

/** Miss Askew's list beside the telephone. Every number is its own region, `n214`. */
const numbers: Doc = {
  id: 'room.numbers', w: 640, h: 660, stock: 'card', tint: '#e6e2d2', round: 10, wear: [{ hole: [320, 26, 6], id: 'nail' }, { stain: [540, 590, 44], kind: 'tea' }],
  body: [
    { key: R('numbers.head'), id: 'head', x: 320, y: 92, face: 'enamel', size: 38, align: 'center', track: 3 }, { key: R('numbers.sub'), id: 'sub', x: 320, y: 124, face: 'formItalic', size: 23, align: 'center' }, { rule: [40, 142, 600, 142], oxford: true },
    ...['n214', 'n31', 'n9', 'n40', 'n1', 'n100'].map((n, i): Block => ({ key: R(`numbers.${n}`), x: 44, y: 196 + i * 50, w: 552, hand: 'askew', size: 32, tabs: [{ x: 552, align: 'right', dots: true }] })),
    { value: undefined, x: 44, y: 496, w: 552, start: 0, id: 'line7' }, { key: R('numbers.registry'), id: 'registry', x: 44, y: 562, w: 480, hand: 'askew', size: 30, lead: 40 },
  ],
};

/** Lettering of the plate in the cupboard and of the piece the river brings: the same numbers for both. The piece is what lies right of `split`. */
export const PLATE = { w: 660, h: 225, split: 183, size: 104, track: 7, chip: [608, 152] as [number, number] };
/** The chip beside the D. Drawn by the same call on both plates, so that it is the same chip. */
export function plateChip(k: Kit) {
  const [x, y] = PLATE.chip, out: [number, number][] = [[-15, -19], [2, -25], [14, -12], [19, 5], [11, 21], [-4, 25], [-16, 12], [-20, -4]], at = (f: number, dx = 0) => curve(out.map(([a, b]): [number, number] => [x + a * f + dx, y + b * f]), true);
  k.form(at(1), { ink: '#dcd9cc', cut: 'enamel', gloss: .5, base: 9, top: 7, bevel: 5 }); k.form(at(.78, 1), { ink: '#5e4a2c', cut: 'stone', base: 6, top: 5, bevel: 4 }); k.form(at(.58, 1), { ink: '#2b2a28', cut: 'stone', base: 5, top: 4, bevel: 4 }); k.grain(at(.7), 'pitted', .8); k.line(at(1), 1, .7);
}
const plate: Doc = {
  id: 'room.plate', w: PLATE.w, h: PLATE.h, stock: 'card', tint: '#25486a', round: 16,
  body: [
    { draw: k => { k.form(rect(0, 0, PLATE.w, PLATE.h, 16), { ink: '#25486a', cut: 'enamel', gloss: 1, base: 4, top: 10, bevel: 9, prof: 'round', ang: 0 }); k.ink(rect(13, 13, PLATE.w - 26, PLATE.h - 26, 9), '#e4e1d5', 5); } },
    ...[36, PLATE.w - 36].map((x, i): Block => ({ draw: k => { k.form(circle(x, 38, 12), { ink: '#dcd9cc', cut: 'enamel', base: 10, top: 6, bevel: 5 }); k.form(circle(x, 38, 7), { ink: '#1d1c1b', cut: 'plain', base: 0, top: 0, bevel: 0, prof: 'flat' }); k.solid(circle(x, 38, 7)); }, at: [x - 16, 22, 32, 32], id: `hole${i + 1}` })),
    { key: R('plate.words'), x: 58, y: 151, face: 'enamel', size: PLATE.size, track: PLATE.track, ink: '#e9e6da' },
    { draw: plateChip, at: [PLATE.chip[0] - 22, PLATE.chip[1] - 27, 44, 54], id: 'chip', alt: R('plate.chip') },
  ],
};

/** Brass, engraved and filled with black wax. */
function brass(id: string, key: string, w: number, worn: boolean): Doc {
  const H = 116, disc = (k: Kit, x: number, i: number) => {
    if (!worn) { k.form(circle(x, H / 2, 8), { ink: '#1b1a18', cut: 'plain', base: 0, top: 0, bevel: 0, prof: 'flat' }); k.solid(circle(x, H / 2, 8)); return; }
    k.line(circle(x, H / 2, 13.5), 2, .8); k.form(circle(x, H / 2, 13), { ink: '#a58a4a', cut: 'metal', flow: 'round', base: 7, top: 12, bevel: 12, prof: 'dome' }); k.at(x, H / 2, i ? 24 : -52, () => { k.form(rect(-12, -2.2, 24, 4.4), { base: 5, top: 5, bevel: 0, prof: 'flat' }); k.solid(rect(-12, -2, 24, 4), .9); });
  };
  return {
    id, w, h: H, stock: 'card', tint: '#b9974e', round: 4,
    body: [
      { draw: k => { k.form(rect(0, 0, w, H, 4), { ink: worn ? '#ae8c46' : '#c7a559', cut: 'metal', gloss: worn ? .6 : .95, base: 3, top: 8, bevel: 7, prof: 'chamfer', ang: 0 }); k.ink(rect(9, 9, w - 18, H - 18, 2), '#6b5426', 1.6); const r = rng(id); if (worn) for (let i = 0; i < 26; i++) k.scratch(P(`M${60 + r() * (w - 120)} ${18 + r() * (H - 36)}l${10 + r() * 46} ${(r() - .5) * 9}`), .35, 1.3); } },
      ...[30, w - 30].map((x, i): Block => ({ draw: k => disc(k, x, i), at: [x - 15, H / 2 - 15, 30, 30], id: `screw${i + 1}` })),
      { key, id: 'words', x: w / 2, y: 76, face: 'formBold', size: 50, align: 'center', track: 5, press: 1.6, ink: '#1c1914', strength: worn ? .86 : 1 },
    ],
  };
}

// ───────────────────────────────────────────────────────────── the book of the Ninth Steps

/** The columns of the book and its lines, for whoever writes the player's own entries: left edge of the table, base line of line n = first + n * lead. */
export const NINTH = { w: 1060, h: 760, x: 30, first: 131, lead: 46, lines: 13, cols: [['found', 128], ['article', 262], ['owner', 132], ['by', 92], ['on', 138], ['at', 140], ['damage', 108]] as [string, number][] };
const TOP = 58, HEAD = 42;
/** A page. `rows`: an id with entries, null for a line that can be written on, '' for a line left free between entries. */
function ninthPage(rows: (string | null)[], folio: string): Block[] {
  const { x, cols, lead, lines, w: W } = NINTH, wide = cols.reduce((a, c) => a + c[1], 0), left = Number(folio) % 2 === 0, open = 'spectacles', blank = (id: string | null, c: string) => !id || c === 'damage' || (id === open && c !== 'found');
  const out: Block[] = [{ raw: folio, id: 'folio', x: left ? 40 : W - 40, y: 42, face: 'form', size: 24, align: left ? 'left' : 'right' }, { key: R('ninth.head.title'), id: 'title', x: W / 2, y: 42, face: 'formCaps', size: 26, align: 'center', track: 2 }], table: { id?: string; h?: number; cells: (string | null)[] }[] = [], after: Block[] = [];
  for (let i = 0; i < lines; i++) {
    const id = rows[i] === undefined ? '' : rows[i]!, h = lead * (id === open ? 2 : 1), y = TOP + HEAD + i * lead; let cx = x;
    if (id) out.push({ box: [x, y, wide, h], width: 0, id });
    if (id !== '') for (const [c, w] of cols) { if (id === open && c === 'article') after.push({ key: R(`ninth.${id}.${c}`), id: `${id}.${c}`, x: cx + 7, y: y + 30, w: w - 10, hand: 'askew', size: 28, lead }); else if (blank(id, c)) out.push({ box: [cx, y, w, h], width: 0, id: `${id ?? `r${i + 1}`}.${c}` }); cx += w; }
    table.push({ id: id || `l${i + 1}`, h: lead, cells: id ? cols.map(([c]) => (blank(id, c) ? null : R(`ninth.${id}.${c}`))) : [] });
  }
  out.push({ table: cols.map(([id, w]) => ({ id, w, head: R(`ninth.head.${id}`) })), rows: table, x, y: TOP, rowH: lead, headH: HEAD, headSize: 23, hand: 'askew', size: 28, rules: 'cols', ruleInk: '#8a9a96' }, ...after); return out;
}
const ninth: Doc = {
  id: 'room.ninth', w: NINTH.w, h: NINTH.h, stock: 'ledger', ruled: { from: TOP + HEAD + NINTH.lead, lead: NINTH.lead, to: TOP + HEAD + NINTH.lead * NINTH.lines + 1, x0: NINTH.x, x1: NINTH.x + 1000 }, body: [],
  pages: [ninthPage(['pin', '', 'duck', '', 'bob', '', 'spectacles'], '62'), ninthPage(Array.from({ length: NINTH.lines }, () => null), '63')],
};
/** Its cover: black oilcloth, a label pasted on by somebody who used a ruler. */
const ninthCover: Doc = {
  id: 'room.ninth.cover', w: 700, h: 500, stock: 'oilcloth',
  body: [
    { draw: k => { k.form(rect(0, 0, 62, 500), { ink: '#1a2527', cut: 'leather', base: 7, top: 10, bevel: 10, ang: 90 }); k.line(P('M62 0V500'), 2, .8); k.at(376, 190, -.6, () => { k.form(rect(-172, -66, 344, 132, 3), { ink: '#dcd3b8', cut: 'paper', gloss: 0, base: 8.6, top: 9.4, bevel: 1.5 }); k.line(rect(-160, -54, 320, 108), 1.6, .8); k.line(rect(-155, -49, 310, 98), .8, .8); }); } },
    { key: R('ninth.cover'), id: 'label', x: 376, y: 203, hand: 'askew', size: 44, align: 'center' },
  ],
};

/** The card on the four parcels of the top shelf. Twenty-five years of coal have been over it. */
const top: Doc = { id: 'room.top.card', w: 520, h: 250, stock: 'card', tint: '#d9c9a0', round: 0, wear: [{ dogear: 30, at: 'tr' }, { stain: [70, 210, 60], kind: 'water' }], body: [{ key: R('top.card'), id: 'words', x: 260, y: 104, hand: 'askew', size: 42, lead: 62, align: 'center', ink: '#4b3f2c', strength: .9 }] };

// ───────────────────────────────────────────────────────────── the finished slip

/** A pasted picture: a corner of cut paper, a little crooked, its middle at 0, 0. */
function pasted(k: Kit, w: number, h: number, tint: string, seed: string) { const r = rng(seed), j = () => (r() - .5) * 3, s = poly([[-w / 2 + j(), -h / 2 + j()], [w / 2 + j(), -h / 2 + j()], [w / 2 + j(), h / 2 + j()], [-w / 2 + j(), h / 2 + j()]]); k.ink(s, '#8e8872', 5); k.ink(s, '#b9b29a', 2.4); k.form(s, { ink: tint, cut: 'paper', gloss: 0, base: 2.6, top: 3.2, bevel: 1.5, ang: 0 }); }
/** Handle of the Colonel's umbrella, as the clerk's pencil cuts things out: a duck's head, and where its glass eye was, a hole. */
function duck(k: Kit) {
  const [X, Y, W, H] = SLIP.frame1, black = (s: ReturnType<typeof P>) => { k.key.fillStyle = '#000'; k.key.fill(s.p); };
  k.at(X + W / 2 - 2, Y + H / 2 + 1, -3.2, () => {
    pasted(k, 166, 112, '#e2ddca', 'duck'); const frame = rect(-78, -51, 156, 102);
    k.within(frame, () => {
      k.ink(frame, '#2c5257'); for (let i = -14; i < 30; i++) k.line(P(`M${-90 + i * 9} -60L${-150 + i * 9} 60`), 3.4, .85); // ground, cut slanting
      const head = P('M-44 60C-42 34 -52 20 -50 -2C-47 -30 -18 -42 4 -34C17 -29 23 -20 27 -13C45 -13 62 -7 71 0C74 6 66 11 47 11C32 11 22 14 13 20C3 28 2 42 5 60Z'), beak = P('M27 -13C45 -13 62 -7 71 0C74 6 66 11 47 11C36 11 27 12.5 20 15.5C25 6 27 -3 27 -13Z');
      k.line(head, 9, 1); black(head); k.ink(head, '#b98a45'); k.ink(beak, '#d9b566');
      k.within(head, () => { // the turning of the wood on both sides of the neck
        for (let i = 0; i < 15; i++) k.line(P(`M${-60 + i * 1.6} ${64 - i * .6}C${-54 + i * 1.7} ${30 - i} ${-62 + i * 1.8} ${14 - i} ${-52 + i * 2.3} ${-12 - i * 1.5}`), Math.max(.5, 2.3 - i * .13), .92);
        for (let i = 0; i < 9; i++) k.line(P(`M${10 - i * 2} 64C${4 - i * 2} 44 ${3 - i * 2.5} 32 ${15 - i * 2.6} ${21 + i * .8}`), Math.max(.5, 2 - i * .19), .9);
      });
      k.line(P('M27 -13C27 -3 25 6 20 15.5'), 2, .95); k.line(P('M24 5C40 4 56 5 70 2'), 1.8, .95); k.line(P('M40 -5l7 1.5'), 2.4, .95); k.line(head, 1.6, .95);
      // the socket: a turned hole with a rim. Its upper wall is in shadow, its lower wall has light, and there is nothing in it but the peg hole.
      const rim = circle(-6, -11, 14), hole = circle(-6, -11, 11.5); k.ink(rim, '#d9b06a'); black(rim); k.line(rim, 1.3, .95); k.ink(hole, '#a87a3c'); k.line(hole, 1.6, .95);
      k.within(hole, () => k.solid(circle(-7.2, -13, 11.2), .95)); for (let i = 0; i < 4; i++) k.line(P(`M${-3 + i * 2.4} ${1.6 - i * .5}l${1 + i * .3} -4`), 1, .85);
    }); k.line(frame, 1.2, .9);
  });
}
/** Colonel Avery: a hand from the Staff College, every letter on parade. */
withTool('avery', 'constable', { tool: 'fountain', ink: '#1b1a20', slant: 9, wide: 1, size: 1, track: 0, wander: .35, hop: .3, press: .2, strike: 'line' });
const finished = claimSlip('room.sample', { keys: 'room.sample', hand: 'avery', more: [
  { draw: duck, alt: R('sample.frame1') },
  { draw: k => { const [X, Y, W, H] = SLIP.frame2; k.at(X + W / 2, Y + H / 2, 2.6, () => { pasted(k, 172, 52, '#e9e4d3', 'words'); k.within(rect(-84, -24, 168, 48), () => { k.key.fillStyle = 'rgba(255,0,0,.8)'; for (let x = -90; x < 90; x += 4.7) { k.key.beginPath(); k.key.arc(x, 14, .9, 0, 7); k.key.fill(); } }); }); }, alt: R('sample.frame2') }, // red: allowed, it is the black channel
  { key: R('sample.cut'), id: 'frame2.2', x: SLIP.frame2[0] + 24, y: SLIP.frame2[1] + 69, hand: 'avery', size: 26, rot: 2.6 },
  stamp('released', 136, 484, { rot: -5, wear: .22 }), { stamp: 'plain', key: R('sample.date'), id: 'date', x: 302, y: 488, size: 25, rot: 3, ink: STAMP_INKS.violet, wear: .3 }, { key: R('sample.initials'), id: 'initials', x: 352, y: 497, hand: 'askew', size: 30 },
  { draw: k => { const [x, y] = SLIP.strip; k.at(x, y, .5, () => { k.ink(rect(1, 2, 411, 43), '#a39c83'); k.form(rect(0, 0, 410, 42), { ink: '#e6e0c8', cut: 'paper', gloss: 0, base: 3.4, top: 4, bevel: 1.5, ang: 0 }); k.ink(curve([[380, 11], [396, 17]]), '#5f5a48', 4); k.form(curve([[380, 10], [396, 16]]), { ink: '#b8b6ac', cut: 'metal', stroke: 2.6, base: 4, top: 6.5, bevel: 1.3 }); k.form(circle(379, 9.5, 4.2), { ink: '#cfcdc2', cut: 'metal', base: 5, top: 9, bevel: 4 }); }); }, at: [...SLIP.strip, 410, 44], id: 'strip', alt: R('sample.strip') },
  { key: R('sample.typed'), id: 'strip.2', x: 28, y: 539, face: 'typewriter', size: 22, press: .6, rot: .5 },
] });
/** Miss Askew's last. The strip is pinned over the printed foot. */
const sample: Doc = { ...finished, id: 'room.sample', body: finished.body.filter(b => !('key' in b && b.id === 'foot')) };

// ───────────────────────────────────────────────────────────── the first post

const L = (k: string) => `letter.${k}`;
const appointment: Doc = {
  id: 'letter.appointment', w: 720, h: 640, stock: 'letter', reflow: true, wear: [{ fold: 'half' }],
  body: [
    { key: L('appointment.company'), id: 'company', x: 360, y: 74, face: 'formCaps', size: 33, align: 'center', track: 2 }, { key: L('appointment.office'), id: 'office', x: 360, y: 106, face: 'formItalic', size: 23, align: 'center' }, { rule: [56, 126, 664, 126], double: true },
    { key: L('appointment.ref'), id: 'ref', x: 60, y: 168, face: 'typewriter', size: 24 }, { key: L('appointment.date'), id: 'date', x: 660, y: 168, face: 'typewriter', size: 24, align: 'right' },
    { flow: ['p1', 'p2', 'p3'].map(p => ({ key: L(`appointment.${p}`), after: 14 })), x: 60, y: 204, w: 600, h: 260, face: 'typewriter', size: 25, lead: 36 },
    { key: L('appointment.by'), id: 'by', x: 60, y: 546, face: 'typewriter', size: 25 }, { stamp: 'round', key: L('appointment.stamp'), id: 'stamp', x: 546, y: 540, size: 22, rot: 8, ink: STAMP_INKS.petrol, wear: .4 },
  ],
};
const askew: Doc = {
  id: 'letter.askew', w: 600, h: 600, stock: 'letter', tint: '#e8e4d4', reflow: true, wear: [{ torn: 'top', depth: 7, id: 'edge' }, { fold: 'half', depth: .7 }],
  body: [{ flow: ['p1', 'p2', 'p3', 'p4'].map(p => ({ key: L(`askew.${p}`), after: 14 })), x: 46, y: 44, w: 514, h: 460, hand: 'askew', size: 33, lead: 44 }, { key: L('askew.sign'), x: 550, y: 552, hand: 'askew', size: 36, align: 'right' }],
};
const envelope: Doc = {
  id: 'letter.envelope', w: 620, h: 380, stock: 'telegram', tint: '#d9c99c',
  body: [{ key: L('envelope.office'), id: 'office', x: 30, y: 46, face: 'formCaps', size: 21, track: 1 }, { rule: [30, 58, 330, 58], width: 1 }, { key: L('envelope.p1'), x: 214, y: 212, face: 'typewriter', size: 31, lead: 46 }, { key: L('envelope.hand'), id: 'hand', x: 590, y: 344, face: 'formItalic', size: 21, align: 'right' }],
  back: [{ draw: k => { const edge = 'M0 0L292 196Q310 206 328 196L620 0', flap = P(`${edge}Z`); k.ink(P('M0 380L262 178M620 380L358 178'), '#a8986a', 1.6); k.ink(flap, '#8f8055', 5); k.form(flap, { ink: '#dccd9f', cut: 'paper', gloss: 0, base: 3, top: 4, bevel: 3, ang: 0 }); k.ink(P(edge), '#9c8d60', 1.4); }, at: [0, 0, 620, 205], id: 'flap', alt: L('envelope.flap') }],
};

/** All papers of the room by id, with the calendar of the first morning. Other days: calendar(day). */
export const PAPERS: Record<string, Doc> = Object.fromEntries([
  rules, fares, certificate, calendar(1), numbers, plate, brass('room.nameplate', R('nameplate.words'), 420, true), brass('room.nameplate.ninth', R('nameplate.ninth'), 380, false), ninthCover, ninth, top, sample, appointment, askew, envelope,
].map(d => [d.id, d]));
