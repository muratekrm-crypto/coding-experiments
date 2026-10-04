'use client';

import {
  zonedParts,
  zonedTimeToUtc,
  type DateOnly,
  type Locale,
  type SelectOption,
} from '@nexus/shared';
import type { DatabasePropertyDto } from '@nexus/shared/schemas';
import { Command } from 'cmdk';
import { Check, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatDateOnly, formatDateTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { Avatar } from '../ui/avatar';
import { Popover, PopoverAnchor, PopoverContent } from '../ui/popover';

/*
 * Database cells: read-only rendering per property type and the editors used by the
 * table and board. Values follow the API's per-type rules (see shared/domain/database):
 * null clears a cell; SELECT holds an option id, MULTI_SELECT and PERSON hold id lists.
 */

export interface MemberLite {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export function optionsOf(property: DatabasePropertyDto): SelectOption[] {
  return (property.config['options'] as SelectOption[] | undefined) ?? [];
}

export function optionStyle(color: SelectOption['color']): React.CSSProperties {
  return { backgroundColor: `var(--opt-${color}-bg)`, color: `var(--opt-${color}-fg)` };
}

export function OptionTag({ option, className }: { option: SelectOption; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center truncate rounded px-1.5 py-px text-xs font-medium',
        className,
      )}
      style={optionStyle(option.color)}
    >
      {option.name}
    </span>
  );
}

export function formatNumberValue(
  value: number,
  property: DatabasePropertyDto,
  locale: Locale,
): string {
  const format = (property.config['format'] as string | undefined) ?? 'number';
  const precision = property.config['precision'] as number | undefined;
  const digits =
    precision !== undefined
      ? { minimumFractionDigits: precision, maximumFractionDigits: precision }
      : format === 'currency'
        ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        : { maximumFractionDigits: 6 };
  // Percent values are stored as the percentage (45 → 45%), not a ratio.
  return new Intl.NumberFormat(locale, {
    ...digits,
    ...(format === 'percent' ? { style: 'unit', unit: 'percent' } : {}),
  }).format(value);
}

/** Only http(s) links are rendered as anchors (the API enforces the same rule). */
export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Plain-text form of a value (aria labels, board card summaries). */
export function valueText(
  property: DatabasePropertyDto,
  value: unknown,
  members: ReadonlyMap<string, MemberLite>,
  locale: Locale,
  timeZone: string,
): string {
  if (value === null || value === undefined || value === '') return '';
  switch (property.type) {
    case 'TEXT':
    case 'URL':
      return String(value);
    case 'NUMBER':
      return typeof value === 'number' ? formatNumberValue(value, property, locale) : '';
    case 'SELECT':
      return optionsOf(property).find((o) => o.id === value)?.name ?? '';
    case 'MULTI_SELECT': {
      const opts = optionsOf(property);
      return (value as string[])
        .map((id) => opts.find((o) => o.id === id)?.name)
        .filter(Boolean)
        .join(', ');
    }
    case 'DATE':
      return property.config['includeTime'] === true
        ? formatDateTime(String(value), locale, timeZone)
        : formatDateOnly(String(value), locale);
    case 'CHECKBOX':
      return value === true ? '✓' : '';
    case 'PERSON':
      return (value as string[])
        .map((id) => members.get(id)?.name)
        .filter(Boolean)
        .join(', ');
  }
}

export function CellValue({
  property,
  value,
  members,
  compact = false,
}: {
  property: DatabasePropertyDto;
  value: unknown;
  members: ReadonlyMap<string, MemberLite>;
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  if (property.type === 'CHECKBOX') {
    return (
      <span
        role="img"
        aria-label={value === true ? t('db.checked') : t('db.unchecked')}
        className={cn(
          'inline-flex h-4 w-4 items-center justify-center rounded border',
          value === true ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong',
        )}
      >
        {value === true ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
      </span>
    );
  }
  if (value === null || value === undefined || value === '') return null;
  switch (property.type) {
    case 'TEXT':
      return (
        <span className={cn('min-w-0', compact ? 'line-clamp-2' : 'truncate')}>
          {String(value)}
        </span>
      );
    case 'NUMBER':
      return (
        <span className="ml-auto tabular-nums">
          {typeof value === 'number' ? formatNumberValue(value, property, locale) : ''}
        </span>
      );
    case 'SELECT': {
      const option = optionsOf(property).find((o) => o.id === value);
      return option ? <OptionTag option={option} /> : null;
    }
    case 'MULTI_SELECT': {
      const opts = optionsOf(property);
      return (
        <span className={cn('flex min-w-0 gap-1', compact ? 'flex-wrap' : 'overflow-hidden')}>
          {(value as string[]).map((id) => {
            const option = opts.find((o) => o.id === id);
            return option ? <OptionTag key={id} option={option} className="shrink-0" /> : null;
          })}
        </span>
      );
    }
    case 'DATE':
      return (
        <span className="truncate">
          {property.config['includeTime'] === true
            ? formatDateTime(String(value), locale, me.timezone)
            : formatDateOnly(String(value), locale)}
        </span>
      );
    case 'PERSON':
      return (
        <span className="flex min-w-0 items-center gap-1 overflow-hidden">
          {(value as string[]).map((id) => {
            const m = members.get(id);
            return (
              <span key={id} className="flex shrink-0 items-center gap-1">
                <Avatar
                  user={m ? { id, name: m.name, avatarUrl: m.avatarUrl } : null}
                  size="xs"
                  decorative
                />
                <span className="truncate text-xs">{m?.name ?? '?'}</span>
              </span>
            );
          })}
        </span>
      );
    case 'URL': {
      const href = safeHttpUrl(value);
      return href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="truncate text-accent underline-offset-2 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {String(value).replace(/^https?:\/\//, '')}
        </a>
      ) : (
        <span className="truncate">{String(value)}</span>
      );
    }
  }
}

/** Text-like inline editor (TEXT, URL, NUMBER, DATE): Enter/blur commits, Escape cancels. */
export function InlineInput({
  property,
  value,
  initialText,
  onCommit,
  onCancel,
  label,
}: {
  property: DatabasePropertyDto;
  value: unknown;
  /** Replaces the current value (typing a character on a focused cell starts with it). */
  initialText?: string;
  onCommit: (value: unknown) => void;
  onCancel: () => void;
  label: string;
}) {
  const { me } = useOrgContext();
  const includeTime = property.type === 'DATE' && property.config['includeTime'] === true;
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const [text, setText] = useState(() => {
    if (initialText !== undefined) return initialText;
    if (value === null || value === undefined) return '';
    if (includeTime) {
      // datetime-local shows wall-clock time; use the profile time zone like the display.
      const p = zonedParts(new Date(String(value)), me.timezone);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
    }
    return String(value);
  });
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const parse = (): unknown => {
    const v = text.trim();
    if (v === '') return null;
    if (property.type === 'NUMBER') {
      const n = Number(v.replace(',', '.'));
      return Number.isFinite(n) ? n : undefined;
    }
    if (includeTime) {
      const [date, time = '00:00'] = v.split('T');
      const [h = 0, m = 0] = time.split(':').map(Number);
      return zonedTimeToUtc(date as DateOnly, h, m, me.timezone).toISOString();
    }
    return v;
  };
  const commit = () => {
    if (done.current) return;
    done.current = true;
    const parsed = parse();
    if (parsed === undefined) onCancel();
    else onCommit(parsed);
  };
  const type =
    property.type === 'URL'
      ? 'url'
      : property.type === 'DATE'
        ? includeTime
          ? 'datetime-local'
          : 'date'
        : 'text';
  return (
    <input
      ref={ref}
      type={type}
      inputMode={property.type === 'NUMBER' ? 'decimal' : undefined}
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          done.current = true;
          onCancel();
        }
      }}
      className="h-full w-full min-w-0 bg-canvas px-2 text-[13px] text-fg outline-none ring-2 ring-inset ring-ring"
    />
  );
}

/**
 * Option/person chooser anchored to a cell. For select properties, typing a new name
 * offers to create that option (only for people who may edit the schema).
 */
export function OptionsEditor({
  property,
  value,
  members,
  anchor,
  canCreateOption,
  onChange,
  onCreateOption,
  onClose,
}: {
  property: DatabasePropertyDto;
  value: unknown;
  members: MemberLite[];
  anchor: React.ReactNode;
  canCreateOption: boolean;
  onChange: (value: unknown) => void;
  onCreateOption: (name: string) => Promise<SelectOption | null>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const multiple = property.type !== 'SELECT';
  const selected = new Set<string>(
    Array.isArray(value) ? (value as string[]) : typeof value === 'string' ? [value] : [],
  );
  const items =
    property.type === 'PERSON'
      ? members.map((m) => ({ id: m.userId, label: m.name, member: m, option: null }))
      : optionsOf(property).map((o) => ({ id: o.id, label: o.name, member: null, option: o }));
  const trimmed = search.trim();
  const exists = items.some((i) => i.label.toLowerCase() === trimmed.toLowerCase());
  const toggle = (id: string) => {
    if (!multiple) {
      onChange(selected.has(id) ? null : id);
      onClose();
      return;
    }
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next.size ? [...next] : null);
  };
  return (
    <Popover open onOpenChange={(o) => !o && onClose()}>
      <PopoverAnchor asChild>{anchor}</PopoverAnchor>
      <PopoverContent className="w-64 p-0" onClick={(e) => e.stopPropagation()}>
        <Command label={property.name} className="flex flex-col">
          <Command.Input
            value={search}
            onValueChange={setSearch}
            placeholder={property.type === 'PERSON' ? t('common.search') : t('db.searchOrCreate')}
            className="h-9 border-b border-border bg-transparent px-3 text-sm outline-none placeholder:text-subtle"
            onKeyDown={(e) => e.stopPropagation()}
          />
          <Command.List className="max-h-64 overflow-y-auto p-1">
            <Command.Empty className="px-3 py-4 text-center text-sm text-muted">
              {t('common.empty')}
            </Command.Empty>
            {items.map((item) => (
              <Command.Item
                key={item.id}
                value={`${item.label} ${item.id}`}
                onSelect={() => toggle(item.id)}
                className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm data-[selected=true]:bg-surface-2"
              >
                {item.member ? (
                  <>
                    <Avatar
                      user={{
                        id: item.id,
                        name: item.member.name,
                        avatarUrl: item.member.avatarUrl,
                      }}
                      size="xs"
                      decorative
                    />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  </>
                ) : item.option ? (
                  <span className="min-w-0 flex-1">
                    <OptionTag option={item.option} />
                  </span>
                ) : null}
                {selected.has(item.id) ? (
                  <Check className="h-3.5 w-3.5 text-accent" aria-label={t('common.chosen')} />
                ) : null}
              </Command.Item>
            ))}
            {canCreateOption && property.type !== 'PERSON' && trimmed && !exists ? (
              <Command.Item
                value={`__create ${trimmed}`}
                onSelect={async () => {
                  const option = await onCreateOption(trimmed);
                  setSearch('');
                  if (option) toggle(option.id);
                }}
                className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm data-[selected=true]:bg-surface-2"
              >
                <Plus className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
                {t('db.createOption', { name: trimmed })}
              </Command.Item>
            ) : null}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
