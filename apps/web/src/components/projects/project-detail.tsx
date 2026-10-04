'use client';

import type { ProjectDto } from '@nexus/shared/schemas';
import type { RichTextDoc } from '@nexus/shared/rich-text';
import { useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Plus, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { useMemberMap, useMembers, useTeams } from '@/lib/api/hooks/org';
import {
  useMilestones,
  useProject,
  useProjectAnalytics,
  useProjectDependencies,
  useProjectDetailActions,
  useProjects,
  useProjectUpdates,
} from '@/lib/api/hooks/projects';
import { qk } from '@/lib/api/keys';
import { cn } from '@/lib/cn';
import { errorMessage, toastError } from '@/lib/errors';
import { formatDateOnly, formatRelative } from '@/lib/format';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useOrgContext, useOrgPath, useOrgSlug } from '@/lib/org-context';
import { useTopic } from '@/lib/realtime/react';
import { BarList, LineChart, StatTile } from '../charts/charts';
import { isEmptyDoc, RichTextView } from '../editor/rich-text-view';
import { RichTextEditor } from '../editor/rich-text-editor';
import { IssuesView } from '../issues/issues-view';
import { PageHeader } from '../shell/page-header';
import { Avatar } from '../ui/avatar';
import { Button, IconButton } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { EmptyState, Skeleton } from '../ui/misc';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../ui/menu';
import { Picker } from '../ui/picker';
import { HealthBadge, PROJECT_STATUSES, ProgressMeter } from './project-list';

type Tab = 'overview' | 'issues' | 'updates' | 'analytics';
const HEALTH = ['ON_TRACK', 'AT_RISK', 'OFF_TRACK'] as const;

function Properties({ project }: { project: ProjectDto }) {
  const { t, locale } = useI18n();
  const teams = useTeams();
  const members = useMembers();
  const memberMap = useMemberMap();
  const actions = useProjectDetailActions(project.id);
  const save = (body: Record<string, unknown>) =>
    actions.update.mutate(body, { onError: (e) => toastError(e, t) });
  const row = (label: string, control: React.ReactNode) => (
    <div className="grid grid-cols-[96px_1fr] items-center gap-2 text-[13px]">
      <span className="text-xs text-subtle">{label}</span>
      <div className="min-w-0">{control}</div>
    </div>
  );
  const fieldButton = (content: React.ReactNode) => (
    <Button variant="ghost" size="sm" className="w-full justify-start">
      {content}
    </Button>
  );
  return (
    <aside aria-label={t('issues.properties')} className="flex flex-col gap-1.5">
      {row(
        t('projects.statusLabel'),
        <Picker
          label={t('projects.statusLabel')}
          options={PROJECT_STATUSES.map((s) => ({
            value: s,
            label: t(`projects.status.${s}` as MessageKey),
          }))}
          value={project.status}
          onChange={(v) => v && save({ status: v })}
          trigger={fieldButton(t(`projects.status.${project.status}` as MessageKey))}
        />,
      )}
      {row(
        t('projects.health'),
        <Picker
          label={t('projects.health')}
          options={HEALTH.map((h) => ({
            value: h,
            label: t(`projects.healthValues.${h}` as MessageKey),
          }))}
          value={project.health}
          onChange={(v) => save({ health: v })}
          trigger={fieldButton(project.health ? <HealthBadge health={project.health} /> : '—')}
        />,
      )}
      {row(
        t('projects.lead'),
        <Picker
          label={t('projects.lead')}
          options={(members.data ?? []).map((m) => ({ value: m.userId, label: m.name }))}
          value={project.lead?.id ?? null}
          onChange={(v) => save({ leadId: v })}
          trigger={fieldButton(
            project.lead ? (
              <span className="flex items-center gap-1.5">
                <Avatar user={project.lead} size="xs" decorative />
                {project.lead.name}
              </span>
            ) : (
              '—'
            ),
          )}
        />,
      )}
      {row(
        t('projects.members'),
        <Picker
          multiple
          label={t('projects.members')}
          options={(members.data ?? []).map((m) => ({ value: m.userId, label: m.name }))}
          value={project.memberIds}
          onChange={(ids) => actions.setMembers.mutate(ids, { onError: (e) => toastError(e, t) })}
          trigger={fieldButton(
            project.memberIds.length ? (
              <span className="flex -space-x-1">
                {project.memberIds.slice(0, 6).map((id) => {
                  const m = memberMap.get(id);
                  return (
                    <Avatar
                      key={id}
                      user={m ? { id, name: m.name, avatarUrl: m.avatarUrl } : null}
                      size="xs"
                    />
                  );
                })}
              </span>
            ) : (
              '—'
            ),
          )}
        />,
      )}
      {row(
        t('nav.teams'),
        <Picker
          multiple
          label={t('nav.teams')}
          options={(teams.data ?? []).map((x) => ({ value: x.id, label: x.name, hint: x.key }))}
          value={project.teamIds}
          onChange={(ids) => save({ teamIds: ids })}
          trigger={fieldButton(
            project.teamIds
              .map((id) => teams.data?.find((x) => x.id === id)?.key)
              .filter(Boolean)
              .join(', ') || '—',
          )}
        />,
      )}
      {row(
        t('projects.startDate'),
        <input
          type="date"
          aria-label={t('projects.startDate')}
          value={project.startDate ?? ''}
          onChange={(e) => save({ startDate: e.target.value || null })}
          className="h-8 w-full rounded-md bg-transparent px-2 hover:bg-surface-2"
        />,
      )}
      {row(
        t('projects.targetDate'),
        <input
          type="date"
          aria-label={t('projects.targetDate')}
          value={project.targetDate ?? ''}
          onChange={(e) => save({ targetDate: e.target.value || null })}
          className="h-8 w-full rounded-md bg-transparent px-2 hover:bg-surface-2"
        />,
      )}
      <div className="mt-3 border-t border-border pt-3">
        <ProgressMeter progress={project.progress} />
        <p className="mt-1 text-xs text-subtle">
          {t('projects.progressSummary', {
            completed: project.progress.completed,
            total: project.progress.total - project.progress.canceled,
          })}
          {project.progress.canceled
            ? ` · ${t('projects.canceledExcluded', { count: project.progress.canceled })}`
            : ''}
        </p>
        {project.targetDate ? (
          <p className="text-xs text-subtle">{formatDateOnly(project.targetDate, locale)}</p>
        ) : null}
      </div>
    </aside>
  );
}

function Milestones({ project }: { project: ProjectDto }) {
  const { t, locale } = useI18n();
  const milestones = useMilestones(project.id);
  const actions = useProjectDetailActions(project.id);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  return (
    <section aria-labelledby="milestones" className="mt-8">
      <h2 id="milestones" className="mb-2 text-[13px] font-semibold">
        {t('projects.milestones')}
      </h2>
      <ul className="flex flex-col gap-1">
        {(milestones.data ?? []).map((m) => {
          const pct = m.progress.total
            ? Math.round((m.progress.completed / m.progress.total) * 100)
            : 0;
          return (
            <li
              key={m.id}
              className="flex items-center gap-3 rounded-md px-2 py-1.5 text-[13px] hover:bg-surface"
            >
              <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
              <span className="text-xs text-subtle">
                {m.targetDate ? formatDateOnly(m.targetDate, locale) : ''}
              </span>
              <span className="w-24 text-right text-xs tabular-nums text-muted">
                {t('projects.milestoneProgress', {
                  completed: m.progress.completed,
                  total: m.progress.total,
                  pct,
                })}
              </span>
              <IconButton
                label={t('projects.removeMilestone', { name: m.name })}
                size="icon-sm"
                onClick={() =>
                  actions.removeMilestone.mutate(m.id, { onError: (e) => toastError(e, t) })
                }
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          actions.addMilestone.mutate(
            { name: name.trim(), targetDate: date || null },
            {
              onSuccess: () => {
                setName('');
                setDate('');
              },
              onError: (err) => toastError(err, t),
            },
          );
        }}
      >
        <input
          aria-label={t('projects.milestoneName')}
          placeholder={t('projects.milestoneName')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-8 min-w-48 flex-1 rounded-md border border-border bg-canvas px-2 text-[13px] outline-none focus:border-accent"
        />
        <input
          type="date"
          aria-label={t('projects.targetDate')}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-8 rounded-md border border-border bg-canvas px-2 text-[13px]"
        />
        <Button
          type="submit"
          size="sm"
          loading={actions.addMilestone.isPending}
          disabled={!name.trim()}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {t('projects.addMilestone')}
        </Button>
      </form>
    </section>
  );
}

function Dependencies({ project }: { project: ProjectDto }) {
  const { t } = useI18n();
  const orgPath = useOrgPath();
  const deps = useProjectDependencies(project.id);
  const projects = useProjects();
  const actions = useProjectDetailActions(project.id);
  const taken = new Set([project.id, ...(deps.data ?? []).map((d) => d.dependsOnProjectId)]);
  return (
    <section aria-labelledby="dependencies" className="mt-8">
      <h2 id="dependencies" className="mb-2 text-[13px] font-semibold">
        {t('projects.dependencies')}
      </h2>
      <ul className="flex flex-col gap-1">
        {(deps.data ?? []).map((d) => (
          <li key={d.id} className="flex items-center gap-2 text-[13px]">
            <span className="text-xs text-subtle">{t('projects.dependsOn')}</span>
            <Link
              href={orgPath(`/project/${d.dependsOnProjectId}`)}
              className="font-medium hover:underline"
            >
              {d.dependsOnProjectName}
            </Link>
            <IconButton
              label={t('projects.removeDependency')}
              size="icon-sm"
              onClick={() =>
                actions.removeDependency.mutate(d.id, { onError: (e) => toastError(e, t) })
              }
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </IconButton>
          </li>
        ))}
      </ul>
      <Picker
        label={t('projects.addDependency')}
        options={(projects.data ?? [])
          .filter((p) => !taken.has(p.id))
          .map((p) => ({ value: p.id, label: p.name }))}
        value={null}
        onChange={(id) =>
          id && actions.addDependency.mutate(id, { onError: (e) => toastError(e, t) })
        }
        trigger={
          <Button size="sm" variant="ghost" className="mt-1">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('projects.addDependency')}
          </Button>
        }
      />
    </section>
  );
}

function Overview({ project }: { project: ProjectDto }) {
  const { t } = useI18n();
  const members = useMembers();
  const actions = useProjectDetailActions(project.id);
  const [saving, setSaving] = useState(false);
  const mentions = (members.data ?? []).map((m) => ({
    id: m.userId,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));
  const [draft, setDraft] = useState<RichTextDoc | null>(null);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0">
        <RichTextEditor
          label={t('issues.description')}
          value={project.description as RichTextDoc | null}
          onChange={setDraft}
          placeholder={t('projects.descriptionPlaceholder')}
          mentions={mentions}
          contentClassName="min-h-24 text-[15px]"
        />
        {draft ? (
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              variant="primary"
              loading={saving}
              onClick={() => {
                setSaving(true);
                actions.update.mutate(
                  { description: draft, expectedVersion: project.version },
                  {
                    onSuccess: () => setDraft(null),
                    onError: (e) => toastError(e, t),
                    onSettled: () => setSaving(false),
                  },
                );
              }}
            >
              {t('common.save')}
            </Button>
          </div>
        ) : null}
        <Milestones project={project} />
        <Dependencies project={project} />
      </div>
      <Properties project={project} />
    </div>
  );
}

function Updates({ project }: { project: ProjectDto }) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const members = useMembers();
  const updates = useProjectUpdates(project.id);
  const actions = useProjectDetailActions(project.id);
  const confirm = useConfirm();
  const [body, setBody] = useState<RichTextDoc | null>(null);
  const [health, setHealth] = useState<(typeof HEALTH)[number]>(project.health ?? 'ON_TRACK');
  const [key, setKey] = useState(0);
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]));
  const mentions = (members.data ?? []).map((m) => ({
    id: m.userId,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="rounded-xl border border-border p-3">
        <RichTextEditor
          key={key}
          label={t('projects.postUpdate')}
          value={null}
          onChange={setBody}
          placeholder={t('projects.updatePlaceholder')}
          mentions={mentions}
          contentClassName="min-h-16 text-sm"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <fieldset className="flex gap-1">
            <legend className="sr-only">{t('projects.health')}</legend>
            {HEALTH.map((h) => (
              <label
                key={h}
                className={cn(
                  'cursor-pointer rounded-md border px-2 py-1 text-xs',
                  health === h ? 'border-accent bg-accent-soft' : 'border-border',
                )}
              >
                <input
                  type="radio"
                  name="health"
                  value={h}
                  checked={health === h}
                  onChange={() => setHealth(h)}
                  className="sr-only"
                />
                {t(`projects.healthValues.${h}` as MessageKey)}
              </label>
            ))}
          </fieldset>
          <Button
            size="sm"
            variant="primary"
            disabled={!body || isEmptyDoc(body)}
            loading={actions.postUpdate.isPending}
            onClick={() =>
              body &&
              actions.postUpdate.mutate(
                { body, health },
                {
                  onSuccess: () => {
                    setBody(null);
                    setKey((k) => k + 1);
                  },
                  onError: (e) => toastError(e, t),
                },
              )
            }
          >
            {t('projects.postUpdate')}
          </Button>
        </div>
      </div>
      {(updates.data ?? []).map((u) => (
        <article key={u.id} className="rounded-xl border border-border p-4">
          <header className="mb-2 flex items-center gap-2 text-[13px]">
            <Avatar user={u.author} size="sm" decorative />
            <span className="font-medium">{u.author?.name ?? '—'}</span>
            <HealthBadge health={u.health} />
            <time dateTime={u.createdAt} className="text-xs text-subtle">
              {formatRelative(u.createdAt, locale)}
            </time>
            {u.author?.id === me.id ? (
              <IconButton
                className="ml-auto"
                label={t('common.delete')}
                size="icon-sm"
                onClick={async () => {
                  if (
                    await confirm({
                      title: t('projects.deleteUpdateTitle'),
                      danger: true,
                      confirmLabel: t('common.delete'),
                    })
                  )
                    actions.removeUpdate.mutate(u.id, { onError: (e) => toastError(e, t) });
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            ) : null}
          </header>
          <RichTextView doc={u.body} className="text-sm" mentionName={(id) => names.get(id)} />
        </article>
      ))}
      {updates.data && updates.data.length === 0 ? (
        <EmptyState title={t('projects.noUpdates')} />
      ) : null}
    </div>
  );
}

function Analytics({ project }: { project: ProjectDto }) {
  const { t, locale } = useI18n();
  const [days, setDays] = useState(30);
  const analytics = useProjectAnalytics(project.id, days);
  const data = analytics.data;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex items-center gap-1" role="group" aria-label={t('charts.range')}>
        {[14, 30, 90].map((d) => (
          <Button
            key={d}
            size="sm"
            variant={days === d ? 'secondary' : 'ghost'}
            aria-pressed={days === d}
            onClick={() => setDays(d)}
          >
            {t('charts.lastDays', { count: d })}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          label={t('projects.scope')}
          value={String(project.progress.total - project.progress.canceled)}
          {...(project.progress.canceled
            ? { hint: t('projects.canceledExcluded', { count: project.progress.canceled }) }
            : {})}
        />
        <StatTile
          label={t('projects.completedIssues')}
          value={String(project.progress.completed)}
        />
        <StatTile
          label={t('projects.progress')}
          value={`${Math.round(project.progress.percent)}%`}
        />
      </div>
      <div
        className={cn('rounded-xl border border-border p-4', analytics.isFetching && 'opacity-60')}
      >
        {data ? (
          <LineChart
            title={t('projects.burnup')}
            xLabels={data.burnup.map((p) => p.date)}
            formatX={(d) => formatDateOnly(d, locale, 'short')}
            series={[
              {
                id: 'scope',
                label: t('projects.scope'),
                values: data.burnup.map((p) => p.scope),
                color: 'muted',
              },
              {
                id: 'completed',
                label: t('projects.completedIssues'),
                values: data.burnup.map((p) => p.completed),
                color: 1,
                area: true,
              },
            ]}
          />
        ) : (
          <Skeleton className="h-56" />
        )}
      </div>
      {data && data.byAssignee.length ? (
        <div className="rounded-xl border border-border p-4">
          <BarList
            title={t('projects.byAssignee')}
            items={data.byAssignee.map((a) => ({
              label: a.userId ? a.name : t('issues.unassigned'),
              value: a.completed,
              total: a.total,
            }))}
            unitLabel={t('projects.completedIssues')}
          />
        </div>
      ) : null}
    </div>
  );
}

export function ProjectDetailPage({
  projectId,
  initialTab,
}: {
  projectId: string;
  initialTab?: Tab;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const orgPath = useOrgPath();
  const org = useOrgSlug();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const project = useProject(projectId);
  const actions = useProjectDetailActions(projectId);
  const tab = ((params.get('tab') as Tab | null) ?? initialTab ?? 'overview') as Tab;
  useTopic(
    `project:${projectId}`,
    () => void qc.invalidateQueries({ queryKey: qk.project(org, projectId) }),
  );

  if (project.isPending) return <Skeleton className="m-6 h-40" />;
  if (project.isError || !project.data) {
    const notFound = project.error instanceof ApiError && project.error.status === 404;
    return (
      <EmptyState
        title={notFound ? t('common.notFound') : t('common.unknownError')}
        description={notFound ? t('common.notFoundDescription') : errorMessage(project.error, t)}
      />
    );
  }
  const p = project.data;
  const tabs: [Tab, string][] = [
    ['overview', t('projects.overview')],
    ['issues', t('nav.issues')],
    ['updates', t('projects.updates')],
    ['analytics', t('projects.analytics')],
  ];
  return (
    <>
      <PageHeader
        title={p.name}
        crumbs={[{ label: t('nav.projects'), href: orgPath('/projects') }]}
        actions={
          <Menu>
            <MenuTrigger asChild>
              <IconButton label={t('common.more')}>
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                onSelect={() =>
                  actions.archive.mutate(!p.archivedAt, { onError: (e) => toastError(e, t) })
                }
              >
                {p.archivedAt ? t('common.restore') : t('common.archive')}
              </MenuItem>
              <MenuItem
                danger
                onSelect={async () => {
                  if (
                    !(await confirm({
                      title: t('projects.deleteTitle', { name: p.name }),
                      description: t('projects.deleteDescription'),
                      danger: true,
                      confirmLabel: t('common.delete'),
                    }))
                  )
                    return;
                  actions.remove.mutate(undefined, {
                    onSuccess: () => router.push(orgPath('/projects')),
                    onError: (e) => toastError(e, t),
                  });
                }}
              >
                {t('common.delete')}
              </MenuItem>
            </MenuContent>
          </Menu>
        }
      >
        <nav aria-label={t('projects.sections')} className="flex gap-1 px-4">
          {tabs.map(([value, label]) => (
            <Link
              key={value}
              href={value === 'overview' ? pathname : `${pathname}?tab=${value}`}
              aria-current={tab === value ? 'page' : undefined}
              className={cn(
                '-mb-px border-b-2 px-3 py-2 text-[13px] font-medium',
                tab === value
                  ? 'border-accent text-fg'
                  : 'border-transparent text-muted hover:text-fg',
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      </PageHeader>
      {tab === 'issues' ? (
        <IssuesView
          key={p.id}
          fixed={{ project: p.id }}
          teamIds={p.teamIds}
          hideFilters={['project']}
        />
      ) : (
        <div className="px-4 py-6 lg:px-8">
          {tab === 'overview' ? <Overview key={p.id} project={p} /> : null}
          {tab === 'updates' ? <Updates key={p.id} project={p} /> : null}
          {tab === 'analytics' ? <Analytics key={p.id} project={p} /> : null}
        </div>
      )}
    </>
  );
}
