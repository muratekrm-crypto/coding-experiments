'use client';

import {
  CalendarDays,
  FolderKanban,
  GitBranch,
  Milestone as MilestoneIcon,
  Tag,
  Triangle,
  Users,
  X,
} from 'lucide-react';
import { Popover as P } from 'radix-ui';
import {
  forwardRef,
  useDeferredValue,
  useId,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { isValidDateOnly } from '@nexus/shared';
import type {
  labelsContract,
  Member,
  projectsContract,
  teamsContract,
  workflowsContract,
} from '@nexus/shared/contracts';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useIssueSearch, type IssueSummary } from '@/lib/api/issues';
import { useI18n, useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { AssigneeAvatar, PriorityIcon, StatusIcon } from '../display';
import { priorityKey } from '../issue-model';
import {
  customEstimateOption,
  NONE,
  useAssigneeOptions,
  useEstimateOptions,
  useLabelOptions,
  useMilestoneOptions,
  usePriorityOptions,
  useProjectPickerOptions,
  useStatusOptions,
  useTeamPickerOptions,
} from './options';
import { PickerPopover, type PickerOption } from './picker-list';
import { resolveStatusChoice } from './status-choices';

/**
 * Standalone issue field pickers (popover + keyboard-searchable list). Each renders a default
 * trigger button showing the current value, or uses `trigger` (any button element). Use
 * `compact` for icon-only triggers (the accessible name still states field and value).
 * All are controlled: they call `onChange` and leave persistence to the caller (e.g.
 * `useIssueMutations().update`).
 */

interface CommonProps {
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: 'start' | 'center' | 'end';
  compact?: boolean;
  disabled?: boolean;
  className?: string;
  /** Tab index of the default trigger (rows use roving focus: -1 outside the active row). */
  triggerTabIndex?: number;
}

/** Default trigger: ghost button with icon + value; accessible name "Field: value". */
export const PickerTrigger = forwardRef<
  HTMLButtonElement,
  ButtonProps & { field: string; valueLabel: string; icon: ReactNode; compact?: boolean }
>(function PickerTrigger({ field, valueLabel, icon, compact, className, ...props }, ref) {
  return (
    <Button
      ref={ref}
      variant="ghost"
      size={compact ? 'icon-sm' : 'sm'}
      aria-label={`${field}: ${valueLabel}`}
      title={`${field}: ${valueLabel}`}
      className={cn(compact ? 'justify-center' : 'max-w-full justify-start', className)}
      {...props}
    >
      <span aria-hidden="true" className="inline-flex shrink-0 items-center">
        {icon}
      </span>
      {compact ? null : <span className="truncate">{valueLabel}</span>}
    </Button>
  );
});

type WorkflowState = workflowsContract.WorkflowState;

export function StatePicker({
  teamId,
  value,
  onChange,
  ...common
}: CommonProps & {
  teamId: string;
  value: string | null | undefined;
  onChange: (state: WorkflowState) => void;
}) {
  const t = useT();
  const { options, byTeam } = useStatusOptions([teamId]);
  const current = byTeam.get(teamId)?.find((s) => s.id === value);
  return (
    <PickerPopover
      label={t('issues.pickers.status')}
      options={options}
      selected={value ? [value] : []}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => {
        const s = resolveStatusChoice(v, byTeam.get(teamId) ?? []);
        if (s) onChange(s);
      }}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.state')}
            valueLabel={current?.name ?? '—'}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={
              current ? (
                <StatusIcon type={current.type} color={current.color} decorative />
              ) : (
                <StatusIcon type="backlog" decorative />
              )
            }
          />
        )
      }
    />
  );
}

export function PriorityPicker({
  value,
  onChange,
  ...common
}: CommonProps & { value: number; onChange: (priority: number) => void }) {
  const t = useT();
  const options = usePriorityOptions();
  return (
    <PickerPopover
      label={t('issues.pickers.priority')}
      options={options}
      selected={[String(value)]}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => onChange(Number(v))}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.priority')}
            valueLabel={t(`issues.priorities.${priorityKey(value)}`)}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<PriorityIcon priority={value} />}
          />
        )
      }
    />
  );
}

export function AssigneePicker({
  value,
  onChange,
  ...common
}: CommonProps & {
  value: string | null | undefined;
  onChange: (member: Member | null) => void;
}) {
  const t = useT();
  const { options, byId } = useAssigneeOptions();
  const current = value ? byId.get(value) : undefined;
  return (
    <PickerPopover
      label={t('issues.pickers.assignee')}
      options={options}
      selected={[value ?? NONE]}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => onChange(v === NONE ? null : (byId.get(v) ?? null))}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.assignee')}
            valueLabel={current?.name ?? t('issues.none.assignee')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={
              <AssigneeAvatar
                user={
                  current
                    ? { id: current.userId, name: current.name, avatarUrl: current.avatarUrl }
                    : null
                }
                size={16}
                decorative
              />
            }
          />
        )
      }
    />
  );
}

/** Multi-select labels. `onChange` gets the full new set; `onToggle` the single change. */
export function LabelPicker({
  teamId,
  value,
  onChange,
  onToggle,
  ...common
}: CommonProps & {
  teamId: string;
  value: readonly string[];
  onChange?: (labelIds: string[]) => void;
  onToggle?: (label: labelsContract.Label, added: boolean) => void;
}) {
  const t = useT();
  const { options, byId } = useLabelOptions([teamId]);
  const names = value.map((id) => byId.get(id)?.name).filter(Boolean);
  return (
    <PickerPopover
      label={t('issues.pickers.labels')}
      options={options}
      selected={value}
      multiple
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => {
        const added = !value.includes(v);
        const label = byId.get(v);
        if (label) onToggle?.(label, added);
        onChange?.(added ? [...value, v] : value.filter((x) => x !== v));
      }}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.labels')}
            valueLabel={names.length ? names.join(', ') : t('issues.none.labels')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<Tag className="h-3.5 w-3.5" />}
          />
        )
      }
    />
  );
}

export function ProjectPicker({
  value,
  onChange,
  ...common
}: CommonProps & {
  value: string | null | undefined;
  onChange: (project: projectsContract.Project | null) => void;
}) {
  const t = useT();
  const { options, byId } = useProjectPickerOptions();
  const current = value ? byId.get(value) : undefined;
  return (
    <PickerPopover
      label={t('issues.pickers.project')}
      options={options}
      selected={[value ?? NONE]}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => onChange(v === NONE ? null : (byId.get(v) ?? null))}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.project')}
            valueLabel={current?.name ?? t('issues.none.project')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<FolderKanban className="h-3.5 w-3.5" />}
          />
        )
      }
    />
  );
}

export function MilestonePicker({
  projectId,
  value,
  onChange,
  ...common
}: CommonProps & {
  projectId: string | null | undefined;
  value: string | null | undefined;
  onChange: (milestone: projectsContract.Milestone | null) => void;
}) {
  const t = useT();
  const { options, byId, isLoading } = useMilestoneOptions(projectId);
  const current = value ? byId.get(value) : undefined;
  return (
    <PickerPopover
      label={t('issues.pickers.milestone')}
      options={options}
      loading={isLoading && !!projectId}
      selected={[value ?? NONE]}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => onChange(v === NONE ? null : (byId.get(v) ?? null))}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.milestone')}
            valueLabel={current?.name ?? t('issues.none.milestone')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled || !projectId}
            className={common.className}
            icon={<MilestoneIcon className="h-3.5 w-3.5" />}
          />
        )
      }
    />
  );
}

export function EstimatePicker({
  value,
  onChange,
  ...common
}: CommonProps & {
  value: number | null | undefined;
  onChange: (estimate: number | null) => void;
}) {
  const t = useT();
  const options = useEstimateOptions();
  return (
    <PickerPopover
      label={t('issues.pickers.estimate')}
      options={options}
      extra={(q) => customEstimateOption(q, t)}
      selected={[value === null || value === undefined ? NONE : String(value)]}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => onChange(v === NONE ? null : Number(v))}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.estimate')}
            valueLabel={
              value === null || value === undefined
                ? t('issues.none.estimate')
                : t('issues.estimatePoints', { count: value })
            }
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<Triangle className="h-3.5 w-3.5" />}
          />
        )
      }
    />
  );
}

/** Calendar-date picker (YYYY-MM-DD; never converted through a timezone). */
export function DueDatePicker({
  value,
  onChange,
  label,
  ...common
}: CommonProps & {
  value: string | null | undefined;
  onChange: (date: string | null) => void;
  label?: string;
}) {
  const t = useT();
  const { formatCalendarDate } = useI18n();
  const [localOpen, setLocalOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const open = common.open ?? localOpen;
  const inputId = useId();
  const field = label ?? t('issues.fields.dueDate');
  // Commit on Enter or when the popover closes — not on every keystroke (typing a year
  // passes through valid-looking intermediate dates).
  const commit = () => {
    if (draft !== null && draft !== (value ?? '') && (draft === '' || isValidDateOnly(draft)))
      onChange(draft || null);
    setDraft(null);
  };
  const setOpen = (o: boolean) => {
    if (!o) commit();
    if (common.open === undefined) setLocalOpen(o);
    common.onOpenChange?.(o);
  };
  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild>
        {common.trigger ?? (
          <PickerTrigger
            field={field}
            valueLabel={value ? formatCalendarDate(value) : t('issues.none.dueDate')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<CalendarDays className="h-3.5 w-3.5" />}
          />
        )}
      </P.Trigger>
      <P.Portal>
        <P.Content
          align={common.align ?? 'start'}
          sideOffset={4}
          collisionPadding={8}
          aria-label={field}
          className="z-50 flex w-64 flex-col gap-2 rounded-lg border border-border bg-surface p-3 shadow-card"
        >
          <label htmlFor={inputId} className="text-sm font-medium">
            {field}
          </label>
          <Input
            id={inputId}
            type="date"
            value={draft ?? value ?? ''}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setOpen(false);
              }
            }}
            // Native date inputs report YYYY-MM-DD (or '' while incomplete): no timezone.
            onChange={(e) => setDraft(e.target.value)}
          />
          {value ? (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                setDraft(null);
                onChange(null);
                if (common.open === undefined) setLocalOpen(false);
                common.onOpenChange?.(false);
              }}
            >
              {t('issues.pickers.clearDate')}
            </Button>
          ) : null}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

export function TeamPicker({
  value,
  onChange,
  exclude,
  ...common
}: CommonProps & {
  value: string | null | undefined;
  onChange: (team: teamsContract.Team) => void;
  exclude?: readonly string[];
}) {
  const t = useT();
  const { options, byId } = useTeamPickerOptions();
  const current = value ? byId.get(value) : undefined;
  const visible = useMemo(
    () => (exclude?.length ? options.filter((o) => !exclude.includes(o.value)) : options),
    [options, exclude],
  );
  return (
    <PickerPopover
      label={t('issues.pickers.team')}
      options={visible}
      selected={value ? [value] : []}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => {
        const team = byId.get(v);
        if (team) onChange(team);
      }}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.team')}
            valueLabel={current?.name ?? t('issues.none.team')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<Users className="h-3.5 w-3.5" />}
          />
        )
      }
    />
  );
}

/** Options for an issue search (server-side title/identifier search). */
export function useIssueSearchOptions(query: string, excludeIds: readonly string[] = []) {
  const deferred = useDeferredValue(query);
  const search = useIssueSearch(deferred);
  const issues = useMemo(
    () => (search.data?.issues ?? []).filter((i) => !excludeIds.includes(i.id)),
    [search.data, excludeIds],
  );
  const options: PickerOption[] = useMemo(
    () =>
      issues.map((i) => ({
        value: i.id,
        label: `${i.identifier} ${i.title}`,
        icon: <StatusIcon type={i.state.type} color={i.state.color} decorative />,
      })),
    [issues],
  );
  return { options, issues, isLoading: search.isFetching && !search.data };
}

export function ParentIssuePicker({
  value,
  excludeIds = [],
  onChange,
  ...common
}: CommonProps & {
  value: IssueSummary['parent'] | null | undefined;
  excludeIds?: readonly string[];
  onChange: (issue: IssueSummary | null) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const { options, issues, isLoading } = useIssueSearchOptions(query, excludeIds);
  const withNone = useMemo<PickerOption[]>(
    () =>
      value
        ? [
            {
              value: NONE,
              label: t('issues.actions.removeParent'),
              icon: <X className="h-3.5 w-3.5" />,
            },
            ...options,
          ]
        : options,
    [options, value, t],
  );
  return (
    <PickerPopover
      label={t('issues.pickers.parent')}
      options={withNone}
      filter={false}
      query={query}
      onQueryChange={setQuery}
      loading={isLoading}
      selected={value ? [value.id] : []}
      open={common.open}
      onOpenChange={common.onOpenChange}
      align={common.align}
      onSelect={(v) => onChange(v === NONE ? null : (issues.find((i) => i.id === v) ?? null))}
      trigger={
        common.trigger ?? (
          <PickerTrigger
            field={t('issues.fields.parent')}
            valueLabel={value ? `${value.identifier} ${value.title}` : t('issues.none.parent')}
            compact={common.compact}
            tabIndex={common.triggerTabIndex}
            disabled={common.disabled}
            className={common.className}
            icon={<GitBranch className="h-3.5 w-3.5" />}
          />
        )
      }
    />
  );
}
