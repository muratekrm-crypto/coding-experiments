import { act, cleanup, render, waitFor } from '@testing-library/react';
import { createRef, type Ref } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RichTextDoc } from '@nexus/shared';
import { I18nProvider } from '@/lib/i18n/provider';
import { RichTextEditor, type RichTextEditorHandle } from '../rich-text-editor';
import { editorOf, focusEditor, stubEditorLayout } from './dom';

/**
 * The real Tiptap editor in jsdom: how `value` changes are applied around focus (the
 * RichTextEditor `value` contract) and the imperative `setContent`. jsdom has no layout and
 * does not focus contenteditable elements, so rects are stubbed and the editable root gets a
 * tabindex to receive focus / blur.
 */

beforeAll(stubEditorLayout);
afterEach(cleanup);

/** Paragraph texts of a document joined with "|". */
const plain = (d: RichTextDoc | undefined) =>
  (d?.content ?? []).map((p) => (p.content ?? []).map((n) => n.text ?? '').join('')).join('|');

const doc = (...paragraphs: string[]): RichTextDoc => ({
  type: 'doc',
  content: paragraphs.map((t) =>
    t ? { type: 'paragraph', content: [{ type: 'text', text: t }] } : { type: 'paragraph' },
  ),
});

interface Props {
  value: RichTextDoc | null;
  onChange?: (d: RichTextDoc) => void;
  onBlur?: (d: RichTextDoc) => void;
}

function setup(initial: RichTextDoc | null) {
  const handle = createRef<RichTextEditorHandle>();
  const onChange = vi.fn<(d: RichTextDoc) => void>();
  const onBlur = vi.fn<(d: RichTextDoc) => void>();
  const ui = (p: Props, ref: Ref<RichTextEditorHandle> = handle) => (
    <I18nProvider initialLocale="en" timeZone="UTC">
      <RichTextEditor
        ref={ref}
        value={p.value}
        onChange={p.onChange ?? onChange}
        onBlur={p.onBlur ?? onBlur}
        ariaLabel="Body"
      />
    </I18nProvider>
  );
  const result = render(ui({ value: initial }));
  const root = () => result.container.querySelector<HTMLElement>('.ProseMirror')!;
  const editor = () => editorOf(root());
  return {
    handle,
    onChange,
    onBlur,
    editor,
    text: () => editor().getText({ blockSeparator: '|' }),
    setValue: (value: RichTextDoc | null) => result.rerender(ui({ value })),
    rerender: (p: Props) => result.rerender(ui(p)),
    focus: () => {
      focusEditor(root());
      expect(editor().isFocused).toBe(true);
    },
    blur: () => {
      act(() => root().blur());
      expect(editor().isFocused).toBe(false);
    },
    /** A user edit (a transaction that changes the document). */
    type: (text: string) => act(() => void editor().commands.insertContent(text)),
    /** Editor mounted (the mount-time normalization update is not a user change). */
    ready: async () => {
      await waitFor(() => expect(root()).toBeTruthy());
      onChange.mockClear();
    },
  };
}

describe('RichTextEditor value contract', () => {
  it('applies a new value right away while not focused, without emitting onChange', async () => {
    const e = setup(doc('one'));
    await e.ready();
    expect(e.text()).toBe('one');
    e.setValue(doc('two', 'lines'));
    expect(e.text()).toBe('two|lines');
    expect(e.onChange).not.toHaveBeenCalled();
  });

  it('never applies a value mid-edit; applies the newest one on blur when the user did not edit', async () => {
    const e = setup(doc('hello world'));
    await e.ready();
    e.focus();
    act(() => void e.editor().commands.setTextSelection(4));
    e.setValue(doc('remote one'));
    e.setValue(doc('remote two, longer'));
    // The editing session is intact: same content, same cursor.
    expect(e.text()).toBe('hello world');
    expect(e.editor().state.selection.from).toBe(4);
    e.blur();
    expect(e.text()).toBe('remote two, longer');
    // The parent sees the applied value on blur (so it does not save stale content).
    expect(plain(e.onBlur.mock.lastCall?.[0])).toBe('remote two, longer');
    expect(e.onChange).not.toHaveBeenCalled();
  });

  it('keeps the user’s content when they edited after the value arrived', async () => {
    const e = setup(doc('base'));
    await e.ready();
    e.focus();
    e.setValue(doc('theirs'));
    e.type('mine ');
    e.blur();
    expect(e.text()).toBe('mine base');
    expect(plain(e.onBlur.mock.lastCall?.[0])).toBe('mine base');
    // The dropped value does not come back on the next focus / blur …
    e.focus();
    e.blur();
    expect(e.text()).toBe('mine base');
    // … but a later value while not focused is applied as usual.
    e.setValue(doc('later'));
    expect(e.text()).toBe('later');
  });

  it('keeps unsynced edits made before the value arrived', async () => {
    const e = setup(doc('base'));
    await e.ready();
    e.focus();
    e.type('draft ');
    e.setValue(doc('theirs'));
    e.blur();
    expect(e.text()).toBe('draft base');
  });

  it('treats an echo of onChange as in sync (a later value applies on blur)', async () => {
    const e = setup(doc('base'));
    await e.ready();
    let echoed: RichTextDoc | null = null;
    e.rerender({ value: doc('base'), onChange: (d) => (echoed = d) });
    e.focus();
    e.type('x');
    expect(echoed).not.toBeNull();
    e.rerender({ value: echoed, onChange: (d) => (echoed = d) });
    e.rerender({ value: doc('saved elsewhere'), onChange: (d) => (echoed = d) });
    expect(e.text()).toBe('xbase');
    e.blur();
    expect(e.text()).toBe('saved elsewhere');
  });

  it('applied values cannot be undone and a null value never clears the content', async () => {
    const e = setup(doc('first'));
    await e.ready();
    e.setValue(doc('second'));
    act(() => void e.editor().commands.undo());
    expect(e.text()).toBe('second');
    e.setValue(null);
    expect(e.text()).toBe('second');
  });

  it('setContent replaces the content while focused, keeps focus and drops a pending value', async () => {
    const e = setup(doc('a long first version'));
    await e.ready();
    e.focus();
    act(() => void e.editor().commands.setTextSelection(15));
    e.setValue(doc('pending value'));
    act(() => e.handle.current!.setContent(doc('short')));
    expect(e.text()).toBe('short');
    expect(e.editor().isFocused).toBe(true);
    // The cursor stays in place, clamped to the shorter document.
    expect(e.editor().state.selection.from).toBe(6);
    expect(e.onChange).not.toHaveBeenCalled();
    e.blur();
    expect(e.text()).toBe('short');
    act(() => e.handle.current!.setContent(null));
    expect(e.text()).toBe('');
  });
});
