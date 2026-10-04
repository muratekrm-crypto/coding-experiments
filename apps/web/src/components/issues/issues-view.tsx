'use client';

import type { IssueSummary, TeamDto } from '@nexus/shared/schemas';
import { todayInTimeZone, type DateOnly } from '@nexus/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, CircleDot, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useMemberMap, useWorkflow } from '@/lib/api/hooks/org';
import {
  patchIssueCaches,
  useIssueActions,
  useIssueList,
  type IssueListParams,
} from '@/lib/api/hooks/issues';
import { qk } from '@/lib/api/keys';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgSlug } from '@/lib/org-context';
import { useTopic } from '@/lib/realtime/react';
import { setUi } from '@/lib/ui-store';
import { Button } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { EmptyState, Skeleton } from '../ui/misc';
import { Picker } from '../ui/picker';
import { PRIORITY_KEYS, PriorityIcon, StatusIcon } from './atoms';
import { SaveViewButton } from '../views/save-view-dialog';
import { FilterBar } from './filter-bar';
import { IssueBoard } from './issue-board';
import { calendarRange, IssueCalendar } from './issue-calendar';
import { IssueList } from './issue-list';
import { listParams, useIssueViewState, type Layout } from './use-issue-filters';

/** Live updates for the issues of the given teams, patched straight into the caches. */
function TeamTopics({ teamIds }: { teamIds: string[] }) {
  return (
    <>
      {teamIds.map((id) => (
        <TeamTopic key={id} teamId={id} />
      ))}
    </>
  );
}

function TeamTopic({ teamId }: { teamId: string }) {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: qk.issues(org) }), [qc, org]);
  useTopic(
    `team:${teamId}`,
    (event) => {
      const issue = event.data['issue'] as IssueSummary | undefined;
      if (event.type === 'issue.updated' && issue) {
        patchIssueCaches(qc, org, issue.id, (i) => ({ ...i, ...issue }));
        void qc.invalidateQueries({ queryKey: [...qk.issues(org), 'detail'] });
      } else void refresh();
    },
    () => void refresh(),
  );
  return null;
}

function BulkBar({
  selected,
  issues,
  onDone,
}: {
  selected: Set<string>;
  issues: IssueSummary[];
  onDone: () => void;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const actions = useIssueActions();
  const members = useMemberMap();
  const selectedIssues = issues.filter((i) => selected.has(i.id));
  const teamIds = new Set(selectedIssues.map((i) => i.teamId));
  const singleTeam = teamIds.size === 1 ? [...teamIds][0]! : null;
  const workflow = useWorkflow(singleTeam);
  const run = async (changes: Record<string, unknown>) => {
    try {
      const result = await actions.bulk.mutateAsync({ issueIds: [...selected], changes });
      if (result.failed.length)
        toast.warning(
          t('issues.bulkPartial', { ok: result.updated.length, failed: result.failed.length }),
        );
      else toast.success(t('issues.bulkDone', { count: result.updated.length }));
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, t));
    }
  };
  return (
    <div
      role="toolbar"
      aria-label={t('issues.bulkEdit', { count: selected.size })}
      className="fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border bg-canvas px-3 py-2 shadow-pop"
    >
      <span className="mr-2 text-sm font-medium">
        {t('common.selected', { count: selected.size })}
      </span>
      {singleTeam && workflow.data ? (
        <Picker
          label={t('issues.status')}
          options={workflow.data.states.map((s) => ({
            value: s.id,
            label: s.name,
            icon: <StatusIcon type={s.type} color={s.color} />,
          }))}
          value={null}
          onChange={(v) => v && void run({ stateId: v })}
          trigger={
            <Button size="sm" variant="ghost">
              <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
              {t('issues.status')}
            </Button>
          }
        />
      ) : null}
      <Picker
        label={t('issues.priority')}
        options={[1, 2, 3, 4, 0].map((p) => ({
          value: String(p),
          label: t(PRIORITY_KEYS[p] ?? 'priority.none'),
          icon: <PriorityIcon priority={p} />,
        }))}
        value={null}
        onChange={(v) => v !== null && void run({ priority: Number(v) })}
        trigger={
          <Button size="sm" variant="ghost">
            {t('issues.priority')}
          </Button>
        }
      />
      <Picker
        label={t('issues.assignee')}
        options={[
          { value: '__none', label: t('issues.unassigned') },
          ...[...members.values()].map((m) => ({ value: m.userId, label: m.name })),
        ]}
        value={null}
        onChange={(v) => v && void run({ assigneeId: v === '__none' ? null : v })}
        trigger={
          <Button size="sm" variant="ghost">
            {t('issues.assignee')}
          </Button>
        }
      />
      <Button size="sm" variant="ghost" onClick={() => void run({ archived: true })}>
        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
        {t('common.archive')}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="text-danger"
        onClick={async () => {
          if (
            !(await confirm({
              title: t('issues.bulkDeleteTitle', { count: selected.size }),
              description: t('issues.deleteConfirm'),
              danger: true,
              confirmLabel: t('common.delete'),
            }))
          )
            return;
          const results = await Promise.allSettled(
            [...selected].map((id) => actions.remove.mutateAsync(id)),
          );
          const failed = results.filter((r) => r.status === 'rejected').length;
          if (failed)
            toast.warning(t('issues.bulkPartial', { ok: results.length - failed, failed }));
          onDone();
        }}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        {t('common.delete')}
      </Button>
      <button
        type="button"
        className="ml-1 rounded p-1 text-muted hover:bg-surface-2"
        aria-label={t('common.close')}
        onClick={onDone}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function IssuesView({
  fixed,
  team,
  teamIds,
  layouts,
  hideFilters,
  defaultLayout,
  actions,
  allowSaveView = true,
}: {
  /** Scope that the user cannot change from this view (team, assignee=me, project). */
  fixed: IssueListParams;
  /** Single-team views get a board of that team's workflow. */
  team?: TeamDto;
  /** Teams whose realtime topics to follow. */
  teamIds: string[];
  layouts?: Layout[];
  hideFilters?: ('assignee' | 'project')[];
  defaultLayout?: Layout;
  actions?: React.ReactNode;
  allowSaveView?: boolean;
}) {
  const { t } = useI18n();
  const { me } = useOrgContext();
  const available: Layout[] =
    layouts ?? (team ? ['list', 'board', 'calendar'] : ['list', 'calendar']);
  const { state, update } = useIssueViewState(defaultLayout ? { layout: defaultLayout } : {});
  const layout = available.includes(state.layout) ? state.layout : 'list';
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [month, setMonth] = useState<DateOnly>(
    () => `${todayInTimeZone(me.timezone).slice(0, 7)}-01`,
  );
  const workflow = useWorkflow(team && layout === 'board' ? team.id : null);

  const params = useMemo(() => {
    const p = listParams(state, fixed);
    if (layout === 'calendar') {
      const range = calendarRange(month, me.weekStartsOn);
      return { ...p, dueAfter: range.first, dueBefore: range.last };
    }
    return p;
  }, [state, fixed, layout, month, me.weekStartsOn]);

  const list = useIssueList(params);
  const issues = useMemo(() => list.data?.pages.flatMap((p) => p.data) ?? [], [list.data]);
  const loadMore = useCallback(() => {
    if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
  }, [list]);
  // Boards and calendars show everything in range: keep loading (bounded at 2,000 issues).
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    if (
      (layout === 'board' || layout === 'calendar') &&
      hasNextPage &&
      !isFetchingNextPage &&
      issues.length < 2_000
    ) {
      void fetchNextPage();
    }
  }, [layout, hasNextPage, isFetchingNextPage, issues.length, fetchNextPage]);

  const newIssueDefaults = {
    ...(team ? { teamId: team.id } : {}),
    ...(fixed['project'] && fixed['project'] !== 'none' ? { projectId: fixed['project'] } : {}),
  };

  return (
    <div className="flex h-[calc(100dvh-3rem)] flex-col">
      <TeamTopics teamIds={teamIds} />
      <FilterBar
        state={{ ...state, layout }}
        update={update}
        layouts={available}
        hide={hideFilters ?? []}
        actions={
          <>
            {actions}
            {allowSaveView ? (
              <SaveViewButton
                params={params}
                state={{ ...state, layout }}
                {...(team ? { teamId: team.id } : {})}
              />
            ) : null}
          </>
        }
      />
      <div className="min-h-0 flex-1">
        {list.isPending ? (
          <div className="flex flex-col gap-2 p-4" aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : list.isError ? (
          <EmptyState
            title={t('common.unknownError')}
            description={errorMessage(list.error, t)}
            action={<Button onClick={() => void list.refetch()}>{t('common.retry')}</Button>}
          />
        ) : layout === 'board' && team && workflow.data ? (
          <IssueBoard issues={issues} states={workflow.data.states} teamId={team.id} />
        ) : layout === 'calendar' ? (
          <IssueCalendar
            month={month}
            onMonthChange={setMonth}
            issues={issues}
            newIssueDefaults={newIssueDefaults}
          />
        ) : issues.length === 0 ? (
          <EmptyState
            title={t('issues.emptyTitle')}
            description={t('issues.emptyDescription')}
            action={
              <Button variant="primary" onClick={() => setUi({ createIssue: newIssueDefaults })}>
                {t('issues.createIssue')}
              </Button>
            }
          />
        ) : (
          <IssueList
            issues={issues}
            groupBy={state.groupBy}
            hasMore={!!list.hasNextPage}
            loadMore={loadMore}
            selected={selected}
            onSelectedChange={setSelected}
            newIssueDefaults={newIssueDefaults}
          />
        )}
      </div>
      {selected.size > 0 ? (
        <BulkBar selected={selected} issues={issues} onDone={() => setSelected(new Set())} />
      ) : null}
    </div>
  );
}
