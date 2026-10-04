import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';
import { UploadError, type Attachment } from '@/lib/api/attachments';
import { AttachButton, AttachmentUploader } from '../attachment-uploader';
import { AttachmentList } from '../attachment-list';
import { EmojiPicker } from '../emoji-picker';
import { ReactionBar } from '../reaction-bar';
import { useAttachmentUploads, type Uploader } from '../use-attachment-uploads';

afterEach(cleanup);

const wrap = (ui: ReactNode) => render(<I18nProvider initialLocale="en">{ui}</I18nProvider>);

describe('ReactionBar', () => {
  const reactions = [
    { emoji: '👍', count: 3, userIds: ['me', 'ada', 'bo'], reacted: true },
    { emoji: 'tada', count: 1, userIds: ['ada'], reacted: false },
  ];
  const names: Record<string, string> = { me: 'You', ada: 'Ada', bo: 'Bo' };

  it('labels each group with the count and whether I reacted, as toggle buttons', () => {
    wrap(
      <ReactionBar
        reactions={reactions}
        onToggle={() => undefined}
        resolveName={(id) => names[id]}
      />,
    );
    const mine = screen.getByRole('button', { name: '👍 3 reactions, including you' });
    expect(mine).toHaveAttribute('aria-pressed', 'true');
    expect(mine).toHaveAttribute('title', 'Reacted by You, Ada, Bo');
    // Server shortcodes render as characters.
    const other = screen.getByRole('button', { name: '🎉 1 reaction' });
    expect(other).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('group', { name: 'Reactions' })).toBeInTheDocument();
  });

  it('toggles: removes mine, adds to others', async () => {
    const onToggle = vi.fn();
    wrap(<ReactionBar reactions={reactions} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole('button', { name: /👍 3 reactions/ }));
    await userEvent.click(screen.getByRole('button', { name: /🎉 1 reaction/ }));
    expect(onToggle.mock.calls).toEqual([
      ['👍', false],
      ['tada', true],
    ]);
  });

  it('summarizes unknown reactors and is read-only without permission', () => {
    wrap(
      <ReactionBar
        reactions={[{ emoji: '👀', count: 5, userIds: ['ada'], reacted: false }]}
        onToggle={() => undefined}
        resolveName={(id) => names[id]}
        canReact={false}
      />,
    );
    const btn = screen.getByRole('button', { name: '👀 5 reactions' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', 'Reacted by Ada and 4 others');
    expect(screen.queryByRole('button', { name: 'Add reaction' })).toBeNull();
  });

  it('renders nothing without reactions', () => {
    const { container } = wrap(<ReactionBar reactions={[]} onToggle={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('EmojiPicker', () => {
  beforeEach(() => localStorage.clear());

  it('is a combobox driving a listbox; arrows move in 2D and Enter picks', async () => {
    const onSelect = vi.fn();
    wrap(<EmojiPicker onSelect={onSelect} columns={8} />);
    const input = screen.getByRole('combobox', { name: 'Search emoji' });
    expect(input).toHaveFocus();
    const active = () => document.getElementById(input.getAttribute('aria-activedescendant')!)!;
    expect(active()).toHaveAttribute('aria-selected', 'true');
    expect(active().textContent).toBe('😀');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(active().textContent).toBe('😄');
    await userEvent.keyboard('{ArrowDown}');
    expect(active().textContent).toBe('😉'); // 8 columns: index 2 → 10
    await userEvent.keyboard('{ArrowUp}{ArrowLeft}');
    expect(active().textContent).toBe('😃');
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('😃');
    expect(JSON.parse(localStorage.getItem('nx-recent-emojis')!)).toEqual(['😃']);
  });

  it('searches by keyword, shows recents first and reports no results', async () => {
    localStorage.setItem('nx-recent-emojis', JSON.stringify(['🚀']));
    const onSelect = vi.fn();
    wrap(<EmojiPicker onSelect={onSelect} />);
    expect(screen.getByRole('group', { name: 'Recently used' })).toBeInTheDocument();
    const input = screen.getByRole('combobox', { name: 'Search emoji' });
    expect(document.getElementById(input.getAttribute('aria-activedescendant')!)!.textContent).toBe(
      '🚀',
    );
    await userEvent.type(input, 'lit');
    expect(screen.getByRole('group', { name: 'Search results' })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('🔥');
    await userEvent.clear(input);
    await userEvent.type(input, 'qqqzzz');
    expect(screen.getByRole('status')).toHaveTextContent('No emoji found');
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('picks with the mouse', async () => {
    const onSelect = vi.fn();
    wrap(<EmojiPicker onSelect={onSelect} />);
    await userEvent.click(screen.getAllByRole('option', { name: 'thumbsup' })[0]!);
    expect(onSelect).toHaveBeenCalledWith('👍');
  });
});

function attachment(name: string): Attachment {
  return {
    id: '00000000-0000-4000-8000-0000000000f1',
    filename: name,
    contentType: 'image/png',
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    status: 'pending',
    target: null,
    uploader: null,
    createdAt: '2026-10-04T00:00:00Z',
    downloadUrl: '/api/v1/orgs/o/attachments/x/download',
  };
}

function Harness({ uploader, onReady }: { uploader: Uploader; onReady?: (n: number) => void }) {
  const c = useAttachmentUploads({ orgId: 'org', uploader });
  onReady?.(c.ready.length);
  return (
    <AttachmentUploader controller={c}>
      <AttachButton controller={c} />
      <div data-testid="drop">editor</div>
      <span data-testid="state">{`${c.busy ? 'busy' : 'idle'}:${c.ready.length}`}</span>
    </AttachmentUploader>
  );
}

const file = (name: string, size = 10, type = 'image/png') => {
  const f = new File([new Uint8Array(Math.min(size, 16))], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('AttachmentUploader', () => {
  it('prechecks size and type on the client without uploading', async () => {
    const uploader = vi.fn<Uploader>();
    const { container } = wrap(<Harness uploader={uploader} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toContain('.png');
    fireEvent.change(input, {
      target: { files: [file('big.png', 26 * 1024 * 1024), file('x.svg')] },
    });
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((a) => a.textContent)).toEqual([
      'Too large (max 25 MB)',
      'This file type is not supported',
    ]);
    expect(uploader).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove big.png' }));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('shows progress, then lists the finished upload', async () => {
    let finish: (a: Attachment) => void = () => undefined;
    const uploader = vi.fn<Uploader>((_org, f, opts) => {
      opts?.onProgress?.(0.4);
      return new Promise<Attachment>((resolve) => {
        finish = () => resolve(attachment(f.name));
      });
    });
    wrap(<Harness uploader={uploader} />);
    fireEvent.drop(screen.getByTestId('drop'), {
      dataTransfer: { files: [file('shot.png')], types: ['Files'] },
    });
    const bar = await screen.findByRole('progressbar', { name: 'Uploading shot.png' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(screen.getByTestId('state')).toHaveTextContent('busy:0');
    await act(async () => finish(attachment('shot.png')));
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('idle:1'));
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove shot.png' })).toBeInTheDocument();
  });

  it('accepts pasted files and shows server rejections (415) nicely', async () => {
    const uploader = vi.fn<Uploader>(() =>
      Promise.reject(new UploadError('unsupported_type', 'Unsupported')),
    );
    wrap(<Harness uploader={uploader} />);
    fireEvent.paste(screen.getByTestId('drop'), { clipboardData: { files: [file('fake.png')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('This file type is not supported');
    expect(uploader).toHaveBeenCalledTimes(1);
  });

  it('cancels an upload in flight (aborts the request)', async () => {
    let signal: AbortSignal | undefined;
    const uploader = vi.fn<Uploader>((_o, _f, opts) => {
      signal = opts?.signal;
      return new Promise<Attachment>((_r, reject) =>
        opts?.signal?.addEventListener('abort', () => reject(new UploadError('cancelled', 'x'))),
      );
    });
    wrap(<Harness uploader={uploader} />);
    fireEvent.drop(screen.getByTestId('drop'), {
      dataTransfer: { files: [file('a.pdf')], types: ['Files'] },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel upload of a.pdf' }));
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText('a.pdf')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('AttachmentList', () => {
  it('previews raster images inline and links other files for download (never SVG inline)', () => {
    wrap(
      <AttachmentList
        orgId="org"
        attachments={[
          { id: 'i1', filename: 'shot.png', contentType: 'image/png', sizeBytes: 2048 },
          { id: 'i2', filename: 'logo.svg', contentType: 'image/svg+xml', sizeBytes: 100 },
          {
            id: 'i3',
            filename: 'spec.pdf',
            contentType: 'application/pdf',
            sizeBytes: 5 * 1024 * 1024,
          },
        ]}
      />,
    );
    const img = screen.getByRole('img', { name: 'shot.png' });
    expect(img).toHaveAttribute(
      'src',
      '/api/v1/orgs/org/attachments/i1/download?disposition=inline',
    );
    expect(screen.getAllByRole('img')).toHaveLength(1);
    const svg = screen.getByRole('link', { name: /logo\.svg/ });
    expect(svg).toHaveAttribute('href', '/api/v1/orgs/org/attachments/i2/download');
    expect(svg).toHaveAttribute('download', 'logo.svg');
    expect(screen.getByRole('link', { name: /spec\.pdf/ })).toHaveTextContent('5 MB');
  });
});
