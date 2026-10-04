/**
 * Keyboard movement in a sectioned grid (emoji picker: "Recent", "Smileys", … each laid out in
 * rows of `columns`). Items are addressed by a flat index across sections. Left/Right move by
 * one item, Up/Down move to the same column of the previous/next visual row — crossing section
 * boundaries and clamping to the last item of shorter rows. Home/End jump to the ends.
 */
export type GridKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

interface Cell {
  row: number;
  col: number;
}

function layout(sectionSizes: readonly number[], columns: number) {
  const cells: Cell[] = [];
  const rows: number[][] = [];
  for (const size of sectionSizes) {
    for (let i = 0; i < size; i++) {
      const col = i % columns;
      if (col === 0) rows.push([]);
      rows[rows.length - 1]!.push(cells.length);
      cells.push({ row: rows.length - 1, col });
    }
  }
  return { cells, rows };
}

export function gridMove(
  sectionSizes: readonly number[],
  columns: number,
  index: number,
  key: GridKey,
): number {
  const total = sectionSizes.reduce((a, b) => a + b, 0);
  if (total === 0) return -1;
  const current = Math.min(Math.max(index, 0), total - 1);
  switch (key) {
    case 'ArrowLeft':
      return Math.max(0, current - 1);
    case 'ArrowRight':
      return Math.min(total - 1, current + 1);
    case 'Home':
      return 0;
    case 'End':
      return total - 1;
    case 'ArrowUp':
    case 'ArrowDown': {
      const { cells, rows } = layout(sectionSizes, Math.max(1, columns));
      const cell = cells[current]!;
      const targetRow = cell.row + (key === 'ArrowDown' ? 1 : -1);
      const row = rows[targetRow];
      if (!row) return current;
      return row[Math.min(cell.col, row.length - 1)]!;
    }
  }
}
