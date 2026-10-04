import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import {
  installDomPolyfills,
  ORG_ID,
  orgMock,
  renderWithProviders,
  USER_ID,
} from '@/components/docs/__tests__/harness';
import type { Database, DatabaseProperty, DatabaseRow, DatabaseView } from '../model';

/**
 * Database rows: archive with an undo toast, the "Archived rows" list with Restore, and the
 * delete confirmations of rows and views (bug hunt round 5).
 */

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
const m = vi.hoisted(() => ({
  http: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
vi.mock('@/lib/api/client', async (orig) => ({
  ...(await orig<typeof ClientModule>()),
  http: m.http,
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { RowDetail } = await import('../row-detail');
const { ArchivedRowsButton } = await import('../archived-rows');
const { ViewTabs } = await import('../view-tabs');
const { Tabs } = await import('@/components/ui/misc');
const { databaseKeys } = await import('@/lib/api/databases');

const DB = 'db-1';
const BASE = `/api/v1/orgs/${ORG_ID}/databases/${DB}`;
const ts = '2026-01-01T00:00:00.000Z';
const title: DatabaseProperty = {
  id: 'name',
  databaseId: DB,
  name: 'Name',
  type: 'text',
  isTitle: true,
  config: {},
  position: 0,
  createdAt: ts,
  updatedAt: ts,
};
const view = (id: string, name: string): DatabaseView => ({
  id,
  databaseId: DB,
  name,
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
    groupByPropertyId: null,
  },
});
const db: Database = {
  id: DB,
  documentId: 'doc-1',
  spaceId: 's',
  parentId: null,
  title: 'Tasks',
  icon: null,
  archivedAt: null,
  canEdit: true,
  properties: [title],
  views: [view('v1', 'Table')],
  createdAt: ts,
  updatedAt: ts,
};
const row = (id: string, t: string, archivedAt: string | null = null): DatabaseRow => ({
  id,
  databaseId: DB,
  title: t,
  values: {},
  position: 0,
  createdById: null,
  createdAt: ts,
  updatedAt: ts,
  archivedAt,
});
const page = (data: DatabaseRow[]) => ({ data, pageInfo: { nextCursor: null, hasMore: false } });

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.clearAllMocks();
  m.http.get.mockImplementation(async (path: string) => {
    if (path.endsWith('/members')) return page([]);
    if (path === `${BASE}/rows/r1`) return { data: row('r1', 'Write spec') };
    throw new Error(`unexpected GET ${path}`);
  });
});

/** The action of the last toast.success with this message (sonner's undo button). */
function toastAction(message: string) {
  const call = [...m.toast.success.mock.calls].reverse().find((c) => c[0] === message);
  return (call?.[1] as { action?: { label: string; onClick: () => void } } | undefined)?.action;
}

function renderRow(onClose = vi.fn()) {
  const result = renderWithProviders(
    <RowDetail
      db={db}
      rowId="r1"
      onClose={onClose}
      properties={[title]}
      canEdit
      createOption={async () => null}
    />,
  );
  return { ...result, onClose };
}

describe('RowDetail: archive and delete', { timeout: 30_000 }, () => {
  it('archives immediately and offers Restore in the toast, which restores the row', async () => {
    const user = userEvent.setup();
    m.http.post.mockImplementation(async (path: string) => ({
      data: row('r1', 'Write spec', path.endsWith('/archive') ? ts : null),
    }));
    const { onClose, queryClient, unmount } = renderRow();
    await user.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(m.http.post).toHaveBeenCalledWith(`${BASE}/rows/r1/archive`));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const undo = toastAction('Row archived');
    expect(undo?.label).toBe('Restore');

    // The panel is gone by the time the user clicks the toast's Restore.
    unmount();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () => undo!.onClick());
    await waitFor(() => expect(m.http.post).toHaveBeenLastCalledWith(`${BASE}/rows/r1/restore`));
    await waitFor(() => expect(m.toast.success).toHaveBeenLastCalledWith('Row restored'));
    // The views refetch so the restored row shows up where it belongs.
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: databaseKeys.data(ORG_ID, DB),
    });
  });

  it('a failed restore is reported', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api/client');
    m.http.post.mockImplementation(async (path: string) => {
      if (path.endsWith('/restore')) throw new ApiError(404, 'not_found', 'Row not found');
      return { data: row('r1', 'Write spec', ts) };
    });
    renderRow();
    await user.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(toastAction('Row archived')).toBeDefined());
    await act(async () => toastAction('Row archived')!.onClick());
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith('Row not found'));
  });

  it('delete asks first and says what is lost; cancel deletes nothing', async () => {
    const user = userEvent.setup();
    m.http.delete.mockResolvedValue(undefined);
    const { onClose } = renderRow();
    await user.click(await screen.findByRole('button', { name: 'Delete row' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete “Write spec”?' });
    expect(dialog).toHaveTextContent('The row and all of its values are deleted for everyone.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Delete “Write spec”?' })).toBeNull(),
    );
    expect(m.http.delete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Delete row' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Delete “Write spec”?' })).getByRole(
        'button',
        { name: 'Delete row' },
      ),
    );
    await waitFor(() => expect(m.http.delete).toHaveBeenCalledWith(`${BASE}/rows/r1`));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

describe('ArchivedRowsButton', { timeout: 30_000 }, () => {
  const archived = [row('a1', 'Old idea', ts), row('a2', '', ts)];

  beforeEach(() => {
    m.http.get.mockImplementation(async (path: string, params?: Record<string, unknown>) => {
      if (path === `${BASE}/rows` && params?.archived === 'true') return page(archived);
      throw new Error(`unexpected GET ${path} ${JSON.stringify(params)}`);
    });
  });

  it('lists archived rows (fetched on open) and restores one', async () => {
    const user = userEvent.setup();
    let current = archived;
    m.http.get.mockImplementation(async () => page(current));
    m.http.post.mockImplementation(async () => {
      current = archived.filter((r) => r.id !== 'a1');
      return { data: row('a1', 'Old idea') };
    });
    renderWithProviders(<ArchivedRowsButton databaseId={DB} canEdit />);
    expect(m.http.get).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Archived rows' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archived rows' });
    const list = await within(dialog).findByRole('list', { name: 'Archived rows' });
    expect(m.http.get).toHaveBeenCalledWith(
      `${BASE}/rows`,
      expect.objectContaining({ archived: 'true' }),
      expect.anything(),
    );
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(list).toHaveTextContent('Old idea');
    expect(list).toHaveTextContent('Untitled');

    await user.click(within(list).getByRole('button', { name: 'Restore Old idea' }));
    await waitFor(() => expect(m.http.post).toHaveBeenCalledWith(`${BASE}/rows/a1/restore`));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith('Row restored'));
    expect(within(list).queryByText('Old idea')).toBeNull();
  });

  it('a refused restore puts the row back in the list and shows the error', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api/client');
    m.http.post.mockRejectedValue(new ApiError(403, 'forbidden', 'Not allowed'));
    renderWithProviders(<ArchivedRowsButton databaseId={DB} canEdit />);
    await user.click(screen.getByRole('button', { name: 'Archived rows' }));
    const list = await screen.findByRole('list', { name: 'Archived rows' });
    await user.click(within(list).getByRole('button', { name: 'Restore Old idea' }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith('Not allowed'));
    expect(await within(list).findByText('Old idea')).toBeInTheDocument();
  });

  it('readers can see archived rows but not restore them', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ArchivedRowsButton databaseId={DB} canEdit={false} />);
    await user.click(screen.getByRole('button', { name: 'Archived rows' }));
    const list = await screen.findByRole('list', { name: 'Archived rows' });
    expect(within(list).queryByRole('button', { name: /^Restore/ })).toBeNull();
  });

  it('shows an empty state', async () => {
    const user = userEvent.setup();
    m.http.get.mockResolvedValue(page([]));
    renderWithProviders(<ArchivedRowsButton databaseId={DB} canEdit />);
    await user.click(screen.getByRole('button', { name: 'Archived rows' }));
    expect(await screen.findByText('No archived rows.')).toBeInTheDocument();
  });
});

describe('ViewTabs: delete view', { timeout: 30_000 }, () => {
  it('asks first, says rows are not affected; cancel keeps the view', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const views = [view('v1', 'Table'), view('v2', 'Sprint')];
    renderWithProviders(
      <Tabs value="v2" onValueChange={() => undefined}>
        <ViewTabs
          views={views}
          activeId="v2"
          canEdit
          onCreate={() => undefined}
          onRename={() => undefined}
          onDelete={onDelete}
          onReorder={() => undefined}
        />
      </Tabs>,
    );
    await user.click(screen.getByRole('button', { name: 'Options for view Sprint' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete view' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete the view “Sprint”?' });
    expect(dialog).toHaveTextContent('Rows are not affected.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Options for view Sprint' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete view' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Delete the view “Sprint”?' })).getByRole(
        'button',
        { name: 'Delete view' },
      ),
    );
    expect(onDelete).toHaveBeenCalledWith('v2');
  });
});
