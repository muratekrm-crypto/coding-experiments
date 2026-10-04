'use client';

import { BookmarkPlus, Inbox } from 'lucide-react';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { WorkflowStateType } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';
import { useTeams, useWorkflowStates } from '@/lib/api/org-data';
import { useIssueList, useIssueRealtime, type IssueFilterValues } from '@/lib/api/issues';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { IssueActionsProvider } from './actions/issue-actions';
import { Board } from './board/board';
import { DisplayOptions, LayoutToggle } from './filters/display-options';
import { FilterBar } from './filters/filter-bar';
import { matchesFilters, type GroupBy } from './issue-model';
import { IssueList } from './list/issue-list';
import { useIssueViewState } from './use-view-state';
import {
  countActiveFilters,
  viewStateToConfig,
  withScope,
  type IssueViewState,
  type Layout,
} from './view-state';
import { SaveViewDialog } from './views/save-view-dialog';
import { SavedViewsMenu, type SavedViewsScope } from './views/saved-views-menu';

/** The scope views saved from this surface get (mirrors what SaveViewDialog submits). */
function viewsScope(
  save: { teamId?: string | null; projectId?: string | null },
  teamId: string | null | undefined,
): SavedViewsScope {
  if (save.projectId) return { projectId: save.projectId };
  const team = save.teamId ?? teamId;
  return team ? { teamId: team } : { orgWide: true };
}

export interface IssuesViewProps {
  /** Page defaults (memoize them); the URL stores differences only. */
  defaults: IssueViewState;
  /** Filters fixed by the page (e.g. Active = started; My issues = assignee "me"). */
  scope?: IssueFilterValues;
  /** Team context: list scope, board columns (team states), realtime room. */
  teamId?: string | null;
  /** Force a layout (e.g. the /board route); otherwise the URL/display options decide. */
  layout?: Layout;
  /** Hide the layout toggle. */
  hideLayoutToggle?: boolean;
  /** Filter keys the page fixes (hidden from the filter UI). */
  locked?: Array<keyof IssueFilterValues>;
  /** Shown when nothing matches and no user filters are active. */
  empty?: ReactNode;
  /** Extra toolbar content (right side). */
  actions?: ReactNode;
  /** "Save as view" (team/project scope of the new view); false hides it. */
  saveView?: { teamId?: string | null; projectId?: string | null } | false;
  /**
   * Show the "Views" menu listing the views saved in the `saveView` scope (default: whenever
   * views can be saved here). Team pages turn it off: the team header has one already.
   */
  viewsMenu?: boolean;
  /** Accessible name for the list/board. */
  label?: string;
  groupOptions?: readonly GroupBy[];
  className?: string;
}

/**
 * The standard issue surface: filter bar + display options (URL state) above a virtualized
 * list or a board, with realtime updates, optimistic edits, bulk actions and "Save as view".
 * Used by team pages, My issues and saved views; other features can embed it too.
 */
export function IssuesView(props: IssuesViewProps) {
  return (
    <IssueActionsProvider>
      <IssuesViewInner {...props} />
    </IssueActionsProvider>
  );
}

function IssuesViewInner({
  defaults,
  scope,
  teamId,
  layout: forcedLayout,
  hideLayoutToggle,
  locked = [],
  empty,
  actions,
  saveView = {},
  viewsMenu = true,
  label,
  groupOptions,
  className,
}: IssuesViewProps) {
  const t = useT();
  const { user } = useAuth();
  const [state, setState] = useIssueViewState(defaults);
  const [saving, setSaving] = useState(false);
  const layout = forcedLayout ?? state.layout;
  const board = layout === 'board';
  const effective = useMemo(() => withScope(state.filters, scope ?? {}), [state.filters, scope]);

  const query = useIssueList({
    teamId: teamId ?? undefined,
    filters: effective,
    sort: board ? 'sortOrder' : state.sort,
    order: board ? 'asc' : state.order,
  });
  const teams = useTeams();
  const roomTeams = useMemo(
    () => (teamId ? [teamId] : (teams.data ?? []).filter((x) => !x.archivedAt).map((x) => x.id)),
    [teamId, teams.data],
  );
  useIssueRealtime(roomTeams);
  const states = useWorkflowStates(teamId);

  // Optimistic edits can move an issue out of the filters: hide it right away.
  const issues = useMemo(
    () => query.issues.filter((i) => matchesFilters(i, effective, { userId: user?.id, teamId })),
    [query.issues, effective, user?.id, teamId],
  );

  const onFilters = useCallback(
    (filters: IssueFilterValues, options?: { replace?: boolean }) =>
      setState((s) => ({ ...s, filters }), options),
    [setState],
  );
  const userFilters = countActiveFilters(state.filters) > 0 || !!state.filters.q;

  const emptyNode = userFilters ? (
    <EmptyState
      icon={<Inbox className="h-8 w-8" />}
      title={t('issues.emptyFiltered')}
      action={
        <Button size="sm" onClick={() => onFilters({})}>
          {t('issues.clearFiltersAction')}
        </Button>
      }
    />
  ) : (
    empty
  );

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 sm:px-6">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <FilterBar
            filters={state.filters}
            onChange={onFilters}
            teamId={teamId}
            locked={locked}
            stateTypes={scope?.stateTypes as WorkflowStateType[] | undefined}
          />
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {!forcedLayout && !hideLayoutToggle ? (
            <LayoutToggle value={state.layout} onChange={(l) => setState({ layout: l })} />
          ) : null}
          <DisplayOptions
            state={{ ...state, layout }}
            onChange={(patch) => setState(patch)}
            onReset={() => setState({ ...defaults, filters: state.filters })}
            groupOptions={groupOptions}
          />
          {saveView && viewsMenu ? <SavedViewsMenu scope={viewsScope(saveView, teamId)} /> : null}
          {saveView ? (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setSaving(true)}
            >
              <span className="hidden md:inline">{t('issues.views.save')}</span>
              <span className="sr-only md:hidden">{t('issues.views.save')}</span>
            </Button>
          ) : null}
        </div>
      </div>
      {query.truncated ? (
        <p
          role="status"
          className="border-b border-border bg-warning-soft px-4 py-1.5 text-xs text-warning sm:px-6"
        >
          {t('issues.truncated', { count: query.issues.length })}
        </p>
      ) : null}
      {board ? (
        <Board
          issues={issues}
          teamId={teamId}
          swimlane={state.swimlane}
          hideEmpty={state.hideEmpty}
          properties={state.columns}
          isLoading={query.isLoading}
          error={query.error}
          onRetry={() => void query.refetch()}
          label={label}
        />
      ) : (
        <IssueList
          issues={issues}
          groupBy={state.group}
          sort={state.sort}
          order={state.order}
          columns={state.columns}
          states={states.data}
          isLoading={query.isLoading}
          error={query.error}
          onRetry={() => void query.refetch()}
          empty={emptyNode}
          label={label}
        />
      )}
      {saveView ? (
        <SaveViewDialog
          open={saving}
          onOpenChange={setSaving}
          config={viewStateToConfig({ ...state, layout, filters: effective })}
          teamId={saveView.teamId ?? teamId ?? null}
          projectId={saveView.projectId ?? null}
        />
      ) : null}
    </div>
  );
}
