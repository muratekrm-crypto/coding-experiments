'use client';

import { Diamond, Map as MapIcon } from 'lucide-react';
import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { compareDateOnly, todayInTimeZone } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { useMilestoneMutations, type Milestone } from '@/lib/api/projects';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { DateField } from '../date-field';
import {
  barGeometry,
  createScale,
  rangeAround,
  shiftDate,
  type TimelineScale,
} from '../model/timeline';
import { useCurrentProject } from '../project-shell';
import { TimelineFrame, type TimelineRow } from '../timeline-frame';

const DAY_WIDTH = 8;
const DRAG_THRESHOLD = 3;

interface Moving {
  id: string;
  /** Date the milestone had when the move started. */
  from: string;
  date: string;
  via: 'keyboard' | 'pointer';
}

/** Scheduled milestones by target date (then manual order); unscheduled ones in manual order. */
export function splitMilestones(milestones: readonly Milestone[]) {
  const scheduled = milestones
    .filter((m) => !!m.targetDate)
    .sort((a, b) => compareDateOnly(a.targetDate!, b.targetDate!) || a.position - b.position);
  const unscheduled = milestones.filter((m) => !m.targetDate);
  return { scheduled, unscheduled };
}

/**
 * Roadmap tab: the project's milestones on a timeline (by target date) over the project span.
 * Milestones can be dragged to another day or moved with the keyboard (pick up with Space or
 * Enter, ←/→ a day, Shift+←/→ a week, drop with Space or Enter, Escape cancels). Changes are
 * optimistic. A table view and the unscheduled list offer date fields as an alternative.
 */
export function ProjectRoadmap() {
  const { t, timeZone, formatCalendarDate } = useI18n();
  const { project, canEdit } = useCurrentProject();
  const mutations = useMilestoneMutations(project.id);
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);
  const { scheduled, unscheduled } = useMemo(
    () => splitMilestones(project.milestones),
    [project.milestones],
  );
  const range = useMemo(
    () =>
      rangeAround(
        [project.startDate, project.targetDate, ...scheduled.map((m) => m.targetDate)],
        today,
        { padMonths: 1, minMonths: 4, maxDays: 1100 },
      ),
    [project.startDate, project.targetDate, scheduled, today],
  );
  const scale = useMemo(() => createScale(range, DAY_WIDTH), [range]);
  const [moving, setMoving] = useState<Moving | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [showTable, setShowTable] = useState(false);
  const instructionsId = useId();
  const tableId = useId();
  const frameRef = useRef<HTMLDivElement>(null);

  const longDate = (d: string) =>
    formatCalendarDate(d, {
      dateStyle: undefined,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  const reschedule = (m: Milestone, date: string) => {
    if (m.targetDate === date) return;
    mutations.update.mutate(
      { id: m.id, patch: { targetDate: date } },
      {
        onSuccess: () =>
          toast.success(t('projects.roadmap.rescheduled', { name: m.name, date: longDate(date) })),
      },
    );
  };

  const span = barGeometry(scale, project.startDate, project.targetDate);
  const background = span ? (
    <div
      className="absolute inset-y-0 border-x border-dashed border-accent/50 bg-accent-soft/50"
      style={{ left: span.left, width: span.width }}
    />
  ) : null;

  const rows: TimelineRow[] = scheduled.map((m) => {
    const date = moving?.id === m.id ? moving.date : m.targetDate!;
    return {
      key: m.id,
      label: (
        <span className={cn('truncate text-sm', m.completedAt && 'text-fg-muted line-through')}>
          {m.name}
        </span>
      ),
      content: (
        <MilestoneMarker
          milestone={m}
          date={date}
          scale={scale}
          canEdit={canEdit}
          picked={moving?.id === m.id}
          describedBy={instructionsId}
          label={
            t('projects.roadmap.milestoneLabel', { name: m.name, date: longDate(date) }) +
            (m.completedAt ? t('projects.roadmap.completedSuffix') : '')
          }
          onPick={() => {
            setMoving({ id: m.id, from: m.targetDate!, date: m.targetDate!, via: 'keyboard' });
            setAnnouncement(
              t('projects.roadmap.pickedUp', { name: m.name, date: longDate(m.targetDate!) }),
            );
          }}
          onStep={(days) => {
            if (!moving || moving.id !== m.id) return;
            const next = shiftDate(moving.date, days, range);
            setMoving({ ...moving, date: next });
            setAnnouncement(t('projects.roadmap.over', { name: m.name, date: longDate(next) }));
          }}
          onDrop={() => {
            if (!moving || moving.id !== m.id) return;
            setMoving(null);
            setAnnouncement(
              t('projects.roadmap.dropped', { name: m.name, date: longDate(moving.date) }),
            );
            reschedule(m, moving.date);
          }}
          onCancel={() => {
            if (!moving || moving.id !== m.id) return;
            setMoving(null);
            setAnnouncement(t('projects.roadmap.cancelled', { name: m.name }));
          }}
          onDrag={(date) => setMoving({ id: m.id, from: m.targetDate!, date, via: 'pointer' })}
          onDragEnd={(date) => {
            setMoving(null);
            if (date) reschedule(m, date);
          }}
        />
      ),
    };
  });

  const date = (d: string) => formatCalendarDate(d);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 flex-1 text-sm font-semibold">{t('projects.roadmap.title')}</h2>
          <p className="text-xs text-fg-muted">
            {project.startDate && project.targetDate
              ? t('projects.roadmap.projectSpan', {
                  start: date(project.startDate),
                  end: date(project.targetDate),
                })
              : t('projects.roadmap.noProjectDates')}
          </p>
          {scheduled.length ? (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={showTable}
              aria-controls={tableId}
              onClick={() => setShowTable((v) => !v)}
            >
              {showTable ? t('projects.roadmap.showChart') : t('projects.roadmap.showTable')}
            </Button>
          ) : null}
        </div>
        <p id={instructionsId} className="sr-only">
          {t('projects.roadmap.instructions')}
        </p>
        <div role="status" aria-live="assertive" className="sr-only">
          {announcement}
        </div>
        {project.milestones.length === 0 ? (
          <EmptyState icon={<MapIcon className="h-8 w-8" />} title={t('projects.roadmap.empty')} />
        ) : null}
        {scheduled.length && !showTable ? (
          <TimelineFrame
            ref={frameRef}
            scale={scale}
            today={today}
            rows={rows}
            label={t('projects.roadmap.label')}
            describedBy={instructionsId}
            labelWidth={160}
            background={background}
            className="max-h-[60vh]"
          />
        ) : null}
        {scheduled.length ? (
          <div
            id={tableId}
            tabIndex={showTable ? 0 : undefined}
            role={showTable ? 'region' : undefined}
            aria-label={showTable ? t('projects.roadmap.tableCaption') : undefined}
            className={showTable ? 'overflow-x-auto' : 'sr-only'}
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t('projects.roadmap.tableCaption')}</caption>
              <thead>
                <tr className="border-b border-border text-xs text-fg-muted">
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    {t('projects.roadmap.table.milestone')}
                  </th>
                  <th scope="col" className="py-1.5 pr-2 font-medium">
                    {t('projects.roadmap.table.targetDate')}
                  </th>
                  <th scope="col" className="py-1.5 font-medium">
                    {t('projects.roadmap.table.progress')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {scheduled.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <th scope="row" className="py-1.5 pr-2 font-normal">
                      {m.name}
                      {m.completedAt ? (
                        <span className="text-fg-muted">
                          {t('projects.roadmap.completedSuffix')}
                        </span>
                      ) : null}
                    </th>
                    <td className="py-1.5 pr-2">
                      {canEdit && showTable ? (
                        <DateField
                          label={t('projects.roadmap.scheduleLabel', { name: m.name })}
                          value={m.targetDate}
                          onChange={(d) => d && reschedule(m, d)}
                        />
                      ) : (
                        date(m.targetDate!)
                      )}
                    </td>
                    <td className="py-1.5 tabular-nums text-fg-muted">
                      {t('projects.milestones.progress', {
                        completed: m.progress.completed,
                        total: m.progress.total,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {project.milestones.length ? (
          <section aria-labelledby="roadmap-unscheduled" className="flex flex-col gap-2">
            <h2 id="roadmap-unscheduled" className="text-sm font-semibold">
              {t('projects.roadmap.unscheduled')}
            </h2>
            {unscheduled.length === 0 ? (
              <p className="text-sm text-fg-muted">{t('projects.roadmap.unscheduledEmpty')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                {unscheduled.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                    <Diamond className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm">{m.name}</span>
                    <DateField
                      label={t('projects.roadmap.scheduleLabel', { name: m.name })}
                      value={null}
                      disabled={!canEdit}
                      onChange={(d) => d && reschedule(m, d)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

function MilestoneMarker({
  milestone: m,
  date,
  scale,
  canEdit,
  picked,
  describedBy,
  label,
  onPick,
  onStep,
  onDrop,
  onCancel,
  onDrag,
  onDragEnd,
}: {
  milestone: Milestone;
  date: string;
  scale: TimelineScale;
  canEdit: boolean;
  picked: boolean;
  describedBy: string;
  label: string;
  onPick: () => void;
  onStep: (days: number) => void;
  onDrop: () => void;
  onCancel: () => void;
  onDrag: (date: string) => void;
  onDragEnd: (date: string | null) => void;
}) {
  const drag = useRef<{ x: number; from: string; date: string; active: boolean } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const x = scale.x(date) + scale.dayWidth / 2;

  const reveal = () =>
    requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    );

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!canEdit) return;
    if (picked) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        onStep((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 7 : 1));
        reveal();
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onDrop();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      onPick();
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!canEdit || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, from: m.targetDate!, date: m.targetDate!, active: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.active && Math.abs(dx) < DRAG_THRESHOLD) return;
    d.active = true;
    const next = shiftDate(d.from, Math.round(dx / scale.dayWidth), {
      from: scale.from,
      to: scale.to,
    });
    if (next !== d.date) {
      d.date = next;
      onDrag(next);
    }
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.active) onDragEnd(d.date);
  };

  return (
    <button
      ref={ref}
      type="button"
      data-milestone-marker={m.id}
      aria-label={label}
      aria-describedby={describedBy}
      aria-pressed={canEdit ? picked : undefined}
      aria-disabled={!canEdit || undefined}
      onKeyDown={onKeyDown}
      onBlur={() => picked && onCancel()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null;
        onDragEnd(null);
      }}
      className={cn(
        'absolute top-1/2 z-[2] flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-md',
        canEdit && 'cursor-ew-resize',
        picked && 'ring-2 ring-accent',
      )}
      style={{ left: x }}
    >
      <Diamond
        aria-hidden="true"
        className={cn(
          'h-4 w-4',
          m.completedAt ? 'fill-success text-success' : 'fill-surface text-fg',
        )}
      />
    </button>
  );
}
