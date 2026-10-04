'use client';

import { ReactRenderer } from '@tiptap/react';
import type {
  SuggestionKeyDownProps,
  SuggestionOptions,
  SuggestionProps,
} from '@tiptap/suggestion';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Avatar } from '../ui/avatar';

export interface MentionCandidate {
  id: string;
  name: string;
  avatarUrl: string | null;
}

interface ListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

interface ListProps {
  items: MentionCandidate[];
  command: (item: { id: string; label: string }) => void;
  emptyLabel: string;
}

const MentionList = forwardRef<ListHandle, ListProps>(function MentionList(
  { items, command, emptyLabel },
  ref,
) {
  const [index, setIndex] = useState(0);
  // Reset the highlight when the result set changes.
  const [lastItems, setLastItems] = useState(items);
  if (lastItems !== items) {
    setLastItems(items);
    setIndex(0);
  }
  const select = (i: number) => {
    const item = items[i];
    if (item) command({ id: item.id, label: item.name });
  };
  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (items.length === 0) return false;
      if (event.key === 'ArrowDown') {
        setIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowUp') {
        setIndex((i) => (i - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        select(index);
        return true;
      }
      return false;
    },
  }));
  return (
    <div role="listbox" className="w-64 rounded-lg border border-border bg-canvas p-1 shadow-pop">
      {items.length === 0 ? (
        <div className="px-2 py-1.5 text-sm text-muted">{emptyLabel}</div>
      ) : (
        items.map((item, i) => (
          <button
            type="button"
            role="option"
            aria-selected={i === index}
            key={item.id}
            onMouseDown={(e) => {
              e.preventDefault();
              select(i);
            }}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
              i === index ? 'bg-surface-2' : 'hover:bg-surface-2',
            )}
          >
            <Avatar user={item} size="xs" decorative />
            <span className="truncate">{item.name}</span>
          </button>
        ))
      )}
    </div>
  );
});

function place(element: HTMLElement, rect: DOMRect | null | undefined) {
  if (!rect) return;
  const top = Math.min(rect.bottom + 6, window.innerHeight - element.offsetHeight - 8);
  const left = Math.min(rect.left, window.innerWidth - element.offsetWidth - 8);
  element.style.top = `${Math.max(8, top)}px`;
  element.style.left = `${Math.max(8, left)}px`;
}

/** TipTap suggestion config for @mentions of organization members. */
export function mentionSuggestion(
  getCandidates: () => MentionCandidate[],
  emptyLabel: string,
): Omit<SuggestionOptions<MentionCandidate>, 'editor'> {
  return {
    char: '@',
    items: ({ query }) => {
      const q = query.toLocaleLowerCase();
      return getCandidates()
        .filter((c) => c.name.toLocaleLowerCase().includes(q))
        .slice(0, 8);
    },
    render: () => {
      let renderer: ReactRenderer<ListHandle, ListProps> | null = null;
      let container: HTMLDivElement | null = null;
      return {
        onStart: (props: SuggestionProps<MentionCandidate>) => {
          container = document.createElement('div');
          container.style.position = 'fixed';
          container.style.zIndex = '80';
          document.body.appendChild(container);
          renderer = new ReactRenderer(MentionList, {
            props: { items: props.items, command: props.command, emptyLabel },
            editor: props.editor,
          });
          container.appendChild(renderer.element);
          requestAnimationFrame(() => container && place(container, props.clientRect?.()));
        },
        onUpdate: (props: SuggestionProps<MentionCandidate>) => {
          renderer?.updateProps({ items: props.items, command: props.command, emptyLabel });
          if (container) place(container, props.clientRect?.());
        },
        onKeyDown: (props: SuggestionKeyDownProps) => {
          if (props.event.key === 'Escape') {
            container?.remove();
            return true;
          }
          return renderer?.ref?.onKeyDown(props) ?? false;
        },
        onExit: () => {
          renderer?.destroy();
          container?.remove();
          renderer = null;
          container = null;
        },
      };
    },
  };
}

/** Keeps a ref-like holder current for suggestion callbacks created once per editor. */
export function useLatest<T>(value: T): React.RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
