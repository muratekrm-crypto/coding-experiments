'use client';

import { ReactRenderer } from '@tiptap/react';
import type { SuggestionKeyDownProps, SuggestionProps } from '@tiptap/suggestion';
import { SuggestionList, type SuggestionItem, type SuggestionListHandle } from './suggestion-list';

/**
 * Renders a suggestion popup positioned at the caret with fixed positioning (no extra
 * positioning library). Keeps the popup inside the viewport.
 */
export function suggestionRenderer(label: string) {
  return () => {
    let component: ReactRenderer<
      SuggestionListHandle,
      Parameters<typeof SuggestionList>[0]
    > | null = null;
    let container: HTMLDivElement | null = null;

    const place = (rect: DOMRect | null | undefined) => {
      if (!container || !rect) return;
      const width = 256;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const below = rect.bottom + 6;
      const top = below + 290 > window.innerHeight ? Math.max(8, rect.top - 296) : below;
      container.style.left = `${left}px`;
      container.style.top = `${top}px`;
    };

    return {
      onStart: (props: SuggestionProps<SuggestionItem>) => {
        component = new ReactRenderer(SuggestionList, {
          props: { items: props.items, command: props.command, label },
          editor: props.editor,
        });
        container = document.createElement('div');
        container.style.position = 'fixed';
        container.style.zIndex = '60';
        container.appendChild(component.element);
        document.body.appendChild(container);
        place(props.clientRect?.());
      },
      onUpdate: (props: SuggestionProps<SuggestionItem>) => {
        component?.updateProps({ items: props.items, command: props.command, label });
        place(props.clientRect?.());
      },
      onKeyDown: (props: SuggestionKeyDownProps) => {
        if (props.event.key === 'Escape') {
          container?.remove();
          return true;
        }
        return component?.ref?.onKeyDown(props.event) ?? false;
      },
      onExit: () => {
        container?.remove();
        component?.destroy();
        container = null;
        component = null;
      },
    };
  };
}
