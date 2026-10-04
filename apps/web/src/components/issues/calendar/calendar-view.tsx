'use client';

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Popover as P } from 'radix-ui';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { isUuid, orgRoutes, orgUrl, todayInTimeZone } from '@nexus/shared';
import { PageHeader } from '@/components/shell/page-header';
import { Button, IconButton } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { useMembers, useTeams } from '@/lib/api/org-data';
import {
  useCalendarIssues,
  useIssueMutations,
  useIssueRealtime,
  type IssueSummary,
} from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import {
  IssueActionsProvider,
  IssueContextMenu,
  useIssuePermissions,
} from '../actions/issue-actions';
import { PriorityIcon, StatusIcon } from '../display';
import {
  isGridKey,
  isInMonth,
  issuesByDate,
  monthGrid,
  parseAnchor,
  shiftAnchor,
  stepDate,
  visibleRange,
  weekRow,
  weekStartFor,
  type CalendarMode,
} from './calendar-model';

const MONTH_CHIPS = 3;

/** Drop on the day under the pointer (a chip overlaps several days while dragged). */
const dropUnderPointer: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : rectIntersection(args);
};
const ANY = '__any__';

interface Moving {
  issue: IssueSummary;
  date: string;
}

/**
 * Issue calendar (month/week) by due date. Grid semantics: one tab stop, arrow keys between
 * days (PageUp/PageDown change month, Home/End week edges). Issues can be dragged to another
 * day, or with the keyboard: Space/Enter to pick up, arrows to choose a day, Space/Enter to
 * drop, Escape to cancel. Rescheduling is optimistic (rolled back with a toast on failure).
 *
 * The page is split into reusable pieces (also used by the project calendar):
 * `useCalendarNavigation` (mode/date URL state), `CalendarModeToggle` and `IssueCalendar`
 * (toolbar + grid + rescheduling; the caller fetches the issues).
 */
export function CalendarView() {
  return (
    <IssueActionsProvider>
      <CalendarInner />
    </IssueActionsProvider>
  );
}

export interface CalendarNavigation {
  mode: CalendarMode;
  anchor: string;
  today: string;
  weekStart: number;
  /** Visible date range (inclusive). */
  range: { from: string; to: string };
  /** Update query-string parameters (`date`, `mode`, page filters); other keys are kept. */
  setParams: (patch: Record<string, string | undefined>, replace?: boolean) => void;
}

/** Calendar mode / anchor date in the URL (`?mode=week&date=YYYY-MM-DD`). Needs Suspense. */
export function useCalendarNavigation(): CalendarNavigation {
  const { locale, timeZone } = useI18n();
  const pathname = usePathname();
  const params = useSearchParams();
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);
  const weekStart = useMemo(() => weekStartFor(locale), [locale]);
  const mode: CalendarMode = params.get('mode') === 'week' ? 'week' : 'month';
  const anchor = parseAnchor(params.get('date'), today);
  const setParams = useCallback(
    (patch: Record<string, string | undefined>, replace = false) => {
      const next = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      const url = `${pathname}${qs ? `?${qs}` : ''}`;
      if (replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    },
    [pathname],
  );
  const range = useMemo(() => visibleRange(mode, anchor, weekStart), [mode, anchor, weekStart]);
  return { mode, anchor, today, weekStart, range, setParams };
}

/** Month / week switch (radio group). */
export function CalendarModeToggle({ nav }: { nav: CalendarNavigation }) {
  const { t } = useI18n();
  return (
    <div
      role="radiogroup"
      aria-label={t('issues.calendar.mode')}
      className="inline-flex items-center gap-0.5 rounded-md border border-border bg-surface-2 p-0.5"
    >
      {(['month', 'week'] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={nav.mode === m}
          onClick={() => nav.setParams({ mode: m === 'month' ? undefined : m })}
          className={cn(
            'h-7 rounded px-2 text-xs font-medium',
            nav.mode === m ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
          )}
        >
          {t(`issues.calendar.${m}`)}
        </button>
      ))}
    </div>
  );
}

function CalendarInner() {
  const { t } = useI18n();
  const { org } = useOrg();
  const params = useSearchParams();
  const nav = useCalendarNavigation();
  const teamParam = params.get('team');
  const teamId = teamParam && isUuid(teamParam) ? teamParam : undefined;
  const assigneeParam = params.get('assignee');
  const assigneeId =
    assigneeParam === 'me' || (assigneeParam && isUuid(assigneeParam)) ? assigneeParam : undefined;

  const calendar = useCalendarIssues({ ...nav.range, teamId, assigneeId });
  const teams = useTeams();
  const members = useMembers();
  const roomTeams = useMemo(
    () => (teamId ? [teamId] : (teams.data ?? []).filter((x) => !x.archivedAt).map((x) => x.id)),
    [teamId, teams.data],
  );
  useIssueRealtime(roomTeams);

  useEffect(() => {
    document.title = `${t('issues.calendar.title')} · ${org.name}`;
  }, [t, org.name]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={t('issues.calendar.title')}
        icon={<CalendarDays className="h-4 w-4" />}
        actions={<CalendarModeToggle nav={nav} />}
      />
      <IssueCalendar
        nav={nav}
        issues={calendar.issues}
        isLoading={calendar.isLoading}
        error={calendar.error}
        onRetry={() => void calendar.refetch()}
        truncated={calendar.truncated}
        filters={
          <>
            <div className="w-40">
              <Select
                aria-label={t('issues.calendar.team')}
                value={teamId ?? ANY}
                onValueChange={(v) => nav.setParams({ team: v === ANY ? undefined : v })}
                options={[
                  { value: ANY, label: t('issues.calendar.allTeams') },
                  ...(teams.data ?? [])
                    .filter((x) => !x.archivedAt)
                    .map((x) => ({ value: x.id, label: x.name })),
                ]}
              />
            </div>
            <div className="w-40">
              <Select
                aria-label={t('issues.calendar.assignee')}
                value={assigneeId ?? ANY}
                onValueChange={(v) => nav.setParams({ assignee: v === ANY ? undefined : v })}
                options={[
                  { value: ANY, label: t('issues.calendar.anyone') },
                  { value: 'me', label: t('issues.filters.me') },
                  ...(members.data ?? []).map((m) => ({ value: m.userId, label: m.name })),
                ]}
              />
            </div>
          </>
        }
      />
    </div>
  );
}

/** Non-issue content of a day (e.g. project milestones), with its text for the cell label. */
export interface CalendarDayExtra {
  content: ReactNode;
  /** Appended to the day cell's accessible name (", 1 milestone"). */
  label: string;
}

export interface IssueCalendarProps {
  nav: CalendarNavigation;
  /** Issues of the visible range (pending optimistic changes applied). */
  issues: readonly IssueSummary[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  truncated: boolean;
  /** Filter controls for the toolbar (right side). */
  filters?: ReactNode;
  /** Extra content per day (rendered before the issue chips). */
  dayExtras?: (date: string) => CalendarDayExtra | null;
  /** Show the month/week switch in the toolbar (embedded calendars without a page header). */
  modeToggle?: boolean;
}

/**
 * The calendar body: navigation toolbar, month/week grid and rescheduling (drag + keyboard).
 * Must be rendered inside an IssueActionsProvider. Data fetching is the caller's.
 */
export function IssueCalendar({
  nav,
  issues: liveIssues,
  isLoading,
  error,
  onRetry,
  truncated,
  filters,
  dayExtras,
  modeToggle = false,
}: IssueCalendarProps) {
  const { t, formatCalendarDate } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const { mode, anchor, today, weekStart, setParams } = nav;
  const mutations = useIssueMutations();
  const permissions = useIssuePermissions();

  // Freeze the data while dragging so a refetch never yanks the chip being dragged.
  const [frozen, setFrozen] = useState<readonly IssueSummary[] | null>(null);
  const issues = frozen ?? liveIssues;
  const byDate = useMemo(() => issuesByDate(issues), [issues]);

  const [focusDate, setFocusDate] = useState(anchor);
  const [lastAnchor, setLastAnchor] = useState(anchor);
  if (anchor !== lastAnchor) {
    // Navigating (toolbar, back/forward) moves the roving focus target into the new range.
    setLastAnchor(anchor);
    setFocusDate(anchor);
  }
  const [moving, setMoving] = useState<Moving | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const gridRef = useRef<HTMLDivElement>(null);
  const instructionsId = useId();

  const longDate = (d: string) =>
    formatCalendarDate(d, {
      dateStyle: undefined,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  const reschedule = (issue: IssueSummary, date: string) => {
    if (issue.dueDate === date) return;
    void mutations
      .update(issue, { dueDate: date })
      .then(() =>
        toast.success(
          t('issues.calendar.rescheduled', { identifier: issue.identifier, date: longDate(date) }),
        ),
      )
      .catch(() => undefined);
  };

  const focusCell = (date: string) => {
    requestAnimationFrame(() =>
      gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus(),
    );
  };
  const focusChip = (issueId: string) => {
    let tries = 0;
    const attempt = () => {
      const el = gridRef.current?.querySelector<HTMLElement>(
        `[data-chip="${CSS.escape(issueId)}"]`,
      );
      if (el) el.focus();
      else if (tries++ < 6) requestAnimationFrame(attempt);
    };
    requestAnimationFrame(attempt);
  };

  /** Move the focus target; navigate the calendar when it leaves the visible range. */
  const goTo = (date: string, chipId?: string) => {
    setFocusDate(date);
    const { from, to } = visibleRange(mode, anchor, weekStart);
    if (date < from || date > to) setParams({ date }, true);
    if (chipId) focusChip(chipId);
    else focusCell(date);
  };

  const onCellKeyDown = (e: KeyboardEvent<HTMLDivElement>, date: string) => {
    if (e.target !== e.currentTarget || !isGridKey(e.key)) return;
    e.preventDefault();
    goTo(stepDate(date, e.key, weekStart));
  };

  const onChipKeyDown = (e: KeyboardEvent<HTMLElement>, issue: IssueSummary, date: string) => {
    if (moving && moving.issue.id === issue.id) {
      e.preventDefault();
      if (isGridKey(e.key)) {
        const next = stepDate(moving.date, e.key, weekStart);
        setMoving({ issue, date: next });
        setAnnouncement(
          t('issues.calendar.over', { identifier: issue.identifier, date: longDate(next) }),
        );
        goTo(next, issue.id);
      } else if (e.key === ' ' || e.key === 'Enter') {
        setMoving(null);
        reschedule(issue, moving.date);
        setAnnouncement(
          t('issues.calendar.dropped', {
            identifier: issue.identifier,
            date: longDate(moving.date),
          }),
        );
        focusChip(issue.id);
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        setMoving(null);
        setAnnouncement(t('issues.calendar.cancelled', { identifier: issue.identifier }));
        if (e.key === 'Escape') goTo(date, issue.id);
      }
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      if (!permissions(issue).canUpdate) return;
      setMoving({ issue, date });
      setAnnouncement(
        t('issues.calendar.pickedUp', { identifier: issue.identifier, date: longDate(date) }),
      );
    } else if (e.key.toLowerCase() === 'o' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      router.push(orgUrl(org.slug, orgRoutes.issue(issue.identifier)));
    } else if (isGridKey(e.key)) {
      e.preventDefault();
      goTo(stepDate(date, e.key, weekStart));
    }
  };

  // While moving with the keyboard the chip is shown on its target day.
  const display = useMemo(() => {
    if (!moving) return byDate;
    const next = new Map<string, IssueSummary[]>();
    for (const [d, list] of byDate)
      next.set(
        d,
        list.filter((i) => i.id !== moving.issue.id),
      );
    next.set(moving.date, [...(next.get(moving.date) ?? []), moving.issue]);
    return next;
  }, [byDate, moving]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  const [dragging, setDragging] = useState<IssueSummary | null>(null);
  const onDragEnd = (e: DragEndEvent) => {
    const issue = dragging;
    setDragging(null);
    setFrozen(null);
    const date = e.over ? String(e.over.id).replace(/^day:/, '') : null;
    if (issue && date) reschedule(issue, date);
  };

  const weeks = mode === 'month' ? monthGrid(anchor, weekStart) : [weekRow(anchor, weekStart)];
  const title =
    mode === 'month'
      ? formatCalendarDate(`${anchor.slice(0, 7)}-01`, {
          dateStyle: undefined,
          month: 'long',
          year: 'numeric',
        })
      : `${formatCalendarDate(weeks[0]![0]!)} – ${formatCalendarDate(weeks[0]![6]!)}`;
  const tabDate = weeks.flat().includes(focusDate)
    ? focusDate
    : weeks.flat().includes(today)
      ? today
      : weeks[0]![0]!;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 sm:px-6">
        <IconButton
          label={
            mode === 'month'
              ? t('issues.calendar.previousMonth')
              : t('issues.calendar.previousWeek')
          }
          icon={<ChevronLeft className="h-4 w-4" />}
          onClick={() => setParams({ date: shiftAnchor(mode, anchor, -1) })}
        />
        <IconButton
          label={mode === 'month' ? t('issues.calendar.nextMonth') : t('issues.calendar.nextWeek')}
          icon={<ChevronRight className="h-4 w-4" />}
          onClick={() => setParams({ date: shiftAnchor(mode, anchor, 1) })}
        />
        <Button size="sm" variant="outline" onClick={() => setParams({ date: undefined })}>
          {t('issues.calendar.today')}
        </Button>
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" aria-live="polite">
          {title}
        </h2>
        {modeToggle ? <CalendarModeToggle nav={nav} /> : null}
        {filters}
      </div>
      {truncated ? (
        <p
          role="status"
          className="border-b border-border bg-warning-soft px-4 py-1.5 text-xs text-warning sm:px-6"
        >
          {t('issues.calendar.truncated')}
        </p>
      ) : null}
      {error ? (
        <div role="alert" className="flex items-center gap-3 px-6 py-3 text-sm text-danger">
          {t('issues.calendar.loadError')}
          <Button size="sm" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        </div>
      ) : null}
      <p id={instructionsId} className="sr-only">
        {t('issues.calendar.instructions')}
      </p>
      <div aria-live="assertive" role="status" className="sr-only">
        {announcement}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={dropUnderPointer}
        onDragStart={(e) => {
          const issue = issues.find((i) => i.id === e.active.id) ?? null;
          setDragging(issue);
          setFrozen(liveIssues);
          setMoving(null);
        }}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDragging(null);
          setFrozen(null);
        }}
      >
        <div className="relative min-h-0 flex-1 overflow-auto p-2 sm:p-4">
          {isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <div
              ref={gridRef}
              role="grid"
              aria-label={t('issues.calendar.gridLabel', { range: title })}
              aria-describedby={instructionsId}
              className="min-w-[44rem] overflow-hidden rounded-xl border border-border"
            >
              <div role="row" className="grid grid-cols-7 border-b border-border bg-bg-subtle">
                {weeks[0]!.map((d) => (
                  <div
                    key={d}
                    role="columnheader"
                    className="px-2 py-1.5 text-xs font-medium text-fg-muted"
                  >
                    <abbr
                      title={formatCalendarDate(d, { dateStyle: undefined, weekday: 'long' })}
                      className="no-underline"
                    >
                      {formatCalendarDate(d, { dateStyle: undefined, weekday: 'short' })}
                    </abbr>
                  </div>
                ))}
              </div>
              {weeks.map((week) => (
                <div
                  role="row"
                  key={week[0]}
                  className="grid grid-cols-7 border-b border-border last:border-b-0"
                >
                  {week.map((date) => {
                    const extra = dayExtras?.(date) ?? null;
                    const label = t('issues.calendar.dayLabel', {
                      date: longDate(date),
                      count: display.get(date)?.length ?? 0,
                    });
                    return (
                      <DayCell
                        key={date}
                        date={date}
                        issues={display.get(date) ?? []}
                        extra={extra?.content}
                        mode={mode}
                        outside={mode === 'month' && !isInMonth(date, anchor)}
                        isToday={date === today}
                        focusable={date === tabDate}
                        movingId={moving?.issue.id ?? null}
                        label={extra ? `${label}, ${extra.label}` : label}
                        dayNumber={formatCalendarDate(date, {
                          dateStyle: undefined,
                          day: 'numeric',
                        })}
                        onCellKeyDown={onCellKeyDown}
                        onChipKeyDown={onChipKeyDown}
                        onFocusDate={setFocusDate}
                        canMove={(i) => permissions(i).canUpdate}
                        slug={org.slug}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging ? (
            <ChipBody issue={dragging} className="w-48 border-accent shadow-card" />
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}

interface DayCellProps {
  date: string;
  issues: IssueSummary[];
  /** Non-issue content (e.g. milestones) shown above the issue chips. */
  extra?: ReactNode;
  mode: CalendarMode;
  outside: boolean;
  isToday: boolean;
  focusable: boolean;
  movingId: string | null;
  label: string;
  dayNumber: string;
  slug: string;
  onCellKeyDown: (e: KeyboardEvent<HTMLDivElement>, date: string) => void;
  onChipKeyDown: (e: KeyboardEvent<HTMLElement>, issue: IssueSummary, date: string) => void;
  onFocusDate: (date: string) => void;
  canMove: (issue: IssueSummary) => boolean;
}

function DayCell({
  date,
  issues,
  extra,
  mode,
  outside,
  isToday,
  focusable,
  movingId,
  label,
  dayNumber,
  slug,
  onCellKeyDown,
  onChipKeyDown,
  onFocusDate,
  canMove,
}: DayCellProps) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}` });
  const limit = mode === 'month' ? MONTH_CHIPS : Infinity;
  const shown = issues.slice(0, limit);
  const hidden = issues.slice(limit);
  const chip = (issue: IssueSummary) => (
    <IssueChip
      key={issue.id}
      issue={issue}
      date={date}
      tabbable={focusable || movingId === issue.id}
      picked={movingId === issue.id}
      disabled={!canMove(issue)}
      href={orgUrl(slug, orgRoutes.issue(issue.identifier))}
      onKeyDown={onChipKeyDown}
    />
  );
  return (
    <div
      ref={setNodeRef}
      role="gridcell"
      tabIndex={focusable ? 0 : -1}
      aria-label={label}
      aria-current={isToday ? 'date' : undefined}
      data-date={date}
      onKeyDown={(e) => onCellKeyDown(e, date)}
      onFocus={() => onFocusDate(date)}
      className={cn(
        'flex flex-col gap-1 border-r border-border p-1.5 last:border-r-0',
        mode === 'month' ? 'min-h-28' : 'min-h-[60vh]',
        outside && 'bg-bg-subtle',
        isOver && 'bg-accent-soft',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-6 w-6 items-center justify-center self-end rounded-full text-xs tabular-nums',
          isToday
            ? 'bg-accent font-semibold text-accent-fg'
            : outside
              ? 'text-fg-subtle'
              : 'text-fg-muted',
        )}
      >
        {dayNumber}
      </span>
      {extra}
      {shown.map(chip)}
      {hidden.length ? (
        <P.Root>
          <P.Trigger asChild>
            <button
              type="button"
              tabIndex={focusable ? 0 : -1}
              className="self-start rounded px-1 text-xs text-fg-muted hover:bg-surface-hover"
            >
              {t('issues.calendar.more', { count: hidden.length })}
            </button>
          </P.Trigger>
          <P.Portal>
            <P.Content
              sideOffset={4}
              collisionPadding={8}
              aria-label={label}
              className="z-50 flex w-60 flex-col gap-1 rounded-lg border border-border bg-surface p-2 shadow-card"
            >
              {issues.map(chip)}
            </P.Content>
          </P.Portal>
        </P.Root>
      ) : null}
    </div>
  );
}

function ChipBody({ issue, className }: { issue: IssueSummary; className?: string }) {
  return (
    <span
      className={cn(
        'flex min-w-0 items-center gap-1 rounded-md border border-border bg-surface px-1.5 py-1 text-xs',
        issue.state.type === 'completed' || issue.state.type === 'canceled'
          ? 'text-fg-muted line-through'
          : 'text-fg',
        className,
      )}
    >
      <StatusIcon type={issue.state.type} color={issue.state.color} decorative size={12} />
      <PriorityIcon priority={issue.priority} size={12} />
      <span className="shrink-0 font-mono text-[10px] text-fg-muted">{issue.identifier}</span>
      <span className="truncate">{issue.title}</span>
    </span>
  );
}

const IssueChip = memo(function IssueChip({
  issue,
  date,
  tabbable,
  picked,
  disabled,
  href,
  onKeyDown,
}: {
  issue: IssueSummary;
  date: string;
  tabbable: boolean;
  picked: boolean;
  disabled: boolean;
  href: string;
  onKeyDown: (e: KeyboardEvent<HTMLElement>, issue: IssueSummary, date: string) => void;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: issue.id, disabled });
  return (
    <IssueContextMenu issue={issue}>
      <a
        ref={setNodeRef}
        href={href}
        data-chip={issue.id}
        tabIndex={tabbable ? 0 : -1}
        aria-pressed={picked || undefined}
        aria-label={`${issue.identifier} ${issue.title}, ${issue.state.name}`}
        {...listeners}
        onKeyDown={(e) => onKeyDown(e, issue, date)}
        onClick={(e) => {
          e.preventDefault();
          router.push(href);
        }}
        className={cn(
          'block rounded-md outline-offset-1',
          isDragging && 'opacity-40',
          picked && 'ring-2 ring-accent',
        )}
        title={t('issues.calendar.instructions')}
      >
        <ChipBody issue={issue} />
      </a>
    </IssueContextMenu>
  );
});
