'use client';

import {
  closestCorners,
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useQueryClient } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { orgRoutes, orgUrl, todayInTimeZone } from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';
import { Button, IconButton } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import {
  pendingOpsFor,
  stateSummary,
  useIssueMutations,
  useTeamsStates,
  type IssueSummary,
} from '@/lib/api/issues';
import { useWorkflowStates } from '@/lib/api/org-data';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { useIssuePermissions } from '../actions/issue-actions';
import { AssigneeAvatar, PriorityIcon, StatusIcon } from '../display';
import { NONE_KEY, priorityKey, type ViewColumn } from '../issue-model';
import { openQuickCreate } from '../quick-create-bus';
import { resolveStatusChoice } from '../pickers/status-choices';
import type { Swimlane } from '../view-state';
import { BoardCard, CardBody } from './board-card';
import {
  buildBoard,
  buildColumns,
  emptyColumnIds,
  focusStep,
  isNoopMove,
  keyboardStep,
  locate,
  moveCard,
  planDrop,
  cardAt,
  type BoardColumn,
  type BoardLane,
  type BoardLayout,
  type CardPosition,
  type ColumnMode,
  type KeyboardMove,
  type MoveKey,
} from './board-model';

type WorkflowState = workflowsContract.WorkflowState;

const VIRTUALIZE_AT = 40;
const KEYS: Record<string, MoveKey> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Home: 'home',
  End: 'end',
};
const colDropId = (laneId: string, columnId: string) => `col::${laneId}::${columnId}`;

export interface BoardProps {
  /** Issues to show (pending optimistic changes applied). */
  issues: readonly IssueSummary[];
  /** Team board: columns are the team's workflow states. Otherwise columns are status types. */
  teamId?: string | null;
  swimlane?: Swimlane;
  hideEmpty?: boolean;
  /** Card properties to show. */
  properties: readonly ViewColumn[];
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  label?: string;
}

type DragState = { kind: 'pointer'; issueId: string; frozen: BoardLayout; preview: BoardLayout };
type KeyState = { kind: 'keyboard'; frozen: BoardLayout; move: KeyboardMove };

/**
 * Kanban board. Columns: the team's workflow states (ordered by type, then position) or, for
 * cross-team issue sets, the five status types. Drag (pointer/touch) or keyboard-move cards;
 * drops call POST …/move with a neighbour anchor and are applied optimistically (rolled back
 * with a toast on failure). While a card is being moved the board renders a frozen snapshot,
 * so realtime refetches never yank the card; the live data shows again after the drop.
 */
export function Board({
  issues,
  teamId,
  swimlane = 'none',
  hideEmpty = false,
  properties,
  isLoading,
  error,
  onRetry,
  label,
}: BoardProps) {
  const { t, timeZone } = useI18n();
  const router = useRouter();
  const { org } = useOrg();
  const qc = useQueryClient();
  const mutations = useIssueMutations();
  const permissions = useIssuePermissions();
  const instructionsId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const mode: ColumnMode = teamId ? 'state' : 'stateType';

  const teamStates = useWorkflowStates(teamId);
  const teamIds = useMemo(() => [...new Set(issues.map((i) => i.team.id))], [issues]);
  const crossStates = useTeamsStates(mode === 'stateType' ? teamIds : []);
  const columns = useMemo(() => buildColumns(mode, teamStates.data), [mode, teamStates.data]);
  const live = useMemo(
    () => buildBoard(issues, columns, mode, swimlane),
    [issues, columns, mode, swimlane],
  );
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);

  const [drag, setDrag] = useState<DragState | null>(null);
  const [keyMove, setKeyMove] = useState<KeyState | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const layout: BoardLayout = drag
    ? drag.preview
    : keyMove
      ? moveCard(keyMove.frozen, keyMove.move.issueId, keyMove.move.target)
      : live;

  const columnName = useCallback(
    (c: BoardColumn | undefined) => (c ? (c.name ?? t(`issues.stateTypes.${c.type}`)) : ''),
    [t],
  );

  /** The workflow state a card would move into for a column (null: not possible). */
  const targetState = useCallback(
    (issue: IssueSummary, column: BoardColumn): WorkflowState | null => {
      if (column.state) return column.state.teamId === issue.team.id ? column.state : null;
      const states = crossStates.byTeam.get(issue.team.id) ?? [];
      if (issue.state.type === column.type)
        return states.find((s) => s.id === issue.state.id) ?? null;
      return resolveStatusChoice(`${column.type}::`, states);
    },
    [crossStates.byTeam],
  );

  const describe = (l: BoardLayout, pos: CardPosition) => {
    const lane = l.lanes.find((x) => x.id === pos.laneId);
    return {
      column: columnName(l.columns.find((c) => c.id === pos.columnId)),
      position: pos.index + 1,
      total: lane?.cells[pos.columnId]?.length ?? 1,
    };
  };

  /** Commit a move computed on `final` (the layout with the card at its new place). */
  const commit = (
    issue: IssueSummary,
    origin: CardPosition,
    final: BoardLayout,
  ): 'moved' | 'noop' | 'blocked' => {
    const to = locate(final, issue.id);
    if (!to || isNoopMove(origin, to)) return 'noop';
    const column = final.columns.find((c) => c.id === to.columnId)!;
    const target = targetState(issue, column);
    if (!target) {
      setAnnouncement(
        t('issues.board.notAllowed', { identifier: issue.identifier, column: columnName(column) }),
      );
      return 'blocked';
    }
    const store = pendingOpsFor(qc);
    const cell = final.lanes.find((l) => l.id === to.laneId)!.cells[to.columnId]!;
    const plan = planDrop(
      cell,
      issue.id,
      (c) =>
        c.id !== issue.id &&
        c.team.id === issue.team.id &&
        c.state.id === target.id &&
        !c.archivedAt &&
        !store.has(c.id),
    );
    void mutations
      .move(
        issue,
        {
          stateId: target.id,
          ...(plan.beforeIssueId ? { beforeIssueId: plan.beforeIssueId } : {}),
          ...(plan.afterIssueId ? { afterIssueId: plan.afterIssueId } : {}),
        },
        { state: stateSummary(target), sortOrder: plan.sortOrder },
      )
      .catch(() => undefined);
    return 'moved';
  };

  // ------------------------------------------------------------------------ pointer drag
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    setKeyMove(null);
    setDrag({ kind: 'pointer', issueId: String(active.id), frozen: live, preview: live });
  };

  const overPosition = (l: BoardLayout, e: DragOverEvent | DragEndEvent): CardPosition | null => {
    const { active, over } = e;
    if (!over) return null;
    const from = locate(l, String(active.id));
    if (!from) return null;
    const overId = String(over.id);
    if (overId.startsWith('col::')) {
      const [, laneId, columnId] = overId.split('::') as [string, string, string];
      if (laneId !== from.laneId) return null;
      const size = l.lanes
        .find((x) => x.id === laneId)!
        .cells[columnId]!.filter((c) => c.id !== active.id).length;
      return { laneId, columnId, index: size };
    }
    const at = locate(l, overId);
    if (!at || at.laneId !== from.laneId) return null;
    if (at.columnId === from.columnId) return { ...at };
    const translated = active.rect.current.translated;
    const below = translated && translated.top > over.rect.top + over.rect.height / 2;
    return { ...at, index: at.index + (below ? 1 : 0) };
  };

  const onDragOver = (e: DragOverEvent) => {
    setDrag((d) => {
      if (!d) return d;
      const from = locate(d.preview, d.issueId);
      const to = overPosition(d.preview, e);
      if (!from || !to || to.columnId === from.columnId) return d;
      return { ...d, preview: moveCard(d.preview, d.issueId, to) };
    });
  };

  const onDragEnd = (e: DragEndEvent) => {
    const d = drag;
    setDrag(null);
    if (!d) return;
    const issue = issues.find((i) => i.id === d.issueId);
    const origin = locate(d.frozen, d.issueId);
    const to = overPosition(d.preview, e);
    if (!issue || !origin) return;
    const final = to ? moveCard(d.preview, d.issueId, to) : d.preview;
    const pos = locate(final, d.issueId);
    if (commit(issue, origin, final) === 'moved' && pos) {
      setAnnouncement(
        t('issues.board.dropped', { identifier: issue.identifier, ...describe(final, pos) }),
      );
    }
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const issue = issues.find((i) => i.id === active.id);
      const pos = issue ? locate(live, issue.id) : null;
      return issue && pos
        ? t('issues.board.pickedUp', { identifier: issue.identifier, ...describe(live, pos) })
        : undefined;
    },
    onDragOver: ({ active }) => {
      const issue = issues.find((i) => i.id === active.id);
      const pos = drag && issue ? locate(drag.preview, issue.id) : null;
      return issue && pos && drag
        ? t('issues.board.over', { identifier: issue.identifier, ...describe(drag.preview, pos) })
        : undefined;
    },
    onDragEnd: () => undefined,
    onDragCancel: ({ active }) => {
      const issue = issues.find((i) => i.id === active.id);
      return issue ? t('issues.board.cancelled', { identifier: issue.identifier }) : undefined;
    },
  };

  // --------------------------------------------------------------------------- keyboard
  const focusCard = useCallback((issueId: string) => {
    let tries = 0;
    const attempt = () => {
      const el = rootRef.current?.querySelector<HTMLElement>(
        `[data-issue-id="${CSS.escape(issueId)}"]`,
      );
      if (el) {
        el.focus({ preventScroll: false });
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else if (tries++ < 6) requestAnimationFrame(attempt);
    };
    requestAnimationFrame(attempt);
  }, []);

  // Cancel a keyboard move when the user clicks elsewhere.
  useEffect(() => {
    if (!keyMove) return;
    const onPointer = (e: PointerEvent) => {
      if (
        !(e.target as Element | null)?.closest?.(
          `[data-issue-id="${CSS.escape(keyMove.move.issueId)}"]`,
        )
      ) {
        setKeyMove(null);
      }
    };
    document.addEventListener('pointerdown', onPointer, true);
    return () => document.removeEventListener('pointerdown', onPointer, true);
  }, [keyMove]);

  // The keyboard handler is memoized for the cards: it reads everything else through this ref.
  const latest = useRef({ layout, keyMove, live, commit, describe });
  useEffect(() => {
    latest.current = { layout, keyMove, live, commit, describe };
  });

  const onCardKeyDown = useCallback(
    (issue: IssueSummary, e: KeyboardEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget) return;
      const { layout: l, keyMove: km, live: lv, commit, describe } = latest.current;
      const key = KEYS[e.key];
      if (km && km.move.issueId === issue.id) {
        e.preventDefault();
        if (key) {
          const next = keyboardStep(km.frozen, km.move, key);
          setKeyMove({ ...km, move: next });
          const preview = moveCard(km.frozen, issue.id, next.target);
          setAnnouncement(
            t('issues.board.over', {
              identifier: issue.identifier,
              ...describe(preview, next.target),
            }),
          );
          focusCard(issue.id);
        } else if (e.key === ' ' || e.key === 'Enter') {
          const final = moveCard(km.frozen, issue.id, km.move.target);
          setKeyMove(null);
          const outcome = commit(issue, km.move.origin, final);
          if (outcome === 'moved')
            setAnnouncement(
              t('issues.board.dropped', {
                identifier: issue.identifier,
                ...describe(final, km.move.target),
              }),
            );
          // 'blocked' already announced why the column does not accept the issue.
          else if (outcome === 'noop')
            setAnnouncement(t('issues.board.cancelled', { identifier: issue.identifier }));
          focusCard(issue.id);
        } else if (e.key === 'Escape' || e.key === 'Tab') {
          setKeyMove(null);
          setAnnouncement(t('issues.board.cancelled', { identifier: issue.identifier }));
          if (e.key === 'Escape') focusCard(issue.id);
        }
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        if (!permissions(issue).canUpdate) return;
        const origin = locate(lv, issue.id);
        if (!origin) return;
        setKeyMove({
          kind: 'keyboard',
          frozen: lv,
          move: { issueId: issue.id, origin, target: origin },
        });
        setAnnouncement(
          t('issues.board.pickedUp', { identifier: issue.identifier, ...describe(lv, origin) }),
        );
        return;
      }
      if (e.key.toLowerCase() === 'o' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        router.push(orgUrl(org.slug, orgRoutes.issue(issue.identifier)));
        return;
      }
      if (key) {
        const from = locate(l, issue.id);
        const next = from ? focusStep(l, from, key) : null;
        const target = next ? cardAt(l, next) : undefined;
        if (target) {
          e.preventDefault();
          setFocusedId(target.id);
          focusCard(target.id);
        }
      }
    },
    // Layout, move state, commit and describe are read through `latest` (fresh every render).
    [t, focusCard, permissions, router, org.slug],
  );
  const onCardFocus = useCallback((issueId: string) => setFocusedId(issueId), []);
  const canUpdate = useCallback((i: IssueSummary) => permissions(i).canUpdate, [permissions]);
  const onOpen = useCallback(
    (issue: IssueSummary) => router.push(orgUrl(org.slug, orgRoutes.issue(issue.identifier))),
    [router, org.slug],
  );

  if (isLoading || (mode === 'state' && teamStates.isLoading)) {
    return (
      <div className="flex gap-3 overflow-hidden p-4" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-64 w-72 shrink-0" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-center text-sm">
        <p className="text-danger">{t('issues.loadError')}</p>
        {onRetry ? (
          <Button size="sm" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        ) : null}
      </div>
    );
  }

  const empty = hideEmpty && !drag && !keyMove ? emptyColumnIds(layout) : new Set<string>();
  const visibleColumns = layout.columns.filter((c) => !empty.has(c.id));
  const firstCard = layout.lanes.flatMap((lane) =>
    visibleColumns.flatMap((c) => lane.cells[c.id] ?? []),
  )[0];
  const tabId =
    focusedId && issues.some((i) => i.id === focusedId) ? focusedId : (firstCard?.id ?? null);
  const activeIssue = drag ? issues.find((i) => i.id === drag.issueId) : undefined;
  const lanes = swimlane !== 'none';

  return (
    <div
      ref={rootRef}
      className="flex min-h-0 flex-1 flex-col"
      aria-label={label ?? t('issues.board.label')}
      role="region"
    >
      <p id={instructionsId} className="sr-only">
        {t('issues.board.instructions')}
      </p>
      <div aria-live="assertive" role="status" className="sr-only">
        {announcement}
      </div>
      {empty.size > 0 ? (
        <p className="px-4 pt-2 text-xs text-fg-muted sm:px-6">
          {t('issues.board.hiddenColumns', { count: empty.size })}
        </p>
      ) : null}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDrag(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t('issues.board.instructions') },
        }}
      >
        {/* Positioned: absolutely positioned descendants (sr-only text) are clipped here too. */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-auto">
          <div className="flex min-h-0 w-max min-w-full flex-1 flex-col gap-3 p-3 sm:px-6">
            {layout.lanes.map((lane) => (
              <section
                key={lane.id}
                className={cn('flex flex-col gap-2', !lanes && 'min-h-0 flex-1')}
              >
                {lanes ? <LaneHeader lane={lane} columns={visibleColumns} /> : null}
                <div className={cn('flex gap-3', !lanes && 'min-h-0 flex-1')}>
                  {visibleColumns.map((column) => (
                    <BoardColumnView
                      key={column.id}
                      lane={lane}
                      column={column}
                      name={columnName(column)}
                      cards={lane.cells[column.id] ?? []}
                      showHeader={!lanes || lane === layout.lanes[0]}
                      fill={!lanes}
                      teamId={teamId ?? null}
                      properties={properties}
                      today={today}
                      tabId={tabId}
                      pickedId={keyMove?.move.issueId ?? null}
                      instructionsId={instructionsId}
                      canUpdate={canUpdate}
                      showState={mode === 'stateType'}
                      onCardKeyDown={onCardKeyDown}
                      onCardFocus={onCardFocus}
                      onOpen={onOpen}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {activeIssue ? (
            <div className="w-72 rotate-1 cursor-grabbing rounded-lg border border-accent bg-surface p-2.5 shadow-card">
              <CardBody
                issue={activeIssue}
                properties={properties}
                today={today}
                showState={mode === 'stateType'}
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function LaneHeader({ lane, columns }: { lane: BoardLane; columns: readonly BoardColumn[] }) {
  const { t } = useI18n();
  const count = columns.reduce((n, c) => n + (lane.cells[c.id]?.length ?? 0), 0);
  const name =
    lane.id === NONE_KEY
      ? lane.kind === 'assignee'
        ? t('issues.none.assignee')
        : t('issues.none.project')
      : lane.kind === 'priority'
        ? t(`issues.priorities.${priorityKey(lane.priority ?? 0)}`)
        : (lane.name ?? '');
  return (
    <h2 className="sticky left-0 flex items-center gap-2 text-sm font-medium">
      {lane.kind === 'assignee' ? (
        <AssigneeAvatar user={lane.user ?? null} size={18} decorative />
      ) : null}
      {lane.kind === 'priority' ? <PriorityIcon priority={lane.priority ?? 0} /> : null}
      <span>{name}</span>
      <span className="text-xs font-normal text-fg-muted">{t('issues.count', { count })}</span>
    </h2>
  );
}

interface ColumnViewProps {
  lane: BoardLane;
  column: BoardColumn;
  name: string;
  cards: readonly IssueSummary[];
  showHeader: boolean;
  fill: boolean;
  teamId: string | null;
  properties: readonly ViewColumn[];
  today: string;
  tabId: string | null;
  pickedId: string | null;
  instructionsId: string;
  canUpdate: (issue: IssueSummary) => boolean;
  showState: boolean;
  onCardKeyDown: (issue: IssueSummary, e: KeyboardEvent<HTMLDivElement>) => void;
  onCardFocus: (issueId: string) => void;
  onOpen: (issue: IssueSummary) => void;
}

const BoardColumnView = memo(function BoardColumnView(props: ColumnViewProps) {
  const { lane, column, name, cards, showHeader, fill, teamId } = props;
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: colDropId(lane.id, column.id) });
  const ids = useMemo(() => cards.map((c) => c.id), [cards]);
  return (
    <section
      aria-label={t('issues.board.columnLabel', { name, count: cards.length })}
      className={cn(
        'flex w-[min(18rem,calc(100vw-3rem))] shrink-0 flex-col rounded-xl bg-bg-subtle',
        fill && 'min-h-0',
        isOver && 'ring-2 ring-accent/40',
      )}
    >
      {showHeader ? (
        <header className="flex items-center gap-2 px-3 pb-1 pt-2.5">
          <StatusIcon type={column.type} color={column.color} decorative />
          {fill ? (
            <h2 className="truncate text-sm font-medium">{name}</h2>
          ) : (
            <h3 className="truncate text-sm font-medium">{name}</h3>
          )}
          <span className="text-xs tabular-nums text-fg-muted" aria-hidden="true">
            {cards.length}
          </span>
          {teamId && column.state ? (
            <IconButton
              label={t('issues.board.addToColumn', { name })}
              icon={<Plus className="h-3.5 w-3.5" />}
              size="icon-sm"
              className="ml-auto"
              onClick={() => openQuickCreate({ teamId, stateId: column.state!.id })}
            />
          ) : null}
        </header>
      ) : null}
      <SortableContext
        id={colDropId(lane.id, column.id)}
        items={ids}
        strategy={verticalListSortingStrategy}
      >
        <ColumnBody {...props} setNodeRef={setNodeRef} />
      </SortableContext>
    </section>
  );
});

function ColumnBody({
  lane,
  column,
  cards,
  fill,
  properties,
  today,
  tabId,
  pickedId,
  instructionsId,
  canUpdate,
  showState,
  onCardKeyDown,
  onCardFocus,
  onOpen,
  setNodeRef,
}: ColumnViewProps & { setNodeRef: (el: HTMLElement | null) => void }) {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const virtual = fill && cards.length > VIRTUALIZE_AT;
  // React Compiler is not enabled; cards are memoized by hand.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: virtual ? cards.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 96,
    overscan: 6,
    getItemKey: (i) => cards[i]?.id ?? i,
  });
  const card = (issue: IssueSummary) => (
    <BoardCard
      issue={issue}
      laneId={lane.id}
      columnId={column.id}
      properties={properties}
      today={today}
      focusable={tabId === issue.id}
      picked={pickedId === issue.id}
      instructionsId={instructionsId}
      disabled={!canUpdate(issue)}
      showState={showState}
      onKeyDown={onCardKeyDown}
      onFocus={onCardFocus}
      onOpen={onOpen}
    />
  );
  const setRefs = (el: HTMLDivElement | null) => {
    scrollRef.current = el;
    setNodeRef(el);
  };
  if (cards.length === 0) {
    return (
      <div ref={setRefs} className="flex min-h-20 flex-1 items-start px-2 pb-2">
        <p className="w-full rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-fg-subtle">
          {t('issues.board.emptyColumn')}
        </p>
      </div>
    );
  }
  if (!virtual) {
    return (
      <div
        ref={setRefs}
        role="list"
        className={cn('flex flex-col gap-2 px-2 pb-2', fill && 'min-h-0 flex-1 overflow-y-auto')}
      >
        {cards.map((issue) => (
          <div role="listitem" key={issue.id}>
            {card(issue)}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div ref={setRefs} className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
      <div role="list" className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => (
          <div
            role="listitem"
            key={item.key}
            data-index={item.index}
            ref={virtualizer.measureElement}
            className="absolute left-0 top-0 w-full pb-2"
            style={{ transform: `translateY(${item.start}px)` }}
          >
            {card(cards[item.index]!)}
          </div>
        ))}
      </div>
    </div>
  );
}
