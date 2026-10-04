'use client';

import type { IssueGroupBy, IssueSortField } from '@nexus/shared/schemas';
import { Calendar, Columns3, Filter, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { ToggleGroup } from 'radix-ui';
import { useEffect, useState } from 'react';
import { useLabels, useMembers } from '@/lib/api/hooks/org';
import { useProjects } from '@/lib/api/hooks/projects';
import { cn } from '@/lib/cn';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useDebounced } from '@/lib/use-debounced';
import { Button } from '../ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Picker, type PickerOption } from '../ui/picker';
import { PRIORITY_KEYS, PriorityIcon, StatusIcon } from './atoms';
import { activeFilterCount, type IssueViewState, type Layout } from './use-issue-filters';

const STATE_TYPES = ['BACKLOG', 'UNSTARTED', 'STARTED', 'COMPLETED', 'CANCELED'] as const;
const GROUPS: IssueGroupBy[] = ['state', 'assignee', 'priority', 'project', 'label', 'none'];
const SORTS: IssueSortField[] = [
  'manual',
  'priority',
  'updatedAt',
  'createdAt',
  'dueDate',
  'title',
];

function csv(v: string | undefined): string[] {
  return v ? v.split(',').filter(Boolean) : [];
}

export function FilterBar({
  state,
  update,
  layouts = ['list', 'board', 'calendar'],
  hide = [],
  actions,
}: {
  state: IssueViewState;
  update: (patch: Partial<Record<string, string | null>>) => void;
  layouts?: Layout[];
  hide?: ('assignee' | 'project')[];
  actions?: React.ReactNode;
}) {
  const { t } = useI18n();
  const members = useMembers();
  const labels = useLabels();
  const projects = useProjects();
  const [query, setQuery] = useState(state.filters.q ?? '');
  const debounced = useDebounced(query, 300);
  useEffect(() => {
    if ((state.filters.q ?? '') !== debounced) update({ q: debounced || null });
    // Only push the debounced value; reading state here would loop on external changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const setList = (key: string, values: string[]) =>
    update({ [key]: values.length ? values.join(',') : null });
  const count = activeFilterCount(state);

  const stateTypeOptions: PickerOption[] = STATE_TYPES.map((s) => ({
    value: s,
    label: t(`stateType.${s}` as MessageKey),
    icon: <StatusIcon type={s} color="var(--muted)" />,
  }));
  const priorityOptions: PickerOption[] = [1, 2, 3, 4, 0].map((p) => ({
    value: String(p),
    label: t(PRIORITY_KEYS[p] ?? 'priority.none'),
    icon: <PriorityIcon priority={p} />,
  }));
  const assigneeOptions: PickerOption[] = [
    { value: 'me', label: t('filters.me') },
    { value: 'none', label: t('issues.unassigned') },
    ...(members.data ?? []).map((m) => ({
      value: m.userId,
      label: m.name,
      keywords: m.email ? [m.email] : [],
    })),
  ];
  const labelOptions: PickerOption[] = (labels.data ?? []).map((l) => ({
    value: l.id,
    label: l.name,
    icon: (
      <span
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: l.color }}
        aria-hidden="true"
      />
    ),
  }));
  const projectOptions: PickerOption[] = [
    { value: 'none', label: t('issues.noProject') },
    ...(projects.data ?? []).map((p) => ({ value: p.id, label: p.name })),
  ];

  const filterButton = (label: string, active: number) => (
    <Button
      variant={active ? 'secondary' : 'ghost'}
      size="sm"
      className={cn(active && 'border-accent/40')}
    >
      {label}
      {active ? (
        <span className="rounded-full bg-accent px-1.5 text-[11px] text-accent-fg">{active}</span>
      ) : null}
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label={t('filters.searchIssues')}
          placeholder={t('filters.searchIssues')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-7 w-48 rounded-md border border-border bg-canvas pl-7 pr-2 text-[13px] outline-none placeholder:text-subtle focus:border-accent"
        />
      </div>
      <Filter className="ml-1 h-3.5 w-3.5 text-subtle" aria-hidden="true" />
      <Picker
        multiple
        label={t('issues.status')}
        options={stateTypeOptions}
        value={csv(state.filters.stateType)}
        onChange={(v) => setList('stateType', v)}
        trigger={filterButton(t('issues.status'), csv(state.filters.stateType).length)}
      />
      {hide.includes('assignee') ? null : (
        <Picker
          multiple
          label={t('issues.assignee')}
          options={assigneeOptions}
          value={csv(state.filters.assignee)}
          onChange={(v) => setList('assignee', v)}
          trigger={filterButton(t('issues.assignee'), csv(state.filters.assignee).length)}
        />
      )}
      <Picker
        multiple
        label={t('issues.priority')}
        options={priorityOptions}
        value={csv(state.filters.priority)}
        onChange={(v) => setList('priority', v)}
        trigger={filterButton(t('issues.priority'), csv(state.filters.priority).length)}
      />
      <Picker
        multiple
        label={t('issues.labels')}
        options={labelOptions}
        value={csv(state.filters.label)}
        onChange={(v) => setList('label', v)}
        trigger={filterButton(t('issues.labels'), csv(state.filters.label).length)}
      />
      {hide.includes('project') ? null : (
        <Picker
          multiple
          label={t('issues.project')}
          options={projectOptions}
          value={csv(state.filters.project)}
          onChange={(v) => setList('project', v)}
          trigger={filterButton(t('issues.project'), csv(state.filters.project).length)}
        />
      )}
      {count > 0 ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            update({
              stateType: null,
              assignee: null,
              priority: null,
              label: null,
              project: null,
              state: null,
              creator: null,
              dueAfter: null,
              dueBefore: null,
            })
          }
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          {t('filters.clear')}
        </Button>
      ) : null}

      <div className="ml-auto flex items-center gap-1.5">
        {actions}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              {t('filters.display')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-3">
            <div className="flex flex-col gap-3 text-[13px]">
              <label className="flex items-center justify-between gap-2">
                <span className="text-muted">{t('common.group')}</span>
                <select
                  className="h-7 rounded-md border border-border bg-canvas px-1.5"
                  value={state.groupBy}
                  onChange={(e) => update({ groupBy: e.target.value })}
                >
                  {GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {t(`filters.groupBy.${g}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-muted">{t('common.sort')}</span>
                <select
                  className="h-7 rounded-md border border-border bg-canvas px-1.5"
                  value={state.sort}
                  onChange={(e) =>
                    update({ sort: e.target.value === 'manual' ? null : e.target.value })
                  }
                >
                  {SORTS.map((s) => (
                    <option key={s} value={s}>
                      {t(`filters.sortBy.${s}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-muted">{t('filters.direction')}</span>
                <select
                  className="h-7 rounded-md border border-border bg-canvas px-1.5"
                  value={state.dir}
                  onChange={(e) =>
                    update({ dir: e.target.value === 'asc' ? null : e.target.value })
                  }
                >
                  <option value="asc">{t('filters.ascending')}</option>
                  <option value="desc">{t('filters.descending')}</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-muted">{t('filters.showArchived')}</span>
                <input
                  type="checkbox"
                  checked={state.filters.archived === 'true'}
                  onChange={(e) => update({ archived: e.target.checked ? 'true' : null })}
                />
              </label>
            </div>
          </PopoverContent>
        </Popover>
        {layouts.length > 1 ? (
          <ToggleGroup.Root
            type="single"
            value={state.layout}
            onValueChange={(v) => v && update({ layout: v === 'list' ? null : v })}
            aria-label={t('filters.layout')}
            className="flex rounded-md border border-border p-0.5"
          >
            {layouts.map((l) => (
              <ToggleGroup.Item
                key={l}
                value={l}
                aria-label={t(
                  l === 'list' ? 'nav.issues' : l === 'board' ? 'nav.board' : 'nav.calendar',
                )}
                className="inline-flex h-6 w-7 items-center justify-center rounded text-muted data-[state=on]:bg-surface-3 data-[state=on]:text-fg"
              >
                {l === 'list' ? (
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                ) : l === 'board' ? (
                  <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        ) : null}
      </div>
    </div>
  );
}
