'use client';

import { Command as Cmdk } from 'cmdk';
import { Check } from 'lucide-react';
import { Popover as P } from 'radix-ui';
import {
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { fuzzyMatch } from '@nexus/shared';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';

/**
 * Keyboard-searchable option list (cmdk: combobox input + listbox) used by every issue picker,
 * inline in a popover or inside a dialog (shortcuts / bulk edits). Typing filters fuzzily;
 * ↑/↓ move, Enter picks; options with a `shortcut` (e.g. priority digits) are picked by that
 * key while the search box is empty.
 */
export interface PickerOption {
  value: string;
  label: string;
  keywords?: string[];
  icon?: ReactNode;
  /** Single key that picks the option while the query is empty. */
  shortcut?: string;
  group?: string;
  disabled?: boolean;
  /** Multi-select: some (not all) target issues have it. */
  mixed?: boolean;
}

export interface PickerListProps {
  options: readonly PickerOption[];
  /** Selected values (checkmarks). */
  selected?: readonly string[];
  multiple?: boolean;
  onSelect: (value: string, option: PickerOption) => void;
  /** Search input label/placeholder (e.g. "Change status…"). */
  label: string;
  loading?: boolean;
  /** Controlled query for async option sources (e.g. issue search). */
  query?: string;
  onQueryChange?: (q: string) => void;
  /** Disable local filtering (options already filtered by the caller). */
  filter?: boolean;
  /** Extra items rendered after the options (e.g. "Set estimate to 7"). */
  extra?: (query: string) => PickerOption[];
  className?: string;
}

export function PickerList({
  options,
  selected = [],
  multiple = false,
  onSelect,
  label,
  loading = false,
  query: controlledQuery,
  onQueryChange,
  filter = true,
  extra,
  className,
}: PickerListProps) {
  const t = useT();
  const [localQuery, setLocalQuery] = useState('');
  const query = controlledQuery ?? localQuery;
  const setQuery = (q: string) => {
    if (controlledQuery === undefined) setLocalQuery(q);
    onQueryChange?.(q);
  };
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const visible = useMemo(() => {
    const base =
      filter && query.trim()
        ? options
            .map((o) => ({ o, m: fuzzyMatch(query, [o.label, ...(o.keywords ?? [])].join(' ')) }))
            .filter((x) => x.m)
            .sort((a, b) => b.m!.score - a.m!.score)
            .map((x) => x.o)
        : [...options];
    return [...base, ...(extra?.(query) ?? [])];
  }, [options, query, filter, extra]);

  const groups = useMemo(() => {
    const map = new Map<string, PickerOption[]>();
    for (const o of visible) map.set(o.group ?? '', [...(map.get(o.group ?? '') ?? []), o]);
    return [...map.entries()];
  }, [visible]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (query !== '' || e.metaKey || e.ctrlKey || e.altKey) return;
    const hit = options.find((o) => o.shortcut && o.shortcut === e.key && !o.disabled);
    if (hit) {
      e.preventDefault();
      onSelect(hit.value, hit);
    }
  };

  return (
    <Cmdk
      shouldFilter={false}
      loop
      label={label}
      className={cn('flex max-h-[min(24rem,60dvh)] w-full flex-col', className)}
    >
      <Cmdk.Input
        value={query}
        onValueChange={setQuery}
        onKeyDown={onKeyDown}
        // Focus the search box first (dialogs would otherwise focus their close button).
        autoFocus
        placeholder={label}
        aria-label={label}
        className="h-9 w-full border-b border-border bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
      />
      <Cmdk.List className="min-h-0 flex-1 overflow-y-auto p-1">
        {loading ? (
          <Cmdk.Loading>
            <div className="flex items-center gap-2 px-2 py-2 text-sm text-fg-muted">
              <Spinner className="h-3.5 w-3.5" />
              {t('issues.pickers.loading')}
            </div>
          </Cmdk.Loading>
        ) : null}
        {!loading && visible.length === 0 ? (
          <div role="status" className="px-2 py-3 text-center text-sm text-fg-muted">
            {t('issues.pickers.noResults')}
          </div>
        ) : null}
        {groups.map(([group, items]) => {
          const content = items.map((o) => {
            const isSelected = selectedSet.has(o.value);
            return (
              <Cmdk.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                onSelect={() => onSelect(o.value, o)}
                className="flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm data-[disabled=true]:opacity-50 data-[selected=true]:bg-surface-hover"
              >
                {multiple ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border border-border-strong',
                      isSelected && 'border-accent bg-accent text-accent-fg',
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" /> : o.mixed ? '–' : null}
                  </span>
                ) : null}
                {o.icon ? (
                  <span aria-hidden="true" className="inline-flex shrink-0 items-center">
                    {o.icon}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {isSelected ? (
                  <span className="sr-only">, {t('issues.pickers.selected')}</span>
                ) : null}
                {!multiple && isSelected ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
                ) : null}
                {o.shortcut ? (
                  <kbd
                    aria-hidden="true"
                    className="rounded border border-border px-1 font-mono text-[10px] text-fg-subtle"
                  >
                    {o.shortcut}
                  </kbd>
                ) : null}
              </Cmdk.Item>
            );
          });
          return group ? (
            <Cmdk.Group
              key={group}
              heading={group}
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-subtle"
            >
              {content}
            </Cmdk.Group>
          ) : (
            <Cmdk.Group key="__default">{content}</Cmdk.Group>
          );
        })}
      </Cmdk.List>
    </Cmdk>
  );
}

export interface PickerPopoverProps extends Omit<PickerListProps, 'onSelect'> {
  /** The trigger element (a button); receives aria-haspopup/expanded from Radix. */
  trigger: ReactElement;
  onSelect: (value: string, option: PickerOption) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: 'start' | 'center' | 'end';
  /** Keep open after a pick (multi-select defaults to true). */
  keepOpen?: boolean;
}

/** A picker in a popover anchored to its trigger. Focus returns to the trigger on close. */
export function PickerPopover({
  trigger,
  open: controlledOpen,
  onOpenChange,
  align = 'start',
  keepOpen,
  onSelect,
  label,
  ...listProps
}: PickerPopoverProps) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlledOpen ?? localOpen;
  const setOpen = (o: boolean) => {
    if (controlledOpen === undefined) setLocalOpen(o);
    onOpenChange?.(o);
  };
  const id = useId();
  const stay = keepOpen ?? listProps.multiple ?? false;
  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          aria-label={label}
          id={id}
          onClick={(e) => e.stopPropagation()}
          className="z-50 w-[min(18rem,calc(100vw-1rem))] overflow-hidden rounded-lg border border-border bg-surface shadow-card"
        >
          {open ? (
            <PickerList
              {...listProps}
              label={label}
              onSelect={(value, option) => {
                onSelect(value, option);
                if (!stay) setOpen(false);
              }}
            />
          ) : null}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
