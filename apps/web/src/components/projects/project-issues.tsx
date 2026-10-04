'use client';

import { Inbox, Plus } from 'lucide-react';
import { useMemo } from 'react';
import {
  BASE_VIEW_STATE,
  IssuesView,
  openQuickCreate,
  type IssueViewState,
} from '@/components/issues';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';
import { useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useCurrentProject } from './project-shell';

const LIST_DEFAULTS: IssueViewState = {
  ...BASE_VIEW_STATE,
  group: 'state',
  sort: 'priority',
  order: 'asc',
};
const BOARD_DEFAULTS: IssueViewState = { ...LIST_DEFAULTS, layout: 'board' };

/**
 * The project's issues through the standard issue surface (filters, display options, bulk
 * edits, realtime). The project filter is fixed; "New issue" pre-fills the project and, when
 * the viewer belongs to one, a linked team.
 */
export function ProjectIssues({ layout }: { layout: 'list' | 'board' }) {
  const t = useT();
  const { project, canEdit } = useCurrentProject();
  const teams = useTeams();
  const scope = useMemo(() => ({ projectId: project.id }), [project.id]);
  const defaultTeam =
    project.teamIds.find((id) => teams.data?.some((x) => x.id === id && x.myRole !== null)) ??
    undefined;
  const newIssue = () => openQuickCreate({ projectId: project.id, teamId: defaultTeam });

  return (
    <IssuesView
      defaults={layout === 'board' ? BOARD_DEFAULTS : LIST_DEFAULTS}
      scope={scope}
      locked={['projectId']}
      layout={layout === 'board' ? 'board' : undefined}
      hideLayoutToggle
      label={t(layout === 'board' ? 'projects.issues.boardLabel' : 'projects.issues.listLabel', {
        project: project.name,
      })}
      saveView={{ projectId: project.id }}
      actions={
        canEdit ? (
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={newIssue}
          >
            {t('projects.issues.newIssue')}
          </Button>
        ) : null
      }
      empty={
        <EmptyState
          icon={<Inbox className="h-8 w-8" />}
          title={t('projects.issues.empty')}
          body={t('projects.issues.emptyBody')}
          action={
            canEdit ? (
              <Button
                size="sm"
                variant="primary"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={newIssue}
              >
                {t('projects.issues.newIssue')}
              </Button>
            ) : undefined
          }
        />
      }
    />
  );
}
