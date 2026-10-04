import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RichTextDoc } from '@nexus/shared';
import type * as ClientModule from '@/lib/api/client';
import type { Issue } from '@/lib/api/issues';
import { I18nProvider } from '@/lib/i18n/provider';
import { makeIssue } from '@/components/issues/__tests__/fixtures';
import { editorOf, focusEditor, stubEditorLayout } from '@/components/editor/__tests__/dom';

/**
 * Issue description with the real editor: new server text replaces the content even while the
 * editor has focus (nothing unsaved), and a conflicting edit keeps the user's text until they
 * load the other version.
 */

const m = vi.hoisted(() => ({ patch: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: vi.fn(), post: vi.fn(), patch: m.patch, delete: vi.fn() },
}));

const { IssueDescription } = await import('../description');

const ORG = '00000000-0000-4000-8000-0000000000aa';
const doc = (text: string): RichTextDoc => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});
const issue = (version: number, text: string): Issue =>
  ({
    ...makeIssue({ n: 1, title: 'Fix the login page' }),
    version,
    description: doc(text),
  }) as Issue;

beforeAll(stubEditorLayout);
beforeEach(() => {
  vi.clearAllMocks();
  // Saves never finish: the tests look at what the editor shows.
  m.patch.mockReturnValue(new Promise(() => undefined));
});
afterEach(cleanup);

function setup(initial: Issue) {
  const qc = new QueryClient();
  const ui = (i: Issue) => (
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <IssueDescription orgId={ORG} issue={i} canEdit />
      </I18nProvider>
    </QueryClientProvider>
  );
  const view = render(ui(initial));
  const root = () => screen.getByRole('textbox', { name: 'Description' });
  return {
    root,
    editor: () => editorOf(root()),
    rerender: (i: Issue) => view.rerender(ui(i)),
  };
}

describe('IssueDescription', () => {
  it('shows someone else’s text right away while focused when nothing is unsaved', async () => {
    const d = setup(issue(1, 'Original steps'));
    await waitFor(() => expect(d.root()).toHaveTextContent('Original steps'));
    focusEditor(d.root());
    d.rerender(issue(2, 'Their new steps'));
    await waitFor(() => expect(d.root()).toHaveTextContent('Their new steps'));
    expect(d.editor().isFocused).toBe(true);
    expect(m.patch).not.toHaveBeenCalled();
  });

  it('keeps my unsaved text on a conflicting edit until I load their version', async () => {
    const d = setup(issue(1, 'Original'));
    await waitFor(() => expect(d.root()).toHaveTextContent('Original'));
    focusEditor(d.root());
    act(() => void d.editor().commands.insertContent('Mine: '));
    d.rerender(issue(2, 'Theirs'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('updated by someone else');
    expect(d.root()).toHaveTextContent('Mine: Original');
    fireEvent.click(screen.getByRole('button', { name: 'Load their version' }));
    await waitFor(() => expect(d.root()).toHaveTextContent('Theirs'));
    expect(d.root()).not.toHaveTextContent('Mine');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
