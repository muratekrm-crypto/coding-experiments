import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { DocumentDetail } from '@/lib/api/docs';
import {
  installDomPolyfills,
  orgMock,
  renderWithProviders,
  USER_ID,
} from '@/components/docs/__tests__/harness';
import type { Database, DatabaseProperty, DatabaseRow, DatabaseView as View } from '../model';

/**
 * The database view saves its filters / sorts to the view after a short pause. Regression: a
 * pending save was cancelled when the view unmounted and lost when the page was reloaded or
 * closed, so a filter picked right before a reload was gone afterwards.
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

const { DatabaseView } = await import('../database-view');

const DB = 'db-1';
const ts = '2026-01-01T00:00:00.000Z';
const prop = (
  id: string,
  type: DatabaseProperty['type'],
  extra: Partial<DatabaseProperty> = {},
): DatabaseProperty => ({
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
});
const PROPS = [prop('name', 'text', { isTitle: true }), prop('done', 'checkbox', { position: 1 })];
const ROWS: DatabaseRow[] = [
  {
    id: 'r1',
    databaseId: DB,
    title: 'Write spec',
    values: { done: false },
    position: 0,
    createdById: null,
    createdAt: ts,
    updatedAt: ts,
    archivedAt: null,
  },
];
const VIEW: View = {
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
    groupByPropertyId: null,
  },
};
const DATABASE: Database = {
  id: DB,
  documentId: 'doc-1',
  spaceId: 's',
  parentId: null,
  title: 'Tasks',
  icon: null,
  archivedAt: null,
  canEdit: true,
  properties: PROPS,
  views: [VIEW],
  createdAt: ts,
  updatedAt: ts,
};
const DOC = { id: 'doc-1', title: 'Tasks', icon: null, archivedAt: null } as DocumentDetail;

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  http.get.mockImplementation(async (path: string) => {
    if (path.endsWith('/documents/doc-1/database')) return { data: DATABASE };
    if (path.endsWith('/members'))
      return { data: [], pageInfo: { nextCursor: null, hasMore: false } };
    if (path.endsWith('/rows'))
      return { data: ROWS, pageInfo: { nextCursor: null, hasMore: false } };
    throw new Error(`unexpected GET ${path}`);
  });
  http.patch.mockImplementation(async (_path: string, body: { config: View['config'] }) => ({
    data: { ...VIEW, config: { ...VIEW.config, ...body.config } },
  }));
});

const viewPatches = () =>
  http.patch.mock.calls.filter(([path]) => String(path).endsWith(`/databases/${DB}/views/v1`));

async function renderView() {
  const user = userEvent.setup();
  const result = renderWithProviders(<DatabaseView doc={DOC} />);
  await screen.findByText('Write spec');
  return { user, ...result };
}

/** Lets the mutation reach `http.patch` (a few microtasks; far shorter than the save pause). */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

async function addFilter(user: ReturnType<typeof userEvent.setup>, propertyName: string) {
  await user.click(screen.getByRole('button', { name: 'Filter' }));
  await user.click(await screen.findByRole('button', { name: 'Add filter' }));
  await user.click(await screen.findByRole('menuitem', { name: propertyName }));
}

describe('DatabaseView: saving the query state to the view', () => {
  it('sends a pending filter when the page is left (reload / close) with keepalive', async () => {
    const { user } = await renderView();
    await addFilter(user, 'Done'); // checkbox: complete right away (is checked)
    expect(await screen.findByRole('button', { name: '1 filter' })).toBeInTheDocument();
    expect(viewPatches()).toHaveLength(0); // still debounced
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    await settle();
    expect(viewPatches()).toEqual([
      [
        `/api/v1/orgs/${orgMock.org.organizationId}/databases/${DB}/views/v1`,
        {
          config: {
            filters: [{ propertyId: 'done', op: 'eq', value: true }],
            filterMatch: 'all',
            sorts: [],
          },
        },
        { keepalive: true },
      ],
    ]);
  });

  it('sends a pending filter when the view unmounts (navigating inside the app)', async () => {
    const { user, unmount } = await renderView();
    await addFilter(user, 'Name');
    await user.type(await screen.findByRole('textbox', { name: 'Filter 1 value' }), 'spec');
    expect(viewPatches()).toHaveLength(0);
    unmount();
    await settle();
    // One request with the final text, not one per keystroke.
    expect(viewPatches()).toHaveLength(1);
    expect(viewPatches()[0]![1]).toEqual({
      config: {
        filters: [{ propertyId: 'name', op: 'eq', value: 'spec' }],
        filterMatch: 'all',
        sorts: [],
      },
    });
  });

  it('saves after the pause without any page change, and only once', async () => {
    const { user } = await renderView();
    await addFilter(user, 'Done');
    await waitFor(() => expect(viewPatches()).toHaveLength(1), { timeout: 2000 });
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    await settle();
    expect(viewPatches()).toHaveLength(1);
  });

  it('does not save when the query is back to the saved one', async () => {
    const { user, unmount } = await renderView();
    await addFilter(user, 'Done');
    await user.click(screen.getByRole('button', { name: 'Remove filter 1' }));
    expect(await screen.findByRole('button', { name: 'Filter' })).toBeInTheDocument();
    unmount();
    await settle();
    expect(viewPatches()).toHaveLength(0);
  });
});
