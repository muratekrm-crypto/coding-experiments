/**
 * Ten papers under a lamp. Everything is set and drawn in a worker, as in the game; the page only holds the lamp.
 * The shader is a stand-in: paper gets clean light without engraved lines. The real one comes with src/render.
 */
import { Kit, type PlateData } from '../src/render/kit.ts';
import { makeStrings } from '../src/core/strings.ts';
import { check, HANDS, loadFonts, paper, plain, STAMP_INKS, transcribe, type Block, type Doc, type RegionRect, type Run } from '../src/paper/index.ts';
import words from '../strings/en/papertest.json';
import marks from '../strings/en/mark.json';

const S = makeStrings(words, marks), say = (k: string) => { const t = S.get(k); if (t == null) throw new Error(`no string ${k}`); return t; }, K = (k: string) => `papertest.${k}`;

// ───────────────────────────────────────────────────────────── the ten papers
const field = (doc: string, name: string, x: number, y: number, w: number, o: object = {}): Block => ({ field: K(`${doc}.${name}Head`), value: K(`${doc}.${name}`), x, y, w, headFace: 'form', headSize: 24, size: 29, ...o });
const he = 'constable', she = 'dace', tripp = 'thomas';
const DOCS: Record<string, Doc> = {
  claim: {
    id: 'claim', w: 660, h: 850, stock: 'form', wear: [{ fold: 'half', depth: .5 }, { stain: [585, 742, 62], kind: 'tea' }],
    body: [
      { key: K('claim.form'), x: 46, y: 50, face: 'formItalic', size: 20 }, { key: K('claim.serial'), x: 614, y: 52, face: 'ticketBold', size: 25, align: 'right', track: 1.5, id: 'serial', ink: '#27479a' },
      { key: K('claim.company'), x: 330, y: 58, face: 'formCaps', size: 26, align: 'center', track: 1 }, { key: K('claim.office'), x: 330, y: 94, face: 'formBold', size: 29, align: 'center' },
      { rule: [46, 112, 614, 112], oxford: true }, { key: K('claim.title'), x: 330, y: 156, face: 'sign', size: 44, align: 'center', track: 6 },
      field('claim', 'name', 46, 208, 568, { hand: he }),
      field('claim', 'article', 46, 256, 568, { hand: he }), { value: K('claim.article2'), x: 46, y: 300, w: 568, start: 96, hand: she },
      field('claim', 'where', 46, 348, 568, { hand: he, start: 128 }), { value: K('claim.where2'), x: 46, y: 392, w: 568, start: 128, hand: she },
      field('claim', 'when', 46, 440, 568, { hand: he }),
      field('claim', 'marks', 46, 488, 568, { hand: he, lines: 3, lead: 42 }), { value: K('claim.marks2'), x: 46, y: 614, w: 568, start: 60, hand: she },
      { rule: [46, 640, 614, 640], double: true }, { key: K('claim.officeUse'), x: 330, y: 668, face: 'formItalic', size: 21, align: 'center' },
      field('claim', 'received', 46, 712, 270, { hand: tripp }), field('claim', 'shelf', 46, 760, 380, { hand: tripp }),
      { stamp: 'date', key: K('claim.stamp'), x: 506, y: 716, size: 38, rot: -7, ink: STAMP_INKS.violet, wear: .45 },
      { key: K('claim.foot'), x: 330, y: 822, face: 'formItalic', size: 20, align: 'center' },
    ],
  },
  letter: {
    id: 'letter', w: 660, h: 860, stock: 'letter', reflow: true, wear: [{ fold: 'thirds' }],
    body: [
      { key: K('letter.address'), x: 372, y: 62, w: 250, hand: 'housekeeper', size: 27, lead: 36 }, { key: K('letter.to'), x: 52, y: 166, hand: 'housekeeper', size: 30 },
      { flow: [{ key: K('letter.p1') }, { key: K('letter.p2') }, { key: K('letter.p3') }], x: 52, y: 190, w: 562, h: 480, hand: 'housekeeper', size: 30, lead: 40, indent: 34 },
      { key: K('letter.close'), x: 300, y: 700, hand: 'housekeeper', size: 30 }, { key: K('letter.sign'), x: 330, y: 746, hand: 'housekeeper', size: 33 },
      { key: K('letter.ps'), x: 52, y: 812, hand: 'housekeeper', size: 27, w: 570 },
    ],
  },
  label: {
    id: 'label', w: 640, h: 310, stock: 'label', wear: [{ hole: [44, 155, 11] }],
    body: [
      { key: K('label.company'), x: 360, y: 48, face: 'formCaps', size: 24, align: 'center', track: 1.2 }, { key: K('label.head'), x: 104, y: 98, face: 'formBold', size: 31 }, { key: K('label.number'), x: 604, y: 98, face: 'sign', size: 40, align: 'right', track: 1.2, id: 'number' },
      { rule: [104, 114, 604, 114], width: 1.6 },
      field('label', 'article', 104, 164, 500, { hand: 'post' }), field('label', 'car', 104, 212, 220, { hand: 'post' }), field('label', 'where', 104, 262, 500, { hand: 'post' }),
    ],
    back: [{ key: K('label.back'), x: 60, y: 165, w: 480, hand: 'post', size: 34, rot: -3 }],
  },
  ticket: {
    id: 'ticket', w: 230, h: 480, stock: 'ticket', tint: '#c8d6c0', wear: [{ hole: [25, 271, 8] }],
    body: [
      { key: K('ticket.serial'), x: 115, y: 34, face: 'ticketBold', size: 25, align: 'center', track: 1.4, id: 'serial', press: .8 }, { key: K('ticket.company'), x: 115, y: 60, face: 'ticketBold', size: 16.5, align: 'center' }, { rule: [12, 70, 218, 70], width: 1.4 },
      { key: K('ticket.stages'), x: 28, y: 104, face: 'ticketBold', size: 21, lead: 34, w: 30, align: 'center', id: 'stages' }, { key: K('ticket.stages2'), x: 172, y: 104, face: 'ticketBold', size: 21, lead: 34, w: 30, align: 'center', id: 'stages2' },
      { rule: [64, 70, 64, 356], width: 1 }, { rule: [166, 70, 166, 356], width: 1 }, { key: K('ticket.route'), x: 66, y: 103, face: 'ticket', size: 18, lead: 34, w: 98, align: 'center' }, { rule: [12, 356, 218, 356], width: 1.4 },
      { key: K('ticket.kind'), x: 20, y: 392, face: 'formItalic', size: 26 }, { key: K('ticket.fare'), x: 212, y: 398, face: 'sign', size: 46, align: 'right' },
      { key: K('ticket.rule'), x: 14, y: 418, w: 202, h: 62, face: 'ticket', size: 12.5, lead: 14, align: 'justify' },
    ],
    back: [{ box: [12, 14, 206, 452], width: 2, oxford: true }, { key: K('ticket.adHead'), x: 115, y: 84, face: 'newsFat', size: 34, align: 'center' }, { key: K('ticket.adHead2'), x: 115, y: 124, face: 'formItalic', size: 27, align: 'center' }, { rule: [70, 144, 160, 144], double: true }, { key: K('ticket.ad'), x: 28, y: 184, w: 174, face: 'form', size: 22, lead: 29, align: 'center' }, { key: K('ticket.adFoot'), x: 28, y: 412, w: 174, face: 'ticket', size: 18, align: 'center' }],
  },
  news: (() => {
    const head = (k: string, size = 30): object => ({ key: K(`news.${k}`), face: 'newsHead', size, align: 'center', lead: size * 1.08, after: 5, keep: true, indent: 0 }), p = (k: string, o: object = {}) => ({ key: K(`news.${k}`), ...o }), line = { line: 'short', before: 9, after: 12 };
    const small = { size: 18.5, lead: 22, hang: 12, indent: 0, before: 0, after: 6 };
    return {
      id: 'news', w: 1180, h: 1500, stock: 'newsprint', wear: [{ fold: [[0, 750, 1180, 750]], depth: .8 }],
      body: [
        { key: K('news.ear'), x: 46, y: 78, w: 170, face: 'form', size: 19, lead: 25, align: 'center' }, { key: K('news.title'), x: 590, y: 104, face: 'masthead', size: 84, align: 'center' }, { key: K('news.ear2'), x: 964, y: 78, w: 170, face: 'form', size: 19, lead: 25, align: 'center' },
        { box: [44, 48, 174, 66], width: 1 }, { box: [962, 48, 174, 66], width: 1 }, { rule: [44, 134, 1136, 134], width: 1.2 }, { key: K('news.number'), x: 48, y: 157, face: 'form', size: 19 }, { key: K('news.date'), x: 590, y: 157, face: 'formCaps', size: 20, align: 'center', track: .8 }, { key: K('news.price'), x: 1132, y: 157, face: 'form', size: 19, align: 'right' }, { rule: [44, 167, 1136, 167], oxford: true },
        { key: K('news.mainHead'), x: 44, y: 236, w: 814, face: 'newsHead', size: 50, align: 'center' }, { key: K('news.mainSub'), x: 44, y: 282, w: 814, face: 'formItalic', size: 32, align: 'center' }, { rule: [380, 300, 522, 300], width: 1.4 },
        { flow: [{ ...p('mainBy'), face: 'formCaps', size: 18, align: 'center', after: 5, indent: 0 }, { ...p('main1'), drop: 2 }, p('main2'), p('main3'), p('main4'), p('main5'), line, head('secondHead'), p('second1', { indent: 0 }), p('second2'), line, head('fifthHead'), p('fifth1', { indent: 0 }), line, head('sixthHead'), p('sixth1', { indent: 0 }), line, head('thirdHead'), p('third1', { indent: 0 }), line, head('fourthHead'), p('fourth1', { indent: 0 })] as never, x: 44, y: 316, w: 814, h: 852, cols: 3, gap: 26, rules: true, face: 'news', size: 20.5, lead: 25, align: 'justify', indent: 16, even: true },
        { rule: [872, 172, 872, 1456], width: 1 },
        { box: [44, 1190, 814, 266], width: 3, double: true }, { key: K('news.saleSub'), x: 451, y: 1238, face: 'formItalic', size: 32, align: 'center' }, { key: K('news.saleHead'), x: 451, y: 1322, face: 'newsFat', size: 92, align: 'center', track: 2 }, { key: K('news.sale1'), x: 74, y: 1358, w: 484, face: 'form', size: 21, lead: 26, align: 'left' }, { rule: [580, 1358, 580, 1432], width: 1 }, { key: K('news.sale2'), x: 596, y: 1366, w: 246, face: 'ticketBold', size: 18.5, lead: 27, align: 'center' },
        { flow: [{ ...p('smallHead'), face: 'ticketBold', size: 18.5, align: 'center', after: 2, track: .5 }, { line: 'double', before: 4, after: 9 }, ...['ad1', 'ad2', 'ad3', 'ad4', 'ad5', 'ad6', 'ad7', 'ad8'].flatMap((k, i) => [...(i ? [{ line: 'thin', before: 1, after: 6 }] : []), { ...p(k), ...small }])] as never, x: 886, y: 182, w: 250, h: 810, face: 'news', align: 'justify', size: 18.5 },
        { box: [886, 1000, 250, 284], width: 2.6, oxford: true }, { key: K('news.boxHead'), x: 1011, y: 1072, face: 'newsFat', size: 60, align: 'center' }, { key: K('news.boxSub'), x: 1011, y: 1108, face: 'formItalic', size: 30, align: 'center' }, { key: K('news.box1'), x: 902, y: 1144, w: 218, h: 110, face: 'form', size: 18.5, lead: 22, align: 'center' }, { key: K('news.box2'), x: 1011, y: 1270, face: 'ticketBold', size: 18.5, align: 'center' },
        { box: [886, 1300, 250, 156], width: 1.4, fill: '#1b1a20' }, { key: K('news.coalHead'), x: 1011, y: 1378, face: 'sign', size: 78, align: 'center', track: 6, ink: '#dedacb' }, { key: K('news.coal1'), x: 1011, y: 1408, face: 'formItalic', size: 23, align: 'center', ink: '#dedacb' }, { key: K('news.coal2'), x: 1011, y: 1438, face: 'ticketBold', size: 18.5, align: 'center', ink: '#dedacb' },
      ],
    } as Doc;
  })(),
  ledger: {
    id: 'ledger', w: 900, h: 640, stock: 'ledger',
    body: [
      { key: K('ledger.head'), x: 450, y: 52, face: 'formBold', size: 31, align: 'center' }, { key: K('ledger.page'), x: 866, y: 50, face: 'form', size: 26, align: 'right', id: 'page' },
      { table: [{ w: 80, head: K('ledger.no'), id: 'no', face: 'ticketBold', size: 22, align: 'center' }, { w: 92, head: K('ledger.date'), id: 'date' }, { w: 226, head: K('ledger.article'), id: 'article' }, { w: 150, head: K('ledger.where'), id: 'where' }, { w: 294, head: K('ledger.remarks'), id: 'remarks', size: 24, lead: 27 }], hand: tripp, size: 26, x: 29, y: 74, rowH: 62, headH: 36, headSize: 20, ruleInk: '#7f999c',
        rows: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].map((r, i) => ({ id: r, cells: [{ raw: String(2041 + i) }, ...['date', 'article', 'where', 'remarks'].map(c => (r === 'r7' && c === 'remarks' ? null : { key: K(`ledger.${r}.${c}`), ...(i > 3 && i < 7 ? { hand: 'lomas' } : {}) }))] })) },
    ],
    wear: [{ stain: [712, 566, 44], kind: 'ink' }],
  },
  telegram: {
    id: 'telegram', w: 800, h: 560, stock: 'telegram', wear: [{ fold: 'quarters', depth: .8 }, { dogear: true }],
    body: [
      { key: K('telegram.office'), x: 400, y: 56, face: 'formBold', size: 33, align: 'center', track: 1.6 }, { key: K('telegram.note'), x: 40, y: 82, w: 720, face: 'ticket', size: 15, align: 'center' }, { rule: [40, 112, 760, 112], width: 1.6 },
      { field: K('telegram.fromHead'), value: K('telegram.from'), x: 40, y: 148, w: 720, headFace: 'formItalic', headSize: 23, size: 25, press: .7 }, { field: K('telegram.toHead'), value: K('telegram.to'), x: 40, y: 190, w: 720, headFace: 'formItalic', headSize: 23, size: 25, press: .7 }, { rule: [40, 208, 760, 208], width: 1.6 },
      { key: K('telegram.body'), x: 58, y: 256, w: 690, h: 176, face: 'typewriter', size: 27, lead: 40, press: .7 }, { key: K('telegram.sign'), x: 730, y: 466, face: 'typewriter', size: 27, align: 'right', press: .7 },
      { stamp: 'round', key: K('telegram.stamp'), x: 160, y: 468, size: 24, rot: 9, ink: STAMP_INKS.black, wear: .5 }, { key: K('telegram.note2'), x: 270, y: 522, hand: 'tilda', size: 29 },
    ],
  },
  rules: {
    id: 'rules', w: 720, h: 860, stock: 'card', wear: [{ hole: [360, 30, 7] }],
    body: [
      { box: [28, 58, 664, 772], width: 3, oxford: true, round: 0 }, { key: K('rules.company'), x: 360, y: 110, face: 'enamel', size: 25, align: 'center' }, { key: K('rules.head'), x: 360, y: 184, face: 'sign', size: 76, align: 'center', track: 3 }, { key: K('rules.sub'), x: 360, y: 228, face: 'formItalic', size: 34, align: 'center' }, { rule: [290, 246, 430, 246], double: true },
      { flow: ['r1', 'r2', 'r3', 'r4', 'r5'].map(r => ({ key: K(`rules.${r}`), after: 12 })), x: 64, y: 266, w: 592, h: 480, face: 'form', size: 28, lead: 36, hang: 38 },
      { key: K('rules.by'), x: 656, y: 796, face: 'formCaps', size: 25, align: 'right', track: 1 }, { key: K('rules.pencil'), x: 100, y: 798, hand: 'frith', size: 27, rot: -3, strength: .7 },
    ],
  },
  pressed: {
    id: 'pressed', w: 560, h: 700, stock: 'form', tint: '#e8e5d8', ruled: { from: 88, lead: 46, ink: '#93abb0' }, wear: [{ torn: 'top', depth: 12 }],
    body: [
      { key: K('pressed.top'), x: 60, y: 130, hand: 'rose', size: 30, lead: 46 },
      ...['gone1', 'gone2', 'gone3', 'gone4'].map((g, i): Block => ({ key: K(`pressed.${g}`), x: 52, y: 314 + i * 46, hand: 'edith', size: 32, strength: .03, press: .85 })),
      { key: K('pressed.bottom'), x: 60, y: 544, hand: 'rose', size: 30 }, { key: K('pressed.sum'), x: 500, y: 636, hand: 'rose', size: 30, align: 'right', underline: true },
    ],
  },
  certificate: {
    id: 'certificate', w: 900, h: 700, stock: 'card', tint: '#e9e4d2', round: 0,
    body: [
      { box: [26, 26, 848, 648], width: 1.4, ink: '#17555c' }, { box: [36, 36, 828, 628], width: 6, ink: '#17555c' }, { box: [48, 48, 804, 604], width: 1.2, ink: '#17555c' },
      { key: K('certificate.body'), x: 450, y: 104, face: 'formCaps', size: 25, align: 'center', track: 1 }, { key: K('certificate.head'), x: 450, y: 188, face: 'masthead', size: 80, align: 'center' }, { rule: [330, 212, 570, 212], double: true },
      { key: K('certificate.this'), x: 450, y: 256, face: 'formItalic', size: 28, align: 'center' }, { key: K('certificate.car'), x: 450, y: 308, face: 'formBold', size: 44, align: 'center', track: 1 },
      { key: K('certificate.text'), x: 110, y: 354, w: 680, face: 'form', size: 27, lead: 35, align: 'center' }, { key: K('certificate.text2'), x: 110, y: 464, w: 680, face: 'form', size: 27, align: 'center' },
      { field: K('certificate.dateHead'), value: K('certificate.date'), x: 92, y: 536, w: 420, hand: 'purvis', size: 32, headFace: 'formItalic', headSize: 24 },
      { value: K('certificate.inspector'), x: 92, y: 588, w: 230, start: 0, hand: 'harry', size: 32 }, { key: K('certificate.inspectorHead'), x: 207, y: 611, face: 'formItalic', size: 20, align: 'center' }, { value: K('certificate.secretary'), x: 350, y: 588, w: 230, start: 0, hand: 'purvis', size: 32 }, { key: K('certificate.secretaryHead'), x: 465, y: 611, face: 'formItalic', size: 20, align: 'center' },
      { stamp: 'round', key: K('certificate.seal'), x: 716, y: 552, size: 27, rot: -11, ink: STAMP_INKS.petrol, wear: .25 }, { stamp: 'bar', key: K('certificate.paid'), x: 178, y: 262, size: 27, rot: -14, ink: STAMP_INKS.violet, wear: .7 },
      { key: K('certificate.foot'), x: 450, y: 645, face: 'formItalic', size: 18, align: 'center' },
    ],
  },
};
/** Every hand, for judging them side by side. */
const PANGRAM = 'claim.article2';
for (const [n, part] of [Object.keys(HANDS).slice(0, 21), Object.keys(HANDS).slice(21)].entries()) DOCS[`hands${n + 1}`] = { id: `hands${n + 1}`, w: 1400, h: 60 + part.length * 50, stock: 'form', body: part.flatMap((h, i): Block[] => [{ raw: h, x: 30, y: 60 + i * 50, face: 'ticket', size: 16, id: `n.${h}` }, { key: K('letter.p3'), x: 150, y: 60 + i * 50, hand: h, size: 28, id: h }, { key: K(PANGRAM), x: 850, y: 60 + i * 50, hand: h, size: 28, id: `${h}.b` }, { key: K('ticket.fare'), x: 1290, y: 60 + i * 50, hand: h, size: 28, id: `${h}.c` }]) };
/** Figures and fractions of every hand: dates, numbers and measurements are evidence. And the two that also occur only pressed in. */
const rowY = (part: string[], i: number) => { const o = part.indexOf('oriel'); return 60 + i * 60 + (o >= 0 && i >= o ? 22 : 0) + (o >= 0 && i > o ? 12 : 0); };
const FIGURES = ['0 1 2 3 4 5 6 7 8 9', '⅛ ¼ ⅜ ½ ⅝ ¾ ⅞', '2⅛ 2¼ 2⅜ 2½ 2⅝'], figures = (h: string, y: number, set: Partial<Run> = {}): Block[] => FIGURES.map((raw, j) => ({ raw, x: [150, 700, 1360][j]! + (h === 'oriel' && j === 2 ? 150 : 0), y, hand: h, size: 28, id: `${h}.${j}`, ...set }));
for (const [n, part] of [Object.keys(HANDS).slice(0, 21), Object.keys(HANDS).slice(21)].entries()) DOCS[`figures${n + 1}`] = { id: `figures${n + 1}`, w: 2020, h: 90 + part.length * 60, stock: 'form', body: part.flatMap((h, i): Block[] => [{ raw: h, x: 30, y: rowY(part, i), face: 'ticket', size: 16, id: `n.${h}` }, ...figures(h, rowY(part, i))]) };
DOCS['figures-pressed'] = { id: 'figures-pressed', w: 1700, h: 330, stock: 'form', body: ['vaughan', 'edith'].flatMap((h, i): Block[] => [28, 32].flatMap((size, j): Block[] => [{ raw: `${h} ${size}`, x: 30, y: 70 + i * 140 + j * 64, face: 'ticket', size: 16, id: `n.${h}.${size}` }, ...figures(h, 70 + i * 140 + j * 64, { size, strength: .03, press: .85 }).map((b, k) => ({ ...b, id: `${h}.${size}.${k}` }))])) };
DOCS.wear = {
  id: 'wear', w: 900, h: 640, stock: 'letter', body: [{ flow: [{ key: K('letter.p1') }, { key: K('letter.p2') }, { key: K('rules.r2'), face: 'form', size: 26, lead: 34, hang: 34 }], x: 70, y: 70, w: 760, h: 520, hand: 'nora', size: 30 }, { stamp: 'oval', key: K('certificate.seal'), x: 690, y: 510, size: 26, ink: STAMP_INKS.green }, { stamp: 'box', key: K('claim.stamp'), x: 460, y: 540, size: 30, ink: STAMP_INKS.blue }],
  back: [{ key: K('letter.ps'), x: 110, y: 320, hand: 'nora', size: 30 }],
  wear: [{ wet: .5 }, { crumple: .7 }, { stain: [230, 500, 80], kind: 'water' }, { stain: [420, 250, 60], kind: 'grease' }, { burnt: 'corner' }, { torn: 'left', depth: 22 }, { torn: 'corner', at: 'bl', depth: 80 }, { dogear: 60 }, { fold: [[0, 300, 900, 340]] }],
};
const STOCK_LIST = ['form', 'letter', 'card', 'ticket', 'newsprint', 'label', 'ledger', 'oilcloth', 'telegram', 'tissue', 'wrapping', 'photograph', 'poster'] as const;
for (const s of STOCK_LIST) DOCS[`stock-${s}`] = { id: `stock-${s}`, w: 300, h: 220, stock: s, body: [{ raw: s, x: 150, y: 120, face: 'formBold', size: 34, align: 'center' }] };

// ───────────────────────────────────────────────────────────── the worker: sets and draws
interface Ask { id: string; side: number; text: number; scale: number }
export interface Answer { ask: Ask; plate: PlateData; regions: RegionRect[]; ms: { set: number; draw: number; finish: number } }
if (typeof document === 'undefined') {
  let ready: Promise<void> | undefined;
  onmessage = async (e: MessageEvent<Ask & { base: string }>) => {
    await (ready ??= loadFonts({ from: e.data.base })); const q = e.data, t0 = performance.now(), side = paper(DOCS[q.id]!, say, { text: q.text }).sides[q.side]!, t1 = performance.now(), k = new Kit(side.w, side.h, q.scale); side.plate.draw(k, {}); const t2 = performance.now(), plate = k.finish(), t3 = performance.now();
    (postMessage as (m: unknown, t: unknown[]) => void)({ ask: q, plate, regions: side.regions, ms: { set: t1 - t0, draw: t2 - t1, finish: t3 - t2 } } satisfies Answer, [plate.height.buffer, plate.cut.buffer]);
  };
}

// ───────────────────────────────────────────────────────────── the page: lamp and checks
const VS = `#version 300 es
in vec2 a; uniform vec4 uAt; out vec2 uv; void main(){ uv=a; vec2 p=uAt.xy+a*uAt.zw; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);} `;
const FS = `#version 300 es
precision highp float; precision highp usampler2D; in vec2 uv; out vec4 o;
uniform sampler2D uCol,uKey,uH; uniform usampler2D uCut; uniform vec2 uRes,uPix; uniform vec3 uLamp; uniform float uPow,uAmb;
const vec3 INK=vec3(.085,.08,.115);
float H(vec2 p){ return texture(uH,p/uRes).r; }
void main(){ vec2 px=uv*uRes; vec4 c=texture(uCol,uv), k=texture(uKey,uv); if(c.a<.02) discard; float d=.6; // relief is read a little wider than a pixel
  float h=H(px); vec2 g=vec2(H(px+vec2(d,0))-H(px-vec2(d,0)),H(px+vec2(0,d))-H(px-vec2(0,d)))/(2.*d); vec3 N=normalize(vec3(-g,1.));
  float gl=float(texelFetch(uCut,ivec2(uv*uPix),0).g&15u)/15.;
  vec3 L=uLamp-vec3(px,h); float D=length(L); L/=D; D/=1000.; float att=uPow/(1.+D*D*1.1); float dif=max(0.,dot(N,L)), flat_=max(.02,L.z);
  // Clean paper: tone follows the lamp, no engraved lines on it. Half of the light is measured against a flat sheet, so that a low lamp does not black it out.
  float rel=dif/flat_, low=1.-smoothstep(.25,.85,flat_); float t=uAmb+att*mix(dif,(.62+.38*flat_)*mix(1.,rel,.55+.25*low),.75); t+=pow(max(0.,dot(N,normalize(L+vec3(0,0,1)))),mix(10.,60.,gl))*gl*.35*att;
  vec3 p=c.rgb/max(c.a,.001); vec3 lit=mix(vec3(.10,.10,.15),vec3(1.),clamp(t,0.,1.06)); vec3 q=mix(p,INK,k.r)*lit; o=vec4(q,1.)*c.a; }`;
async function page() {
  const cv = document.createElement('canvas'); document.body.style.cssText = 'margin:0;background:#20302f;overflow:auto'; document.body.append(cv);
  const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true })!, sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)!); return x; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(pr, n); gl.getExtension('OES_texture_half_float_linear');
  const worker = new Worker(new URL('main.js', location.href), { type: 'module' }), base = new URL('assets/fonts/', location.href).href; let wait: ((a: Answer) => void) | null = null; worker.onmessage = e => wait?.(e.data as Answer); worker.onerror = e => console.error('worker:', e.message);
  let now: Answer | null = null, size: [number, number] = [0, 0];
  const show = async (id: string, side = 0, text = 1, scale = 1, view = scale) => {
    const a = await new Promise<Answer>(r => { wait = r; worker.postMessage({ id, side, text, scale, base }); }); now = a; const p = a.plate, w = Math.round(p.w * p.scale), h = Math.round(p.h * p.scale), T = (i: number, name: string, near: boolean, up: () => void) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); const f = near ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); up(); gl.uniform1i(U(name), i); };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    T(0, 'uCol', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.col as TexImageSource)); T(1, 'uKey', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.key as TexImageSource)); T(2, 'uCut', true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8UI, w, h, 0, gl.RG_INTEGER, gl.UNSIGNED_BYTE, p.cut)); T(3, 'uH', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, p.height));
    const m = 24; cv.width = size[0] = Math.round((p.w + 2 * m) * view); cv.height = size[1] = Math.round((p.h + 2 * m) * view); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U('uRes'), p.w, p.h); gl.uniform2f(U('uPix'), w, h); gl.uniform4f(U('uAt'), m / (p.w + 2 * m), m / (p.h + 2 * m), p.w / (p.w + 2 * m), p.h / (p.h + 2 * m)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lamp('high'); return { ms: a.ms, w: p.w, h: p.h };
  };
  /** high: over the middle, far up. low: beside the upper left corner, just above the desk. */
  const lamp = (l: 'high' | 'low' | [number, number, number], pow?: number, amb?: number) => { if (!now) return; const { w, h } = now.plate, R = Math.max(w, h), p = l === 'high' ? [w * .42, h * .3, 1100] : l === 'low' ? [-w * .12, -h * .06, 60 + R * .16] : l; gl.clearColor(.10, .15, .15, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(U('uLamp'), p[0]!, p[1]!, p[2]!); gl.uniform1f(U('uPow'), pow ?? (l === 'high' ? 2.5 : 1.45)); gl.uniform1f(U('uAmb'), amb ?? .1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  /** Contrast between the groove and the paper beside it: spread of brightness inside a region, against an empty strip of the same size. */
  const contrast = (id: string) => { const r = now!.regions.find(q => q.id === id)!, v = size[0] / (now!.plate.w + 48), lum = (x: number, y: number, w: number, h: number) => { const W = Math.round(w * v), H = Math.round(h * v), d = new Uint8Array(W * H * 4); gl.readPixels(Math.round((x + 24) * v), size[1] - Math.round((y + 24) * v) - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); const L: number[] = []; for (let i = 0; i < d.length; i += 4) L.push(d[i]! * .3 + d[i + 1]! * .59 + d[i + 2]! * .11); L.sort((a, b) => a - b); const q = (t: number) => L[Math.floor(t * (L.length - 1))]!; return (q(.97) - q(.03)) / (q(.5) + 1); }; return lum(r.x + 8, r.y + 4, r.w - 16, r.h - 14); };
  await loadFonts({ from: base });
  /** Points all over a region, also if it stands askew. */
  const spots = (r: RegionRect) => { const a = (r.rot ?? 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), out: [number, number][] = []; for (const v of [.5, .2, .8]) for (let i = 0; i <= 40; i++) { const x = (i / 40 * .94 - .47) * r.w, y = (v - .5) * r.h; out.push([r.x + r.w / 2 + x * c - y * n, r.y + r.h / 2 + x * n + y * c]); } return out; };
  const tests = (id: string) => {
    const doc = DOCS[id]!, fails: string[] = []; for (const i of check(doc, say)) fails.push(`${i.at * 100}% ${i.side} ${i.id}: ${i.kind} by ${i.by} "${i.text}"`);
    const flat = (t: string) => t.replace(/\s+/g, ' ').trim(), script = flat(transcribe(doc, say, { low: true })), keys = new Set<string>(); JSON.stringify(doc, (k, v) => { if (['key', 'field', 'value', 'head'].includes(k) && typeof v === 'string') keys.add(v); return v; });
    for (const k of keys) for (const line of say(k).split(/\{~\|[^}]*\}|\||\n/)) if (flat(line) && !script.includes(flat(plain(line.replace(/^([^}]*)\}/, '$1').replace(/\{[a-z]+$/, ''))))) { const all = flat(plain(say(k))); if (!script.replace(/\[[^:\]]*: ([^\]]*)\]/g, '$1').includes(all)) fails.push(`transcript lacks ${k}: ${line}`); }
    let hits = 0; for (const text of [1, 2]) for (const s of paper(doc, say, { text }).sides) for (const id of new Set(s.regions.map(r => r.id))) { if (s.regions.some(r => r.id === id && spots(r).some(([x, y]) => s.pick(x, y) === id))) hits++; else fails.push(`${text * 100}% ${s.name}: ${id} cannot be hit`); }
    return { fails, hits, script };
  };
  /** The map inside the plate must agree with the rectangles. */
  const plateHits = () => { const m = now!.plate.regions, names = new Set<string>(m.names), all = now!.regions; return [...new Set(all.map(r => r.id))].filter(id => { const want = names.has(id) ? id : id.replace(/\.\d+$/, ''); return !all.some(r => r.id === id && spots(r).some(([x, y]) => m.names[m.map[(y >> 1) * m.w + (x >> 1)]!] === want)); }); };
  Object.assign(window, { demo: { ids: Object.keys(DOCS), show, lamp, contrast, tests, plateHits, regions: () => now!.regions } }); (window as { __huc?: unknown }).__huc ??= { ready: async () => {} }; const at = location.hash.slice(1); await show(DOCS[at] ? at : 'claim'); document.title = 'ready';
}
if (typeof document !== 'undefined') void page();
