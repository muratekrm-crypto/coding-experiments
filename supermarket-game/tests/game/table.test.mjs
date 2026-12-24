import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { insideOf } from '../../src/sim/state/shop.ts';
import { missingChange } from '../../src/sim/state/tills.ts';
import { smallestChange } from '../../src/shared/coins.ts';
import { keyOf, SEVEN } from '../till/shop.mjs';
import { before, hold, measure, openShop, PEAS, pieceOf, put, slotAt, standing, TEA, TINS } from './table.mjs';

const tap = (code) => (shop) => {
  shop.down(code);
  return () => shop.up(code);
};
const [LEFT, RIGHT, E, Q] = ['MouseLeft', 'MouseRight', 'KeyE', 'KeyQ'].map(tap);
const clean = (shop) => {
  const { hands } = shop.state.player;
  for (const carton of Object.values(shop.state.shop.cartons)) if (carton.at.where === 'hands') carton.at = { where: 'floor', x: 9, y: 0, z: -6, heading: 0 };
  Object.assign(hands, { left: null, right: null });
  shop.empty();
  shop.run(0.1);
};
const atTill = (shop) => {
  clean(shop);
  shop.empty();
  const { counter } = shop;
  shop.place(counter.x, counter.z - 1.2, { x: counter.x, y: 0.9, z: counter.z - 0.3 });
  shop.frame();
};
const serving = (shop, names = SEVEN, payer = {}) => {
  atTill(shop);
  if (!shop.state.tills[shop.counter.id].operator && shop.state.tills[shop.counter.id].operator !== 0) shop.tap('KeyE');
  shop.run(0.5);
  shop.visitor(names, payer);
  shop.until('goods', () => shop.till.belt.length === names.length);
  shop.run(0.8);
};
const paying = (shop, payer) => {
  serving(shop, SEVEN.slice(0, 3), payer);
  while (shop.stage() === 'goods') shop.press('MouseLeft', 0.5);
  shop.until('money', () => shop.stage() !== 'purse');
  shop.run(1);
};
const A = (shop) => slotAt(shop, 2, 0);
const B = (shop) => slotAt(shop, 2, 1);
const clearRow = (shop) => {
  clean(shop);
  for (const level of [0, 1, 2, 3]) for (const column of [0, 1]) put(shop, slotAt(shop, level, column), null, 0);
};

/** What it is called; what has to be so; the press; the event that shows that the next one was taken; and that next press with its event. */
const ACTIONS = [
  ['Take a carton', (s) => { clean(s); standing(s); s.run(0.3); }, LEFT, { next: E, takes: 'carton.opened' }],
  ['Put it down (right)', (s) => { clean(s); hold(s, PEAS, 12); s.place(4, -1.7, { x: 4, y: 0, z: -2.7 }); s.run(0.3); }, RIGHT, { next: LEFT, takes: 'carton.taken' }],
  ['Put it down (Q)', (s) => { clean(s); hold(s, PEAS, 12); s.place(4, -1.7, { x: 4, y: 1.2, z: -2.7 }); s.run(0.3); }, Q],
  ['Open, in the hands (E)', (s) => { clean(s); hold(s, PEAS, 12, false); s.place(4, -1.7, { x: 4, y: 0, z: -2.7 }); s.run(0.3); }, E],
  ['Open, at the shelf', (s) => { clearRow(s); hold(s, PEAS, 12, false); before(s, A(s)); s.run(0.3); }, LEFT, { next: LEFT, takes: 'slot.poured' }],
  ['Pour one', (s) => { clearRow(s); hold(s, PEAS, 12); before(s, A(s)); s.run(0.3); }, LEFT, { next: LEFT, takes: 'slot.poured' }],
  ['Take one back', (s) => { clearRow(s); put(s, A(s), PEAS, 9); hold(s, PEAS, 5); before(s, A(s)); s.run(0.3); }, RIGHT, { next: LEFT, takes: 'slot.poured' }],
  ['Flatten', (s) => { clearRow(s); hold(s, PEAS, 0); before(s, A(s)); s.run(0.3); }, LEFT],
  ['Cardboard into the cage', (s) => { clean(s); const cage = pieceOf(s, 'cardboard_cage'); s.state.player.hands.left = { kind: 'cards', count: 3 }; s.place(cage.x, cage.z + 1, { x: cage.x, y: 0.8, z: cage.z }); s.run(0.4); }, LEFT],
  ['Keep a place', (s) => { clearRow(s); hold(s, PEAS, 12); before(s, A(s)); s.run(0.3); }, E],
  ['Face up', (s) => { clearRow(s); put(s, A(s), PEAS, 20, 14); before(s, A(s)); s.run(0.3); }, LEFT],
  ['Take all onto a tray', (s) => { clearRow(s); put(s, A(s), PEAS, 20); before(s, A(s)); s.run(0.3); }, RIGHT, { next: LEFT, takes: 'slot.poured' }],
  ['Set out', (s) => { clearRow(s); put(s, A(s), PEAS, 20); before(s, A(s)); s.run(0.3); s.tap('MouseRight'); s.run(0.8); before(s, B(s)); s.run(0.2); }, LEFT, { next: RIGHT, takes: 'slot.swept' }],
  ['Change places', (s) => { clearRow(s); put(s, A(s), PEAS, 20); put(s, B(s), TEA, 12); before(s, A(s)); s.run(0.3); s.tap('MouseRight'); s.run(0.8); before(s, B(s)); s.run(0.2); }, LEFT],
  ['A price, one notch', (s) => { clearRow(s); put(s, A(s), PEAS, 20); before(s, A(s), { up: -0.021, out: 0.01 }); s.run(0.3); }, (s) => void s.turn(1), { next: (s) => void s.turn(1), takes: 'price.changed' }],
  ['A price, five notches', (s) => { clearRow(s); put(s, A(s), PEAS, 20); before(s, A(s), { up: -0.021, out: 0.01 }); s.run(0.3); }, (s) => void s.turn(5)],
  ['The sign: open', (s) => { clean(s); s.state.clock.phase = 'morning'; s.place(6.5, -1.2, { x: 6.5, y: 1.74, z: 0.2 }); s.run(0.2); }, LEFT, { next: LEFT, takes: 'phase.changed' }],
  ['A lamp, by its switch', (s) => { clean(s); const [one] = [...s.player.things.of('switch').boxes(s.app.ctx, 1)]; s.place(one.x + Math.sin(one.heading), one.z + Math.cos(one.heading), one); s.run(0.2); }, E],
  ['The radio', (s) => { clean(s); const [one] = [...s.player.things.of('radio').boxes(s.app.ctx, 1)]; s.place(one.x, one.z + 1.2, one); s.run(0.2); }, LEFT],
  ['Opera glasses, up', (s) => { clean(s); s.place(4, -1.7, { x: 4, y: 1.6, z: -6 }); s.run(0.3); }, tap('KeyV'), { next: tap('KeyV'), takes: null }],
  ['Step behind the counter', (s) => { atTill(s); if (s.till.operator !== null) s.tap('KeyE'); s.run(0.6); }, E],
  ['Step away', (s) => { atTill(s); if (s.till.operator === null) s.tap('KeyE'); s.run(0.6); }, E],
  ['Scan one', (s) => serving(s), LEFT, { next: LEFT, takes: 'till.rung' }],
  ['Give a coin (key)', (s) => paying(s, { way: 'round' }), (s) => tap(keyOf(smallestChange(missingChange(s.visit))[0]))(s), { next: tap('Digit1'), takes: 'till.given' }],
  ['Take a coin back', (s) => { paying(s, { way: 'round' }); s.press('Digit1', 0.6); }, RIGHT],
  ['Hand over the change', (s) => { paying(s, { way: 'round' }); s.count(); s.run(0.6); }, tap('Space')],
  ['Hand over too little', (s) => { paying(s, { way: 'round' }); s.press('Digit1', 0.6); }, tap('Space')],
  ['Lay the card in', (s) => paying(s, { way: 'card' }), LEFT],
  ['Type a figure', (s) => { serving(s, SEVEN.slice(0, 3)); s.till.belt[0].torn = true; s.press('MouseLeft', 0.5); }, tap('Digit1')],
  /* refused */
  ['Take, at the lower one of a pile', (s) => { clean(s); const low = standing(s); const other = Object.values(s.state.shop.cartons).find((c) => c !== low); other.at = { where: 'floor', x: 4, y: insideOf(low).h, z: -2.6, heading: 0 }; s.run(0.3); s.lookAt(4, 0.1, -2.5); s.run(0.2); }, LEFT],
  ['No: hands full', (s) => { clean(s); hold(s, PEAS, 12); s.run(0.1); standing(s, { product: TINS }); s.run(0.3); }, LEFT],
  ['No: another product', (s) => { clearRow(s); put(s, A(s), TEA, 5); hold(s, PEAS, 12); before(s, A(s)); s.run(0.3); }, LEFT],
  ['No: the place is full', (s) => { clearRow(s); put(s, A(s), PEAS, 99); hold(s, PEAS, 12); before(s, A(s)); s.run(0.3); }, LEFT],
  ['No: cheaper than 5 cents', (s) => { clearRow(s); put(s, A(s), PEAS, 20); s.app.ctx.do({ type: 'price.set', product: PEAS, price: 5 }); before(s, A(s), { up: -0.021, out: 0.01 }); s.run(0.3); }, (s) => void s.turn(-1)],
  ['No: a press at nothing', (s) => { clean(s); s.place(4, -1.7, { x: 4, y: 2.4, z: -6 }); s.run(0.3); }, LEFT],
  ['No: serve from the front', (s) => { atTill(s); if (s.till.operator !== null) s.tap('KeyE'); const { counter } = s; s.place(counter.x, counter.z + 1.3, { x: counter.x, y: 0.8, z: counter.z }); s.run(0.3); }, E],
  ['No: give, but nobody pays', (s) => serving(s), tap('Digit3')],
];

const GAPS = [1, 2, 3, 4, 6, 8, 10, 13, 16, 20, 25, 30, 40, 50, 60, 80, 100, 130];

it('the table', async () => {
  const rows = [];
  const only = process.env.ONLY;
  for (const [name, prepare, press, { next, takes } = {}] of ACTIONS) {
    if (only && !name.includes(only)) continue;
    const row = { name };
    rows.push(row);
    const shop = await openShop();
    try {
      prepare(shop);
      Object.assign(row, measure(shop, press));
      if (next && takes) {
        for (const gap of GAPS) {
          prepare(shop);
          const release = press(shop);
          for (let i = 1; i < Math.max(2, gap); i++) shop.frame();
          release?.();
          shop.frame();
          const from = shop.events.length;
          const up = next(shop);
          for (let i = 0; i < 3; i++) shop.frame();
          up?.();
          if (shop.events.slice(from).some(({ type }) => type === takes)) {
            row.next = Math.round(((Math.max(2, gap) + 1) / 60) * 1000);
            break;
          }
          shop.run(1);
        }
      }
      row.aim = shop.prompt && `${shop.prompt.title} | ${shop.prompt.offers.map(({ verb, unless }) => verb + (unless ? ` (${unless})` : '')).join(', ')}`;
    } catch (error) {
      row.error = error.message.split('\n')[0];
    }
  }
  const line = (cells) => cells.map((cell, i) => String(cell ?? '–').padEnd([32, 7, 7, 34, 8, 8, 8, 8, 60][i] ?? 10)).join('');
  const out = [line(['Action', 'moves', 'words', 'first sound', 'things', 'hands', 'last ♪', 'next', 'events'])];
  for (const row of rows) out.push(row.error ? `${row.name.padEnd(32)}!! ${row.error}` : line([row.name, row.first, row.words, row.sound && `${row.sound.ms} ${row.sound.sound}`, row.things, row.hands, row.lastSound, row.next, [...new Set(row.events)].join(' ').slice(0, 90), row.aim]));
  if (process.env.TABLE) writeFileSync(process.env.TABLE, out.join('\n') + '\n');
  console.log(out.join('\n'));
  expect(rows.length).toBeGreaterThan(0);
}, 600_000);
