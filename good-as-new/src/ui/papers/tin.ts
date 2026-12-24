/**
 * The cash tin, with its lid open. There is no counter in the corner of the picture: the sum is
 * written on a strip of paper that lies in it, the last one crossed out, and what is owed is on
 * slips beside it.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { lira, number, TIN } from '../../content/ui.ts';
import { clear, hex, mix, stock } from '../look/colours.ts';
import { between, dice } from '../look/dice.ts';
import { drawing, drawn, strike } from '../look/strokes.ts';
import { steady } from '../motion.ts';
import { choosable, write } from './marks.ts';
import type { Pen } from '../look/sheet.ts';

export interface InTin {
  money: number;
  /** What was in it before, crossed out. */
  before?: number;
  owed?: readonly { to: string; sum: number; when?: string }[];
}

/** Inside of a pressed tin: a rolled rim, corners that were folded, coins and a few notes. */
function inside(pen: Pen, width: number, height: number, unit: number, money: number): void {
  const roll = dice(9);
  const u = unit;
  const rim = 11 * u;
  pen.fillStyle = hex('green_dark');
  pen.fillRect(0, 0, width, height);
  // The rim is bare where it is opened every day.
  pen.strokeStyle = mix(hex('green_dark'), hex('cream'), 0.32);
  pen.lineWidth = 2.6 * u;
  pen.strokeRect(3.5 * u, 3.5 * u, width - 7 * u, height - 7 * u);
  pen.strokeStyle = clear(hex('zinc'), 0.8);
  for (let i = 0; i < 26; i++) {
    const along = roll();
    const side = roll() < 0.5;
    pen.lineWidth = between(roll, 0.6, 2) * u;
    pen.beginPath();
    const [x, y] = side ? [along * width, roll() < 0.5 ? 3 * u : height - 3 * u] : [roll() < 0.5 ? 3 * u : width - 3 * u, along * height];
    pen.moveTo(x, y);
    pen.lineTo(x + (side ? between(roll, 5, 26) * u : 0), y + (side ? 0 : between(roll, 5, 18) * u));
    pen.stroke();
  }
  const floor = pen.createLinearGradient(0, rim, 0, height - rim);
  floor.addColorStop(0, mix(hex('zinc'), hex('soot'), 0.72));
  floor.addColorStop(0.22, mix(hex('zinc'), hex('soot'), 0.42));
  floor.addColorStop(1, mix(hex('zinc'), hex('soot'), 0.2));
  pen.fillStyle = floor;
  pen.fillRect(rim, rim, width - rim * 2, height - rim * 2);
  for (const [x, y, dx, dy] of [[rim, rim, 1, 1], [width - rim, rim, -1, 1], [rim, height - rim, 1, -1], [width - rim, height - rim, -1, -1]] as const) {
    pen.strokeStyle = clear(hex('soot'), 0.45);
    pen.lineWidth = 1.4 * u;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 13 * u * dx, y + 11 * u * dy);
    pen.stroke();
  }
  // As many notes and coins as make sense for the sum, never counted out.
  const notes = Math.min(7, Math.floor(money / 220));
  for (let i = 0; i < notes; i++) {
    pen.save();
    pen.translate(width * 0.73 + between(roll, -8, 8) * u, height * 0.4 + (i - notes / 2) * 5 * u);
    pen.rotate(between(roll, -0.12, 0.12));
    const colour = hex((['turquoise', 'rag_red', 'olive', 'purple'] as const)[i % 4]!);
    pen.shadowColor = clear(hex('soot'), 0.6);
    pen.shadowBlur = 4 * u;
    pen.shadowOffsetY = 1.5 * u;
    pen.fillStyle = mix(colour, hex('paper'), 0.55);
    pen.fillRect(-62 * u, -30 * u, 124 * u, 60 * u);
    pen.shadowColor = 'transparent';
    pen.strokeStyle = colour;
    pen.lineWidth = 1.2 * u;
    pen.strokeRect(-56 * u, -24 * u, 112 * u, 48 * u);
    for (let r = 5; r < 20; r += 4) {
      pen.beginPath();
      pen.ellipse(26 * u, 0, r * 1.1 * u, r * u, 0, 0, Math.PI * 2);
      pen.stroke();
    }
    pen.beginPath();
    for (let x = -50; x < 0; x += 5) pen.lineTo(x * u, Math.sin(x * 0.7) * 9 * u);
    pen.stroke();
    pen.restore();
  }
  const coins = Math.min(19, 3 + Math.floor(money / 45));
  for (let i = 0; i < coins; i++) {
    const [x, y] = [width * 0.75 + (roll() + roll()) * 0.5 * width * 0.19, height * 0.78 + (roll() + roll() - 1) * 0.13 * height];
    const r = between(roll, 8, 12) * u;
    const colour = roll() < 0.35 ? hex('brass') : hex('steel');
    pen.fillStyle = clear(hex('soot'), 0.5);
    pen.beginPath();
    pen.ellipse(x + 1.6 * u, y + 2.4 * u, r, r * 0.94, 0, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = colour;
    pen.beginPath();
    pen.ellipse(x, y, r, r * 0.94, 0, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = mix(colour, hex('soot'), 0.4);
    pen.lineWidth = u;
    pen.beginPath();
    pen.ellipse(x, y, r * 0.78, r * 0.73, 0, 0, Math.PI * 2);
    pen.stroke();
    pen.strokeStyle = mix(colour, hex('white'), 0.6);
    pen.beginPath();
    pen.ellipse(x, y, r * 0.95, r * 0.89, 0, 3.4, 4.9);
    pen.stroke();
  }
}

/** Stays open until somebody shuts it, the player or the game. Then `shut` comes true. */
export function openTin(desk: Desk, { money, before, owed = [] }: InTin): { shut: Promise<void>; close(): void } {
  const tin = new Paper(desk, {
    name: 'tin', turn: 0.7, sound: 'card.lay', weight: 0.7,
    sheet: { colour: hex('green_dark'), seed: 3, lift: 1.5, print: (pen, width, height, unit) => inside(pen, width, height, unit, money) },
  });
  tin.lay('below');
  const sum = new Paper(desk, {
    name: 'sum', layer: tin.text, turn: -2.4,
    sheet: { colour: stock('exercise'), seed: 91, edges: { top: 'torn', right: 'torn' }, lift: 0.5 },
  });
  const figure = h('p.pencil.figure', null, lira(money));
  sum.text.append(h('small.pencil', null, TIN.title));
  if (before !== undefined && before !== money) sum.text.append(h('p.pencil.before', null, h('s', null, number(before))));
  sum.text.append(figure);
  sum.set();
  const old = sum.text.querySelector<HTMLElement>('s');
  if (old !== null) {
    const line = drawing(strike(old.offsetWidth, old.offsetHeight, 5), 'stroke strike pencil');
    old.append(line);
    desk.motion.run(line, 'draw', 110, steady, (t) => drawn(line, t));
    write(desk, figure, lira(money), 180);
    desk.sound('pencil.write', figure, 0.3);
    if (money > (before ?? 0)) desk.sound('coin.drop', tin.element, Math.min(1, (money - (before ?? 0)) / 300));
  }
  owed.slice(0, 3).forEach(({ to, sum: owes, when }, i) => {
    const slip = new Paper(desk, {
      name: `slip s${i}`, layer: tin.text, turn: [3, -1.5, 2][i]!,
      sheet: { colour: stock(i % 2 === 0 ? 'copy' : 'till'), seed: 30 + i, edges: { bottom: 'torn' }, lift: 0.45 },
    });
    slip.text.append(h('small.typed', null, TIN.owed), h('p.pencil', { lang: 'tr' }, `${to}: ${lira(owes)}`));
    if (when !== undefined) slip.text.append(h('p.pencil.when', null, when));
    slip.set();
  });
  // Masking tape at the side, as everywhere, with what one can do about it.
  const strip = new Paper(desk, { name: 'shuts', layer: tin.text, turn: 2.6, sheet: { colour: stock('copy'), seed: 82, edges: { left: 'torn', right: 'torn' }, lift: 0.5 } });
  const line = h('p.pencil.pull', null, h('span', null, TIN.shut));
  strip.text.append(line);
  strip.set();
  let settle!: () => void;
  const shut = new Promise<void>((resolve) => { settle = resolve; });
  const close = () => {
    if (tin.gone) return;
    tin.away('below');
    settle();
  };
  choosable(desk, line, TIN.shut, close, { on: line.firstChild as HTMLElement, seed: 15 });
  tin.take({ keys: 'list', takesMouse: true, back: close });
  return { shut, close };
}
