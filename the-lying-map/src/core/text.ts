// Sheets and actions as text: one picture a sheet, so that people can read and edit them.
//
//   +---+---+---+---@     corners: + plain, @ spring
//   |   |     L*  l |     upright edges: | printed line, o fresh line, x hedge, blank nothing
//   +ooo+===+   +xxx+     level edges: === printed, ooo fresh, xxx hedge
//   | a         | j |     cells: a the postie, * the letterbox, j the Angler,
//   +---+---+---+---+            L H C the pin half of LAKE, HIGH, COLD, small letter: its other half
//   pen: 1
//   turns
//   pleat: columns 2 to 3
//   unsealed
//   long: LAKE|SIDE right of 1,0
//   spread: NOWHERE from 0,1

import { grid } from './grid.ts';
import { FRESH, HEDGE, NOTHING, PRINTED, type Action, type Pleat, type Sheet, type Word } from './types.ts';

const PINS: Record<string, Word> = { L: 'LAKE', H: 'HIGH', C: 'COLD' };
const MARK = { [NOTHING]: ' ', [PRINTED]: '|', [FRESH]: 'o', [HEDGE]: 'x' } as Record<number, string>;
const LEVEL = { [NOTHING]: '   ', [PRINTED]: '===', [FRESH]: 'ooo', [HEDGE]: 'xxx' } as Record<number, string>;
const LARGEST = 8;

export function read(text: string): Sheet {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const height = lines.findIndex((line) => !/^[+@|]/.test(line));
  const picture = height < 0 ? lines : lines.slice(0, height);
  const sheet = readPicture(picture);
  for (const line of lines.slice(picture.length)) readField(sheet, line);
  checkPleats(sheet);
  return sheet;
}

function no(message: string): never {
  throw new Error(`This sheet cannot be read: ${message}`);
}

function readPicture(picture: string[]): Sheet {
  const W = ((picture[0]?.length ?? 0) - 1) / 4;
  const H = (picture.length - 1) / 2;
  if (!Number.isInteger(W) || W < 1) no('its first line is not a row of corners like +---+---+');
  if (!Number.isInteger(H) || H < 1) no('a row of cells has no row of corners under it');
  if (W * H < 2 || W > LARGEST || H > LARGEST) no(`${W} by ${H} cells; it needs at least two cells and at most ${LARGEST} by ${LARGEST}`);
  const { edges, side } = grid({ W, H });
  const sheet: Sheet = {
    id: '', W, H, edge: new Uint8Array(edges.length), pen: 0, springs: [], slips: [], longs: [], spread: null,
    start: -1, box: -1, angler: -1, turns: false, pleats: [], sealed: true, seed: 0,
  };
  const once = (known: number, c: number, what: string) => (known < 0 ? c : no(`there are two of ${what}`));
  const halves = new Map<number, string>();

  picture.forEach((line, row) => {
    const y = Math.floor(row / 2);
    const where = (x: number) => `column ${x}, row ${y}`;
    if (line.length !== W * 4 + 1) no(`picture line ${row + 1} is ${line.length} characters long, the first is ${W * 4 + 1}`);
    if (row % 2 === 0) {
      for (let x = 0; x <= W; x++) {
        const corner = line[x * 4];
        if (corner === '@') sheet.springs.push(y * (W + 1) + x);
        else if (corner !== '+') no(`"${corner}" is no corner (picture line ${row + 1}); use + or @`);
        if (x === W) break;
        const mark = line.slice(x * 4 + 1, x * 4 + 4);
        if (y === 0 || y === H) {
          if (mark !== '---') no(`the frame has a hole (picture line ${row + 1}: "${mark}")`);
          continue;
        }
        const what = Object.keys(LEVEL).find((k) => LEVEL[+k] === mark) ?? no(`"${mark}" above ${where(x)} is no edge; use ===, ooo, xxx or three blanks`);
        sheet.edge[side[(y * W + x) * 4 + 1]] = +what;
      }
      return;
    }
    if (line[0] !== '|' || line[W * 4] !== '|') no(`the frame has a hole (picture line ${row + 1})`);
    for (let x = 0; x < W; x++) {
      const c = y * W + x;
      for (const letter of line.slice(x * 4 + 1, x * 4 + 4).replaceAll(' ', '')) {
        if (letter === 'a') sheet.start = once(sheet.start, c, 'the postie (a)');
        else if (letter === '*') sheet.box = once(sheet.box, c, 'the letterbox (*)');
        else if (letter === 'j') sheet.angler = once(sheet.angler, c, 'the Angler (j)');
        else if (!PINS[letter.toUpperCase()]) no(`"${letter}" in ${where(x)} means nothing`);
        else if (halves.has(c)) no(`two slips lie on each other in ${where(x)}`);
        else {
          halves.set(c, letter);
          if (PINS[letter]) sheet.slips.push({ word: PINS[letter], cell: c });
        }
      }
      if (x + 1 === W) continue;
      const mark = line[x * 4 + 4];
      const what = Object.keys(MARK).find((k) => MARK[+k] === mark) ?? no(`"${mark}" right of ${where(x)} is no edge; use |, o, x or a blank`);
      sheet.edge[side[c * 4]] = +what;
    }
  });

  if (sheet.start < 0) no('there is no postie (a)');
  if (sheet.box < 0) no('there is no letterbox (*)');
  if (sheet.start === sheet.box) no('the postie stands on the letterbox');
  for (const { word, cell } of sheet.slips) {
    const small = word[0].toLowerCase();
    if (cell % W === W - 1 || halves.get(cell + 1) !== small) no(`${word} in column ${cell % W}, row ${Math.floor(cell / W)} has no other half (${small}) on its right`);
    if (sheet.edge[side[cell * 4]] === PRINTED || sheet.edge[side[cell * 4]] === FRESH) no(`a line cuts ${word} in two`);
    halves.delete(cell);
    halves.delete(cell + 1);
  }
  for (const [c, letter] of halves) no(`the "${letter}" in column ${c % W}, row ${Math.floor(c / W)} has no pin half on its left`);
  return sheet;
}

const FIELDS: [RegExp, (sheet: Sheet, found: string[]) => void][] = [
  [/^id: (\S+)$/, (sheet, [, id]) => { sheet.id = id; }],
  [/^seed: (\d+)$/, (sheet, [, seed]) => { sheet.seed = +seed; }],
  [/^pen: (\d)$/, (sheet, [, pen]) => { sheet.pen = +pen; }],
  [/^turns$/, (sheet) => { sheet.turns = true; }],
  [/^unsealed$/, (sheet) => { sheet.sealed = false; }],
  [/^pleat: (columns|rows) (\d+) to (\d+)$/, (sheet, [, kind, from, to]) => { sheet.pleats.push({ columns: kind === 'columns', from: +from, to: +to }); }],
  [/^long: ([A-Z]+)\|([A-Z]+) (right of|below) (\d+),(\d+)$/, (sheet, [line, first, second, where, x, y]) => {
    const { W, H } = sheet;
    const edge = +x < W && +y < H ? grid(sheet).side[(+y * W + +x) * 4 + (where === 'below' ? 3 : 0)] : -1;
    if (edge < 0) no(`there is no edge for "${line}"`);
    if (sheet.longs.some((other) => other.edge === edge)) no(`two long names lie across one edge ("${line}")`);
    sheet.longs.push({ text: first + second, cut: first.length, edge });
  }],
  [/^spread: ([A-Z]{2,}) from (\d+),(\d+)$/, (sheet, [line, text, x, y]) => {
    if (sheet.spread) no(`there is a second spread name ("${line}")`);
    if (+y >= sheet.H || +x + text.length > sheet.W) no(`"${line}" does not fit on the sheet`);
    sheet.spread = { text, cells: Array.from(text, (_, i) => +y * sheet.W + +x + i) };
  }],
];

function readField(sheet: Sheet, line: string): void {
  for (const [pattern, use] of FIELDS) {
    const found = pattern.exec(line);
    if (found) return use(sheet, found);
  }
  no(`"${line}" is no field`);
}

function checkPleats({ W, H, pleats }: Sheet): void {
  if (pleats.length > 2) no('it has more than two pleats');
  for (const { columns, from, to } of pleats) {
    const size = columns ? W : H;
    const name = `pleat ${columns ? 'columns' : 'rows'} ${from} to ${to}`;
    if (from >= to) no(`${name} is empty`);
    if (to > size) no(`${name} is not on the sheet`);
    if (from === 0 && to === size) no(`${name} folds the whole sheet away`);
  }
  const [a, b] = pleats;
  if (b && a.columns === b.columns && a.from <= b.to && b.from <= a.to) no('two pleats touch each other');
}

export function write(sheet: Sheet): string {
  const { W, H, edge, springs, slips, longs, spread } = sheet;
  const { edges, side, uprights } = grid(sheet);
  const lines: string[] = [];
  const half = new Map<number, string>();
  for (const { word, cell } of slips) half.set(cell, word[0]).set(cell + 1, word[0].toLowerCase());
  for (let y = 0; y <= H; y++) {
    let corners = '';
    let cells = '|';
    for (let x = 0; x <= W; x++) {
      const c = y * W + x;
      corners += springs.includes(y * (W + 1) + x) ? '@' : '+';
      if (x === W) break;
      corners += y === 0 || y === H ? '---' : LEVEL[edge[side[c * 4 + 1]]];
      if (y === H) continue;
      const others = [...(c === sheet.start ? 'a' : ''), ...(c === sheet.box ? '*' : ''), ...(c === sheet.angler ? 'j' : '')];
      const middle = half.get(c) ?? others.shift() ?? ' ';
      const [after = ' ', before = ' '] = others;
      cells += before + middle + after + (x + 1 === W ? '|' : MARK[edge[side[c * 4]]]);
    }
    lines.push(corners);
    if (y < H) lines.push(cells);
  }
  if (sheet.id) lines.push(`id: ${sheet.id}`);
  if (sheet.seed) lines.push(`seed: ${sheet.seed}`);
  if (sheet.pen) lines.push(`pen: ${sheet.pen}`);
  if (sheet.turns) lines.push('turns');
  for (const { columns, from, to } of sheet.pleats) lines.push(`pleat: ${columns ? 'columns' : 'rows'} ${from} to ${to}`);
  if (!sheet.sealed) lines.push('unsealed');
  for (const { text, cut, edge: e } of longs) {
    const { a } = edges[e];
    lines.push(`long: ${text.slice(0, cut)}|${text.slice(cut)} ${e < uprights ? 'right of' : 'below'} ${a % W},${Math.floor(a / W)}`);
  }
  if (spread) lines.push(`spread: ${spread.text} from ${spread.cells[0] % W},${Math.floor(spread.cells[0] / W)}`);
  return lines.join('\n');
}

/** An action as a person writes it: `rub 5`, `draw 5`, `push 0 to 7`, `turn right`, `fold 0`, `walk 3`, `slide 3`. */
export function print(action: Action): string {
  switch (action.do) {
    case 'rub': case 'draw': return `${action.do} ${action.edge}`;
    case 'push': return `push ${action.slip} to ${action.cell}`;
    case 'turn': return `turn ${action.way === 1 ? 'right' : 'left'}`;
    case 'fold': return `fold ${action.pleat}`;
    case 'walk': case 'slide': return `${action.do} ${action.cell}`;
  }
}

export function parse(text: string): Action {
  const [, name, first, second] = /^(\w+) (\w+)(?: to (\d+))?$/.exec(text.trim()) ?? [];
  const n = /^\d+$/.test(first) ? +first : -1;
  if (name === 'push' && n >= 0 && second) return { do: 'push', slip: n, cell: +second };
  if (!second) {
    if (name === 'turn' && first === 'right') return { do: 'turn', way: 1 };
    if (name === 'turn' && first === 'left') return { do: 'turn', way: -1 };
    if (n >= 0 && (name === 'rub' || name === 'draw')) return { do: name, edge: n };
    if (n >= 0 && (name === 'walk' || name === 'slide')) return { do: name, cell: n };
    if (n >= 0 && name === 'fold') return { do: name, pleat: n };
  }
  throw new Error(`"${text}" is no action`);
}
