import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import type * as ClientModule from '@/lib/api/client';
import type { DocumentSummary, Space } from '@/lib/api/docs';
import type { ProjectDetail } from '@/lib/api/projects';
import { I18nProvider } from '@/lib/i18n/provider';
import { detail, PROJECT_ID, uid, USER_ID } from './fixtures';

/**
 * Project Documents tab: linked pages from GET …/projects/:id/documents (keyset "load more"),
 * New page (space + title → POST with projectId → open it), Link existing page (search →
 * PATCH projectId), Unlink (optimistic, rolled back on failure), permission gating with the
 * shared policy and refresh on `project.documents_changed`.
 */

const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  role: 'member',
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() },
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), message: vi.fn() },
  handlers: new Map<string, (e: RealtimeEvent) => void>(),
}));

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  const value = {
    org: {
      organizationId: '0190a1b2-c3d4-7e5f-8a9b-00000000000a',
      slug: 'acme',
      name: 'Acme',
      get role() {
        return m.role;
      },
    },
    can: (action: never, resource: never) =>
      can(
        { userId: '0190a1b2-c3d4-7e5f-8a9b-00000000000b', role: m.role as never },
        action,
        resource,
      ).allowed,
  };
  return {
    useOrgId: () => value.org.organizationId,
    useOrg: () => value,
    orgKeys: { all: (o: string) => ['org', o], members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: '0190a1b2-c3d4-7e5f-8a9b-00000000000b', name: 'Me' } }),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: m.patch, delete: vi.fn() },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
  useInvalidateOn: () => undefined,
  useRealtimeRoom: (room: string | null, handler: (e: RealtimeEvent) => void) => {
    if (room) m.handlers.set(room, handler);
  },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => m.router,
  usePathname: () => `/acme/projects/0190a1b2-c3d4-7e5f-8a9b-0000000000f1/documents`,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { ProjectShell } = await import('../project-shell');
const { ProjectDocuments } = await import('../project-documents');
const { ApiError } = await import('@/lib/api/client');

const space = (partial: Partial<Space>): Space => ({
  id: uid(),
  name: 'Product',
  icon: null,
  description: null,
  visibility: 'public',
  teamId: null,
  createdById: null,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-01T10:00:00.000Z',
  archivedAt: null,
  myRole: null,
  memberCount: 3,
  permissions: { canCreateDocuments: true, canAdminister: false, canJoin: false },
  ...partial,
});
const PRODUCT = space({ id: uid(0x501), name: 'Product', icon: '📦' });
// Listed first, but archived: no new pages there.
const LEGAL = space({
  id: uid(0x502),
  name: 'Legal',
  archivedAt: '2026-09-15T10:00:00.000Z',
  permissions: { canCreateDocuments: false, canAdminister: false, canJoin: false },
});

const page = (n: number, partial: Partial<DocumentSummary> = {}): DocumentSummary => ({
  id: uid(0x600 + n),
  spaceId: PRODUCT.id,
  parentId: null,
  projectId: PROJECT_ID,
  kind: 'page',
  title: `Page ${n}`,
  icon: null,
  cover: null,
  position: n,
  hasChildren: false,
  revision: 1,
  createdById: uid(0x999),
  updatedById: null,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
  archivedAt: null,
  ...partial,
});

const empty = { data: [], pageInfo: { nextCursor: null, hasMore: false } };
let linked: DocumentSummary[];

function serve(project: ProjectDetail, spaces: Space[] = [LEGAL, PRODUCT]) {
  m.get.mockImplementation((url: string, params?: Record<string, unknown>) => {
    if (url.endsWith(`/projects/${PROJECT_ID}`)) return Promise.resolve({ data: project });
    if (url.endsWith(`/projects/${PROJECT_ID}/documents`)) {
      // Two pages per request: the second request continues after the cursor.
      const start = params?.cursor ? Number(params.cursor) : 0;
      const data = linked.slice(start, start + 2);
      const more = start + 2 < linked.length;
      return Promise.resolve({
        data,
        pageInfo: { nextCursor: more ? String(start + 2) : null, hasMore: more },
      });
    }
    if (url.endsWith('/spaces')) return Promise.resolve({ data: spaces });
    if (url.endsWith('/search'))
      return Promise.resolve({
        data: [
          {
            type: 'document',
            id: uid(0x700),
            title: 'Pricing research',
            snippet: null,
            url: `/acme/docs/${uid(0x700)}`,
            score: 0.9,
            meta: { titleHtml: 'Pricing research', spaceName: 'Product', icon: '💰', kind: 'page' },
          },
          {
            type: 'document',
            id: linked[0]?.id ?? uid(0x701),
            title: linked[0]?.title ?? 'x',
            snippet: null,
            url: '/acme/docs/x',
            score: 0.5,
            meta: { titleHtml: '', spaceName: 'Product', kind: 'page' },
          },
        ],
      });
    return Promise.resolve(empty);
  });
}

function renderTab(project: ProjectDetail = detail(), spaces?: Space[]) {
  serve(project, spaces);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en" timeZone="UTC">
        <ProjectShell projectId={PROJECT_ID}>
          <ProjectDocuments />
        </ProjectShell>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return qc;
}

/** The shell loads the project, then the tab its pages: allow for a busy machine. */
const LOADED = { timeout: 5_000 };
const list = () => screen.findByRole('list', { name: 'Pages linked to Apollo' }, LOADED);

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  Element.prototype.hasPointerCapture ??= () => false;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});
beforeEach(() => {
  vi.clearAllMocks();
  m.role = 'member';
  m.handlers.clear();
  linked = [page(1, { title: 'Spec', icon: '📝' }), page(2, { title: '' }), page(3)];
});
afterEach(cleanup);

describe('ProjectDocuments', () => {
  it('lists linked pages (icon, space, updated) with keyset "load more"', async () => {
    renderTab();
    const ul = await list();
    const rows = within(ul).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole('link', { name: 'Spec' })).toHaveAttribute(
      'href',
      `/acme/docs/${linked[0]!.id}`,
    );
    expect(rows[0]).toHaveTextContent('📦 Product');
    expect(rows[0]).toHaveTextContent(/Updated/);
    expect(within(rows[1]!).getByRole('link', { name: 'Untitled' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more pages' }));
    await waitFor(() => expect(within(ul).getAllByRole('listitem')).toHaveLength(3));
    expect(m.get).toHaveBeenCalledWith(
      expect.stringMatching(/\/projects\/[^/]+\/documents$/),
      { limit: 25, cursor: '2' },
      expect.anything(),
    );
    expect(screen.queryByRole('button', { name: 'Show more pages' })).toBeNull();
  });

  it('shows an empty state; viewers and archived projects get no actions', async () => {
    linked = [];
    renderTab();
    expect(await screen.findByText('No pages linked yet', {}, LOADED)).toBeVisible();
    expect(screen.getByRole('button', { name: 'New page' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Link existing page' })).toBeVisible();
    cleanup();

    m.role = 'viewer';
    linked = [page(1)];
    const readOnly = { canCreateDocuments: false, canAdminister: false, canJoin: false };
    renderTab(detail({ permissions: { canUpdate: false, canDelete: false } }), [
      { ...PRODUCT, permissions: readOnly },
    ]);
    await list();
    expect(screen.queryByRole('button', { name: 'New page' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Unlink/ })).toBeNull();
    cleanup();

    m.role = 'owner';
    renderTab(detail({ archivedAt: '2026-10-02T00:00:00.000Z' }));
    await list();
    expect(screen.queryByRole('button', { name: 'Link existing page' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Unlink/ })).toBeNull();
  });

  it('unlinks optimistically and restores the row when the server refuses', async () => {
    renderTab();
    const ul = await list();
    const spec = linked[0]!;
    let respond: () => void = () => undefined;
    m.patch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          respond = () => {
            linked = linked.filter((d) => d.id !== spec.id);
            resolve({ data: { ...spec, projectId: null } });
          };
        }),
    );
    fireEvent.click(within(ul).getByRole('button', { name: 'Unlink Spec' }));
    // Gone before the server answers; focus moves to the next row.
    await waitFor(() => expect(within(ul).queryByRole('link', { name: 'Spec' })).toBeNull());
    expect(within(ul).getByRole('link', { name: 'Untitled' })).toHaveFocus();
    expect(m.patch).toHaveBeenCalledWith(
      `/api/v1/orgs/0190a1b2-c3d4-7e5f-8a9b-00000000000a/documents/${spec.id}`,
      { projectId: null },
    );
    await act(async () => respond());
    expect(m.toast.success).toHaveBeenCalledWith('Unlinked “Spec”');

    m.patch.mockRejectedValueOnce(new ApiError(403, 'forbidden', 'You cannot edit this page'));
    fireEvent.click(within(ul).getByRole('button', { name: 'Unlink Untitled' }));
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith(
        'Could not unlink the page: You cannot edit this page',
      ),
    );
    expect(within(ul).getByRole('link', { name: 'Untitled' })).toBeInTheDocument();
  });

  it('a page I cannot edit has no unlink action (guest outside the space)', async () => {
    m.role = 'guest';
    // A public space the guest is no member of: listed for them only if the server says so,
    // but never editable.
    renderTab(detail({ members: [{ id: USER_ID, name: 'Me', avatarUrl: null }] }), [
      {
        ...PRODUCT,
        permissions: { canCreateDocuments: false, canAdminister: false, canJoin: false },
      },
    ]);
    const ul = await list();
    expect(within(ul).getAllByRole('listitem')).toHaveLength(2);
    expect(within(ul).queryByRole('button', { name: /^Unlink/ })).toBeNull();
  });

  it('creates a page in a chosen space, linked to the project, and opens it', async () => {
    linked = [];
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'New page' }, LOADED));
    const dialog = await screen.findByRole('dialog', { name: 'New page in this project' });
    // Only spaces I can create pages in are offered (Product, not the archived Legal).
    expect(within(dialog).getByRole('combobox', { name: 'Space' })).toHaveTextContent('📦 Product');
    fireEvent.change(within(dialog).getByLabelText('Title'), {
      target: { value: '  Launch plan ' },
    });
    m.post.mockResolvedValueOnce({
      data: { ...page(9, { title: 'Launch plan' }), content: { type: 'doc', content: [] } },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create page' }));
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(
        `/api/v1/orgs/0190a1b2-c3d4-7e5f-8a9b-00000000000a/spaces/${PRODUCT.id}/documents`,
        { title: 'Launch plan', projectId: PROJECT_ID },
      ),
    );
    await waitFor(() => expect(m.router.push).toHaveBeenCalledWith(`/acme/docs/${uid(0x609)}`));
    expect(m.toast.success).toHaveBeenCalledWith('Page created');
  });

  it('links an existing page found by search; linked pages are marked', async () => {
    renderTab();
    await list();
    fireEvent.click(screen.getByRole('button', { name: 'Link existing page' }));
    const dialog = await screen.findByRole('dialog', { name: 'Link an existing page' });
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Search pages' }), {
      target: { value: 'pric' },
    });
    const results = await within(dialog).findByRole('list', { name: 'Pages' }, LOADED);
    expect(m.get).toHaveBeenCalledWith(
      expect.stringMatching(/\/search$/),
      expect.objectContaining({ q: 'pric', types: ['document'] }),
      expect.anything(),
    );
    expect(within(dialog).getByRole('status')).toHaveTextContent('2 pages');
    // Already linked: marked, no button.
    expect(within(results).getAllByRole('listitem')[1]).toHaveTextContent('Linked');
    m.patch.mockResolvedValueOnce({ data: page(0x100, { id: uid(0x700) }) });
    fireEvent.click(within(results).getByRole('button', { name: 'Link Pricing research' }));
    await waitFor(() =>
      expect(m.patch).toHaveBeenCalledWith(
        `/api/v1/orgs/0190a1b2-c3d4-7e5f-8a9b-00000000000a/documents/${uid(0x700)}`,
        { projectId: PROJECT_ID },
      ),
    );
    expect(m.toast.success).toHaveBeenCalledWith('Linked “Pricing research”');
    await waitFor(() =>
      expect(within(results).getAllByRole('listitem')[0]).toHaveTextContent('Linked'),
    );
  });

  it('refreshes when the project room reports linked pages changed', async () => {
    renderTab();
    const ul = await list();
    linked = [page(5, { title: 'From elsewhere' }), ...linked];
    act(() =>
      m.handlers.get(`project:${PROJECT_ID}`)!({
        type: 'project.documents_changed',
        orgId: 'o',
        actorId: null,
        data: { documentId: linked[0]!.id, projectId: PROJECT_ID },
      } as RealtimeEvent),
    );
    expect(
      await within(ul).findByRole('link', { name: 'From elsewhere' }, LOADED),
    ).toBeInTheDocument();
  });
});
