import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { DocNode } from '../tree-model';
import {
  dataTransfer,
  installDomPolyfills,
  orgMock,
  renderWithProviders,
  USER_ID,
} from './harness';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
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

const { PageTree } = await import('../page-tree');

const SPACE = '0190a1b2-c3d4-7e5f-8a9b-0000000000s1';
function node(id: string, parentId: string | null, position: number, hasChildren = false): DocNode {
  return {
    id,
    spaceId: SPACE,
    parentId,
    projectId: null,
    kind: 'page',
    title: id === 'a1' ? 'Apple pie' : { a: 'Alpha', b: 'Beta', c: 'Gamma' }[id]!,
    icon: null,
    cover: null,
    position,
    hasChildren,
    revision: 0,
    createdById: null,
    updatedById: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  };
}
const ROOTS = [node('a', null, 1, true), node('b', null, 2), node('c', null, 3)];
const CHILDREN = [node('a1', 'a', 1)];
const page = (data: unknown[]) => ({ data, pageInfo: { nextCursor: null, hasMore: false } });

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  http.get.mockImplementation(async (path: string, query?: Record<string, unknown>) => {
    if (path.endsWith('/document-favorites')) return { data: [] };
    if (path.endsWith('/documents')) return page(query?.parentId === 'a' ? CHILDREN : ROOTS);
    throw new Error(`unexpected GET ${path}`);
  });
});

function items() {
  return screen.getAllByRole('treeitem').map((el) => el.getAttribute('data-tree-title'));
}
const focused = () => (document.activeElement as HTMLElement | null)?.dataset.treeTitle;

describe('PageTree (WAI-ARIA tree)', () => {
  it('exposes tree semantics and a single tab stop', async () => {
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit />);
    const tree = await screen.findByRole('tree', { name: 'Pages' });
    const all = within(tree).getAllByRole('treeitem');
    expect(all.map((el) => el.getAttribute('aria-level'))).toEqual(['1', '1', '1']);
    expect(all.map((el) => el.getAttribute('aria-posinset'))).toEqual(['1', '2', '3']);
    expect(all[0]).toHaveAttribute('aria-setsize', '3');
    expect(all[0]).toHaveAttribute('aria-expanded', 'false');
    expect(all[1]).not.toHaveAttribute('aria-expanded');
    expect(all.filter((el) => el.tabIndex === 0)).toHaveLength(1);
  });

  it('navigates with arrows, Home/End, type-ahead, expands lazily and opens with Enter', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit />);
    await screen.findByRole('tree');
    await user.tab();
    expect(focused()).toBe('Alpha');
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(focused()).toBe('Beta'));
    await user.keyboard('{End}');
    await waitFor(() => expect(focused()).toBe('Gamma'));
    await user.keyboard('{Home}');
    await waitFor(() => expect(focused()).toBe('Alpha'));

    await user.keyboard('{ArrowRight}'); // expand (children load lazily)
    await waitFor(() => expect(items()).toEqual(['Alpha', 'Apple pie', 'Beta', 'Gamma']));
    expect(http.get).toHaveBeenCalledWith(
      expect.stringContaining(`/spaces/${SPACE}/documents`),
      expect.objectContaining({ parentId: 'a' }),
    );
    expect(screen.getAllByRole('treeitem')[0]).toHaveAttribute('aria-expanded', 'true');
    const child = screen.getAllByRole('treeitem')[1]!;
    expect(child).toHaveAttribute('aria-level', '2');
    await user.keyboard('{ArrowRight}'); // to first child
    await waitFor(() => expect(focused()).toBe('Apple pie'));
    await user.keyboard('{ArrowLeft}'); // to parent
    await waitFor(() => expect(focused()).toBe('Alpha'));
    await user.keyboard('{ArrowLeft}'); // collapse
    await waitFor(() => expect(items()).toEqual(['Alpha', 'Beta', 'Gamma']));

    await user.keyboard('g'); // type-ahead
    await waitFor(() => expect(focused()).toBe('Gamma'));
    await user.keyboard('{Enter}');
    expect(push).toHaveBeenCalledWith('/acme/docs/c');
  });

  it('reorders with Alt+Shift+Arrow optimistically and rolls back when the server refuses', async () => {
    const user = userEvent.setup();
    let reject: (e: Error) => void = () => undefined;
    http.post.mockImplementation(
      () =>
        new Promise((_resolve, rej) => {
          reject = rej;
        }),
    );
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit />);
    await screen.findByRole('tree');
    await user.tab();
    await user.keyboard('{End}');
    await waitFor(() => expect(focused()).toBe('Gamma'));
    await user.keyboard('{Alt>}{Shift>}{ArrowUp}{/Shift}{/Alt}');
    await waitFor(() => expect(items()).toEqual(['Alpha', 'Gamma', 'Beta']));
    expect(http.post).toHaveBeenCalledWith(expect.stringContaining('/documents/c/move'), {
      parentId: null,
      afterId: 'a',
    });
    await waitFor(() => expect(focused()).toBe('Gamma'));
    await act(async () => reject(new Error('nope')));
    await waitFor(() => expect(items()).toEqual(['Alpha', 'Beta', 'Gamma']));
  });

  it('indents with Alt+Shift+ArrowRight (becomes the last child of the previous sibling)', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue({ data: node('b', 'a', 2) });
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit />);
    await screen.findByRole('tree');
    await user.tab();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(focused()).toBe('Beta'));
    await user.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}');
    expect(http.post).toHaveBeenCalledWith(expect.stringContaining('/documents/b/move'), {
      parentId: 'a',
    });
  });

  it('outdents with Alt+Shift+ArrowLeft and keeps focus on the re-mounted item', async () => {
    const user = userEvent.setup();
    http.post.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit />);
    await screen.findByRole('tree');
    await user.tab();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(items()).toContain('Apple pie'));
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(focused()).toBe('Apple pie'));
    await user.keyboard('{Alt>}{Shift>}{ArrowLeft}{/Shift}{/Alt}');
    expect(http.post).toHaveBeenCalledWith(expect.stringContaining('/documents/a1/move'), {
      parentId: null,
      afterId: 'a',
    });
    await waitFor(() => expect(items()).toEqual(['Alpha', 'Apple pie', 'Beta', 'Gamma']));
    const moved = screen.getAllByRole('treeitem')[1]!;
    expect(moved).toHaveAttribute('aria-level', '1');
    await waitFor(() => expect(focused()).toBe('Apple pie'));
  });

  it('moves a page by drag and drop onto another page, but never into itself', async () => {
    http.post.mockResolvedValue({ data: node('c', 'b', 1) });
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit />);
    await screen.findByRole('tree');
    const row = (title: string) =>
      screen.getAllByRole('treeitem').find((el) => el.dataset.treeTitle === title)!
        .firstElementChild as HTMLElement;
    const dt = dataTransfer();

    // onto itself: refused (no drop target)
    fireEvent.dragStart(row('Gamma'), { dataTransfer: dt });
    fireEvent.dragOver(row('Gamma'), { dataTransfer: dt, clientY: 0 });
    fireEvent.drop(row('Gamma'), { dataTransfer: dt, clientY: 0 });
    expect(http.post).not.toHaveBeenCalled();

    // jsdom rows have no height, so the drop lands "inside" the target
    fireEvent.dragStart(row('Gamma'), { dataTransfer: dt });
    fireEvent.dragOver(row('Beta'), { dataTransfer: dt, clientY: 0 });
    fireEvent.drop(row('Beta'), { dataTransfer: dt, clientY: 0 });
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith(expect.stringContaining('/documents/c/move'), {
        parentId: 'b',
      }),
    );
  });

  it('read-only trees cannot be reordered', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PageTree spaceId={SPACE} label="Pages" canEdit={false} />);
    await screen.findByRole('tree');
    expect(screen.getAllByRole('treeitem')[0]!.firstElementChild).toHaveAttribute(
      'draggable',
      'false',
    );
    await user.tab();
    await user.keyboard('{ArrowDown}{Alt>}{Shift>}{ArrowUp}{/Shift}{/Alt}');
    expect(http.post).not.toHaveBeenCalled();
  });
});
