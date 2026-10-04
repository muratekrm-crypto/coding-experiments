'use client';

import { ChevronLeft, ChevronRight, Diamond, GanttChart } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState } from 'react';
import { addMonths, orgRoutes, orgUrl, todayInTimeZone } from '@nexus/shared';
import { Button, IconButton } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { useProjectCalendar, type CalendarProject, type Project } from '@/lib/api/projects';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { barGeometry, createScale, monthsRange, startOfMonth } from '../model/timeline';
import { ProjectIcon, ProjectStatusBadge } from '../project-badges';
import { TimelineFrame, type TimelineRow } from '../timeline-frame';

const MONTHS = 6;
const STEP_MONTHS = 3;
const DAY_WIDTH = 5;

/** Sort: by start (or target) date, undated last, then name. */
export function timelineOrder(a: CalendarProject, b: CalendarProject): number {
  const da = a.project.startDate ?? a.project.targetDate ?? a.milestones[0]?.targetDate ?? '9999';
  const db = b.project.startDate ?? b.project.targetDate ?? b.milestones[0]?.targetDate ?? '9999';
  return da < db ? -1 : da > db ? 1 : a.project.name.localeCompare(b.project.name);
}

/**
 * All projects as bars from start to target date across months (GET /calendar/projects), with
 * their milestones as diamonds and a today marker. Rows are links (keyboard reachable, named
 * with their dates); a table view lists the same data.
 */
export function ProjectsTimeline({
  from,
  onFrom,
  filtered,
}: {
  from: string | null;
  onFrom: (from: string | null) => void;
  /** When list filters are active: only these projects are shown. */
  filtered: readonly Project[] | null;
}) {
  const { t, timeZone, formatCalendarDate } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);
  const start = from ?? addMonths(startOfMonth(today), -1);
  const range = useMemo(() => monthsRange(start, MONTHS), [start]);
  const scale = useMemo(() => createScale(range, DAY_WIDTH), [range]);
  const calendar = useProjectCalendar(range);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const todayId = useId();

  const items = useMemo(() => {
    const allowed = filtered ? new Set(filtered.map((p) => p.id)) : null;
    return (calendar.data?.data ?? [])
      .filter((c) => !allowed || allowed.has(c.project.id))
      .sort(timelineOrder);
  }, [calendar.data, filtered]);

  const date = (d: string) => formatCalendarDate(d);
  const rangeLabel = t('projects.timeline.range', { from: date(range.from), to: date(range.to) });

  const rows: TimelineRow[] = items.map((c) => {
    const p = c.project;
    const bar = barGeometry(scale, p.startDate, p.targetDate);
    const href = orgUrl(org.slug, orgRoutes.project(p.id));
    const name =
      p.startDate && p.targetDate
        ? t('projects.timeline.barLabel', {
            name: p.name,
            start: date(p.startDate),
            end: date(p.targetDate),
          })
        : p.startDate || p.targetDate
          ? t('projects.timeline.singleDate', {
              name: p.name,
              date: date((p.startDate ?? p.targetDate)!),
            })
          : p.name;
    return {
      key: p.id,
      label: (
        <Link
          href={href}
          className="flex min-w-0 items-center gap-1.5 rounded text-sm hover:underline"
          aria-label={[
            name,
            t(`projects.status.${p.status}`),
            ...(bar?.clippedStart ? [t('projects.timeline.continuesBefore')] : []),
            ...(bar?.clippedEnd ? [t('projects.timeline.continuesAfter')] : []),
            ...c.milestones.map((m) =>
              t('projects.timeline.milestoneLabel', { name: m.name, date: date(m.targetDate) }),
            ),
          ].join(', ')}
        >
          <ProjectIcon icon={p.icon} color={p.color} size={14} />
          <span className="truncate">{p.name}</span>
        </Link>
      ),
      content: (
        <>
          {bar ? (
            <div
              aria-hidden="true"
              onClick={() => router.push(href)}
              title={name}
              className={cn(
                'absolute top-1/2 h-5 -translate-y-1/2 cursor-pointer overflow-hidden border border-accent/60 bg-accent-soft px-1.5 text-[11px] leading-[18px] text-fg hover:border-accent',
                bar.clippedStart ? 'rounded-l-none' : 'rounded-l-md',
                bar.clippedEnd ? 'rounded-r-none' : 'rounded-r-md',
              )}
              style={{
                left: bar.left,
                width: bar.width,
                ...(p.color ? { borderColor: p.color } : {}),
              }}
            >
              <span className="truncate">{p.name}</span>
            </div>
          ) : null}
          {c.milestones.map((m) => (
            <span
              key={m.id}
              aria-hidden="true"
              title={t('projects.timeline.milestoneLabel', {
                name: m.name,
                date: date(m.targetDate),
              })}
              className="absolute top-1/2 z-[1] -translate-x-1/2 -translate-y-1/2"
              style={{ left: scale.x(m.targetDate) + scale.dayWidth / 2 }}
            >
              <Diamond
                className={cn(
                  'h-3 w-3',
                  m.completedAt ? 'fill-success text-success' : 'fill-surface text-fg',
                )}
              />
            </span>
          ))}
        </>
      ),
    };
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <IconButton
          label={t('projects.timeline.previous')}
          icon={<ChevronLeft className="h-4 w-4" />}
          onClick={() => onFrom(addMonths(range.from, -STEP_MONTHS))}
        />
        <IconButton
          label={t('projects.timeline.next')}
          icon={<ChevronRight className="h-4 w-4" />}
          onClick={() => onFrom(addMonths(range.from, STEP_MONTHS))}
        />
        <Button size="sm" variant="outline" onClick={() => onFrom(null)}>
          {t('projects.timeline.today')}
        </Button>
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" aria-live="polite">
          {rangeLabel}
        </h2>
        <p id={todayId} className="sr-only">
          {t('projects.timeline.todayMarker', { date: date(today) })}
        </p>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? t('projects.timeline.showChart') : t('projects.timeline.showTable')}
        </Button>
      </div>
      {calendar.data?.truncated ? (
        <p role="status" className="rounded-md bg-warning-soft px-3 py-1.5 text-xs text-warning">
          {t('projects.timeline.truncated', { count: calendar.data.data.length })}
        </p>
      ) : null}
      {calendar.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : calendar.error ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-danger">
          {t('projects.loadError')}
          <Button size="sm" onClick={() => void calendar.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<GanttChart className="h-8 w-8" />}
          title={t('projects.timeline.empty')}
        />
      ) : (
        <>
          {!showTable ? (
            <TimelineFrame
              scale={scale}
              today={today}
              rows={rows}
              label={t('projects.timeline.label')}
              describedBy={todayId}
              labelWidth={150}
              className="flex-1"
            />
          ) : null}
          <div
            id={tableId}
            tabIndex={showTable ? 0 : undefined}
            role={showTable ? 'region' : undefined}
            aria-label={showTable ? t('projects.timeline.label') : undefined}
            className={showTable ? 'min-h-0 flex-1 overflow-auto' : 'sr-only'}
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                {t('projects.timeline.table.caption', {
                  from: date(range.from),
                  to: date(range.to),
                })}
              </caption>
              <thead>
                <tr className="border-b border-border text-xs text-fg-muted">
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    {t('projects.timeline.table.project')}
                  </th>
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    {t('projects.timeline.table.start')}
                  </th>
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    {t('projects.timeline.table.target')}
                  </th>
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    {t('projects.timeline.table.status')}
                  </th>
                  <th scope="col" className="py-1.5 font-medium">
                    {t('projects.timeline.table.milestones')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.project.id} className="border-b border-border last:border-0">
                    <th scope="row" className="py-1.5 pr-2 font-normal">
                      <Link
                        href={orgUrl(org.slug, orgRoutes.project(c.project.id))}
                        className="hover:underline"
                        tabIndex={showTable ? 0 : -1}
                      >
                        {c.project.name}
                      </Link>
                    </th>
                    <td className="py-1.5 pr-2">
                      {c.project.startDate ? date(c.project.startDate) : t('projects.none.date')}
                    </td>
                    <td className="py-1.5 pr-2">
                      {c.project.targetDate ? date(c.project.targetDate) : t('projects.none.date')}
                    </td>
                    <td className="py-1.5 pr-2">
                      <ProjectStatusBadge status={c.project.status} />
                    </td>
                    <td className="py-1.5">
                      {c.milestones.length
                        ? c.milestones.map((m) => `${m.name} (${date(m.targetDate)})`).join(', ')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
