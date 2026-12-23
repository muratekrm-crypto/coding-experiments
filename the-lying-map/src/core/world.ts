// What the land looks like when the paper says this.

import { grid } from './grid.ts';
import { lie, type Lie } from './lie.ts';
import { BIT, COLD, FRESH, HERE, HIGH, LAKE, PRINTED, type Dir, type Sheet, type State, type Word, type World } from './types.ts';

const isLine = (what: number) => what === PRINTED || what === FRESH;

/** The line between a cell and its neighbour, as an edge number; -1 if there is none. */
export function lineTo({ near, between }: Pick<World, 'near' | 'between'>, edge: Uint8Array, c: number, d: Dir): number {
  if (near[c * 4 + d] < 0) return -1;
  const first = between[c * 8 + d * 2];
  if (isLine(edge[first])) return first;
  const last = between[c * 8 + d * 2 + 1];
  return last >= 0 && isLine(edge[last]) ? last : -1;
}

export function derive(sheet: Sheet, state: State): World {
  const { cells, edges, side } = grid(sheet);
  const paper = lie(sheet, state.shut);
  const { near, between, hidden, twin } = paper;
  const { edge, spot, slips } = state;

  const patch = new Int16Array(cells).fill(-1);
  const says: number[] = []; // names, by patch
  const todo: number[] = [];
  for (let first = 0; first < cells; first++) {
    if (hidden[first] || patch[first] >= 0) continue;
    patch[first] = says.length;
    todo.push(first);
    while (todo.length) {
      const c = todo.pop()!;
      for (let d = 0 as Dir; d < 4; d++) {
        const n = near[c * 4 + d];
        if (n < 0 || patch[n] >= 0 || lineTo(paper, edge, c, d) >= 0) continue;
        patch[n] = says.length;
        todo.push(n);
      }
    }
    says.push(0);
  }

  // Who says what where.
  const say = (bit: number, c: number) => {
    if (!bit || hidden[c]) return 0;
    says[patch[c]] |= bit;
    return 1;
  };
  say(HERE, spot);
  for (let i = 0; i < slips.length; i++) say(BIT[sheet.slips[i].word], slips[i]);
  const awake = Uint8Array.from(sheet.longs, ({ text, cut, edge: e }) => {
    if (!isLine(edge[e]) && !isLine(edge[twin[e]])) return 0;
    if (paper.gone[e]) return 0;
    const { a, b } = edges[e];
    return say(bitOf(text.slice(0, cut)), a) + 2 * say(bitOf(text.slice(cut)), b);
  });
  for (const part of spreadParts(sheet, state, paper)) say(bitOf(part.text), part.cells[0]);

  // Patches that share a name are one place, and so are their neighbours in name.
  const same = says.map((_, p) => p);
  for (const bit of [LAKE, HIGH, COLD, HERE]) {
    const first = says.findIndex((s) => s & bit);
    for (let p = first + 1; first >= 0 && p < says.length; p++) {
      if (!(says[p] & bit) || same[p] === same[first]) continue;
      const old = same[p];
      for (let q = 0; q < same.length; q++) if (same[q] === old) same[q] = same[first];
    }
  }
  const names: number[] = [];
  const number = new Map<number, number>();
  for (let p = 0; p < says.length; p++) {
    if (!number.has(same[p])) number.set(same[p], names.push(0) - 1);
    names[number.get(same[p])!] |= says[p];
  }

  const place = new Int16Array(cells).fill(-1);
  const ground = new Uint8Array(cells);
  const level = new Uint8Array(cells);
  const runs = running(sheet, state, paper);
  for (let c = 0; c < cells; c++) {
    if (hidden[c]) continue;
    place[c] = number.get(same[patch[c]])!;
    const name = names[place[c]];
    if (name & LAKE) ground[c] = name & COLD ? 2 : 1;
    if (name & HIGH) level[c] = 1;
    if (!(name & COLD)) continue;
    for (let d = 0; d < 4; d++) {
      const e = side[c * 4 + d];
      if (e < 0) continue;
      if (runs[e]) runs[e] = 2;
      if (runs[twin[e]]) runs[twin[e]] = 2;
    }
  }
  return { near, between, hidden, patch, place, names, runs, ground, level, awake };
}

const bitOf = (text: string): number => BIT[text as Word] ?? 0;

/** Every line that a chain of lines joins to a spring. */
function running(sheet: Sheet, { edge }: State, { gone, point }: Lie): Uint8Array {
  const runs = new Uint8Array(edge.length);
  if (!sheet.springs.length) return runs;
  const { edges } = grid(sheet);
  const wet = new Uint8Array(point.length);
  for (const p of sheet.springs) if (point[p] >= 0) wet[point[p]] = 1;
  for (let more = true; more; ) {
    more = false;
    for (let e = 0; e < edge.length; e++) {
      if (runs[e] || gone[e] || !isLine(edge[e])) continue;
      const p = point[edges[e].p];
      const q = point[edges[e].q];
      if (wet[p] || wet[q]) runs[e] = wet[p] = wet[q] = 1;
      else continue;
      more = true;
    }
  }
  return runs;
}

/**
 * The parts into which lines cut the spread name, as it can be read now: letters that are folded away are not read.
 * An uncut name has no parts.
 */
export function parts(sheet: Sheet, state: State): { text: string; cells: number[] }[] {
  return spreadParts(sheet, state, lie(sheet, state.shut));
}

function spreadParts({ W, H, spread }: Sheet, { edge }: State, { hidden, gone }: Lie): { text: string; cells: number[] }[] {
  if (!spread) return [];
  const { side } = grid({ W, H });
  const found = [{ text: '', cells: [] as number[] }];
  let cuts = 0;
  spread.cells.forEach((c, i) => {
    if (i > 0) {
      const e = side[(c - 1) * 4];
      if (isLine(edge[e]) && !gone[e]) {
        cuts++;
        found.push({ text: '', cells: [] });
      }
    }
    if (hidden[c]) return;
    const part = found[found.length - 1];
    part.text += spread.text[i];
    part.cells.push(c);
  });
  return cuts ? found.filter((part) => part.cells.length) : [];
}
