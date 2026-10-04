'use client';

import type { LabelDto, WorkflowStateDto } from '@nexus/shared/schemas';
import { Calendar, FolderKanban, Tag, UserRound } from 'lucide-react';
import { forwardRef } from 'react';
import { useLabels, useMembers, useWorkflow } from '@/lib/api/hooks/org';
import { useProjects } from '@/lib/api/hooks/projects';
import { cn } from '@/lib/cn';
import { formatDateOnly } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { Avatar } from '../ui/avatar';
import { Picker, type PickerOption } from '../ui/picker';
import { LabelChip, PRIORITY_KEYS, PriorityIcon, StatusIcon } from './atoms';

/*
 * Issue property pickers. `variant="field"` is the full-width property row used in the
 * issue sidebar and create dialog; `variant="chip"` is the compact inline control used
 * in lists and boards. All are keyboard-operable comboboxes (see ui/picker).
 */

type Variant = 'field' | 'chip';

const TriggerButton = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant: Variant; label: string }
>(function TriggerButton({ variant, label, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 rounded-md text-left text-[13px] text-fg disabled:cursor-default disabled:opacity-70',
        variant === 'field'
          ? 'h-8 w-full px-2 hover:bg-surface-2'
          : 'h-6 px-1.5 hover:bg-surface-2',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});

export function StatePicker({
  teamId,
  value,
  onChange,
  variant = 'field',
  disabled,
  states: providedStates,
}: {
  teamId: string;
  value: WorkflowStateDto | null;
  onChange: (state: WorkflowStateDto) => void;
  variant?: Variant;
  disabled?: boolean;
  states?: WorkflowStateDto[];
}) {
  const { t } = useI18n();
  const workflow = useWorkflow(providedStates ? null : teamId);
  const states = providedStates ?? workflow.data?.states ?? [];
  const options: PickerOption[] = states.map((s) => ({
    value: s.id,
    label: s.name,
    icon: <StatusIcon type={s.type} color={s.color} />,
  }));
  return (
    <Picker
      label={t('issues.status')}
      options={options}
      value={value?.id ?? null}
      onChange={(id) => {
        const s = states.find((x) => x.id === id);
        if (s) onChange(s);
      }}
      disabled={disabled}
      trigger={
        <TriggerButton
          variant={variant}
          label={`${t('issues.status')}: ${value?.name ?? t('common.none')}`}
          disabled={disabled}
        >
          {value ? <StatusIcon type={value.type} color={value.color} /> : null}
          {variant === 'field' ? (
            <span className="truncate">{value?.name ?? t('common.none')}</span>
          ) : null}
        </TriggerButton>
      }
    />
  );
}

export function PriorityPicker({
  value,
  onChange,
  variant = 'field',
  disabled,
}: {
  value: number;
  onChange: (priority: number) => void;
  variant?: Variant;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const options: PickerOption[] = [0, 1, 2, 3, 4].map((p) => ({
    value: String(p),
    label: t(PRIORITY_KEYS[p] ?? 'priority.none'),
    icon: <PriorityIcon priority={p} />,
    hint: String(p),
  }));
  return (
    <Picker
      label={t('issues.priority')}
      options={options}
      value={String(value)}
      onChange={(v) => v !== null && onChange(Number(v))}
      disabled={disabled}
      trigger={
        <TriggerButton
          variant={variant}
          label={`${t('issues.priority')}: ${t(PRIORITY_KEYS[value] ?? 'priority.none')}`}
          disabled={disabled}
        >
          <PriorityIcon priority={value} />
          {variant === 'field' ? (
            <span className="truncate">{t(PRIORITY_KEYS[value] ?? 'priority.none')}</span>
          ) : null}
        </TriggerButton>
      }
    />
  );
}

export function AssigneePicker({
  value,
  onChange,
  variant = 'field',
  disabled,
  teamMemberIds,
}: {
  value: { id: string; name: string; avatarUrl: string | null } | null;
  onChange: (userId: string | null) => void;
  variant?: Variant;
  disabled?: boolean;
  /** Restricts candidates (e.g. to the team's members for private teams). */
  teamMemberIds?: Set<string>;
}) {
  const { t } = useI18n();
  const { me } = useOrgContext();
  const members = useMembers();
  const options: PickerOption[] = [
    {
      value: '__none',
      label: t('issues.unassigned'),
      icon: <UserRound className="h-4 w-4 text-subtle" />,
    },
    ...(members.data ?? [])
      .filter((m) => m.role !== 'VIEWER' && (!teamMemberIds || teamMemberIds.has(m.userId)))
      .sort((a, b) =>
        a.userId === me.id ? -1 : b.userId === me.id ? 1 : a.name.localeCompare(b.name),
      )
      .map((m) => ({
        value: m.userId,
        label: m.name,
        keywords: m.email ? [m.email] : [],
        icon: (
          <Avatar
            user={{ id: m.userId, name: m.name, avatarUrl: m.avatarUrl }}
            size="xs"
            decorative
          />
        ),
      })),
  ];
  return (
    <Picker
      label={t('issues.assignee')}
      options={options}
      value={value?.id ?? '__none'}
      onChange={(v) => onChange(v === '__none' || v === null ? null : v)}
      disabled={disabled}
      trigger={
        <TriggerButton
          variant={variant}
          label={`${t('issues.assignee')}: ${value?.name ?? t('issues.unassigned')}`}
          disabled={disabled}
        >
          {value ? (
            <Avatar user={value} size="xs" decorative />
          ) : (
            <UserRound className="h-4 w-4 text-subtle" aria-hidden="true" />
          )}
          {variant === 'field' ? (
            <span className={cn('truncate', !value && 'text-muted')}>
              {value?.name ?? t('issues.unassigned')}
            </span>
          ) : null}
        </TriggerButton>
      }
    />
  );
}

export function LabelPicker({
  teamId,
  value,
  onChange,
  variant = 'field',
  disabled,
}: {
  teamId: string;
  value: LabelDto[];
  onChange: (labelIds: string[]) => void;
  variant?: Variant;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const labels = useLabels();
  const options: PickerOption[] = (labels.data ?? [])
    .filter((l) => l.teamId === null || l.teamId === teamId)
    .map((l) => ({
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
  return (
    <Picker
      multiple
      label={t('issues.labels')}
      options={options}
      value={value.map((l) => l.id)}
      onChange={onChange}
      disabled={disabled}
      trigger={
        <TriggerButton
          variant={variant}
          label={`${t('issues.labels')}: ${value.map((l) => l.name).join(', ') || t('common.none')}`}
          disabled={disabled}
          className={variant === 'field' ? 'h-auto min-h-8 flex-wrap py-1' : undefined}
        >
          {value.length === 0 ? (
            <>
              <Tag className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
              {variant === 'field' ? <span className="text-muted">{t('common.none')}</span> : null}
            </>
          ) : (
            value.map((l) => <LabelChip key={l.id} name={l.name} color={l.color} />)
          )}
        </TriggerButton>
      }
    />
  );
}

export function ProjectPicker({
  value,
  onChange,
  variant = 'field',
  disabled,
}: {
  value: string | null;
  onChange: (projectId: string | null) => void;
  variant?: Variant;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const projects = useProjects();
  const current = projects.data?.find((p) => p.id === value);
  const options: PickerOption[] = [
    {
      value: '__none',
      label: t('issues.noProject'),
      icon: <FolderKanban className="h-4 w-4 text-subtle" />,
    },
    ...(projects.data ?? [])
      .filter((p) => !p.archivedAt)
      .map((p) => ({
        value: p.id,
        label: p.name,
        icon: (
          <span
            className="h-2.5 w-2.5 rounded-sm"
            style={{ backgroundColor: p.color }}
            aria-hidden="true"
          />
        ),
      })),
  ];
  return (
    <Picker
      label={t('issues.project')}
      options={options}
      value={value ?? '__none'}
      onChange={(v) => onChange(v === '__none' || v === null ? null : v)}
      disabled={disabled}
      trigger={
        <TriggerButton
          variant={variant}
          label={`${t('issues.project')}: ${current?.name ?? t('issues.noProject')}`}
          disabled={disabled}
        >
          {current ? (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: current.color }}
              aria-hidden="true"
            />
          ) : (
            <FolderKanban className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
          )}
          {variant === 'field' ? (
            <span className={cn('truncate', !current && 'text-muted')}>
              {current?.name ?? t('issues.noProject')}
            </span>
          ) : null}
        </TriggerButton>
      }
    />
  );
}

/** Due date: native date input (accessible, localized by the browser). */
export function DueDateField({
  value,
  onChange,
  disabled,
  label,
}: {
  value: string | null;
  onChange: (date: string | null) => void;
  disabled?: boolean;
  label: string;
}) {
  const { locale } = useI18n();
  return (
    <div className="relative flex h-8 items-center gap-1.5 rounded-md px-2 hover:bg-surface-2">
      <Calendar className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
      <span className={cn('pointer-events-none text-[13px]', !value && 'text-muted')}>
        {value ? formatDateOnly(value, locale) : '—'}
      </span>
      <input
        type="date"
        aria-label={label}
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || null)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            /* unsupported: the field still accepts typing */
          }
        }}
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
      />
    </div>
  );
}
