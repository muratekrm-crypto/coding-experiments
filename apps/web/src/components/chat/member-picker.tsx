'use client';

import { X } from 'lucide-react';
import { useDeferredValue, useId, useMemo, useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { useMembers } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';

/**
 * Multi-select of organization members (cached member list, client-side filter). Selected people
 * are shown as removable chips; the list is a set of labelled checkboxes.
 */
export function MemberPicker({
  selected,
  onChange,
  exclude,
  max,
  label,
  autoFocus,
}: {
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  /** People who cannot be picked (e.g. yourself, current members). */
  exclude?: ReadonlySet<string>;
  max?: number;
  label: string;
  autoFocus?: boolean;
}) {
  const t = useT();
  const id = useId();
  const members = useMembers();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim().toLowerCase());
  const byId = useMemo(
    () => new Map((members.data ?? []).map((m) => [m.userId, m])),
    [members.data],
  );
  const options = useMemo(
    () =>
      (members.data ?? [])
        .filter((m) => !exclude?.has(m.userId))
        .filter(
          (m) =>
            !query ||
            m.name.toLowerCase().includes(query) ||
            (m.email ?? '').toLowerCase().includes(query),
        )
        .slice(0, 50),
    [members.data, exclude, query],
  );
  const full = max !== undefined && selected.length >= max;
  const toggle = (userId: string, on: boolean) =>
    onChange(on ? [...selected, userId] : selected.filter((x) => x !== userId));

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-q`} className="text-sm font-medium">
        {label}
      </label>
      {selected.length ? (
        <ul aria-label={t('chat.picker.selectedList')} className="flex flex-wrap gap-1.5">
          {selected.map((uid) => {
            const m = byId.get(uid);
            return (
              <li
                key={uid}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 py-0.5 pl-1 pr-0.5 text-xs"
              >
                <Avatar name={m?.name ?? '?'} src={m?.avatarUrl} id={uid} size={18} decorative />
                <span className="max-w-32 truncate">{m?.name ?? uid}</span>
                <button
                  type="button"
                  aria-label={t('chat.picker.remove', { name: m?.name ?? '' })}
                  onClick={() => toggle(uid, false)}
                  className="rounded-full p-0.5 text-fg-muted hover:bg-surface-hover hover:text-fg"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Input
        id={`${id}-q`}
        type="search"
        value={q}
        autoFocus={autoFocus}
        placeholder={t('chat.dm.search')}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
      />
      {full ? <p className="text-xs text-fg-muted">{t('chat.dm.max', { max: max! })}</p> : null}
      <ul className="max-h-60 overflow-y-auto rounded-md border border-border" aria-label={label}>
        {options.length === 0 ? (
          <li className="px-3 py-4 text-center text-sm text-fg-muted">{t('chat.dm.none')}</li>
        ) : (
          options.map((m) => {
            const checked = selected.includes(m.userId);
            const disabled = !checked && full;
            const cid = `${id}-m-${m.userId}`;
            return (
              <li
                key={m.userId}
                className={cn('flex items-center gap-2 px-3 py-1.5', disabled && 'opacity-50')}
              >
                <Checkbox
                  id={cid}
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(v) => toggle(m.userId, v)}
                />
                <label
                  htmlFor={cid}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm"
                >
                  <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={24} decorative />
                  <span className="truncate">{m.name}</span>
                  {m.email ? (
                    <span className="truncate text-xs text-fg-muted">{m.email}</span>
                  ) : null}
                </label>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
