'use client';

import { Diamond } from 'lucide-react';
import { useMemo } from 'react';
import { IssueActionsProvider } from '@/components/issues';
import {
  IssueCalendar,
  useCalendarNavigation,
  type CalendarDayExtra,
} from '@/components/issues/calendar/calendar-view';
import { useIssueList, useIssueRealtime } from '@/lib/api/issues';
import type { Milestone } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { useCurrentProject } from './project-shell';

/** Milestones per target date (undated ones are left out). */
export function milestonesByDate(milestones: readonly Milestone[]): Map<string, Milestone[]> {
  const map = new Map<string, Milestone[]>();
  for (const m of milestones) {
    if (!m.targetDate) continue;
    map.set(m.targetDate, [...(map.get(m.targetDate) ?? []), m]);
  }
  return map;
}

/**
 * Calendar tab: the project's issues by due date (shared issue calendar: drag / keyboard
 * rescheduling) with the project's milestones shown on their target dates.
 */
export function ProjectCalendar() {
  return (
    <IssueActionsProvider>
      <ProjectCalendarInner />
    </IssueActionsProvider>
  );
}

function ProjectCalendarInner() {
  const t = useT();
  const { project } = useCurrentProject();
  const nav = useCalendarNavigation();
  const query = useIssueList({
    filters: { projectId: project.id, dueFrom: nav.range.from, dueTo: nav.range.to },
    sort: 'dueDate',
    order: 'asc',
  });
  useIssueRealtime(project.teamIds);
  const byDate = useMemo(() => milestonesByDate(project.milestones), [project.milestones]);

  const dayExtras = (date: string): CalendarDayExtra | null => {
    const list = byDate.get(date);
    if (!list?.length) return null;
    return {
      label: list.map((m) => t('projects.calendar.milestone', { name: m.name })).join(', '),
      content: (
        <ul aria-hidden="true" className="flex flex-col gap-0.5">
          {list.map((m) => (
            <li
              key={m.id}
              data-milestone-chip={m.id}
              className={cn(
                'flex min-w-0 items-center gap-1 rounded-md border border-dashed border-border-strong px-1.5 py-0.5 text-xs',
                m.completedAt ? 'text-fg-muted line-through' : 'text-fg',
              )}
            >
              <Diamond
                className={cn('h-3 w-3 shrink-0', m.completedAt ? 'fill-success text-success' : '')}
              />
              <span className="truncate">{m.name}</span>
            </li>
          ))}
        </ul>
      ),
    };
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <IssueCalendar
        nav={nav}
        issues={query.issues}
        isLoading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        truncated={query.truncated}
        dayExtras={dayExtras}
        modeToggle
      />
    </div>
  );
}
