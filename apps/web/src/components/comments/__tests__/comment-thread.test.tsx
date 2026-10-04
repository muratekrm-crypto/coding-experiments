import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RichTextDoc } from '@nexus/shared';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import type * as ClientModule from '@/lib/api/client';
import type * as EditorModule from '@/components/editor';
import { I18nProvider } from '@/lib/i18n/provider';
import { ADA, comment, ISSUE, ME, thread, uuid } from './fixtures';

/**
 * CommentThread with the network, realtime and org context mocked. The Tiptap editor is
 * replaced by a textarea with the same handle (jsdom has no contenteditable input pipeline).
 */

const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  api: vi.fn(),
  role: 'member' as string,
  handlers: new Map<string, (e: RealtimeEvent) => void>(),
}));

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  return {
    useOrgId: () => '00000000-0000-4000-8000-0000000000aa',
    useOrg: () => ({
      org: {
        organizationId: '00000000-0000-4000-8000-0000000000aa',
        slug: 'acme',
        role: m.role,
        name: 'Acme',
      },
      can: (action: never, resource: never) =>
        can(
          { userId: '00000000-0000-4000-8000-000000000001', role: m.role as never },
          action,
          resource,
        ).allowed,
    }),
  };
});
vi.mock('@/lib/auth/auth-provider', () => {
  const value = {
    user: { id: '00000000-0000-4000-8000-000000000001', name: 'Me', avatarUrl: null },
  };
  return { useAuth: () => value };
});
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: m.patch, delete: m.del },
  api: m.api,
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtimeRoom: (room: string | null, handler: (e: RealtimeEvent) => void) => {
    if (room) m.handlers.set(room, handler);
  },
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/components/editor', async (importOriginal) => {
  const actual = await importOriginal<typeof EditorModule>();
  const toDoc = (text: string): RichTextDoc => ({
    type: 'doc',
    content: text
      ? [{ type: 'paragraph', content: [{ type: 'text', text }] }]
      : [{ type: 'paragraph' }],
  });
  const textOf = (d: RichTextDoc | null | undefined) =>
    (d?.content ?? [])
      .flatMap((p) => p.content ?? [])
      .map((n) => n.text ?? '')
      .join('');
  const FakeEditor = forwardRef(function FakeEditor(
    props: {
      value?: RichTextDoc | null;
      ariaLabel?: string;
      autoFocus?: boolean;
      onChange?: (d: RichTextDoc) => void;
      onSubmit?: (d: RichTextDoc) => void;
    },
    ref: Ref<unknown>,
  ) {
    const [text, setText] = useState(() => textOf(props.value));
    const latest = useRef(text);
    const el = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => ({
      focus: () => el.current?.focus(),
      clear: () => {
        latest.current = '';
        setText('');
      },
      getJSON: () => toDoc(latest.current),
      isEmpty: () => !latest.current,
    }));
    return (
      <textarea
        ref={el}
        aria-label={props.ariaLabel}
        autoFocus={props.autoFocus}
        value={text}
        onChange={(e) => {
          latest.current = e.target.value;
          setText(e.target.value);
          props.onChange?.(toDoc(e.target.value));
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            props.onSubmit?.(toDoc(latest.current));
          }
        }}
      />
    );
  });
  return { ...actual, RichTextEditor: FakeEditor };
});

const { CommentThread } = await import('../comment-thread');

const ROOM = `issue:${ISSUE}`;
const page = (threads: unknown[]) => ({
  data: threads,
  pageInfo: { nextCursor: null, hasMore: false },
});

function renderThread(props: Partial<Parameters<typeof CommentThread>[0]> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <CommentThread
          orgId="00000000-0000-4000-8000-0000000000aa"
          target={{ type: 'issue', id: ISSUE }}
          {...props}
        />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

const emit = (type: string, data: unknown, actorId: string | null = ADA.id) =>
  act(() =>
    m.handlers.get(ROOM)!({
      id: 'e',
      type,
      orgId: 'o',
      actorId,
      data,
      ts: '2026-06-01T00:00:00.000Z',
    }),
  );

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});
beforeEach(() => {
  vi.clearAllMocks();
  m.role = 'member';
  m.handlers.clear();
  window.location.hash = '';
});
afterEach(cleanup);

describe('CommentThread', () => {
  it('renders threads, replies, edited markers, tombstones and the count', async () => {
    m.get.mockResolvedValue(
      page([
        thread(1, [comment(2, { parentId: uuid(1), author: ME })], {
          editedAt: '2026-01-01T00:01:00.000Z',
        }),
        thread(3, [comment(4, { parentId: uuid(3) })], {
          deletedAt: '2026-01-02T00:00:00.000Z',
          body: null,
          bodyText: '',
          author: null,
        }),
      ]),
    );
    renderThread();
    const feed = await screen.findByRole('feed', { name: 'Comments' });
    const articles = within(feed).getAllByRole('article');
    expect(articles[0]).toHaveAccessibleName(/^Comment by Ada,/);
    expect(articles[0]).toHaveTextContent('(edited)');
    expect(within(feed).getByRole('article', { name: /^Reply by Me,/ })).toHaveTextContent(
      'comment 2',
    );
    expect(within(feed).getByRole('article', { name: 'Deleted comment' })).toHaveTextContent(
      'This comment was deleted.',
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Comments3 comments');
    expect(m.get).toHaveBeenCalledWith(
      `/api/v1/orgs/00000000-0000-4000-8000-0000000000aa/issues/${ISSUE}/comments`,
      { limit: 100, cursor: undefined },
      expect.anything(),
    );
  });

  it('posts optimistically with a clientId; Mod+Enter submits; the answer confirms', async () => {
    m.get.mockResolvedValue(page([]));
    let resolve!: (v: unknown) => void;
    m.post.mockReturnValue(new Promise((r) => (resolve = r)));
    renderThread();
    expect(await screen.findByText('No comments yet')).toBeInTheDocument();
    const box = screen.getByRole('textbox', { name: 'Write a comment' });
    await userEvent.type(box, 'Hello there');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    expect(box).toHaveValue('');
    const pendingArticle = await screen.findByRole('article', { name: /Comment by Me, Sending…/ });
    expect(pendingArticle).toHaveAttribute('aria-busy', 'true');
    const [, body] = m.post.mock.calls[0]!;
    expect(body).toMatchObject({ body: { type: 'doc' }, clientId: expect.any(String) });
    await act(async () => resolve({ data: comment(10, { author: ME, bodyText: 'Hello there' }) }));
    const confirmed = await screen.findByRole('article', { name: /^Comment by Me, / });
    expect(confirmed).toHaveAttribute('id', `comment-${uuid(10)}`);
    expect(screen.getByRole('status')).toHaveTextContent('Comment posted');
  });

  it('a failed send stays in the list; Retry resends with the same clientId', async () => {
    m.get.mockResolvedValue(page([]));
    m.post.mockRejectedValueOnce(new Error('offline'));
    renderThread();
    const box = await screen.findByRole('textbox', { name: 'Write a comment' });
    await userEvent.type(box, 'Try me');
    await userEvent.click(screen.getByRole('button', { name: 'Comment' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not sent');
    m.post.mockResolvedValueOnce({ data: comment(11, { author: ME }) });
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(m.post).toHaveBeenCalledTimes(2));
    expect(m.post.mock.calls[1]![1].clientId).toBe(m.post.mock.calls[0]![1].clientId);
    expect(await screen.findByRole('article', { name: /^Comment by Me, / })).toHaveAttribute(
      'id',
      `comment-${uuid(11)}`,
    );
  });

  it('empty comments are not sent', async () => {
    m.get.mockResolvedValue(page([]));
    renderThread();
    await userEvent.click(await screen.findByRole('button', { name: 'Comment' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Write something or attach a file first.',
    );
    expect(m.post).not.toHaveBeenCalled();
  });

  it('applies realtime events from the target room without refetching', async () => {
    m.get.mockResolvedValue(page([thread(1)]));
    renderThread();
    await screen.findByRole('article', { name: /^Comment by Ada,/ });
    await emit('comment.created', {
      target: { type: 'issue', id: ISSUE },
      comment: comment(5, {
        bodyText: 'live!',
        body: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'live!' }] }],
        },
      }),
    });
    expect(await screen.findByText('live!')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('New comment from Ada');
    await emit('comment.reaction_added', {
      target: { type: 'issue', id: ISSUE },
      commentId: uuid(5),
      emoji: '👍',
      userId: ADA.id,
    });
    expect(await screen.findByRole('button', { name: '👍 1 reaction' })).toBeInTheDocument();
    // Other targets' events are ignored.
    await emit('comment.deleted', {
      target: { type: 'issue', id: uuid(999) },
      commentId: uuid(1),
      parentId: null,
    });
    expect(screen.getByText('comment 1')).toBeInTheDocument();
    await emit('comment.deleted', {
      target: { type: 'issue', id: ISSUE },
      commentId: uuid(1),
      parentId: null,
    });
    await waitFor(() => expect(screen.queryByText('comment 1')).toBeNull());
    expect(m.get).toHaveBeenCalledTimes(1);
  });

  it('toggles my reaction optimistically and takes the server answer', async () => {
    m.get.mockResolvedValue(
      page([thread(1, [], { reactions: [{ emoji: '🎉', count: 2, reactedByMe: false }] })]),
    );
    m.post.mockResolvedValue({
      data: { commentId: uuid(1), reactions: [{ emoji: '🎉', count: 3, reactedByMe: true }] },
    });
    renderThread();
    await userEvent.click(await screen.findByRole('button', { name: '🎉 2 reactions' }));
    expect(
      await screen.findByRole('button', { name: '🎉 3 reactions, including you' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(m.post).toHaveBeenCalledWith(
      `/api/v1/orgs/00000000-0000-4000-8000-0000000000aa/comments/${uuid(1)}/reactions`,
      { emoji: '🎉' },
    );
  });

  it('deletes my comment after confirmation; a root with replies becomes a tombstone', async () => {
    m.get.mockResolvedValue(page([thread(1, [comment(2, { parentId: uuid(1) })], { author: ME })]));
    m.del.mockResolvedValue(undefined);
    renderThread();
    const mine = await screen.findByRole('article', { name: /^Comment by Me,/ });
    await userEvent.click(within(mine).getAllByRole('button', { name: 'Comment actions' })[0]!);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete this comment?' });
    expect(dialog).toHaveTextContent('Its replies stay in the thread');
    expect(dialog).not.toHaveTextContent('audit log');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete comment' }));
    expect(await screen.findByText('This comment was deleted.')).toBeInTheDocument();
    expect(m.del).toHaveBeenCalledWith(
      `/api/v1/orgs/00000000-0000-4000-8000-0000000000aa/comments/${uuid(1)}`,
    );
    await waitFor(() =>
      expect(screen.getByRole('article', { name: 'Deleted comment' })).toHaveFocus(),
    );
  });

  it("admins may remove others' comments with a moderation note; members may not", async () => {
    m.get.mockResolvedValue(page([thread(1)]));
    m.role = 'admin';
    renderThread();
    const theirs = await screen.findByRole('article', { name: /^Comment by Ada,/ });
    await userEvent.click(within(theirs).getByRole('button', { name: 'Comment actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete…' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'You are removing a comment written by Ada',
    );
    cleanup();
    m.role = 'member';
    renderThread();
    const again = await screen.findByRole('article', { name: /^Comment by Ada,/ });
    await userEvent.click(within(again).getByRole('button', { name: 'Comment actions' }));
    expect(await screen.findByRole('menuitem', { name: 'Copy link' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete…' })).toBeNull();
  });

  it('edits my comment inline (Escape cancels, Mod+Enter saves)', async () => {
    m.get.mockResolvedValue(page([thread(1, [], { author: ME })]));
    m.patch.mockResolvedValue({
      data: comment(1, { author: ME, bodyText: 'changed', editedAt: '2026-01-05T00:00:00.000Z' }),
    });
    renderThread();
    const mine = await screen.findByRole('article', { name: /^Comment by Me,/ });
    await userEvent.click(within(mine).getByRole('button', { name: 'Comment actions' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const edit = await screen.findByRole('textbox', { name: 'Edit comment' });
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
    expect(edit).not.toBeInTheDocument();
    await userEvent.click(within(mine).getByRole('button', { name: 'Comment actions' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const box = await screen.findByRole('textbox', { name: 'Edit comment' });
    await userEvent.clear(box);
    await userEvent.type(box, 'changed');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() =>
      expect(m.patch).toHaveBeenCalledWith(
        `/api/v1/orgs/00000000-0000-4000-8000-0000000000aa/comments/${uuid(1)}`,
        expect.objectContaining({ clientId: expect.any(String) }),
      ),
    );
    expect(await screen.findByRole('article', { name: /^Comment by Me,/ })).toHaveTextContent(
      '(edited)',
    );
  });

  it('replies in a thread composer; long threads collapse', async () => {
    const replies = [2, 3, 4, 5, 6].map((n) => comment(n, { parentId: uuid(1) }));
    m.get.mockResolvedValue(page([thread(1, replies)]));
    m.post.mockResolvedValue({ data: comment(7, { parentId: uuid(1), author: ME }) });
    renderThread();
    const show = await screen.findByRole('button', { name: 'Show 2 earlier replies' });
    expect(screen.queryByText('comment 2')).toBeNull();
    await userEvent.click(show);
    expect(screen.getByText('comment 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reply' }));
    const reply = screen.getByRole('textbox', { name: 'Reply to Ada' });
    expect(reply).toHaveFocus();
    await userEvent.type(reply, 'Agreed');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(m.post.mock.calls[0]![1]).toMatchObject({ parentId: uuid(1) }));
  });

  it('read-only: viewers and archived targets get an explanation instead of a composer', async () => {
    m.get.mockResolvedValue(page([thread(1)]));
    m.role = 'viewer';
    renderThread();
    expect(await screen.findByText(/read-only access/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Write a comment' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reply' })).toBeNull();
    cleanup();
    m.role = 'member';
    renderThread({ readOnly: true });
    expect(await screen.findByText(/This issue is archived/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Write a comment' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add reaction' })).toBeNull();
  });

  it('deep links focus and highlight the comment', async () => {
    window.location.hash = `#comment-${uuid(3)}`;
    m.get.mockResolvedValue(page([thread(1), thread(3)]));
    renderThread();
    await screen.findByText('comment 3');
    await waitFor(() => expect(document.getElementById(`comment-${uuid(3)}`)).toHaveFocus());
    expect(document.getElementById(`comment-${uuid(3)}`)).toHaveClass('ring-2');
  });

  it('reports a missing deep-link target, unless threads share the page', async () => {
    const { toast } = await import('@/components/ui/toast');
    window.location.hash = `#comment-${uuid(99)}`;
    m.get.mockResolvedValue(page([thread(1)]));
    renderThread();
    await waitFor(() =>
      expect(toast.message).toHaveBeenCalledWith('That comment no longer exists.'),
    );
    cleanup();
    vi.mocked(toast.message).mockClear();
    renderThread({ sharedPage: true });
    await screen.findByText('comment 1');
    await new Promise((r) => setTimeout(r, 50));
    expect(toast.message).not.toHaveBeenCalled();
  });

  it('renders its heading at the requested level', async () => {
    m.get.mockResolvedValue(page([thread(1)]));
    renderThread({ headingLevel: 4, label: 'Update comments' });
    expect(
      await screen.findByRole('heading', { level: 4, name: /Update comments/ }),
    ).toBeInTheDocument();
  });
});
