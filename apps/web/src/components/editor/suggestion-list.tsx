'use client';

import { forwardRef, useEffect, useImperativeHandle, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export interface SuggestionItem {
  id: string;
  title: string;
  description?: string;
  icon?: ReactNode;
}

export interface SuggestionListHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

/**
 * Popup list for slash commands and @mentions. Keyboard: ↑/↓ to move, Enter/Tab to pick,
 * Escape handled by the suggestion plugin. Announced as a listbox with an active descendant.
 */
export const SuggestionList = forwardRef<
  SuggestionListHandle,
  {
    items: SuggestionItem[];
    command: (item: SuggestionItem) => void;
    label: string;
    emptyText?: string;
  }
>(function SuggestionList({ items, command, label, emptyText = 'No results' }, ref) {
  const [selected, setSelected] = useState(0);
  // Reset the highlighted row when the result set changes (adjust state during render, no effect).
  const [prevItems, setPrevItems] = useState(items);
  if (prevItems !== items) {
    setPrevItems(items);
    setSelected(0);
  }

  useImperativeHandle(ref, () => ({
    onKeyDown: (event) => {
      if (items.length === 0) return false;
      if (event.key === 'ArrowDown') {
        setSelected((s) => (s + 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowUp') {
        setSelected((s) => (s - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        const item = items[selected];
        if (item) command(item);
        return true;
      }
      return false;
    },
  }));

  useEffect(() => {
    document.getElementById(`nx-suggest-${selected}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  return (
    <div
      role="listbox"
      aria-label={label}
      aria-activedescendant={items.length ? `nx-suggest-${selected}` : undefined}
      className="max-h-72 w-64 overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-card"
    >
      {items.length === 0 ? (
        <div className="px-2 py-1.5 text-sm text-fg-muted">{emptyText}</div>
      ) : (
        items.map((item, i) => (
          <button
            type="button"
            role="option"
            id={`nx-suggest-${i}`}
            aria-selected={i === selected}
            key={item.id}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => command(item)}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
              i === selected ? 'bg-surface-hover' : 'hover:bg-surface-hover',
            )}
          >
            {item.icon ? (
              <span aria-hidden="true" className="inline-flex text-fg-muted">
                {item.icon}
              </span>
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{item.title}</span>
              {item.description ? (
                <span className="block truncate text-xs text-fg-subtle">{item.description}</span>
              ) : null}
            </span>
          </button>
        ))
      )}
    </div>
  );
});
