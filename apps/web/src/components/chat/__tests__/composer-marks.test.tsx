import { getSchema } from '@tiptap/core';
import { render } from '@testing-library/react';
import type { RichTextDoc, RichTextNode } from '@nexus/shared';
import { describe, expect, it, vi } from 'vitest';
import { buildExtensions } from '@/components/editor/extensions';
import { I18nProvider } from '@/lib/i18n/provider';
import { BODY_MARKS, bodyToDoc, docToBody } from '../logic/body';

/**
 * Regression: the chat composer offered Underline and Highlight, but message bodies are plain
 * text with Markdown-style marks, so those were silently dropped on send. The composer now
 * only has the marks the body format stores, and each of them survives the round trip.
 */

const captured = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));
vi.mock('@/components/editor', () => ({
  RichTextEditor: (props: Record<string, unknown>) => {
    captured.props = props;
    return null;
  },
}));
const { ChatEditor } = await import('../chat-editor');

const chatSchema = getSchema(
  buildExtensions({
    variant: 'minimal',
    markSet: 'markdown',
    mentions: { search: async () => [], popupLabel: 'Mention' },
  }),
);

const doc = (...content: RichTextNode[]): RichTextDoc => ({
  type: 'doc',
  content: [{ type: 'paragraph', content }],
});

describe('chat composer marks', () => {
  it('uses the Markdown mark set', () => {
    render(
      <I18nProvider initialLocale="en">
        <ChatEditor orgId="o1" placeholder="Message" ariaLabel="Message" onSubmit={() => {}} />
      </I18nProvider>,
    );
    expect(captured.props).toMatchObject({ variant: 'minimal', markSet: 'markdown' });
  });

  it('has exactly the marks a message body can store (no underline / highlight)', () => {
    expect(Object.keys(chatSchema.marks).sort()).toEqual([...BODY_MARKS].sort());
    expect(chatSchema.marks.underline).toBeUndefined();
    expect(chatSchema.marks.highlight).toBeUndefined();
  });

  it.each(BODY_MARKS)('"%s" survives send → render (docToBody → bodyToDoc)', (mark) => {
    const marks =
      mark === 'link'
        ? [{ type: mark, attrs: { href: 'https://example.com/x' } }]
        : [{ type: mark }];
    const sent = doc(
      { type: 'text', text: 'before ' },
      { type: 'text', text: 'word', marks },
      { type: 'text', text: ' after' },
    );
    expect(bodyToDoc(docToBody(sent))).toEqual(sent);
  });

  it('keeps underline and highlight in rich editors (comments, documents)', () => {
    const comments = getSchema(buildExtensions({ variant: 'minimal' }));
    expect(comments.marks.underline).toBeDefined();
    expect(comments.marks.highlight).toBeDefined();
  });
});
