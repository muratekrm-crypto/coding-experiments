'use client';

import type { IssueSummary } from '@nexus/shared/schemas';
import { addMonths, monthGrid, todayInTimeZone, type DateOnly } from '@nexus/shared';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { setUi } from '@/lib/ui-store';
import { Button, IconButton } from '../ui/button';
import { StatusIcon } from './atoms';

/*
 * Month calendar of issues by due date. Due dates are calendar dates (no time zone);
 * "today" is computed in the viewer's time zone, and the week starts on the viewer's
 * preferred day. The visible range drives the API query (dueAfter/dueBefore).
 */

export function calendarRange(
  month: DateOnly,
  weekStartsOn: 0 | 1,
): { first: DateOnly; last: DateOnly; weeks: DateOnly[][] } {
  const weeks = monthGrid(month, weekStartsOn);
  return { first: weeks[0]![0]!, last: weeks[weeks.length - 1]![6]!, weeks };
}

export function IssueCalendar({
  month,
  onMonthChange,
  issues,
  newIssueDefaults,
}: {
  month: DateOnly;
  onMonthChange: (month: DateOnly) => void;
  issues: IssueSummary[];
  newIssueDefaults?: { teamId?: string; projectId?: string };
}) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const orgPath = useOrgPath();
  const today = todayInTimeZone(me.timezone);
  const { weeks } = calendarRange(month, me.weekStartsOn);
  const byDay = useMemo(() => {
    const map = new Map<string, IssueSummary[]>();
    for (const issue of issues) {
      if (!issue.dueDate) continue;
      const list = map.get(issue.dueDate) ?? [];
      list.push(issue);
      map.set(issue.dueDate, list);
    }
    return map;
  }, [issues]);
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month.slice(0, 7)}-01T00:00:00Z`));
  const weekdayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const longFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' });

  return (
    <div className="flex h-full flex-col" data-testid="issue-calendar">
      <div className="flex items-center gap-2 px-4 py-2">
        <h2 className="text-sm font-semibold capitalize" aria-live="polite">
          {monthLabel}
        </h2>
        <div className="ml-auto flex items-center gap-1">
          <IconButton
            label={t('calendar.previous')}
            size="icon-sm"
            onClick={() => onMonthChange(addMonths(month, -1, 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <Button size="sm" onClick={() => onMonthChange(`${today.slice(0, 7)}-01`)}>
            {t('calendar.today')}
          </Button>
          <IconButton
            label={t('calendar.next')}
            size="icon-sm"
            onClick={() => onMonthChange(addMonths(month, 1, 1))}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
      <div
        role="grid"
        aria-label={monthLabel}
        className="grid min-h-0 flex-1 grid-rows-[auto] overflow-y-auto border-t border-border"
      >
        <div role="row" className="grid grid-cols-7 border-b border-border">
          {weeks[0]!.map((d) => (
            <div
              role="columnheader"
              key={d}
              className="px-2 py-1.5 text-xs font-medium text-subtle"
            >
              {weekdayFmt.format(new Date(`${d}T00:00:00Z`))}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div
            role="row"
            key={week[0]}
            className="grid min-h-28 grid-cols-7 border-b border-border"
          >
            {week.map((day) => {
              const inMonth = day.slice(0, 7) === month.slice(0, 7);
              const dayIssues = byDay.get(day) ?? [];
              return (
                <div
                  role="gridcell"
                  key={day}
                  aria-label={`${longFmt.format(new Date(`${day}T00:00:00Z`))}${dayIssues.length ? `, ${t('issues.count', { count: dayIssues.length })}` : ''}`}
                  className={cn(
                    'group flex min-w-0 flex-col gap-1 border-r border-border p-1.5 last:border-r-0',
                    !inMonth && 'bg-surface',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs',
                        day === today
                          ? 'bg-accent font-semibold text-accent-fg'
                          : inMonth
                            ? 'text-fg'
                            : 'text-subtle',
                      )}
                    >
                      {Number(day.slice(8))}
                    </span>
                    <button
                      type="button"
                      onClick={() => setUi({ createIssue: { ...newIssueDefaults, dueDate: day } })}
                      className="rounded p-0.5 text-subtle opacity-0 hover:bg-surface-2 hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
                      aria-label={t('calendar.createOn', {
                        date: longFmt.format(new Date(`${day}T00:00:00Z`)),
                      })}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {dayIssues.slice(0, 4).map((issue) => (
                    <Link
                      key={issue.id}
                      href={orgPath(`/issue/${issue.identifier}`)}
                      className="flex min-w-0 items-center gap-1 rounded bg-surface-2 px-1.5 py-0.5 text-xs hover:bg-surface-3"
                    >
                      <StatusIcon
                        type={issue.state.type}
                        color={issue.state.color}
                        className="h-3 w-3"
                      />
                      <span className="truncate">{issue.title}</span>
                    </Link>
                  ))}
                  {dayIssues.length > 4 ? (
                    <span className="px-1 text-[11px] text-subtle">
                      {t('calendar.more', { count: dayIssues.length - 4 })}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
