/** Case 4: what is behind the band of the wet cigarette case, and the same two papers dry. Words: strings/en/papers1.json. */
import { circle, type Kit } from '../../render/kit.ts';
import type { Block, Doc } from '../../paper/index.ts';

const C = 'find.case.card', T = 'find.case.ticket';
/** A button with four holes: the printer's stock cut for the trade. */
function button(k: Kit, x: number, y: number) { k.line(circle(x, y, 13), 1.8, .93); k.line(circle(x, y, 9.5), .8, .93); for (const a of [-3.2, 3.2]) for (const b of [-3.2, 3.2]) k.solid(circle(x + a, y + b, 1.7), .93); }

/** Visiting card: engraved name, the hotel in his own pen, because it changes. `wet`: as the river gives it back. */
export const card = (wet: boolean): Doc => ({
  id: wet ? C : 'c04.card', w: 520, h: 300, stock: 'card', tint: wet ? '#dedac6' : '#ece9dd', round: wet ? 7 : 2, seed: 'card', wear: wet ? [{ wet: .5 }, { stain: [398, 214, 118], kind: 'water' }, { stain: [96, 60, 84], kind: 'water' }] : [],
  body: [
    { draw: k => { button(k, 44, 138); button(k, 476, 138); } },
    { key: `${C}.name`, x: 260, y: 104, face: 'formCaps', size: 41, align: 'center', track: 2 }, { key: `${C}.trade`, x: 260, y: 148, face: 'formCaps', size: 25, align: 'center', track: 1.6 }, { rule: [210, 172, 310, 172], width: 1 },
    { key: `${C}.address`, x: 58, y: 238, hand: 'tarrant', size: 36, ...(wet ? { strength: .74 } : {}) },
  ],
});

const HALF = 300, H = 270;
/** One half of a return ticket. On the right a ring of dots for the conductor's punch, and nothing in it. */
function half(id: 'out' | 'return', x0: number): Block[] {
  const x = x0 + HALF / 2, n = id === 'out' ? '' : '.2', b = (k: string) => `${T}.${k}`, l = x0 + 20, r = x0 + HALF - 18;
  return [
    { key: b('company'), id: `company${n}`, x, y: 34, face: 'ticketBold', size: 20, align: 'center' }, { rule: [x0 + 16, 44, x0 + HALF - 16, 44], width: 1.5 },
    { key: b('line'), id: `line${n}`, x: l, y: 82, face: 'sign', size: 36 }, { key: b('fare'), id: `fare${n}`, x: r, y: 82, face: 'sign', size: 36, align: 'right' },
    { key: b(`${id}word`), id: `${id}.2`, x, y: id === 'out' ? 136 : 131, face: 'ticketBold', size: id === 'out' ? 42 : 27, align: 'center' }, { rule: [x0 + 16, 150, x0 + HALF - 16, 150], width: 1 },
    { key: b('date'), id: `date${n}`, x: l, y: 190, face: 'typewriter', size: 26, press: .9, ink: '#2b2a45' }, { draw: k => { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; k.solid(circle(r - 23 + Math.cos(a) * 21, 180 + Math.sin(a) * 21, 1.3), .9); } }, at: [r - 48, 155, 50, 50], id, alt: b(id) },
    { key: b('valid'), id: `valid${n}`, x: l, y: 226, face: 'formItalic', size: 23 }, { key: b('number'), id: `number${n}`, x: l, y: 255, face: 'ticketBold', size: 22, track: 1.4, press: .8, ink: '#27479a' },
  ];
}
const teeth = (k: Kit) => { for (let y = 7; y < H; y += 11.4) { k.bump(circle(HALF, y, 3.6), .7, 2); k.hole(circle(HALF, y, 2.7)); } };
/** Return ticket, two halves with a perforation. */
export const ticket = (wet: boolean): Doc => ({
  id: wet ? T : 'c04.ticket', w: 2 * HALF, h: H, stock: 'ticket', tint: wet ? '#d3cda9' : '#ddd6b0', seed: 'ticket', wear: wet ? [{ wet: .42 }, { stain: [330, 60, 96], kind: 'water' }, { stain: [72, 236, 70], kind: 'water' }] : [],
  body: [...half('out', 0), ...half('return', HALF), { draw: teeth, at: [HALF - 6, 0, 12, H], id: 'perforation', alt: T + '.perforation' }],
  back: [{ draw: teeth }, ...['small', 'small2'].map((s, i): Block => ({ key: `${T}.${s}`, id: i ? 'small.20' : 'small', x: 22 + i * HALF, y: 38, w: 258, h: 226, face: 'form', size: 18, lead: 22, align: 'left' }))],
});

export const PAPERS: Record<string, Doc> = Object.fromEntries([card(true), card(false), ticket(true), ticket(false)].map(d => [d.id, d]));
