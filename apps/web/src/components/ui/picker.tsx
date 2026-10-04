'use client';

import { Command } from 'cmdk';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export interface PickerOption {
  value: string;
  label: string;
  /** Extra text matched by the search box (e.g. email, identifier). */
  keywords?: string[];
  icon?: React.ReactNode;
  hint?: string;
}

interface BaseProps {
  options: readonly PickerOption[];
  placeholder?: string;
  /** Accessible name of the listbox, e.g. "Assignee". */
  label: string;
  trigger: React.ReactNode;
  align?: 'start' | 'center' | 'end';
  disabled?: boolean;
  emptyText?: string;
  /** Server-side search: receives the typed text; options are shown unfiltered. */
  onSearchChange?: (query: string) => void;
}

/**
 * Searchable single/multi-select (combobox pattern via cmdk): type to filter, arrow keys
 * to move, Enter to choose. Used for assignee, status, priority, labels, project, …
 */
export function Picker(
  props: BaseProps &
    (
      | { multiple?: false; value: string | null; onChange: (value: string | null) => void }
      | { multiple: true; value: readonly string[]; onChange: (value: string[]) => void }
    ),
) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = new Set(props.multiple ? props.value : props.value ? [props.value] : []);
  const choose = (value: string) => {
    if (props.multiple) {
      const next = new Set(props.value);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      props.onChange([...next]);
    } else {
      props.onChange(value === props.value ? null : value);
      setOpen(false);
    }
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={props.disabled}>
        {props.trigger}
      </PopoverTrigger>
      <PopoverContent align={props.align ?? 'start'} className="w-64 p-0">
        <Command label={props.label} className="flex flex-col" shouldFilter={!props.onSearchChange}>
          <Command.Input
            value={search}
            onValueChange={(v) => {
              setSearch(v);
              props.onSearchChange?.(v);
            }}
            placeholder={props.placeholder ?? t('common.search')}
            className="h-9 border-b border-border bg-transparent px-3 text-sm outline-none placeholder:text-subtle"
          />
          <Command.List className="max-h-72 overflow-y-auto p-1">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
              {props.emptyText ?? t('common.empty')}
            </Command.Empty>
            {props.options.map((o) => (
              <Command.Item
                key={o.value}
                value={`${o.label} ${o.value}`}
                keywords={o.keywords ?? []}
                onSelect={() => choose(o.value)}
                className={cn(
                  'flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm',
                  'data-[selected=true]:bg-surface-2',
                )}
              >
                {o.icon ? <span className="inline-flex shrink-0">{o.icon}</span> : null}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint ? <span className="text-xs text-subtle">{o.hint}</span> : null}
                {selected.has(o.value) ? (
                  <Check className="h-3.5 w-3.5 text-accent" aria-label={t('common.chosen')} />
                ) : null}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
