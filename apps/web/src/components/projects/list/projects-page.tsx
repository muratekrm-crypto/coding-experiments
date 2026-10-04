'use client';

import { FolderKanban, GanttChart, List, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PROJECT_STATUSES } from '@nexus/shared';
import { PickerPopover } from '@/components/issues';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useMembers, useTeams } from '@/lib/api/org-data';
import { useProjectListRealtime, useProjects, type ProjectSort } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import {
  activeFilterCount,
  DEFAULT_PROJECTS_STATE,
  matchesProjectFilters,
  toListFilters,
} from '../model/list-state';
import { StatusIconGlyph } from '../project-badges';
import { CreateProjectDialog } from './create-project-dialog';
import { ProjectList } from './project-list';
import { ProjectsTimeline } from './projects-timeline';
import { useProjectsUrlState } from './use-projects-url';

const ANY = '__any__';

/** /projects: filters + sort in the URL, list grouped by status or a timeline of all projects. */
export function ProjectsPage() {
  const t = useT();
  const { org, can } = useOrg();
  const [state, setState] = useProjectsUrlState();
  const [creating, setCreating] = useState(false);
  const filters = useMemo(() => toListFilters(state), [state]);
  const query = useProjects(filters);
  const projects = useMemo(
    () => (query.data?.projects ?? []).filter((p) => matchesProjectFilters(p, state)),
    [query.data, state],
  );
  const canCreate = can('create', { kind: 'projectCollection' });
  const ids = useMemo(() => (query.data?.projects ?? []).map((p) => p.id), [query.data]);
  useProjectListRealtime(ids);

  useEffect(() => {
    document.title = `${t('projects.title')} · ${org.name}`;
  }, [t, org.name]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={t('projects.title')}
        icon={<FolderKanban className="h-4 w-4" />}
        actions={
          canCreate ? (
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setCreating(true)}
            >
              {t('projects.newProject')}
            </Button>
          ) : null
        }
      />
      <ProjectsToolbar state={state} setState={setState} />
      {query.data?.truncated ? (
        <p
          role="status"
          className="border-b border-border bg-warning-soft px-4 py-1.5 text-xs text-warning sm:px-6"
        >
          {t('projects.truncated', { count: query.data.projects.length })}
        </p>
      ) : null}
      {state.layout === 'timeline' ? (
        <ProjectsTimeline
          from={state.from}
          onFrom={(from) => setState({ from })}
          filtered={activeFilterCount(state) > 0 ? projects : null}
        />
      ) : (
        <ProjectList
          projects={projects}
          isLoading={query.isLoading}
          error={query.error}
          onRetry={() => void query.refetch()}
          filtered={activeFilterCount(state) > 0}
          onClearFilters={() =>
            setState({ ...DEFAULT_PROJECTS_STATE, layout: state.layout, sort: state.sort })
          }
          onCreate={canCreate ? () => setCreating(true) : undefined}
        />
      )}
      <CreateProjectDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}

function ProjectsToolbar({
  state,
  setState,
}: {
  state: ReturnType<typeof useProjectsUrlState>[0];
  setState: ReturnType<typeof useProjectsUrlState>[1];
}) {
  const t = useT();
  const teams = useTeams();
  const members = useMembers();
  const [q, setQ] = useState(state.q);
  const [lastQ, setLastQ] = useState(state.q);
  if (state.q !== lastQ) {
    // Back/forward or "clear filters" changed the URL: follow it.
    setLastQ(state.q);
    setQ(state.q);
  }
  useEffect(() => {
    if (q === state.q) return;
    const timer = setTimeout(() => setState({ q }, { replace: true }), 250);
    return () => clearTimeout(timer);
  }, [q, state.q, setState]);

  const statusOptions = useMemo(
    () =>
      PROJECT_STATUSES.map((s) => ({
        value: s,
        label: t(`projects.status.${s}`),
        icon: <StatusIconGlyph status={s} />,
      })),
    [t],
  );
  const statusLabel =
    state.status.length === 0
      ? t('projects.list.anyStatus')
      : state.status.length === 1
        ? t(`projects.status.${state.status[0]!}`)
        : t('projects.list.statusCount', { count: state.status.length });

  return (
    <div
      role="search"
      aria-label={t('projects.list.filtersLabel')}
      className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 sm:px-6"
    >
      <div className="relative w-full sm:w-56">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('projects.list.searchPlaceholder')}
          aria-label={t('projects.list.searchLabel')}
          className="h-8 pl-8"
        />
      </div>
      <PickerPopover
        label={t('projects.list.statusFilter')}
        options={statusOptions}
        selected={state.status}
        multiple
        onSelect={(v) => {
          const s = v as (typeof PROJECT_STATUSES)[number];
          setState({
            status: state.status.includes(s)
              ? state.status.filter((x) => x !== s)
              : [...state.status, s],
          });
        }}
        trigger={
          <Button
            size="sm"
            variant="outline"
            aria-label={`${t('projects.list.statusFilter')}: ${statusLabel}`}
          >
            {statusLabel}
          </Button>
        }
      />
      <div className="w-36">
        <Select
          aria-label={t('projects.list.teamFilter')}
          value={state.teamId ?? ANY}
          onValueChange={(v) => setState({ teamId: v === ANY ? null : v })}
          className="h-8"
          options={[
            { value: ANY, label: t('projects.list.anyTeam') },
            ...(teams.data ?? [])
              .filter((x) => !x.archivedAt)
              .map((x) => ({ value: x.id, label: x.name })),
          ]}
        />
      </div>
      <div className="w-36">
        <Select
          aria-label={t('projects.list.leadFilter')}
          value={state.leadId ?? ANY}
          onValueChange={(v) => setState({ leadId: v === ANY ? null : v })}
          className="h-8"
          options={[
            { value: ANY, label: t('projects.list.anyLead') },
            ...(members.data ?? []).map((m) => ({ value: m.userId, label: m.name })),
          ]}
        />
      </div>
      <div className="w-36">
        <Select<ProjectSort>
          aria-label={t('projects.list.sort')}
          value={state.sort}
          onValueChange={(v) => setState({ sort: v })}
          className="h-8"
          options={[
            { value: 'updated', label: t('projects.list.sortUpdated') },
            { value: 'created', label: t('projects.list.sortCreated') },
            { value: 'name', label: t('projects.list.sortName') },
          ]}
        />
      </div>
      <label className="flex items-center gap-2 text-xs text-fg-muted">
        <Switch
          checked={state.archived}
          onCheckedChange={(v) => setState({ archived: v })}
          label={t('projects.list.showArchived')}
        />
        <span aria-hidden="true">{t('projects.list.showArchived')}</span>
      </label>
      <div
        role="radiogroup"
        aria-label={t('projects.list.layout')}
        className="ml-auto inline-flex items-center gap-0.5 rounded-md border border-border bg-surface-2 p-0.5"
      >
        {(['list', 'timeline'] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={state.layout === l}
            onClick={() => setState({ layout: l })}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded px-2 text-xs font-medium',
              state.layout === l ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
            )}
          >
            {l === 'list' ? (
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <GanttChart className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {l === 'list' ? t('projects.list.layoutList') : t('projects.list.layoutTimeline')}
          </button>
        ))}
      </div>
    </div>
  );
}
