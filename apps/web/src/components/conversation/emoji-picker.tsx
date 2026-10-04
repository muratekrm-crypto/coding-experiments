'use client';

import { Popover as P } from 'radix-ui';
import { SmilePlus } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/button';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { EMOJI_CATEGORIES, EMOJIS, type EmojiEntry } from './emoji-data';
import { loadRecentEmojis, recentEntries, rememberEmoji, searchEmojis } from './emoji-search';
import { gridMove, type GridKey } from './grid-nav';

export interface EmojiPickerProps {
  /** Called with the chosen emoji character (also remembered as "recently used"). */
  onSelect: (emoji: string) => void;
  /** Focus the search field on mount (default true). */
  autoFocus?: boolean;
  /** Grid columns (default 8). */
  columns?: number;
  className?: string;
}

interface Section {
  key: string;
  label: string;
  items: readonly EmojiEntry[];
}

const GRID_KEYS = new Set<string>([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
]);

/**
 * Emoji picker: a search field driving a sectioned emoji grid (combobox + listbox with
 * `aria-activedescendant`, so focus stays in the field). Arrow keys move in two dimensions,
 * Enter picks, Home/End jump; search matches names and keywords; recent emojis come first.
 */
export function EmojiPicker({
  onSelect,
  autoFocus = true,
  columns = 8,
  className,
}: EmojiPickerProps) {
  const t = useT();
  const id = useId();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(loadRecentEmojis);
  const [active, setActive] = useState(0);

  const sections = useMemo<Section[]>(() => {
    if (query.trim()) {
      return [{ key: 'results', label: t('chat.emoji.results'), items: searchEmojis(query) }];
    }
    const out: Section[] = [];
    if (recent.length)
      out.push({ key: 'recent', label: t('chat.emoji.recent'), items: recentEntries(recent) });
    for (const c of EMOJI_CATEGORIES) {
      out.push({
        key: c,
        label: t(`chat.emoji.categories.${c}`),
        items: EMOJIS.filter((e) => e.category === c),
      });
    }
    return out;
  }, [query, recent, t]);

  const flat = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const sizes = sections.map((s) => s.items.length);
  const activeIndex = flat.length ? Math.min(active, flat.length - 1) : -1;
  const optionId = (i: number) => `${id}-opt-${i}`;

  useEffect(() => {
    if (activeIndex >= 0)
      document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- optionId is derived from the stable id
  }, [activeIndex]);

  const choose = (emoji: string) => {
    setRecent(rememberEmoji(emoji));
    onSelect(emoji);
  };

  let offset = 0;
  return (
    <div className={cn('flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-2', className)}>
      <input
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-label={t('chat.emoji.search')}
        placeholder={t('chat.emoji.search')}
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (GRID_KEYS.has(e.key)) {
            if ((e.key === 'Home' || e.key === 'End') && query) return; // caret movement
            e.preventDefault();
            setActive(gridMove(sizes, columns, activeIndex, e.key as GridKey));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const entry = flat[activeIndex];
            if (entry) choose(entry.emoji);
          }
        }}
        className="h-8 w-full rounded-md border border-border bg-surface px-2 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
      />
      <div
        id={`${id}-list`}
        role="listbox"
        aria-label={t('chat.emoji.label')}
        className="max-h-64 overflow-y-auto overscroll-contain"
      >
        {flat.length === 0 ? (
          <p role="status" className="px-1 py-4 text-center text-sm text-fg-muted">
            {t('chat.emoji.noResults')}
          </p>
        ) : (
          sections.map((section) => {
            const start = offset;
            offset += section.items.length;
            if (section.items.length === 0) return null;
            return (
              <div key={section.key} role="group" aria-label={section.label} className="mb-1">
                <div
                  aria-hidden="true"
                  className="px-1 pb-1 pt-1.5 text-xs font-medium text-fg-subtle"
                >
                  {section.label}
                </div>
                <div
                  className="grid"
                  style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                >
                  {section.items.map((entry, i) => {
                    const index = start + i;
                    const selected = index === activeIndex;
                    return (
                      <div
                        key={`${section.key}-${entry.emoji}`}
                        id={optionId(index)}
                        role="option"
                        aria-selected={selected}
                        aria-label={entry.name.replace(/_/g, ' ')}
                        title={`:${entry.name}:`}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => choose(entry.emoji)}
                        className={cn(
                          'flex aspect-square cursor-pointer select-none items-center justify-center rounded-md text-xl leading-none',
                          selected ? 'bg-accent-soft ring-2 ring-accent' : 'hover:bg-surface-hover',
                        )}
                      >
                        {entry.emoji}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/** An icon button that opens the emoji picker in a popover and closes it after a pick. */
export function EmojiPickerButton({
  label,
  onSelect,
  icon,
  className,
  align = 'start',
  onOpenChange,
}: {
  label: string;
  onSelect: (emoji: string) => void;
  icon?: ReactNode;
  className?: string;
  align?: 'start' | 'center' | 'end';
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const change = (o: boolean) => {
    setOpen(o);
    onOpenChange?.(o);
  };
  return (
    <P.Root open={open} onOpenChange={change}>
      <P.Trigger asChild>
        <IconButton
          label={label}
          size="icon-sm"
          className={className}
          icon={icon ?? <SmilePlus className="h-4 w-4" />}
        />
      </P.Trigger>
      <P.Portal>
        <P.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          className="z-50 rounded-lg border border-border bg-surface p-2 shadow-card"
        >
          <EmojiPicker
            onSelect={(emoji) => {
              onSelect(emoji);
              change(false);
            }}
          />
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
