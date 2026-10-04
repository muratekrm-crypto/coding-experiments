import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { DocumentDetail } from '@/lib/api/docs';
import {
  installDomPolyfills,
  ORG_ID,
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
const { databaseKeys } = await import('@/lib/api/databases');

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

// The 500 ms save pause runs on fake timers (advanced explicitly); everything else is
// synchronous: the database comes from a seeded cache and Radix is driven with fireEvent.
const realSetTimeout = globalThis.setTimeout;

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.clearAllMocks();
  window.localStorage.clear();
  http.get.mockImplementation(async (path: string) => {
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
afterEach(() => {
  vi.useRealTimers();
});

const VIEW_URL = `/api/v1/orgs/${ORG_ID}/databases/${DB}/views/v1`;
const viewPatches = () => http.patch.mock.calls.filter(([path]) => path === VIEW_URL);

function renderView() {
  const result = renderWithProviders(<DatabaseView doc={DOC} />, (qc) =>
    qc.setQueryData(databaseKeys.byDoc(ORG_ID, DOC.id), DATABASE),
  );
  expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument();
  return result;
}

/** Lets a started save reach `http.patch` (microtasks) without moving the fake clock. */
const settle = () => act(() => new Promise<void>((resolve) => realSetTimeout(resolve, 0)));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const pageHide = () => act(() => void window.dispatchEvent(new Event('pagehide')));

function addFilter(propertyName: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
  fireEvent.keyDown(screen.getByRole('button', { name: 'Add filter' }), { key: 'Enter' });
  fireEvent.click(screen.getByRole('menuitem', { name: propertyName }));
}

const config = (filters: unknown[]) => ({ config: { filters, filterMatch: 'all', sorts: [] } });

describe('DatabaseView: saving the query state to the view', () => {
  it('sends a pending filter when the page is left (reload / close) with keepalive', async () => {
    renderView();
    addFilter('Done'); // checkbox: complete right away (is checked)
    expect(screen.getByRole('button', { name: '1 filter' })).toBeInTheDocument();
    await settle();
    expect(viewPatches()).toHaveLength(0); // still in the save pause
    pageHide();
    await settle();
    const done = config([{ propertyId: 'done', op: 'eq', value: true }]);
    expect(viewPatches()).toEqual([[VIEW_URL, done, { keepalive: true }]]);
    advance(1000);
    await settle();
    expect(viewPatches()).toHaveLength(1); // the pause does not send it again
  });

  it('sends a pending filter when the view unmounts (navigating inside the app)', async () => {
    const { unmount } = renderView();
    addFilter('Name');
    const input = screen.getByRole('textbox', { name: 'Filter 1 value' });
    for (const value of ['s', 'sp', 'spe', 'spec']) {
      fireEvent.change(input, { target: { value } });
      advance(100);
    }
    await settle();
    expect(viewPatches()).toHaveLength(0);
    unmount();
    await settle();
    // One request with the final text, not one per keystroke.
    expect(viewPatches()).toEqual([
      [VIEW_URL, config([{ propertyId: 'name', op: 'eq', value: 'spec' }])],
    ]);
  });

  it('saves once after the pause when the page stays open', async () => {
    renderView();
    addFilter('Done');
    advance(499);
    await settle();
    expect(viewPatches()).toHaveLength(0);
    advance(1);
    await settle();
    expect(viewPatches()).toEqual([
      [VIEW_URL, config([{ propertyId: 'done', op: 'eq', value: true }])],
    ]);
    pageHide();
    await settle();
    expect(viewPatches()).toHaveLength(1);
  });

  it('does not save when the query is back to the saved one', async () => {
    const { unmount } = renderView();
    addFilter('Done');
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter 1' }));
    expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument();
    advance(1000);
    unmount();
    await settle();
    expect(viewPatches()).toHaveLength(0);
  });
});
