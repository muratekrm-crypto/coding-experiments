/** Case 3: the tag and Saturday's Morrow Courier, one sheet, as it hangs on the spike. Words: strings/en/papers1.json, `courier.1030.…`. */
import type { Doc, Para } from '../../paper/index.ts';
import { tag } from '../../things/forms.ts';

const N = (k: string) => `courier.1030.${k}`, W = 1240, H = 1960, COL = 365, X = [44, 437, 830] as const, WIDE = 758;
const head = (k: string): Para => ({ key: N(k), face: 'newsHead', size: 37, lead: 38, align: 'center', indent: 0, before: 2, after: 7, keep: true }), p = (k: string, o: object = {}): Para => ({ key: N(k), ...o }), short: Para = { line: 'short', before: 10, after: 12 };
/** Heads of the standing columns: small, always the same block of type. */
const standing = (k: string): Para => ({ key: N(k), face: 'ticketBold', size: 22, align: 'center', track: 1, indent: 0, after: 3, keep: true });
const small = { size: 23, lead: 27.4, hang: 14, indent: 0 }, thin: Para = { line: 'thin', before: 4.6, after: 6 };
/** One region for each advertisement; the lines of one are `bath`, `bath.2` … */
const ADS = ['widow', 'bath', 'pram', 'ladder', 'trombone', 'boy', 'cuthbert', 'umbrella', 'room', 'quarter', 'patience', 'eyes'];

const courier: Doc = {
  id: 'courier.1030', w: W, h: H, stock: 'newsprint', wear: [{ fold: [[0, H / 2, W, H / 2]], depth: .8 }, { hole: [W / 2 + 6, 26, 4], id: 'spike' }],
  body: [
    { box: [44, 52, 196, 72], width: 1 }, { box: [1000, 52, 196, 72], width: 1 }, { key: N('ear'), x: 44, y: 82, w: 196, face: 'form', size: 21, lead: 28, align: 'center' }, { key: N('weather'), x: 1000, y: 82, w: 196, face: 'form', size: 21, lead: 28, align: 'center' }, { key: N('title'), x: W / 2, y: 116, face: 'masthead', size: 90, align: 'center' },
    { rule: [44, 146, 1196, 146], width: 1.2 }, { key: N('issue'), x: 48, y: 171, face: 'form', size: 22 }, { key: N('day'), x: W / 2, y: 171, face: 'formCaps', size: 23, align: 'center', track: 1 }, { key: N('price'), x: 1192, y: 171, face: 'form', size: 22, align: 'right' }, { rule: [44, 182, 1196, 182], oxford: true },
    { key: N('mainhead'), x: X[0], y: 256, w: WIDE, face: 'newsHead', size: 60, align: 'center' }, { key: N('mainsub'), x: X[0], y: 304, w: WIDE, face: 'formItalic', size: 35, align: 'center' }, { rule: [373, 322, 473, 322], width: 1.4 },
    { flow: [{ key: N('fares'), drop: 2 }, p('fares2'), p('fares3'), short, head('statuehead'), p('statue1', { indent: 0 }), p('statue2'), p('statue3'), short, head('swimhead'), p('swim', { indent: 0 }), short, head('benchhead'), p('bench', { indent: 0 }), short, head('correctionhead'), p('correction', { indent: 0 }), { line: 'double', before: 14, after: 12 }, standing('briefhead'), p('reading', { indent: 0 }), p('lanterns', { indent: 0, before: 6 }), p('fountain', { indent: 0, before: 6 }), short, standing('shiphead'), p('arrived', small), p('sailed', small), p('due', small), p('boat', small), short, standing('pricehead'), p('prices', small)], x: X[0], y: 338, w: WIDE, h: 1302, cols: 2, gap: 28, rules: true, face: 'news', size: 24, lead: 28, align: 'justify', indent: 20 },
    { rule: [816, 186, 816, H - 44], width: 1 },
    { box: [X[0], 1654, 365, 262], width: 3, double: true }, { key: N('pascoe'), x: 226.5, y: 1716, face: 'newsFat', size: 54, align: 'center' }, { key: N('pascoe2'), x: 226.5, y: 1752, face: 'formItalic', size: 28, align: 'center' }, { key: N('pascoe3'), x: 60, y: 1786, w: 333, face: 'form', size: 23, lead: 27.5, align: 'center' },
    { box: [X[1], 1654, 365, 262], width: 1.4, fill: '#1b1a20' }, { key: N('outfitters'), x: 619.5, y: 1710, face: 'formCaps', size: 29, align: 'center', track: 1, ink: '#dedacb' }, { key: N('outfitters2'), x: 619.5, y: 1784, face: 'sign', size: 68, align: 'center', track: 3, ink: '#dedacb' }, { key: N('outfitters3'), x: 453, y: 1822, w: 333, face: 'form', size: 23, lead: 28, align: 'center', ink: '#dedacb' },
    { box: [X[2], 198, COL, 268], width: 2.2 }, { key: N('foundhead'), x: 1012.5, y: 236, face: 'sign', size: 36, align: 'center', track: 5 }, { key: N('foundsub'), x: 1012.5, y: 264, face: 'formItalic', size: 23, align: 'center' }, { rule: [962, 276, 1062, 276], width: 1.2 },
    { flow: [p('ring'), thin, p('teeth'), thin, p('umbrellas')], x: 846, y: 286, w: 333, h: 196, face: 'news', size: 24, lead: 28.5, indent: 0, hang: 14 },
    { flow: [standing('smallhead'), { line: 'double', before: 3, after: 8 }, ...ADS.flatMap((k, i): Para[] => [...(i ? [thin] : []), { key: N(k), ...small }])], x: X[2], y: 481, w: COL, h: 1214, face: 'news', size: 23, align: 'justify' },
    { box: [X[2], 1708, COL, 208], width: 2.6, oxford: true }, { key: N('sims'), x: 1012.5, y: 1752, face: 'formBold', size: 26, align: 'center' }, { key: N('sims2'), x: 1012.5, y: 1850, face: 'newsFat', size: 104, align: 'center', track: 3 }, { key: N('sims3'), x: 1012.5, y: 1892, face: 'formItalic', size: 29, align: 'center' },
  ],
};

export const PAPERS: Record<string, Doc> = { 'c03.ring.tag': tag('c03.ring', { blank: ['remark'] }), 'courier.1030': courier };
