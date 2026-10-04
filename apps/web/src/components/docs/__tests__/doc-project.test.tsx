import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { detail, project, PROJECT_ID, uid } from '@/components/projects/__tests__/fixtures';
import { installDomPolyfills, orgMock, renderWithProviders, USER_ID } from './harness';

/** The page's "Project" property: show, link, move and unlink with the project picker. */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/docs/x',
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
  toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));
vi.mock('@/lib/api/client', async (orig) => ({
  ...(await orig<typeof ClientModule>()),
  http: m.http,
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { DocProjectProperty } = await import('../doc-project');
const { ApiError } = await import('@/lib/api/client');

const DOC_ID = uid(0x801);
/** The project name needs two queries (detail, options): allow for a busy machine. */
const LOADED = { timeout: 5_000 };
const GEMINI = project({ id: uid(0x802), name: 'Gemini' });

beforeAll(installDomPolyfills);
beforeEach(() => {
  vi.clearAllMocks();
  m.http.get.mockImplementation((url: string) => {
    if (url.endsWith(`/projects/${PROJECT_ID}`)) return Promise.resolve({ data: detail() });
    if (url.endsWith('/projects'))
      return Promise.resolve({ data: [project({ id: PROJECT_ID }), GEMINI] });
    return Promise.reject(new ApiError(404, 'not_found', 'Project not found'));
  });
  m.http.patch.mockImplementation((_url: string, body: { projectId: string | null }) =>
    Promise.resolve({ data: { id: DOC_ID, projectId: body.projectId } }),
  );
});

describe('DocProjectProperty', () => {
  it('editors see the linked project with a link to it, and move the page to another', async () => {
    renderWithProviders(<DocProjectProperty doc={{ id: DOC_ID, projectId: PROJECT_ID }} canEdit />);
    const trigger = await screen.findByRole('button', { name: 'Project: Apollo' }, LOADED);
    expect(screen.getByRole('link', { name: 'Open project Apollo' })).toHaveAttribute(
      'href',
      `/acme/projects/${PROJECT_ID}`,
    );
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole('option', { name: /Gemini/ }));
    await waitFor(() =>
      expect(m.http.patch).toHaveBeenCalledWith(
        `/api/v1/orgs/${orgMock.org.organizationId}/documents/${DOC_ID}`,
        { projectId: GEMINI.id },
      ),
    );
    expect(m.toast.success).toHaveBeenCalledWith('Linked to Gemini');
  });

  it('unlinks with "No project"; failures explain why', async () => {
    renderWithProviders(<DocProjectProperty doc={{ id: DOC_ID, projectId: PROJECT_ID }} canEdit />);
    fireEvent.click(await screen.findByRole('button', { name: 'Project: Apollo' }, LOADED));
    m.http.patch.mockRejectedValueOnce(new ApiError(403, 'forbidden', 'Not allowed'));
    fireEvent.click(await screen.findByRole('option', { name: 'No project' }));
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith('Could not change the project: Not allowed'),
    );
    expect(m.http.patch).toHaveBeenCalledWith(expect.stringContaining(DOC_ID), {
      projectId: null,
    });
  });

  it('an unlinked page offers the picker to editors and shows nothing to readers', async () => {
    const { unmount } = renderWithProviders(
      <DocProjectProperty doc={{ id: DOC_ID, projectId: null }} canEdit />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Project: No project' }, LOADED));
    fireEvent.click(await screen.findByRole('option', { name: /Apollo/ }));
    await waitFor(() =>
      expect(m.http.patch).toHaveBeenCalledWith(expect.stringContaining(DOC_ID), {
        projectId: PROJECT_ID,
      }),
    );
    unmount();
    const { container } = renderWithProviders(
      <DocProjectProperty doc={{ id: DOC_ID, projectId: null }} canEdit={false} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('readers see the project as a link; a project they cannot open is named generically', async () => {
    const { unmount } = renderWithProviders(
      <DocProjectProperty doc={{ id: DOC_ID, projectId: PROJECT_ID }} canEdit={false} />,
    );
    expect(await screen.findByRole('link', { name: 'Apollo' }, LOADED)).toHaveAttribute(
      'href',
      `/acme/projects/${PROJECT_ID}`,
    );
    expect(screen.queryByRole('button')).toBeNull();
    unmount();
    renderWithProviders(
      <DocProjectProperty doc={{ id: DOC_ID, projectId: uid(0x8ff) }} canEdit={false} />,
    );
    expect(await screen.findByText('A project', {}, LOADED)).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
