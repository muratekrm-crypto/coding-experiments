import {
  compareDateOnly,
  isValidDateOnly,
  needsRebalance,
  nextOccurrence,
  positionBetween,
  sortWorkflowStates,
  type CursorValue,
  type IssuePriority,
  type IssueRelationType,
  type RecurrenceRule,
  type WorkflowStateType,
} from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';

type IssueRelationDirection = issuesContract.IssueRelationDirection;
type IssueSort = issuesContract.IssueSort;

/**
 * Pure rules of the issues module (no I/O) — unit/property tested in logic.test.ts.
 */

// ------------------------------------------------------------------------- state lifecycle

export interface LifecycleTimestamps {
  startedAt: Date | null;
  completedAt: Date | null;
  canceledAt: Date | null;
}

/**
 * Timestamps after entering a state of `type`. startedAt is kept once set while the issue
 * stays started/completed/canceled; moving back to backlog/unstarted clears everything.
 */
export function lifecycleFor(
  previous: LifecycleTimestamps,
  type: WorkflowStateType,
  now: Date,
): LifecycleTimestamps {
  switch (type) {
    case 'backlog':
    case 'unstarted':
      return { startedAt: null, completedAt: null, canceledAt: null };
    case 'started':
      return { startedAt: previous.startedAt ?? now, completedAt: null, canceledAt: null };
    case 'completed':
      return {
        startedAt: previous.startedAt ?? now,
        completedAt: previous.completedAt ?? now,
        canceledAt: null,
      };
    case 'canceled':
      return {
        startedAt: previous.startedAt,
        completedAt: null,
        canceledAt: previous.canceledAt ?? now,
      };
  }
}

// ---------------------------------------------------------------------------- team moves

export interface StateLike {
  id: string;
  name: string;
  type: WorkflowStateType;
  position: number;
  isDefault: boolean;
}

/**
 * Pick the target team's state for an issue moved from a state of `type`: the first state of
 * the same type in canonical order, otherwise the team's default (then the first state).
 */
export function mapStateByType<T extends StateLike>(
  targetStates: readonly T[],
  type: WorkflowStateType,
): T | null {
  const ordered = sortWorkflowStates(targetStates);
  return (
    ordered.find((s) => s.type === type) ?? ordered.find((s) => s.isDefault) ?? ordered[0] ?? null
  );
}

// ------------------------------------------------------------------------------ ordering

export const REBALANCE_STEP = 1024;

/** Sort order for a newly created issue: newest first in its column without reading the column. */
export const initialSortOrder = (issueNumber: number): number => -issueNumber;

/**
 * Position strictly between two neighbours, or null when the gap has collapsed (the caller
 * must then renumber the column). Floating point midpoints can round onto a neighbour when the
 * gap is a single ulp, which `needsRebalance` alone does not catch.
 */
export function positionInGap(before: number | null, after: number | null): number | null {
  if (needsRebalance(before, after)) return null;
  if (before !== null && after !== null && before > after) return null;
  const pos = positionBetween(before, after);
  if (!Number.isFinite(pos)) return null;
  if (before !== null && !(pos > before)) return null;
  if (after !== null && !(pos < after)) return null;
  return pos;
}

/**
 * Renumber a column: `orderedIds` (already in the desired order) get evenly spaced positions.
 */
export function rebalancedPositions(orderedIds: readonly string[]): Map<string, number> {
  return new Map(orderedIds.map((id, i) => [id, (i + 1) * REBALANCE_STEP]));
}

/** Insert `movedId` into `columnIds` (which must not contain it) at `index`. */
export function insertAt(columnIds: readonly string[], movedId: string, index: number): string[] {
  const i = Math.max(0, Math.min(index, columnIds.length));
  return [...columnIds.slice(0, i), movedId, ...columnIds.slice(i)];
}

// ------------------------------------------------------------------------------ relations

/** Normalize a relation requested from `sourceId`'s point of view to the stored direction. */
export function normalizeRelation(
  sourceId: string,
  targetId: string,
  type: IssueRelationDirection,
): { issueId: string; relatedIssueId: string; type: IssueRelationType } {
  switch (type) {
    case 'blocks':
    case 'relates':
    case 'duplicates':
      return { issueId: sourceId, relatedIssueId: targetId, type };
    case 'blocked_by':
      return { issueId: targetId, relatedIssueId: sourceId, type: 'blocks' };
    case 'duplicated_by':
      return { issueId: targetId, relatedIssueId: sourceId, type: 'duplicates' };
  }
}

/** How a stored relation reads from `viewpointId` (one of its two ends). */
export function relationDirection(
  row: { issueId: string; relatedIssueId: string; type: IssueRelationType },
  viewpointId: string,
): { direction: IssueRelationDirection; otherId: string } {
  const outgoing = row.issueId === viewpointId;
  const otherId = outgoing ? row.relatedIssueId : row.issueId;
  if (row.type === 'relates' || outgoing) return { direction: row.type, otherId };
  return { direction: row.type === 'blocks' ? 'blocked_by' : 'duplicated_by', otherId };
}

// ------------------------------------------------------------------------------ sorting

/** Sort rank of "no priority" (0): after Low (4), so urgent (1) comes first and unset last. */
const NO_PRIORITY_RANK = 5;

export const priorityRank = (p: number): number => (p === 0 ? NO_PRIORITY_RANK : p);

export const rankToPriority = (rank: number): IssuePriority =>
  (rank === NO_PRIORITY_RANK ? 0 : rank) as IssuePriority;

/** Sentinels that place issues without a due date last in both sort directions. */
export const NO_DUE_ASC = '9999-12-31';
export const NO_DUE_DESC = '1000-01-01';

/** Validate a decoded cursor key against the active sort (cursors are untrusted input). */
export function isValidCursorKey(sort: IssueSort, k: CursorValue): boolean {
  switch (sort) {
    case 'updatedAt':
    case 'createdAt':
      return typeof k === 'string' && k.length <= 64 && !Number.isNaN(Date.parse(k));
    case 'priority':
      return typeof k === 'number' && Number.isInteger(k) && k >= 1 && k <= NO_PRIORITY_RANK;
    case 'dueDate':
      return (
        typeof k === 'string' &&
        (k === NO_DUE_ASC || k === NO_DUE_DESC || (isValidDateOnly(k) && k >= '1900-01-01'))
      );
    case 'sortOrder':
      return typeof k === 'number' && Number.isFinite(k);
    case 'number':
      return typeof k === 'number' && Number.isInteger(k) && k >= 0;
  }
}

// ----------------------------------------------------------------------------- recurrence

/** First date on which a new instance is created after setting `rule` on `today`. */
export function initialNextDate(rule: RecurrenceRule, today: string): string | null {
  return nextOccurrence(rule, today);
}

/**
 * The next scheduled date after creating the instance for `occurrence`. Missed occurrences
 * (scheduler downtime) are skipped rather than replayed, so a stale schedule creates at most
 * one catch-up instance and never schedules a date in the past.
 */
export function advanceRecurrence(
  rule: RecurrenceRule,
  occurrence: string,
  today: string,
): string | null {
  const after = compareDateOnly(occurrence, today) > 0 ? occurrence : today;
  return nextOccurrence(rule, after);
}

/** UTC calendar date of an instant (scheduler "today"). */
export const utcDate = (now: Date): string => now.toISOString().slice(0, 10);
