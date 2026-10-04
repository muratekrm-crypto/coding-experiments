import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { DocumentDetail, Space } from '@/lib/api/docs';
import { installDomPolyfills, ORG_ID, renderWithProviders, USER_ID } from './harness';

/**
 * Docs confirmations (bug hunt round 5): leaving a space (home card and removing yourself in
 * space settings) and the permanent-delete text of database pages.
 */

const m = vi.hoisted(() => ({
  role: 'member' as string,
  http: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: m.push, replace: vi.fn() }),
  usePathname: () => '/acme/docs',
}));
vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  const orgId = '0190a1b2-c3d4-7e5f-8a9b-00000000000a';
  return {
    useOrg: () => ({
      org: { organizationId: orgId, slug: 'acme', name: 'Acme', role: m.role },
      details: undefined,
      can: (action: never, resource: never) =>
        can(
          { userId: '0190a1b2-c3d4-7e5f-8a9b-00000000000b', role: m.role as never },
          action,
          resource,
        ).allowed,
    }),
    useOrgId: () => orgId,
    orgKeys: { members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/realtime/provider', () => ({
  useRealtimeRoom: () => undefined,
  useInvalidateOn: () => undefined,
}));
vi.mock('@/lib/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: '0190a1b2-c3d4-7e5f-8a9b-00000000000b', name: 'Me' } }),
}));
vi.mock('@/lib/api/client', async (orig) => ({
  ...(await orig<typeof ClientModule>()),
  http: m.http,
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { DocsHome } = await import('../docs-home');
const { SpaceSettings } = await import('../space-settings');
const { DocTopBar } = await import('../doc-top-bar');
const { TrashList } = await import('../trash-list');

const SPACE_ID = '0190a1b2-c3d4-7e5f-8a9b-0000000005a1';
const ADA = '0190a1b2-c3d4-7e5f-8a9b-0000000000ad';
const ts = '2026-01-01T00:00:00.000Z';
const empty = { data: [], pageInfo: { nextCursor: null, hasMore: false } };

function space(visibility: 'public' | 'private', myRole: 'admin' | 'member' = 'member'): Space {
  return {
    id: SPACE_ID,
    name: 'Design',
    icon: null,
    description: null,
    visibility,
    teamId: null,
    createdById: null,
    createdAt: ts,
    updatedAt: ts,
    archivedAt: null,
    myRole,
    memberCount: 2,
    permissions: { canCreateDocuments: true, canAdminister: myRole === 'admin', canJoin: false },
  };
}

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.clearAllMocks();
  m.role = 'member';
});

describe('DocsHome: leave a space', { timeout: 30_000 }, () => {
  function serve(s: Space) {
    m.http.get.mockImplementation(async (path: string) => {
      if (path.endsWith('/spaces')) return { data: [s] };
      return { data: [] };
    });
  }

  it('asks first; cancel stays; confirm leaves (public: you can rejoin)', async () => {
    const user = userEvent.setup();
    serve(space('public'));
    m.http.post.mockResolvedValue(undefined);
    renderWithProviders(<DocsHome />);
    await user.click(await screen.findByRole('button', { name: 'Leave' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave “Design”?' });
    expect(dialog).toHaveTextContent('You can still open its pages and rejoin it later.');
    expect(dialog).not.toHaveTextContent('cannot be undone');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.http.post).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Leave' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Leave “Design”?' })).getByRole('button', {
        name: 'Leave space',
      }),
    );
    await waitFor(() =>
      expect(m.http.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG_ID}/spaces/${SPACE_ID}/leave`),
    );
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith('You left the space'));
  });

  it('a private space explains that a space admin has to add you again', async () => {
    const user = userEvent.setup();
    serve(space('private'));
    renderWithProviders(<DocsHome />);
    await user.click(await screen.findByRole('button', { name: 'Leave' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave “Design”?' });
    expect(dialog).toHaveTextContent('You lose access to its pages.');
    expect(dialog).toHaveTextContent('a space admin has to add you again');
  });
});

describe('SpaceSettings: removing yourself is leaving', { timeout: 30_000 }, () => {
  beforeEach(() => {
    m.http.get.mockImplementation(async (path: string) => {
      if (path.endsWith(`/spaces/${SPACE_ID}/members`))
        return {
          data: [
            {
              userId: USER_ID,
              name: 'Me',
              avatarUrl: null,
              role: 'admin',
              orgRole: 'member',
              joinedAt: ts,
            },
            {
              userId: ADA,
              name: 'Ada',
              avatarUrl: null,
              role: 'member',
              orgRole: 'member',
              joinedAt: ts,
            },
          ],
          pageInfo: { nextCursor: null, hasMore: false },
        };
      return empty;
    });
  });

  it('confirms with leave wording and goes to the docs home afterwards', async () => {
    const user = userEvent.setup();
    m.http.delete.mockResolvedValue(undefined);
    renderWithProviders(<SpaceSettings space={space('private', 'admin')} />);
    await user.click(await screen.findByRole('button', { name: 'Remove Me' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave “Design”?' });
    expect(dialog).toHaveTextContent('You lose access to its pages.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(m.http.delete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Remove Me' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Leave “Design”?' })).getByRole('button', {
        name: 'Leave space',
      }),
    );
    await waitFor(() =>
      expect(m.http.delete).toHaveBeenCalledWith(
        `/api/v1/orgs/${ORG_ID}/spaces/${SPACE_ID}/members/${USER_ID}`,
      ),
    );
    await waitFor(() => expect(m.push).toHaveBeenCalledWith('/acme/docs'));
    expect(m.toast.success).toHaveBeenCalledWith('You left the space');
  });

  it('removing someone else keeps the remove wording and stays on the page', async () => {
    const user = userEvent.setup();
    m.http.delete.mockResolvedValue(undefined);
    renderWithProviders(<SpaceSettings space={space('private', 'admin')} />);
    await user.click(await screen.findByRole('button', { name: 'Remove Ada' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Ada from the space?' });
    expect(dialog).toHaveTextContent('They lose access to private pages of this space.');
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(m.http.delete).toHaveBeenCalledWith(
        `/api/v1/orgs/${ORG_ID}/spaces/${SPACE_ID}/members/${ADA}`,
      ),
    );
    expect(m.push).not.toHaveBeenCalled();
  });
});

describe('deleting a database page says its rows go too', { timeout: 30_000 }, () => {
  const doc = (kind: 'page' | 'database'): DocumentDetail => ({
    id: '0190a1b2-c3d4-7e5f-8a9b-0000000000d1',
    spaceId: SPACE_ID,
    parentId: null,
    projectId: null,
    kind,
    title: 'Roadmap',
    icon: null,
    cover: null,
    position: 0,
    hasChildren: false,
    revision: 1,
    createdById: USER_ID,
    updatedById: null,
    createdAt: ts,
    updatedAt: ts,
    archivedAt: null,
    content: { type: 'doc', content: [] },
    breadcrumbs: [],
    isFavorite: false,
    permissions: { canEdit: true, canDelete: true },
  });

  beforeEach(() => {
    m.http.get.mockImplementation(async (path: string) => {
      if (path.endsWith(`/spaces/${SPACE_ID}`)) return { data: space('public', 'admin') };
      return empty;
    });
  });

  async function openDelete(kind: 'page' | 'database') {
    const user = userEvent.setup();
    renderWithProviders(<DocTopBar doc={doc(kind)} showVersions={false} />);
    await user.click(screen.getByRole('button', { name: 'Page actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete permanently' }));
    return { user, dialog: await screen.findByRole('dialog', { name: /Delete “Roadmap”/ }) };
  }

  it('database: all of its rows are deleted; cancel deletes nothing', async () => {
    const { user, dialog } = await openDelete('database');
    expect(dialog).toHaveTextContent('all of its rows and views');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(m.http.delete).not.toHaveBeenCalled();
  });

  it('page: the page and its sub-pages', async () => {
    const { dialog } = await openDelete('page');
    expect(dialog).toHaveTextContent('The page and all of its sub-pages are deleted');
    expect(dialog).not.toHaveTextContent('rows');
  });

  it('the trash uses the same database wording', async () => {
    const user = userEvent.setup();
    const {
      content: _c,
      breadcrumbs: _b,
      isFavorite: _f,
      permissions: _p,
      ...summary
    } = {
      ...doc('database'),
      archivedAt: ts,
    };
    m.http.get.mockResolvedValue({
      data: [summary],
      pageInfo: { nextCursor: null, hasMore: false },
    });
    renderWithProviders(<TrashList space={space('public', 'admin')} />);
    await user.click(await screen.findByRole('button', { name: /Delete Roadmap/ }));
    const dialog = await screen.findByRole('dialog', { name: /Delete “Roadmap”/ });
    expect(dialog).toHaveTextContent('all of its rows and views');
  });
});
