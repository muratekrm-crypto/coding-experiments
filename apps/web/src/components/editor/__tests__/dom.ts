import { act } from '@testing-library/react';
import type { Editor } from '@tiptap/react';

/**
 * Helpers for tests that run the real Tiptap editor in jsdom: jsdom has no layout (ProseMirror
 * measures the selection when scrolling it into view) and does not focus contenteditable
 * elements without a tabindex.
 */
export function stubEditorLayout(): void {
  const rect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
  } as DOMRect;
  const rects = Object.assign([rect], { item: () => rect }) as unknown as DOMRectList;
  Range.prototype.getClientRects = () => rects;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.getClientRects = () => rects;
}

/** The Tiptap editor of a rendered `.ProseMirror` root (Tiptap stores it on the element). */
export function editorOf(root: Element): Editor {
  return (root as unknown as { editor: Editor }).editor;
}

/** Focus the editable root like a click would (fires focus / focusin). */
export function focusEditor(root: HTMLElement): void {
  root.tabIndex = 0;
  act(() => root.focus());
}
