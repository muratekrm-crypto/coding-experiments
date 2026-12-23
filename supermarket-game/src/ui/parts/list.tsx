/** Things below each other, one of which is chosen: shops to continue, letters, people. */
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { cue } from '../cues';
import { moveFocus } from './roving';
import { ScrollArea } from './scroll';

export interface ListItem<Id extends string> {
  id: Id;
  name: string;
  detail?: ComponentChildren;
  /** Stands to the left: a sign, a picture. */
  before?: ComponentChildren;
  /** Stands to the right: a sum, a date. */
  after?: ComponentChildren;
}

export interface ListProps<Id extends string> {
  items: readonly ListItem<Id>[];
  now: Id | null;
  label: string;
  onPick(id: Id): void;
  /** Enter or a second click on what is chosen. */
  onOpen?(id: Id): void;
  /** Said when there is nothing. */
  empty: ComponentChildren;
}

export function List<Id extends string>({ items, now, label, onPick, onOpen, empty }: ListProps<Id>) {
  const list = useRef<HTMLUListElement>(null);
  const pick = (id: Id, element: Element | null) => {
    if (id === now) return;
    cue('pick', { where: element });
    onPick(id);
  };
  if (items.length === 0) return <div class="list-empty t-soft">{empty}</div>;
  const reached = now !== null && items.some(({ id }) => id === now) ? now : items[0]?.id;
  return (
    <ScrollArea class="list-area">
      <ul
        ref={list}
        class="list"
        role="listbox"
        aria-label={label}
        onKeyDown={(event) => {
          const next = moveFocus(event, list.current, '[role=option]', { down: true, ends: true });
          const id = (next ?? (event.target as HTMLElement)).dataset['id'] as Id | undefined;
          if (!id) return;
          if (next) pick(id, next);
          else if (event.code === 'Enter' || event.code === 'Space') {
            event.preventDefault();
            if (id !== now) pick(id, null);
            else onOpen?.(id);
          }
        }}
      >
        {items.map(({ id, name, detail, before, after }) => (
          <li
            key={id}
            class="list-item"
            role="option"
            data-id={id}
            aria-selected={id === now}
            tabIndex={id === reached ? 0 : -1}
            onClick={(event) => pick(id, event.currentTarget)}
            onDblClick={() => onOpen?.(id)}
          >
            {before && <span class="list-before">{before}</span>}
            <span class="list-words">
              <span class="t-strong">{name}</span>
              {detail && <span class="t-small t-soft">{detail}</span>}
            </span>
            {after && <span class="list-after t-numbers">{after}</span>}
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}
