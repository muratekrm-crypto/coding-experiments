import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { translate } from '@/lib/i18n';
import { filterSlashCommands, type SlashLabels } from '../extensions';
import { RichTextView } from '../rich-text-view';
import type { RichTextDoc } from '@nexus/shared';

const doc = (...content: RichTextDoc['content']): RichTextDoc => ({ type: 'doc', content });
const text = (t: string, marks?: Array<{ type: string; attrs?: Record<string, unknown> }>) => ({
  type: 'text',
  text: t,
  ...(marks ? { marks } : {}),
});

describe('RichTextView (safe renderer)', () => {
  it('renders headings, lists, task items, code and tables', () => {
    const { container } = render(
      <RichTextView
        doc={doc(
          { type: 'heading', attrs: { level: 2 }, content: [text('Title')] },
          {
            type: 'bulletList',
            content: [
              { type: 'listItem', content: [{ type: 'paragraph', content: [text('one')] }] },
            ],
          },
          {
            type: 'taskList',
            content: [
              {
                type: 'taskItem',
                attrs: { checked: true },
                content: [{ type: 'paragraph', content: [text('done')] }],
              },
            ],
          },
          { type: 'codeBlock', attrs: { language: 'ts' }, content: [text('const x = 1;')] },
          {
            type: 'table',
            content: [
              {
                type: 'tableRow',
                content: [
                  { type: 'tableHeader', content: [{ type: 'paragraph', content: [text('H')] }] },
                ],
              },
              {
                type: 'tableRow',
                content: [
                  { type: 'tableCell', content: [{ type: 'paragraph', content: [text('C')] }] },
                ],
              },
            ],
          },
        )}
      />,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Title' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['one', 'done']);
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(container.querySelector('pre code')?.textContent).toBe('const x = 1;');
    expect(screen.getByRole('columnheader', { name: 'H' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'C' })).toBeInTheDocument();
  });

  it('applies marks and only renders safe links', () => {
    const { container } = render(
      <RichTextView
        doc={doc({
          type: 'paragraph',
          content: [
            text('bold', [{ type: 'bold' }]),
            text('good', [{ type: 'link', attrs: { href: 'https://example.com' } }]),
            text('evil', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]),
            text('internal', [{ type: 'link', attrs: { href: '/acme/issues/ENG-1' } }]),
          ],
        })}
      />,
    );
    expect(container.querySelector('strong')?.textContent).toBe('bold');
    const good = screen.getByRole('link', { name: 'good' });
    expect(good).toHaveAttribute('href', 'https://example.com/');
    expect(good).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    expect(good).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('link', { name: 'evil' })).toBeNull();
    expect(screen.getByText('evil').closest('a')).toBeNull();
    expect(screen.getByRole('link', { name: 'internal' })).not.toHaveAttribute('target');
  });

  it('drops unknown nodes and unsafe images instead of rendering markup', () => {
    const { container } = render(
      <RichTextView
        doc={doc(
          { type: 'script', content: [text('alert(1)')] } as never,
          { type: 'image', attrs: { src: 'javascript:alert(1)', alt: 'x' } },
          { type: 'image', attrs: { src: 'https://cdn.example/a.png', alt: 'ok' } },
          { type: 'paragraph', content: [text('<b>not html</b>')] },
        )}
      />,
    );
    expect(container.innerHTML).not.toContain('alert(1)');
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'ok' })).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('<b>not html</b>')).toBeInTheDocument();
  });

  it('renders mentions with a custom renderer and an empty fallback', () => {
    const mention = {
      type: 'mention',
      attrs: { id: '0190f0f0-0000-7000-8000-000000000001', label: 'Ada', kind: 'user' },
    };
    render(
      <RichTextView
        doc={doc({ type: 'paragraph', content: [text('hi '), mention] })}
        renderMention={(a) => <a href={`/u/${a.id}`}>@{a.label}</a>}
      />,
    );
    expect(screen.getByRole('link', { name: '@Ada' })).toBeInTheDocument();
    render(<RichTextView doc={doc({ type: 'paragraph' })} emptyFallback={<span>Nothing</span>} />);
    expect(screen.getByText('Nothing')).toBeInTheDocument();
  });
});

describe('slash command filtering', () => {
  const labels = Object.fromEntries(
    (
      [
        'paragraph',
        'heading1',
        'heading2',
        'heading3',
        'bulletList',
        'orderedList',
        'taskList',
        'blockquote',
        'codeBlock',
        'table',
        'divider',
      ] as const
    ).map((id) => [
      id,
      {
        title: translate('en', `editor.blocks.${id}.title`),
        description: translate('en', `editor.blocks.${id}.description`),
      },
    ]),
  ) as SlashLabels;

  it('lists every command for an empty query', () => {
    expect(filterSlashCommands(labels, '')).toHaveLength(11);
  });

  it('fuzzy-matches titles and ids, best first', () => {
    expect(filterSlashCommands(labels, 'tab')[0]?.id).toBe('table');
    expect(filterSlashCommands(labels, 'todo')[0]?.id).toBe('taskList');
    expect(filterSlashCommands(labels, 'h2')[0]?.id).toBe('heading2');
    expect(filterSlashCommands(labels, 'zzzz')).toEqual([]);
  });

  it('uses translated titles', () => {
    const tr = { ...labels, table: { title: 'Tablo', description: '' } };
    expect(filterSlashCommands(tr, 'tablo')[0]?.id).toBe('table');
  });
});
