'use client';

import {
  Archive,
  ArrowLeft,
  CalendarDays,
  CircleDot,
  FolderKanban,
  GitBranch,
  ListFilter,
  Search,
  SignalHigh,
  Tag,
  UserRound,
  UserRoundPen,
  X,
} from 'lucide-react';
import { Popover as P } from 'radix-ui';
import { useEffect, useId, useMemo, useState } from 'react';
import { isValidDateOnly, WORKFLOW_STATE_TYPES, type WorkflowStateType } from '@nexus/shared';
import { Button, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useMembers } from '@/lib/api/org-data';
import type { IssueFilterValues } from '@/lib/api/issues';
import { useI18n, useT } from '@/lib/i18n/provider';
import { StatusIcon } from '../display';
import {
  NONE,
  useAssigneeOptions,
  useLabelOptions,
  usePriorityOptions,
  useProjectPickerOptions,
  useStatusOptions,
} from '../pickers/options';
import { PickerList, type PickerOption } from '../pickers/picker-list';
import { countActiveFilters, normalizeFilters } from '../view-state';

type FilterKey = keyof IssueFilterValues;
type Category =
  | 'status'
  | 'assignee'
  | 'creator'
  | 'priority'
  | 'labels'
  | 'project'
  | 'dueFrom'
  | 'dueTo'
  | 'archived'
  | 'topLevel';

export interface FilterBarProps {
  filters: IssueFilterValues;
  onChange: (filters: IssueFilterValues, options?: { replace?: boolean }) => void;
  /** Team scope: status filters use the team's states; otherwise status types. */
  teamId?: string | null;
  /** Filter keys fixed by the page (hidden from the UI), e.g. assigneeId on "Assigned". */
  locked?: readonly FilterKey[];
  /** Status types the page is limited to (e.g. Active = started). */
  stateTypes?: readonly WorkflowStateType[];
}

/**
 * Filter bar: debounced search, a keyboard-driven "Filter" popover (categories → options)
 * and removable chips for the active filters. Changes go through `onChange` (URL state).
 */
export function FilterBar({ filters, onChange, teamId, locked = [], stateTypes }: FilterBarProps) {
  const t = useT();
  const searchId = useId();
  const [q, setQ] = useState(filters.q ?? '');
  const [lastQ, setLastQ] = useState(filters.q ?? '');
  // Back/forward navigation changes the URL's q: reflect it in the box.
  if ((filters.q ?? '') !== lastQ) {
    setLastQ(filters.q ?? '');
    if ((filters.q ?? '') !== q.trim()) setQ(filters.q ?? '');
  }
  useEffect(() => {
    if (q.trim() === (filters.q ?? '')) return;
    const timer = setTimeout(
      () => onChange({ ...filters, q: q.trim() || undefined }, { replace: true }),
      250,
    );
    return () => clearTimeout(timer);
  }, [q, filters, onChange]);

  const set = (patch: Partial<IssueFilterValues>) =>
    onChange(normalizeFilters({ ...filters, ...patch }));
  const active = countActiveFilters(filters);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="relative w-full min-w-0 sm:w-56">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <label htmlFor={searchId} className="sr-only">
          {t('issues.filters.search')}
        </label>
        <Input
          id={searchId}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('issues.filters.search')}
          className="h-8 pl-8"
        />
      </div>
      <FilterMenu
        filters={filters}
        set={set}
        teamId={teamId}
        locked={locked}
        stateTypes={stateTypes}
      />
      <FilterChips filters={filters} set={set} teamId={teamId} locked={locked} />
      {active > 0 ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onChange(filters.q ? { q: filters.q } : {})}
        >
          {t('issues.filters.clear')}
        </Button>
      ) : null}
    </div>
  );
}

function useCategoryOptions(teamId: string | null | undefined) {
  const t = useT();
  const status = useStatusOptions(teamId ? [teamId] : []);
  const assignees = useAssigneeOptions();
  const priorities = usePriorityOptions();
  const labels = useLabelOptions(teamId ? [teamId] : []);
  const allLabels = useLabelOptions([]);
  const projects = useProjectPickerOptions();
  const typeOptions: PickerOption[] = useMemo(
    () =>
      WORKFLOW_STATE_TYPES.map((type) => ({
        value: type,
        label: t(`issues.stateTypes.${type}`),
        icon: <StatusIcon type={type} decorative />,
      })),
    [t],
  );
  const people = useMemo(
    () => [
      { value: 'me', label: t('issues.filters.me'), icon: <UserRound className="h-3.5 w-3.5" /> },
      ...assignees.options.filter((o) => o.value !== NONE),
    ],
    [assignees.options, t],
  );
  const peopleWithNone = useMemo(
    () => [people[0]!, { ...assignees.options[0]!, value: 'none' }, ...people.slice(1)],
    [people, assignees.options],
  );
  const projectOptions = useMemo(
    () => projects.options.map((o) => (o.value === NONE ? { ...o, value: 'none' } : o)),
    [projects.options],
  );
  return {
    status: teamId ? status.options : typeOptions,
    typeOptions,
    stateNames: new Map(status.choices.map((c) => [c.value, c.name])),
    assignee: peopleWithNone,
    creator: people,
    priority: priorities,
    labels: teamId ? labels.options : allLabels.options,
    project: projectOptions,
  };
}

const CATEGORY_KEYS: Record<Category, FilterKey> = {
  status: 'stateIds',
  assignee: 'assigneeId',
  creator: 'creatorId',
  priority: 'priorities',
  labels: 'labelIds',
  project: 'projectId',
  dueFrom: 'dueFrom',
  dueTo: 'dueTo',
  archived: 'includeArchived',
  topLevel: 'parentId',
};

function FilterMenu({
  filters,
  set,
  teamId,
  locked,
  stateTypes,
}: {
  filters: IssueFilterValues;
  set: (patch: Partial<IssueFilterValues>) => void;
  teamId?: string | null;
  locked: readonly FilterKey[];
  stateTypes?: readonly WorkflowStateType[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const opts = useCategoryOptions(teamId);
  const statusKey: FilterKey = teamId ? 'stateIds' : 'stateTypes';

  const categories: PickerOption[] = (
    [
      ['status', t('issues.filters.status'), <CircleDot key="i" className="h-3.5 w-3.5" />],
      ['assignee', t('issues.filters.assignee'), <UserRound key="i" className="h-3.5 w-3.5" />],
      ['creator', t('issues.filters.creator'), <UserRoundPen key="i" className="h-3.5 w-3.5" />],
      ['priority', t('issues.filters.priority'), <SignalHigh key="i" className="h-3.5 w-3.5" />],
      ['labels', t('issues.filters.labels'), <Tag key="i" className="h-3.5 w-3.5" />],
      ['project', t('issues.filters.project'), <FolderKanban key="i" className="h-3.5 w-3.5" />],
      ['dueFrom', t('issues.filters.dueFrom'), <CalendarDays key="i" className="h-3.5 w-3.5" />],
      ['dueTo', t('issues.filters.dueTo'), <CalendarDays key="i" className="h-3.5 w-3.5" />],
      [
        'topLevel',
        `${t('issues.filters.topLevel')}${filters.parentId === 'none' ? ' ✓' : ''}`,
        <GitBranch key="i" className="h-3.5 w-3.5" />,
      ],
      [
        'archived',
        `${t('issues.filters.includeArchived')}${filters.includeArchived ? ' ✓' : ''}`,
        <Archive key="i" className="h-3.5 w-3.5" />,
      ],
    ] as const
  )
    .filter(([c]) => !locked.includes(c === 'status' ? statusKey : CATEGORY_KEYS[c]))
    .map(([value, label, icon]) => ({ value, label, icon }));

  const toggleIn = <T extends string | number>(list: readonly T[] | undefined, v: T): T[] =>
    list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v];

  const pickCategory = (c: Category) => {
    if (c === 'archived') {
      set({ includeArchived: !filters.includeArchived });
      setOpen(false);
    } else if (c === 'topLevel') {
      set({ parentId: filters.parentId === 'none' ? undefined : 'none' });
      setOpen(false);
    } else setCategory(c);
  };

  const statusOptions =
    stateTypes?.length && !teamId
      ? opts.typeOptions.filter((o) => stateTypes.includes(o.value as WorkflowStateType))
      : opts.status;

  const body = () => {
    switch (category) {
      case null:
        return (
          <PickerList
            label={t('issues.filters.title')}
            options={categories}
            onSelect={(v) => pickCategory(v as Category)}
          />
        );
      case 'status':
        return (
          <PickerList
            label={t('issues.filters.status')}
            multiple
            options={statusOptions}
            selected={(teamId ? filters.stateIds : filters.stateTypes) ?? []}
            onSelect={(v) =>
              teamId
                ? set({ stateIds: toggleIn(filters.stateIds, v) })
                : set({ stateTypes: toggleIn(filters.stateTypes, v as WorkflowStateType) })
            }
          />
        );
      case 'assignee':
      case 'creator': {
        const key = category === 'assignee' ? 'assigneeId' : 'creatorId';
        return (
          <PickerList
            label={t(`issues.filters.${category}`)}
            options={opts[category]}
            selected={filters[key] ? [filters[key]!] : []}
            onSelect={(v) => {
              set({ [key]: filters[key] === v ? undefined : v });
              setOpen(false);
            }}
          />
        );
      }
      case 'priority':
        return (
          <PickerList
            label={t('issues.filters.priority')}
            multiple
            options={opts.priority.map((o) => ({ ...o, shortcut: undefined }))}
            selected={(filters.priorities ?? []).map(String)}
            onSelect={(v) => set({ priorities: toggleIn(filters.priorities, Number(v)) })}
          />
        );
      case 'labels':
        return (
          <PickerList
            label={t('issues.filters.labels')}
            multiple
            options={opts.labels}
            selected={filters.labelIds ?? []}
            onSelect={(v) => set({ labelIds: toggleIn(filters.labelIds, v) })}
          />
        );
      case 'project':
        return (
          <PickerList
            label={t('issues.filters.project')}
            options={opts.project}
            selected={filters.projectId ? [filters.projectId] : []}
            onSelect={(v) => {
              set({ projectId: filters.projectId === v ? undefined : v });
              setOpen(false);
            }}
          />
        );
      case 'dueFrom':
      case 'dueTo':
        return (
          <DateFilter
            label={t(`issues.filters.${category}`)}
            value={filters[category]}
            onApply={(d) => {
              set({ [category]: d ?? undefined });
              setOpen(false);
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <P.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setCategory(null);
      }}
    >
      <P.Trigger asChild>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<ListFilter className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {t('issues.filters.button')}
          {countActiveFilters(filters) > 0 ? (
            <span className="rounded bg-accent-soft px-1 text-xs text-accent">
              {countActiveFilters(filters)}
              <span className="sr-only">
                {' '}
                {t('issues.filters.active', { count: countActiveFilters(filters) })}
              </span>
            </span>
          ) : null}
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          aria-label={t('issues.filters.title')}
          className="z-50 w-[min(18rem,calc(100vw-1rem))] overflow-hidden rounded-lg border border-border bg-surface shadow-card"
        >
          {category ? (
            <button
              type="button"
              onClick={() => setCategory(null)}
              className="flex w-full items-center gap-1.5 border-b border-border px-3 py-1.5 text-xs text-fg-muted hover:bg-surface-hover"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              {t('common.back')}
            </button>
          ) : null}
          {body()}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

function DateFilter({
  label,
  value,
  onApply,
}: {
  label: string;
  value: string | undefined;
  onApply: (date: string | null) => void;
}) {
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState(value ?? '');
  return (
    <form
      className="flex flex-col gap-2 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft || isValidDateOnly(draft)) onApply(draft || null);
      }}
    >
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        type="date"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        autoFocus
      />
      <div className="flex justify-end gap-2">
        {value ? (
          <Button size="sm" variant="ghost" onClick={() => onApply(null)}>
            {t('issues.pickers.clearDate')}
          </Button>
        ) : null}
        <Button size="sm" type="submit" variant="primary">
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}

function FilterChips({
  filters,
  set,
  teamId,
  locked,
}: {
  filters: IssueFilterValues;
  set: (patch: Partial<IssueFilterValues>) => void;
  teamId?: string | null;
  locked: readonly FilterKey[];
}) {
  const t = useT();
  const { formatCalendarDate } = useI18n();
  const opts = useCategoryOptions(teamId);
  const members = useMembers();
  const nameOf = (options: readonly PickerOption[], v: string) =>
    options.find((o) => o.value === v)?.label ??
    members.data?.find((m) => m.userId === v)?.name ??
    '…';

  const summarize = (values: string[]) =>
    values.length > 1
      ? t('issues.filters.andMore', { first: values[0]!, count: values.length - 1 })
      : (values[0] ?? '');

  const chips: Array<{
    key: FilterKey;
    name: string;
    value: string;
    clear: Partial<IssueFilterValues>;
  }> = [];
  if (filters.stateIds?.length)
    chips.push({
      key: 'stateIds',
      name: t('issues.filters.status'),
      value: summarize(filters.stateIds.map((v) => opts.stateNames.get(v) ?? '…')),
      clear: { stateIds: undefined },
    });
  if (filters.stateTypes?.length)
    chips.push({
      key: 'stateTypes',
      name: t('issues.filters.statusType'),
      value: summarize(filters.stateTypes.map((v) => t(`issues.stateTypes.${v}`))),
      clear: { stateTypes: undefined },
    });
  if (filters.assigneeId)
    chips.push({
      key: 'assigneeId',
      name: t('issues.filters.assignee'),
      value: nameOf(opts.assignee, filters.assigneeId),
      clear: { assigneeId: undefined },
    });
  if (filters.creatorId)
    chips.push({
      key: 'creatorId',
      name: t('issues.filters.creator'),
      value: nameOf(opts.creator, filters.creatorId),
      clear: { creatorId: undefined },
    });
  if (filters.priorities?.length)
    chips.push({
      key: 'priorities',
      name: t('issues.filters.priority'),
      value: summarize(filters.priorities.map((p) => nameOf(opts.priority, String(p)))),
      clear: { priorities: undefined },
    });
  if (filters.labelIds?.length)
    chips.push({
      key: 'labelIds',
      name: t('issues.filters.labels'),
      value: summarize(filters.labelIds.map((v) => nameOf(opts.labels, v))),
      clear: { labelIds: undefined },
    });
  if (filters.projectId)
    chips.push({
      key: 'projectId',
      name: t('issues.filters.project'),
      value: nameOf(opts.project, filters.projectId),
      clear: { projectId: undefined },
    });
  if (filters.dueFrom)
    chips.push({
      key: 'dueFrom',
      name: t('issues.filters.dueFrom'),
      value: formatCalendarDate(filters.dueFrom),
      clear: { dueFrom: undefined },
    });
  if (filters.dueTo)
    chips.push({
      key: 'dueTo',
      name: t('issues.filters.dueTo'),
      value: formatCalendarDate(filters.dueTo),
      clear: { dueTo: undefined },
    });
  if (filters.parentId === 'none')
    chips.push({
      key: 'parentId',
      name: t('issues.filters.topLevel'),
      value: '',
      clear: { parentId: undefined },
    });
  if (filters.includeArchived)
    chips.push({
      key: 'includeArchived',
      name: t('issues.filters.includeArchived'),
      value: '',
      clear: { includeArchived: undefined },
    });

  const visible = chips.filter((c) => !locked.includes(c.key));
  if (visible.length === 0) return null;
  return (
    <ul
      className="flex min-w-0 flex-wrap items-center gap-1.5"
      aria-label={t('issues.filters.title')}
    >
      {visible.map((c) => {
        const text = c.value
          ? t('issues.filters.summary', { name: c.name, value: c.value })
          : c.name;
        return (
          <li
            key={c.key}
            className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-surface-2 py-0.5 pl-2 pr-0.5 text-xs"
          >
            <span className="truncate">{text}</span>
            <IconButton
              label={t('issues.filters.remove', { name: text })}
              icon={<X className="h-3 w-3" />}
              size="icon-sm"
              className="h-5 w-5"
              onClick={() => set(c.clear)}
            />
          </li>
        );
      })}
    </ul>
  );
}
