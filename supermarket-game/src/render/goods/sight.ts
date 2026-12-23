/**
 * Which units of a slot one can see at all, and what keeps the light from each of them. Worked out from the row as it
 * really stands, so a hole at the front lets light and looks in. Plain numbers, no three.js.
 */
import type { Packing } from '../../shared/packing';

/** How much of a unit there is to see. */
export const RANK = {
  /** Its front or its side is free: always there, and in the good version from near. */
  open: 0,
  /** Only its top can be seen, over those before it. */
  top: 1,
  /** Right behind the first row: seen between two tins, and only by who stands close. */
  behind: 2,
  /** Nobody can see it. */
  hidden: 3,
} as const;
export type Rank = (typeof RANK)[keyof typeof RANK];

/** What borders on a slot at one side: how far the goods there keep away, and how high they stand from the front to the back. */
export interface Edge {
  gap: number;
  /** Nearest first; `until` is the depth behind the front edge at which this stretch ends. */
  stretches: readonly { until: number; h: number }[];
}
/** The side of a shelf. */
export const PANEL: Edge = { gap: 0, stretches: [{ until: Infinity, h: Infinity }] };
export const NOTHING: Edge = { gap: 1, stretches: [] };

export interface Room {
  w: number;
  d: number;
  /** Metres up to the board above; null if there is none. */
  h: number | null;
  left: Edge;
  right: Edge;
}

export interface Size {
  w: number;
  d: number;
  h: number;
  /** Above this height it grows narrower, `h` unless given. */
  shoulder?: number;
}

export interface Seen {
  /** Index into the places of the packing. */
  place: number;
  rank: Rank;
  /** Metres from the front edge of the board back to its middle. */
  depth: number;
  /** Metres from its foot up to the board above, NO_BOARD if there is none. */
  ceiling: number;
  /** How high above its foot the goods before it keep the light away; 0 or less: nothing stands before it. */
  cover: number;
  /** Metres from its middle forward to the back of what covers it, or to the front edge. */
  reach: number;
  /** 0 free to 1: something as high as itself stands close beside it. */
  left: number;
  right: number;
  /** The place in front of its neighbour is free: light falls on its corner although it is covered itself. */
  cornerLeft: boolean;
  cornerRight: boolean;
  /** Something stands on it. */
  isUnder: boolean;
}

/** The dark behind the last unit one sees of a column: from board to board, `depth` behind the front edge. */
export interface Curtain {
  /** 0 to 1: how far something beside it keeps the light out. Next to a free place light falls behind the goods. */
  left: number;
  right: number;
  x: number;
  w: number;
  depth: number;
  cover: number;
  reach: number;
}

export interface Sight {
  /** All of them by rank, what is hidden last. */
  units: Seen[];
  /** The first so many can be seen, and of those the first so many from the front or the side. */
  visible: number;
  open: number;
  /** From however far: without those right behind the first row. */
  always: number;
  curtains: Curtain[];
  /** What the neighbours of this slot find beside them. */
  left: Edge;
  right: Edge;
}

export const NO_BOARD = 9;
/** Beyond this gap to the side light passes as if nothing stood there. */
const WIDE = 0.08;
/** A top further back than this many times the air above it is a hair line in the dark. */
const OVER = 3.2;
const EPSILON = 1e-4;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Row, column and layer (0 is the lowest) of a place. */
export function cellOf({ columns, layers }: Packing, place: number): { row: number; column: number; layer: number } {
  const inRow = place % (columns * layers);
  return { row: Math.floor(place / (columns * layers)), column: Math.floor(inRow / layers), layer: layers - 1 - (inRow % layers) };
}

/** The height of an edge at this depth, and the highest it reaches up to there. */
function beside({ stretches }: Edge, depth: number): [here: number, before: number] {
  let before = 0;
  for (const { until, h } of stretches) {
    before = Math.max(before, h);
    if (depth <= until) return [h, before];
  }
  return [0, before];
}

export function sightOf(packing: Packing, item: Size, taken: readonly number[], room: Room): Sight {
  const { columns, rows, places } = packing;
  /** How high the goods stand, by row and column. */
  const heights = new Float64Array(rows * columns);
  const at = (row: number, column: number) => heights[row * columns + column] as number;
  for (const place of taken) {
    const { row, column, layer } = cellOf(packing, place);
    heights[row * columns + column] = Math.max(at(row, column), (layer + 1) * item.h);
  }
  const zOf = (row: number) => places[row * columns * packing.layers]?.z ?? 0;
  const slack = room.w / Math.max(1, columns) - item.w;
  const top = room.h ?? NO_BOARD;
  /** The fold of a bag and the neck of a bottle hide what is behind them, but light gets past. */
  const narrow = item.h - (item.shoulder ?? item.h);

  const units: Seen[] = [];
  for (const place of taken) {
    const { row, column, layer } = cellOf(packing, place);
    const foot = layer * item.h;
    const head = foot + item.h;
    const depth = -zOf(row);

    let [cover, reach] = [0, depth];
    for (let before = 0; before < row; before++) {
      if (at(before, column) < cover + EPSILON) continue;
      cover = at(before, column);
      reach = depth + zOf(before) - item.d / 2;
    }
    const rowDepth = row > 0 ? zOf(row - 1) - zOf(row) : 0;
    const sideOf = (step: -1 | 1): [share: number, before: number, corner: boolean] => {
      const next = column + step;
      if (next < 0 || next >= columns) {
        const edge = step < 0 ? room.left : room.right;
        const [here, before] = beside(edge, depth);
        return [clamp((here - foot) / item.h) * clamp(1 - (slack / 2 + edge.gap) / WIDE), before, row > 0 && beside(edge, depth - rowDepth)[0] < head - item.h / 2];
      }
      let before = 0;
      for (let r = 0; r <= row; r++) before = Math.max(before, at(r, next));
      return [clamp((at(row, next) - foot) / item.h) * clamp(1 - slack / WIDE), before, row > 0 && at(row - 1, next) < head - item.h / 2];
    };
    const [[left, beforeLeft, cornerLeft], [right, beforeRight, cornerRight]] = [sideOf(-1), sideOf(1)];
    const isUnder = head < at(row, column) - EPSILON;

    let rank: Rank = RANK.hidden;
    if (head > cover + EPSILON || head > beforeLeft + EPSILON || head > beforeRight + EPSILON) rank = RANK.open;
    else if (!isUnder && (room.h === null || (top - head) * OVER > depth - item.d / 2)) rank = RANK.top;
    else if (row === 0 || at(row - 1, column) >= head - EPSILON) {
      // Behind the first row, unless that one is covered itself.
      let first = 0;
      while (first < row && at(first, column) < EPSILON) first++;
      if (row === first + 1) rank = RANK.behind;
    }
    units.push({ place, rank, depth, ceiling: top - (room.h === null ? 0 : foot), cover: (cover > 0 ? cover - narrow : 0) - foot, reach, left, right, cornerLeft, cornerRight, isUnder });
  }

  const curtains: Curtain[] = [];
  const lastSeen = new Int32Array(columns).fill(-1);
  const last = new Int32Array(columns).fill(-1);
  for (const { place, rank } of units) {
    const { row, column } = cellOf(packing, place);
    last[column] = Math.max(last[column] as number, row);
    if (rank !== RANK.hidden) lastSeen[column] = Math.max(lastSeen[column] as number, row);
  }
  for (let column = 0; column < columns; column++) {
    const row = lastSeen[column] as number;
    if (row < 0 || room.h === null) continue;
    let [cover, reach] = [0, 0];
    // Behind hidden goods nobody looks; behind the last ones is the back of the shelf.
    const depth = (last[column] as number) > row ? item.d / 2 - zOf(row) + 0.003 : room.d - 0.002;
    for (let r = 0; r <= row; r++) {
      if (at(r, column) < cover - EPSILON || at(r, column) === 0) continue;
      cover = at(r, column);
      reach = depth + zOf(r) - item.d / 2;
    }
    const closed = (step: -1 | 1) => {
      const next = column + step;
      if (next < 0 || next >= columns) return clamp(beside(step < 0 ? room.left : room.right, -zOf(row))[0] / Math.max(cover, item.h));
      return clamp(at(row, next) / Math.max(cover, item.h));
    };
    curtains.push({ left: closed(-1), right: closed(1), x: ((column + 0.5) / columns - 0.5) * room.w, w: room.w / columns, depth, cover: cover > 0 ? cover - narrow : 0, reach });
  }

  const edge = (column: number): Edge => ({
    gap: slack / 2,
    stretches: Array.from({ length: columns > 0 ? rows : 0 }, (_, row) => ({ until: item.d / 2 - zOf(row), h: at(row, column) })),
  });
  const upTo = (limit: Rank) => units.filter(({ rank }) => rank < limit).length;
  return {
    units: units.toSorted((a, b) => a.rank - b.rank || a.place - b.place),
    visible: upTo(RANK.hidden), open: upTo(RANK.top), always: upTo(RANK.behind),
    curtains, left: edge(0), right: edge(columns - 1),
  };
}
