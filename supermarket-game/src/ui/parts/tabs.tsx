/** Two kinds of tabs: the dividers of a card index for the sections of a machine, and words with a rule for parts of a page. */
import { useRef } from 'preact/hooks';
import { cue } from '../cues';
import { SECTIONS, type Section } from '../tokens';
import { moveFocus } from './roving';

export interface Tab<Id extends string> {
  id: Id;
  name: string;
  /** How many things are in there. */
  count?: number;
  /** Colour of a divider. */
  section?: Section;
}

export interface TabsProps<Id extends string> {
  tabs: readonly Tab<Id>[];
  now: Id;
  onChoose(id: Id): void;
  look?: 'dividers' | 'words';
  /** What is chosen here, for a screen reader: "Pages of the Curlew". */
  label: string;
}

export function Tabs<Id extends string>({ tabs, now, onChoose, look = 'words', label }: TabsProps<Id>) {
  const row = useRef<HTMLDivElement>(null);
  const choose = (id: Id, element: Element | null) => {
    if (id === now) return;
    cue('flip', { value: 1, where: element });
    onChoose(id);
  };
  return (
    <div
      ref={row}
      class={`tabs tabs-${look}`}
      role="tablist"
      aria-label={label}
      onKeyDown={(event) => {
        const next = moveFocus(event, row.current, '[role=tab]', { across: true });
        const id = next?.dataset['id'] as Id | undefined;
        if (id) choose(id, next);
      }}
    >
      {tabs.map(({ id, name, count, section }) => (
        <button
          key={id}
          type="button"
          role="tab"
          class="tab"
          data-id={id}
          data-section={section}
          style={section && { '--tab': `var(--${SECTIONS[section].flat})` }}
          aria-selected={id === now}
          tabIndex={id === now ? 0 : -1}
          onClick={(event) => choose(id, event.currentTarget)}
        >
          <span class="tab-face">
            {name}
            {count !== undefined && <span class="tab-count t-numbers">{count}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
