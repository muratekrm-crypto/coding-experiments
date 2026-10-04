'use client';

import { Command as Cmdk } from 'cmdk';
import { Check, ExternalLink, Plus } from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { databasesContract as c } from '@nexus/shared/contracts';
import { Avatar } from '@/components/ui/avatar';
import { useMemberMap, useMembers } from '@/lib/api/org-data';
import { useI18n, useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import {
  editableText,
  formatCellText,
  formatNumber,
  isEmptyCell,
  optionOf,
  parseCellInput,
  type CellInput,
  type CellValue,
  type DatabaseProperty,
  type FormatContext,
} from './model';
import { OptionBadge } from './option-badge';

export function useFormatContext(): FormatContext {
  const { locale, formatCalendarDate } = useI18n();
  const members = useMemberMap();
  return useMemo(
    () => ({
      locale,
      formatCalendarDate: (d: string) => formatCalendarDate(d),
      memberName: (id: string) => members.get(id)?.name,
    }),
    [locale, formatCalendarDate, members],
  );
}

/** Read-only rendering of a cell value (table cells, board cards, row detail previews). */
export function CellDisplay({
  prop,
  value,
  ctx,
  placeholder,
}: {
  prop: DatabaseProperty;
  value: CellValue | undefined;
  ctx: FormatContext;
  placeholder?: ReactNode;
}) {
  const t = useT();
  const members = useMemberMap();
  if (prop.type === 'checkbox' && !prop.isTitle) {
    const checked = value === true;
    return (
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex h-4 w-4 items-center justify-center rounded border',
            checked ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong bg-surface',
          )}
        >
          {checked ? <Check className="h-3 w-3" /> : null}
        </span>
        <span className="sr-only">{checked ? t('docs.db.checked') : t('docs.db.unchecked')}</span>
      </span>
    );
  }
  if (isEmptyCell(value)) return placeholder ? <>{placeholder}</> : null;
  switch (prop.isTitle ? 'text' : prop.type) {
    case 'number':
      return (
        <span className="block truncate text-right tabular-nums">
          {formatNumber(value as number, prop.config, ctx.locale)}
        </span>
      );
    case 'select': {
      const o = optionOf(prop, value as string);
      return o ? <OptionBadge name={o.name} color={o.color} /> : null;
    }
    case 'multi_select':
      return (
        <span className="flex flex-wrap gap-1 overflow-hidden">
          {(value as string[]).map((id) => {
            const o = optionOf(prop, id);
            return o ? <OptionBadge key={id} name={o.name} color={o.color} /> : null;
          })}
        </span>
      );
    case 'person': {
      const m = members.get(value as string);
      return (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Avatar
            name={m?.name ?? '?'}
            src={m?.avatarUrl}
            id={value as string}
            size={20}
            decorative
          />
          <span className="truncate">{m?.name ?? t('docs.db.unknownPerson')}</span>
        </span>
      );
    }
    case 'url':
      return (
        <span className="inline-flex min-w-0 items-center gap-1">
          <span className="truncate text-accent underline underline-offset-2">{String(value)}</span>
          <a
            href={String(value)}
            target="_blank"
            rel="noopener noreferrer nofollow"
            tabIndex={-1}
            aria-label={t('docs.db.openLink')}
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 text-fg-subtle hover:text-fg"
          >
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </span>
      );
    default:
      return <span className="block truncate">{formatCellText(prop, value, ctx)}</span>;
  }
}

/**
 * Inline text editor for title / text / number / url / date cells. Enter or Tab commits,
 * Escape cancels; invalid input is reported and kept for correction.
 */
export function TextCellEditor({
  prop,
  value,
  initialText,
  onCommit,
  onCancel,
  label,
  className,
}: {
  prop: DatabaseProperty;
  value: CellValue | undefined;
  /** Replaces the current text (typing a character on a focused cell starts editing with it). */
  initialText?: string;
  onCommit: (value: CellInput, move?: 'down' | 'right' | 'left') => void;
  onCancel: () => void;
  label: string;
  className?: string;
}) {
  const t = useT();
  const [text, setText] = useState(initialText ?? editableText(prop, value));
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const type = prop.isTitle ? 'text' : prop.type;
  const commit = (move?: 'down' | 'right' | 'left') => {
    if (done.current) return;
    const parsed = parseCellInput(type, text);
    if (!parsed.ok) {
      setError(t(`docs.db.invalid.${parsed.error}`));
      return;
    }
    done.current = true;
    onCommit(parsed.value, move);
  };
  return (
    <div className={cn('relative', className)}>
      <input
        autoFocus
        aria-label={label}
        aria-invalid={error ? true : undefined}
        type={type === 'date' ? 'date' : 'text'}
        inputMode={type === 'number' ? 'decimal' : type === 'url' ? 'url' : undefined}
        value={text}
        onFocus={(e) => {
          if (initialText === undefined) e.currentTarget.select();
          else {
            const len = e.currentTarget.value.length;
            if (type !== 'date') e.currentTarget.setSelectionRange(len, len);
          }
        }}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            commit('down');
          } else if (e.key === 'Tab') {
            e.preventDefault();
            commit(e.shiftKey ? 'left' : 'right');
          } else if (e.key === 'Escape') {
            e.preventDefault();
            done.current = true;
            onCancel();
          }
        }}
        onBlur={() => commit()}
        className="h-full w-full rounded-sm border border-accent bg-surface px-2 py-1 text-sm outline-none ring-2 ring-accent/25"
      />
      {error ? (
        <p
          role="alert"
          className="absolute left-0 top-full z-20 mt-1 rounded bg-danger px-2 py-1 text-xs text-danger-fg shadow"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Option / person picker (combobox + listbox). Single-value pickers commit on selection,
 * multi-value pickers toggle and commit when closed. Editors of a property can create a new
 * option from the search text.
 */
export function ChoiceEditor({
  prop,
  value,
  onChange,
  onClose,
  onCreateOption,
  label,
}: {
  prop: DatabaseProperty;
  value: CellValue | undefined;
  onChange: (value: CellInput) => void;
  onClose: () => void;
  onCreateOption?: (name: string) => Promise<string | null>;
  label: string;
}) {
  const t = useT();
  const members = useMembers();
  const [query, setQuery] = useState('');
  const multiple = prop.type === 'multi_select';
  const selected = new Set(
    Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : [],
  );
  const items =
    prop.type === 'person'
      ? (members.data ?? []).map((m) => ({
          id: m.userId,
          label: m.name,
          node: (
            <span className="inline-flex items-center gap-2">
              <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={20} decorative />
              {m.name}
            </span>
          ),
        }))
      : (prop.config.options ?? []).map((o) => ({
          id: o.id,
          label: o.name,
          node: <OptionBadge name={o.name} color={o.color} />,
        }));
  const q = query.trim().toLowerCase();
  const filtered = q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items;
  const exact = items.some((i) => i.label.toLowerCase() === q);
  const canCreate =
    !!onCreateOption &&
    prop.type !== 'person' &&
    q !== '' &&
    !exact &&
    (prop.config.options?.length ?? 0) < 200;

  const pick = (id: string) => {
    if (multiple) {
      const next = new Set(selected);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      onChange(next.size ? [...next] : null);
    } else {
      onChange(selected.has(id) ? null : id);
      onClose();
    }
  };

  return (
    <Cmdk
      shouldFilter={false}
      loop
      label={label}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      className="w-64"
    >
      <Cmdk.Input
        autoFocus
        value={query}
        onValueChange={setQuery}
        placeholder={
          prop.type === 'person' ? t('docs.db.searchPeople') : t('docs.db.searchOptions')
        }
        className="mb-1 h-8 w-full rounded-md border border-border bg-bg px-2 text-sm outline-none focus:border-accent"
      />
      <Cmdk.List className="max-h-64 overflow-y-auto">
        <Cmdk.Empty className="px-2 py-3 text-center text-xs text-fg-muted">
          {t('docs.db.noMatches')}
        </Cmdk.Empty>
        {filtered.map((i) => (
          <Cmdk.Item
            key={i.id}
            value={i.id}
            onSelect={() => pick(i.id)}
            className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm data-[selected=true]:bg-surface-hover"
          >
            <span className="inline-flex w-4 justify-center" aria-hidden="true">
              {selected.has(i.id) ? <Check className="h-3.5 w-3.5" /> : null}
            </span>
            <span className="min-w-0 flex-1 truncate">{i.node}</span>
            {selected.has(i.id) ? <span className="sr-only">{t('docs.db.selected')}</span> : null}
          </Cmdk.Item>
        ))}
        {canCreate ? (
          <Cmdk.Item
            value={`__create:${q}`}
            onSelect={() => {
              void onCreateOption!(query.trim()).then((id) => {
                if (id) {
                  setQuery('');
                  pick(id);
                }
              });
            }}
            className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm data-[selected=true]:bg-surface-hover"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            {t('docs.db.createOption', { name: query.trim() })}
          </Cmdk.Item>
        ) : null}
        {selected.size > 0 ? (
          <Cmdk.Item
            value="__clear"
            onSelect={() => {
              onChange(null);
              if (!multiple) onClose();
            }}
            className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm text-fg-muted data-[selected=true]:bg-surface-hover"
          >
            {t('docs.db.clear')}
          </Cmdk.Item>
        ) : null}
      </Cmdk.List>
    </Cmdk>
  );
}

/** Next free option color (cycles through the palette). */
export function nextOptionColor(prop: DatabaseProperty): c.SelectOptionColor {
  const colors = c.SELECT_OPTION_COLORS.filter((x) => x !== 'default');
  return colors[(prop.config.options?.length ?? 0) % colors.length]!;
}
