'use client';

import { dashboardsContract } from '@nexus/shared/contracts';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { GroupBy, Widget, WidgetType } from '@/lib/api/dashboards';
import { useProjectOptions, useTeams } from '@/lib/api/org-data';
import { useI18n } from '@/lib/i18n/provider';

const ANY = '__any';
const WEEK_OPTIONS = [4, 8, 12, 26, 52] as const;
const LIMIT_OPTIONS = [5, 10, 20] as const;
const DISPLAYS = ['number', 'bar', 'pie'] as const;
type Display = (typeof DISPLAYS)[number];

/** Form state for every widget type (only the fields of the chosen type are used). */
export interface WidgetDraft {
  type: WidgetType;
  title: string;
  teamId: string;
  projectId: string;
  groupBy: GroupBy | 'none';
  display: Display;
  assignee: typeof ANY | 'me' | 'none';
  weeks: number;
  projectIds: string[];
  limit: number;
}

export function draftFromWidget(w?: Widget): WidgetDraft {
  const draft: WidgetDraft = {
    type: w?.type ?? 'issue_count',
    title: w?.title ?? '',
    teamId: ANY,
    projectId: ANY,
    groupBy: 'stateType',
    display: 'number',
    assignee: ANY,
    weeks: 12,
    projectIds: [],
    limit: 10,
  };
  if (!w) return draft;
  switch (w.type) {
    case 'issue_count': {
      const f = w.config.filters;
      draft.teamId = f.teamId ?? ANY;
      draft.projectId = f.projectId ?? ANY;
      draft.assignee = f.assigneeId === 'me' || f.assigneeId === 'none' ? f.assigneeId : ANY;
      draft.groupBy = w.config.groupBy ?? 'none';
      draft.display = w.config.display;
      break;
    }
    case 'throughput':
      draft.weeks = w.config.weeks;
      draft.teamId = w.config.teamId ?? ANY;
      break;
    case 'project_progress':
      draft.projectIds = [...w.config.projectIds];
      break;
    case 'my_issues':
      draft.limit = w.config.limit;
      break;
    case 'recent_activity':
      draft.limit = w.config.limit;
      draft.teamId = w.config.teamId ?? ANY;
      draft.projectId = w.config.projectId ?? ANY;
      break;
  }
  return draft;
}

const opt = (v: string) => (v === ANY ? undefined : v);

/** Widget type + config from the form (keeps filters the form does not edit). */
export function widgetFromDraft(
  d: WidgetDraft,
  previous?: Widget,
): Pick<Widget, 'type' | 'config'> & { title?: string } {
  const title = d.title.trim() ? { title: d.title.trim() } : {};
  switch (d.type) {
    case 'issue_count': {
      const prev = previous?.type === 'issue_count' ? previous.config.filters : {};
      const filters = { ...prev };
      delete filters.teamId;
      delete filters.projectId;
      delete filters.assigneeId;
      const teamId = opt(d.teamId);
      const projectId = opt(d.projectId);
      const assigneeId = d.assignee === ANY ? undefined : d.assignee;
      return {
        type: 'issue_count',
        ...title,
        config: {
          filters: {
            ...filters,
            ...(teamId ? { teamId } : {}),
            ...(projectId ? { projectId } : {}),
            ...(assigneeId ? { assigneeId } : {}),
          },
          groupBy: d.groupBy === 'none' ? null : d.groupBy,
          display: d.display,
        },
      };
    }
    case 'throughput': {
      const teamId = opt(d.teamId);
      return {
        type: 'throughput',
        ...title,
        config: { weeks: d.weeks, ...(teamId ? { teamId } : {}) },
      };
    }
    case 'project_progress':
      return {
        type: 'project_progress',
        ...title,
        config: { projectIds: d.projectIds.slice(0, 20) },
      };
    case 'my_issues':
      return {
        type: 'my_issues',
        ...title,
        config: {
          stateTypes:
            previous?.type === 'my_issues'
              ? previous.config.stateTypes
              : ['backlog', 'unstarted', 'started'],
          limit: d.limit,
        },
      };
    case 'recent_activity': {
      const teamId = opt(d.teamId);
      const projectId = opt(d.projectId);
      return {
        type: 'recent_activity',
        ...title,
        config: {
          limit: d.limit,
          ...(teamId ? { teamId } : {}),
          ...(projectId ? { projectId } : {}),
        },
      };
    }
  }
}

/** Add a widget (type + configuration) or configure an existing one. */
export function WidgetDialog({
  open,
  onOpenChange,
  widget,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when configuring an existing widget. */
  widget?: Widget;
  onSubmit: (value: ReturnType<typeof widgetFromDraft>) => void;
}) {
  const { t } = useI18n();
  const formId = useId();
  const [draft, setDraft] = useState<WidgetDraft>(() => draftFromWidget(widget));
  const [error, setError] = useState<string | null>(null);
  const teams = useTeams();
  const projects = useProjectOptions();
  const set = <K extends keyof WidgetDraft>(key: K, value: WidgetDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft.type === 'project_progress' && draft.projectIds.length === 0) {
      setError(t('dashboards.widgetForm.projectsRequired'));
      return;
    }
    onSubmit(widgetFromDraft(draft, widget));
  };

  const teamOptions = [
    { value: ANY, label: t('dashboards.widgetForm.anyTeam') },
    ...(teams.data ?? []).map((team) => ({ value: team.id, label: team.name })),
  ];
  const projectOptions = [
    { value: ANY, label: t('dashboards.widgetForm.anyProject') },
    ...(projects.data ?? []).map((p) => ({ value: p.id, label: p.name })),
  ];
  const teamField = (
    <Field label={t('dashboards.widgetForm.team')}>
      <Select value={draft.teamId} onValueChange={(v) => set('teamId', v)} options={teamOptions} />
    </Field>
  );
  const projectField = (
    <Field label={t('dashboards.widgetForm.project')}>
      <Select
        value={draft.projectId}
        onValueChange={(v) => set('projectId', v)}
        options={projectOptions}
      />
    </Field>
  );
  const limitField = (
    <Field label={t('dashboards.widgetForm.limit')}>
      <Select
        value={String(draft.limit)}
        onValueChange={(v) => set('limit', Number(v))}
        options={LIMIT_OPTIONS.map((n) => ({ value: String(n), label: String(n) }))}
      />
    </Field>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={widget ? t('dashboards.widgetForm.editTitle') : t('dashboards.widgetForm.addTitle')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary">
            {widget ? t('dashboards.widgetForm.submitEdit') : t('dashboards.widgetForm.submitAdd')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t('dashboards.widgetForm.type')}>
          <Select<WidgetType>
            value={draft.type}
            disabled={!!widget}
            onValueChange={(v) => set('type', v)}
            options={dashboardsContract.DASHBOARD_WIDGET_TYPES.map((type) => ({
              value: type,
              label: t(`dashboards.types.${type}`),
            }))}
          />
        </Field>
        <Field
          label={t('dashboards.widgetForm.title')}
          description={t('dashboards.widgetForm.titleHint')}
        >
          <Input
            value={draft.title}
            maxLength={120}
            onChange={(e) => set('title', e.target.value)}
          />
        </Field>

        {draft.type === 'issue_count' ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('dashboards.widgetForm.groupBy')}>
                <Select<GroupBy | 'none'>
                  value={draft.groupBy}
                  onValueChange={(v) => set('groupBy', v)}
                  options={[
                    { value: 'none', label: t('dashboards.widgetForm.noGroup') },
                    ...dashboardsContract.ISSUE_ANALYTICS_GROUP_BY.map((g) => ({
                      value: g,
                      label: t(`dashboards.groupBy.${g}`),
                    })),
                  ]}
                />
              </Field>
              <Field label={t('dashboards.widgetForm.display')}>
                <Select<Display>
                  value={draft.display}
                  disabled={draft.groupBy === 'none'}
                  onValueChange={(v) => set('display', v)}
                  options={DISPLAYS.map((d) => ({ value: d, label: t(`dashboards.display.${d}`) }))}
                />
              </Field>
              {teamField}
              {projectField}
              <Field label={t('dashboards.widgetForm.assignee')}>
                <Select<WidgetDraft['assignee']>
                  value={draft.assignee}
                  onValueChange={(v) => set('assignee', v)}
                  options={[
                    { value: ANY, label: t('dashboards.widgetForm.anyone') },
                    { value: 'me', label: t('dashboards.widgetForm.me') },
                    { value: 'none', label: t('dashboards.widgetForm.unassigned') },
                  ]}
                />
              </Field>
            </div>
          </>
        ) : null}

        {draft.type === 'throughput' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('dashboards.widgetForm.weeks')}>
              <Select
                value={String(draft.weeks)}
                onValueChange={(v) => set('weeks', Number(v))}
                options={WEEK_OPTIONS.map((n) => ({
                  value: String(n),
                  label: t('dashboards.widgetForm.weeksOption', { count: n }),
                }))}
              />
            </Field>
            {teamField}
          </div>
        ) : null}

        {draft.type === 'project_progress' ? (
          <fieldset className="flex flex-col gap-2" aria-describedby={`${formId}-projects-hint`}>
            <legend className="text-sm font-medium">{t('dashboards.widgetForm.projects')}</legend>
            <p id={`${formId}-projects-hint`} className="text-xs text-fg-muted">
              {t('dashboards.widgetForm.projectsHint')}
            </p>
            {(projects.data ?? []).length === 0 ? (
              <p className="text-sm text-fg-muted">{t('dashboards.widgetForm.noProjects')}</p>
            ) : (
              <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-md border border-border p-2">
                {(projects.data ?? []).map((p) => {
                  const checked = draft.projectIds.includes(p.id);
                  return (
                    <li key={p.id}>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!checked && draft.projectIds.length >= 20}
                          onChange={() => {
                            setError(null);
                            set(
                              'projectIds',
                              checked
                                ? draft.projectIds.filter((id) => id !== p.id)
                                : [...draft.projectIds, p.id],
                            );
                          }}
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {error ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            ) : null}
          </fieldset>
        ) : null}

        {draft.type === 'my_issues' ? limitField : null}

        {draft.type === 'recent_activity' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {teamField}
            {projectField}
            {limitField}
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}
