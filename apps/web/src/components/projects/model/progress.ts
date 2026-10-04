import { DEFAULT_WORKFLOW, type WorkflowStateType } from '@nexus/shared';
import type { Progress } from '@/lib/api/projects';

/**
 * Progress breakdown for bars and legends. Scope = backlog + todo + in progress + done
 * (canceled issues are out of scope, as on the server, and only reported separately).
 */
export const SCOPE_TYPES = ['completed', 'started', 'unstarted', 'backlog'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export interface ProgressSegment {
  type: ScopeType;
  count: number;
  /** Share of the scope, 0–100 (segments of a non-empty scope sum to exactly 100). */
  percent: number;
}

/**
 * Segments in display order with whole-number shares that always add up to 100 (largest
 * remainder method), so stacked bars never overflow or leave a gap.
 */
export function progressSegments(p: Pick<Progress, 'scopeByState'>): ProgressSegment[] {
  const counts = SCOPE_TYPES.map((type) => ({ type, count: Math.max(0, p.scopeByState[type]) }));
  const total = counts.reduce((s, c) => s + c.count, 0);
  if (total === 0) return counts.map((c) => ({ ...c, percent: 0 }));
  const raw = counts.map((c) => (c.count / total) * 100);
  const floors = raw.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    floors[i]! += 1;
    rest -= 1;
  }
  return counts.map((c, i) => ({ ...c, percent: floors[i]! }));
}

/** Completion percentage (same rounding as the server). */
export function completionPercent(completed: number, total: number): number {
  return total > 0 ? Math.round((100 * Math.min(completed, total)) / total) : 0;
}

/** Remaining (not done) issues in scope. */
export function remaining(p: Pick<Progress, 'total' | 'completed'>): number {
  return Math.max(0, p.total - p.completed);
}

export const STATE_TYPE_ORDER: readonly WorkflowStateType[] = [
  'backlog',
  'unstarted',
  'started',
  'completed',
  'canceled',
];

/**
 * Icon color per status type (the default workflow's colors): status icons draw a white check
 * or cross on a filled circle, which needs a real color in both themes (not currentColor).
 */
export const STATE_TYPE_COLOR: Record<WorkflowStateType, string> = Object.fromEntries(
  STATE_TYPE_ORDER.map((type) => [type, DEFAULT_WORKFLOW.find((s) => s.type === type)!.color]),
) as Record<WorkflowStateType, string>;
