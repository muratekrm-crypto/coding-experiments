/** Rows and columns with rules between them. Figures stand below each other, a click on a head sorts, arrow keys walk through the rows. */
import { Component, type ComponentChildren } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { cue } from '../cues';
import { ScrollArea } from './scroll';

export interface Column<Row> {
  id: string;
  head: string;
  /** Longer words for the head, while one points at it. */
  hint?: string;
  /** Figures stand to the right. */
  align?: 'left' | 'right';
  /** CSS width; one column should go without and take the rest. */
  width?: string;
  cell(row: Row): ComponentChildren;
  /** What to sort by. Without it the column cannot be sorted. */
  value?(row: Row): number | string;
}

export interface TableProps<Row> {
  rows: readonly Row[];
  /** Keep them outside the component, or in useMemo: a new list draws every row again. */
  columns: readonly Column<Row>[];
  keyOf(row: Row): string;
  /** What the table shows, for a screen reader. */
  label: string;
  /** Headline above the rows that belong together. The rows have to come in that order. Not shown while sorted by a column. */
  groupOf?(row: Row): string;
  /** Rows that stand out. */
  marked?(row: Row): boolean;
  /** Gets the focus when its page opens. */
  first?: boolean;
  /** Said when there are no rows. */
  empty: ComponentChildren;
}

interface Sorting {
  id: string;
  down: boolean;
}

export function sortRows<Row>(rows: readonly Row[], value: (row: Row) => number | string, down: boolean): Row[] {
  const compare = (a: Row, b: Row) => {
    const [x, y] = [value(a), value(b)];
    return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en');
  };
  return rows.toSorted((a, b) => (down ? compare(b, a) : compare(a, b)));
}

export function Table<Row>({ rows, columns, keyOf, label, groupOf, marked, first, empty }: TableProps<Row>) {
  const body = useRef<HTMLTableElement>(null);
  const [sorting, setSorting] = useState<Sorting | null>(null);
  const sorted = useMemo(() => {
    const value = columns.find(({ id }) => id === sorting?.id)?.value;
    return value ? sortRows(rows, value, sorting?.down ?? false) : rows;
  }, [rows, columns, sorting]);

  /** Figures begin with the largest, words with A; the third click brings the first order back. */
  const sortBy = (column: Column<Row>, element: Element) => {
    const downFirst = column.align === 'right';
    cue('flip', { value: 1, where: element });
    setSorting((now) => (now?.id !== column.id ? { id: column.id, down: downFirst } : now.down === downFirst ? { id: column.id, down: !downFirst } : null));
  };

  const lines: ComponentChildren[] = [];
  let group: string | undefined;
  for (const row of sorted) {
    const next = sorting ? undefined : groupOf?.(row);
    if (next !== undefined && next !== group) {
      lines.push(
        <tr key={`group ${next}`} class="table-group">
          <td class="table-edge" />
          <th colSpan={columns.length} scope="colgroup">
            {next}
          </th>
        </tr>,
      );
    }
    group = next;
    lines.push(<Line key={keyOf(row)} row={row} columns={columns} marked={marked?.(row) ?? false} />);
  }

  return (
    <ScrollArea class="table-area">
      <table ref={body} class="table" aria-label={label} onKeyDown={(event) => walk(event, body.current)}>
        <colgroup>
          <col style={{ width: 'var(--edge)' }} />
          {columns.map(({ id, width }) => (
            <col key={id} style={{ width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <td class="table-edge" />
            {columns.map((column) => {
              const { id, head, hint, align, value } = column;
              const direction = sorting?.id === id ? (sorting.down ? 'descending' : 'ascending') : undefined;
              return (
                <th key={id} scope="col" data-align={align} aria-sort={direction}>
                  {value ? (
                    <button type="button" class="table-sort" data-hint={hint} onClick={(event) => sortBy(column, event.currentTarget)}>
                      {head}
                      <svg viewBox="0 0 8 8" aria-hidden="true">
                        <path d={direction === 'ascending' ? 'M4 1l3.5 6h-7Z' : 'M4 7L.5 1h7Z'} />
                      </svg>
                    </button>
                  ) : (
                    <span data-hint={hint}>{head}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody data-first={first || undefined}>{lines}</tbody>
      </table>
      {rows.length > 0 && <div class="table-blank" />}
      {rows.length === 0 && <div class="table-empty">{empty}</div>}
    </ScrollArea>
  );
}

interface LineProps<Row> {
  row: Row;
  columns: readonly Column<Row>[];
  marked: boolean;
}

/** Drawn again only when its own row is another object: an order list has 180 of them. */
class Line<Row> extends Component<LineProps<Row>> {
  override shouldComponentUpdate({ row, columns, marked }: LineProps<Row>): boolean {
    return row !== this.props.row || columns !== this.props.columns || marked !== this.props.marked;
  }

  override render({ row, columns, marked }: LineProps<Row>) {
    return (
      <tr class="table-row" data-marked={marked || undefined}>
        <td class="table-edge" />
        {columns.map(({ id, align, cell }, i) =>
          i === 0 ? (
            <th key={id} scope="row" data-align={align}>
              {cell(row)}
            </th>
          ) : (
            <td key={id} data-align={align}>
              {cell(row)}
            </td>
          ),
        )}
      </tr>
    );
  }
}

const STOPS = 'button, input, [tabindex="0"]';

/** Up and down go to the same place in the next row, a page at a time with the page keys. */
function walk(event: KeyboardEvent, table: HTMLTableElement | null): void {
  const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -8, PageDown: 8, Home: -Infinity, End: Infinity }[event.code];
  const cell = (event.target as Element).closest('td, th');
  if (!step || !cell || !table || event.ctrlKey || event.altKey) return;
  const column = [...(cell.parentElement?.children ?? [])].indexOf(cell);
  const stops = [...table.querySelectorAll('tr')].flatMap((row) => row.children[column]?.querySelector<HTMLElement>(STOPS) ?? []);
  const now = stops.findIndex((stop) => cell.contains(stop));
  const next = stops[Math.min(stops.length - 1, Math.max(0, now + step))];
  if (!next) return;
  event.preventDefault();
  next.focus({ preventScroll: true });
  next.closest('tr')?.scrollIntoView({ block: 'nearest' });
}
