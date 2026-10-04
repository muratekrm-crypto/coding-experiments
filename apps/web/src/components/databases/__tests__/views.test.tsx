import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import {
  dataTransfer,
  installDomPolyfills,
  orgMock,
  renderWithProviders,
  USER_ID,
} from '@/components/docs/__tests__/harness';
import type { Board, Database, DatabaseProperty, DatabaseRow, DatabaseView } from '../model';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/docs',
}));
vi.mock('@/lib/org/org-provider', () => ({
  useOrg: () => orgMock,
  useOrgId: () => orgMock.org.organizationId,
  orgKeys: { members: (o: string) => ['org', o, 'members'] },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtimeRoom: () => undefined,
  useInvalidateOn: () => undefined,
}));
vi.mock('@/lib/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: USER_ID, name: 'Ada' } }),
}));
// Render every row (jsdom has no layout for the virtualizer to measure).
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: () => number }) => ({
    getVirtualItems: () =>
      Array.from({ length: count }, (_, i) => ({
        index: i,
        key: i,
        start: i * estimateSize(),
        size: estimateSize(),
      })),
    getTotalSize: () => count * estimateSize(),
    scrollToIndex: () => undefined,
  }),
}));
const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('@/lib/api/client', async (orig) => ({
  ...(await orig<typeof ClientModule>()),
  http,
}));

const { TableView } = await import('../table-view');
const { BoardView } = await import('../board-view');

const DB = 'db-1';
const ts = '2026-01-01T00:00:00.000Z';
function prop(
  id: string,
  type: DatabaseProperty['type'],
  extra: Partial<DatabaseProperty> = {},
): DatabaseProperty {
  return {
    id,
    databaseId: DB,
    name: id[0]!.toUpperCase() + id.slice(1),
    type,
    isTitle: false,
    config: {},
    position: 0,
    createdAt: ts,
    updatedAt: ts,
    ...extra,
  };
}
const title = prop('name', 'text', { isTitle: true });
const status = prop('status', 'select', {
  position: 1,
  config: {
    options: [
      { id: 'todo', name: 'Todo', color: 'gray' },
      { id: 'done', name: 'Done', color: 'green' },
    ],
  },
});
const points = prop('points', 'number', { position: 2 });
const ok = prop('ok', 'checkbox', { position: 3 });
const COLUMNS = [title, status, points, ok];

function row(id: string, t: string, values: DatabaseRow['values'] = {}): DatabaseRow {
  return {
    id,
    databaseId: DB,
    title: t,
    values: { ok: false, ...values },
    position: 0,
    createdById: null,
    createdAt: ts,
    updatedAt: ts,
    archivedAt: null,
  };
}
const ROWS = [
  row('r1', 'Write spec', { status: 'todo', points: 3 }),
  row('r2', 'Build UI'),
  row('r3', 'Ship'),
];
const view: DatabaseView = {
  id: 'v1',
  databaseId: DB,
  name: 'Table',
  type: 'table',
  position: 0,
  createdAt: ts,
  updatedAt: ts,
  config: {
    filters: [],
    filterMatch: 'all',
    sorts: [],
    hiddenPropertyIds: [],
    propertyOrder: [],
    columnWidths: {},
    groupByPropertyId: 'status',
  },
};
const db: Database = {
  id: DB,
  documentId: 'doc-1',
  spaceId: 's',
  parentId: null,
  title: 'Tasks',
  icon: null,
  archivedAt: null,
  canEdit: true,
  properties: COLUMNS,
  views: [view],
  createdAt: ts,
  updatedAt: ts,
};
const actions = {
  edit: vi.fn(),
  add: vi.fn(),
  sort: vi.fn(),
  filter: vi.fn(),
  hide: vi.fn(),
  move: vi.fn(),
  remove: vi.fn(),
  createOption: vi.fn(async () => null),
};
const params = { viewId: 'v1', filters: '[]', filterMatch: 'all', sorts: '[]' };

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.clearAllMocks();
  http.get.mockImplementation(async (path: string) => {
    if (path.endsWith('/members'))
      return { data: [], pageInfo: { nextCursor: null, hasMore: false } };
    if (path.endsWith('/rows'))
      return { data: ROWS, pageInfo: { nextCursor: null, hasMore: false } };
    if (path.endsWith('/board')) return { data: BOARD };
    throw new Error(`unexpected GET ${path}`);
  });
});

const cell = (r: number, c: number) =>
  document.querySelector<HTMLElement>(`[data-cell="${r}:${c}"]`)!;
const active = () => (document.activeElement as HTMLElement | null)?.dataset.cell;

function renderTable(onOpenRow = vi.fn()) {
  renderWithProviders(
    <TableView
      db={db}
      view={view}
      params={params}
      columns={COLUMNS}
      canEdit
      onOpenRow={onOpenRow}
      actions={actions}
    />,
  );
  return onOpenRow;
}

describe('TableView (WAI-ARIA grid)', () => {
  it('renders grid semantics with labelled columns and one tab stop', async () => {
    renderTable();
    const grid = await screen.findByRole('grid', { name: 'Tasks' });
    expect(grid).toHaveAttribute('aria-rowcount', '4');
    expect(grid).toHaveAttribute('aria-colcount', '4');
    expect(
      within(grid)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Name', 'Status', 'Points', 'Ok']);
    await screen.findByText('Write spec');
    const rows = within(grid).getAllByRole('row');
    expect(rows[1]).toHaveAttribute('aria-rowindex', '2');
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    expect(within(rows[1]!).getAllByRole('gridcell')[3]).toHaveTextContent('Unchecked');
  });

  it('moves between cells with the arrow keys and edits with typing + Enter', async () => {
    const user = userEvent.setup();
    http.patch.mockImplementation(
      async (_p: string, body: { values: Record<string, unknown> }) => ({
        data: { ...ROWS[1]!, values: { ...ROWS[1]!.values, ...body.values } },
      }),
    );
    renderTable();
    await screen.findByText('Write spec');
    await user.tab();
    expect(active()).toBe('0:0');
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}');
    await waitFor(() => expect(active()).toBe('1:2'));
    await user.keyboard('7');
    const input = await within(cell(1, 2)).findByRole('textbox');
    expect(input).toHaveValue('7');
    await user.keyboard('{Enter}');
    expect(http.patch).toHaveBeenCalledWith(expect.stringContaining('/rows/r2'), {
      values: { points: 7 },
    });
    // optimistic, then focus moves down
    expect(cell(1, 2)).toHaveTextContent('7');
    await waitFor(() => expect(active()).toBe('2:2'));
  });

  it('Escape cancels an edit and invalid input is reported instead of saved', async () => {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText('Write spec');
    await user.tab();
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    const input = await within(cell(0, 2)).findByRole('textbox');
    expect(input).toHaveValue('3');
    await user.clear(input);
    await user.type(input, 'abc');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a number.');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(active()).toBe('0:2'));
    expect(cell(0, 2)).toHaveTextContent('3');
    expect(http.patch).not.toHaveBeenCalled();
  });

  it('keeps an editor opened right after fast navigation (late animation frames do not steal focus)', async () => {
    // Regression (flaky under load): each arrow key deferred focusing its cell to an animation
    // frame. When frames ran late, a stale request focused an earlier cell after Enter had
    // opened the editor, which blurred the input and committed / closed the edit.
    const user = userEvent.setup();
    renderTable();
    await screen.findByText('Write spec');
    await user.tab();
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    try {
      await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
      const input = within(cell(0, 2)).getByRole('textbox');
      expect(input).toHaveFocus();
      act(() => frames.splice(0).forEach((cb) => cb(performance.now())));
      expect(within(cell(0, 2)).getByRole('textbox')).toHaveFocus();
      expect(active()).toBeUndefined(); // focus is in the editor, not on a cell
    } finally {
      raf.mockRestore();
    }
    await user.keyboard('{Escape}');
    expect(active()).toBe('0:2');
    expect(http.patch).not.toHaveBeenCalled();
  });

  it('toggles checkboxes with Space, opens rows with Ctrl+Enter, edits titles', async () => {
    const user = userEvent.setup();
    http.patch.mockImplementation(async (path: string, body: Record<string, unknown>) => ({
      data: { ...ROWS[0]!, ...body },
    }));
    const onOpenRow = renderTable();
    await screen.findByText('Write spec');
    await user.tab();
    await user.keyboard('{End}');
    await waitFor(() => expect(active()).toBe('0:3'));
    await user.keyboard(' ');
    expect(http.patch).toHaveBeenLastCalledWith(expect.stringContaining('/rows/r1'), {
      values: { ok: true },
    });
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(onOpenRow).toHaveBeenCalledWith('r1');
    await user.keyboard('{Home}');
    await waitFor(() => expect(active()).toBe('0:0'));
    expect(document.activeElement?.closest('[role=grid]')).not.toBeNull();
    await user.keyboard('{Enter}');
    const input = await within(cell(0, 0)).findByRole('textbox');
    await user.clear(input);
    await user.type(input, 'Write the spec{Enter}');
    expect(http.patch).toHaveBeenLastCalledWith(expect.stringContaining('/rows/r1'), {
      title: 'Write the spec',
    });
  });

  it('rolls an optimistic edit back when the server refuses it', async () => {
    const user = userEvent.setup();
    let reject: (e: Error) => void = () => undefined;
    http.patch.mockImplementation(
      () =>
        new Promise((_r, rej) => {
          reject = rej;
        }),
    );
    renderTable();
    await screen.findByText('Write spec');
    await user.tab();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    await user.keyboard('9{Enter}');
    expect(cell(0, 2)).toHaveTextContent('9');
    await act(async () => reject(new Error('denied')));
    await waitFor(() => expect(cell(0, 2)).toHaveTextContent('3'));
  });
});

const BOARD: Board = {
  groupByPropertyId: 'status',
  groups: [
    { key: null, count: 2, rows: [ROWS[1]!, ROWS[2]!], hasMore: false },
    { key: 'todo', count: 1, rows: [ROWS[0]!], hasMore: false },
    { key: 'done', count: 0, rows: [], hasMore: false },
  ],
};

describe('BoardView', () => {
  function renderBoard() {
    return renderWithProviders(
      <BoardView
        db={db}
        view={{ ...view, type: 'board' }}
        params={params}
        properties={COLUMNS}
        visible={COLUMNS}
        canEdit
        onOpenRow={vi.fn()}
        onGroupBy={vi.fn()}
        onAddProperty={vi.fn()}
      />,
    );
  }
  const labels = () =>
    screen
      .getAllByRole('listitem')
      .filter((el) => el.dataset.group)
      .map((el) => el.getAttribute('aria-label'));

  it('shows groups with counts and moves a card by drag & drop (optimistic, rolled back on error)', async () => {
    let reject: (e: Error) => void = () => undefined;
    http.patch.mockImplementation(
      () =>
        new Promise((_r, rej) => {
          reject = rej;
        }),
    );
    renderBoard();
    await screen.findByText('Build UI');
    expect(labels()).toEqual(['No Status, 2 cards', 'Todo, 1 card', 'Done, 0 cards']);
    const card = document.querySelector<HTMLElement>('[data-card="r2"]')!;
    const done = document.querySelector<HTMLElement>('[data-group="done"]')!;
    const dt = dataTransfer();
    fireEvent.dragStart(card, { dataTransfer: dt });
    fireEvent.dragOver(done, { dataTransfer: dt });
    fireEvent.drop(done, { dataTransfer: dt });
    await waitFor(() =>
      expect(http.patch).toHaveBeenCalledWith(expect.stringContaining('/rows/r2'), {
        values: { status: 'done' },
      }),
    );
    await waitFor(() =>
      expect(labels()).toEqual(['No Status, 1 card', 'Todo, 1 card', 'Done, 1 card']),
    );
    expect(within(done).getByText('Build UI')).toBeInTheDocument();
    await act(async () => reject(new Error('denied')));
    await waitFor(() =>
      expect(labels()).toEqual(['No Status, 2 cards', 'Todo, 1 card', 'Done, 0 cards']),
    );
  });

  it('asks for a group-by property when the view has none', async () => {
    renderWithProviders(
      <BoardView
        db={db}
        view={{ ...view, type: 'board', config: { ...view.config, groupByPropertyId: null } }}
        params={params}
        properties={COLUMNS}
        visible={COLUMNS}
        canEdit
        onOpenRow={vi.fn()}
        onGroupBy={vi.fn()}
        onAddProperty={vi.fn()}
      />,
    );
    expect(screen.getByText('Choose how to group the board')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Group by' })).toBeInTheDocument();
  });
});
