'use client';

import type { OrgRole } from '@nexus/shared';
import type { Member } from '@nexus/shared/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useDebouncedValue } from '@/components/search/use-debounced-value';
import { Avatar } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { http, orgPath } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { orgKeys, useOrgId } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';

export const MEMBER_SEARCH_LIMIT = 25;

interface MemberPage {
  data: Member[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

/**
 * Search members server-side (GET …/members?q=, matching name or email), one request per
 * allowed role, merged in name order. Works for organizations of any size: nothing is capped
 * at a first page of members.
 */
export async function searchMembers(
  orgId: string,
  q: string,
  roles: readonly OrgRole[] | undefined,
  limit = MEMBER_SEARCH_LIMIT,
): Promise<{ members: Member[]; hasMore: boolean }> {
  const query = { q: q || undefined, limit };
  const pages = await Promise.all(
    roles?.length
      ? roles.map((role) => http.get<MemberPage>(orgPath(orgId, 'members'), { ...query, role }))
      : [http.get<MemberPage>(orgPath(orgId, 'members'), query)],
  );
  const merged = pages
    .flatMap((p) => p.data)
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return {
    members: merged.slice(0, limit),
    hasMore: merged.length > limit || pages.some((p) => p.pageInfo?.hasMore),
  };
}

/**
 * Searchable single-member picker (ARIA combobox + listbox). Typing queries the members API;
 * arrow keys move through the results, Enter picks, Escape closes the list. Pass `roles` to
 * offer only members with those roles. Accepts the id / aria props a `Field` injects.
 */
export function MemberSearchPicker({
  value,
  onChange,
  roles,
  exclude,
  id,
  autoFocus,
  ...aria
}: {
  value: Member | null;
  onChange: (member: Member | null) => void;
  roles?: readonly OrgRole[];
  exclude?: ReadonlySet<string>;
  id?: string;
  autoFocus?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
}) {
  const t = useT();
  const orgId = useOrgId();
  const listId = useId();
  const statusId = useId();
  const [text, setText] = useState(value?.name ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = useDebouncedValue(text.trim(), 250);
  const search = useQuery({
    queryKey: [...orgKeys.members(orgId), 'search', { q, roles: roles ?? null }],
    queryFn: () => searchMembers(orgId, q, roles),
    enabled: open,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const options = (search.data?.members ?? []).filter((m) => !exclude?.has(m.userId));
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const optionId = (i: number) => `${listId}-opt-${i}`;
  const inputRef = useRef<HTMLInputElement>(null);

  // Escape closes the open list, not a surrounding dialog: dialogs listen on the document in
  // the capture phase, so claim the key earlier (window capture) and mark it handled.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.target !== inputRef.current) return;
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  const pick = (member: Member) => {
    onChange(member);
    setText(member.name);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((activeIndex + step + options.length) % Math.max(options.length, 1));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      const choice = options[activeIndex];
      if (choice) pick(choice);
    }
  };

  const status = !open
    ? ''
    : search.isFetching && !search.data
      ? t('common.loading')
      : options.length === 0
        ? t('settings.memberSearch.noResults')
        : search.data?.hasMore
          ? t('settings.memberSearch.more', { count: options.length })
          : t('settings.memberSearch.count', { count: options.length });

  return (
    <div className="relative flex flex-col gap-1">
      <Input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && options[activeIndex] ? optionId(activeIndex) : undefined}
        aria-describedby={[aria['aria-describedby'], statusId].filter(Boolean).join(' ')}
        aria-invalid={aria['aria-invalid']}
        aria-required={aria['aria-required']}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={t('settings.memberSearch.placeholder')}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={t('settings.memberSearch.results')}
        hidden={!open || options.length === 0}
        className="max-h-56 overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-card"
      >
        {options.map((m, i) => (
          <li
            key={m.userId}
            id={optionId(i)}
            role="option"
            aria-selected={value?.userId === m.userId}
            // Keep focus in the input (blur would close the list before the click lands).
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(m)}
            onMouseEnter={() => setActive(i)}
            className={cn(
              'flex cursor-default items-center gap-2 rounded px-2 py-1.5 text-sm',
              i === activeIndex && 'bg-surface-hover',
            )}
          >
            <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={20} decorative />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{m.name}</span>
              {m.email ? (
                <span className="block truncate text-xs text-fg-muted">{m.email}</span>
              ) : null}
            </span>
            <span className="text-xs text-fg-muted">{t(`settings.roles.${m.role}`)}</span>
            {value?.userId === m.userId ? (
              <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            ) : null}
          </li>
        ))}
      </ul>
      <p id={statusId} role="status" className="text-xs text-fg-muted">
        {status}
      </p>
    </div>
  );
}
