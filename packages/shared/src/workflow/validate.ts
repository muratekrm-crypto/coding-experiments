import type { WorkflowStateType } from '../domain/constants';

/**
 * Validation for a team's workflow configuration. Used by the server before persisting any
 * workflow change (create / update / reorder / delete state) and by the settings UI for
 * immediate feedback.
 */
export interface WorkflowStateInput {
  id?: string;
  name: string;
  type: WorkflowStateType;
  color: string;
  position: number;
  isDefault: boolean;
}

export type WorkflowViolation =
  | { code: 'empty' }
  | { code: 'too_many_states'; max: number }
  | { code: 'missing_group'; group: 'initial' | 'started' | 'completed' | 'canceled' }
  | { code: 'default_count'; count: number }
  | { code: 'default_not_initial' }
  | { code: 'duplicate_name'; name: string }
  | { code: 'invalid_name'; name: string }
  | { code: 'invalid_color'; color: string };

export const MAX_WORKFLOW_STATES = 40;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const INITIAL_STATE_TYPES: readonly WorkflowStateType[] = ['backlog', 'unstarted'];

export function validateWorkflow(states: readonly WorkflowStateInput[]): WorkflowViolation[] {
  const violations: WorkflowViolation[] = [];
  if (states.length === 0) return [{ code: 'empty' }];
  if (states.length > MAX_WORKFLOW_STATES)
    violations.push({ code: 'too_many_states', max: MAX_WORKFLOW_STATES });

  const types = new Set(states.map((s) => s.type));
  if (!types.has('backlog') && !types.has('unstarted'))
    violations.push({ code: 'missing_group', group: 'initial' });
  if (!types.has('started')) violations.push({ code: 'missing_group', group: 'started' });
  if (!types.has('completed')) violations.push({ code: 'missing_group', group: 'completed' });
  if (!types.has('canceled')) violations.push({ code: 'missing_group', group: 'canceled' });

  const defaults = states.filter((s) => s.isDefault);
  if (defaults.length !== 1) violations.push({ code: 'default_count', count: defaults.length });
  else if (!INITIAL_STATE_TYPES.includes(defaults[0]!.type))
    violations.push({ code: 'default_not_initial' });

  const seen = new Set<string>();
  for (const s of states) {
    const name = s.name.trim();
    if (name.length === 0 || name.length > 40)
      violations.push({ code: 'invalid_name', name: s.name });
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) violations.push({ code: 'duplicate_name', name });
    seen.add(key);
    if (!COLOR_RE.test(s.color)) violations.push({ code: 'invalid_color', color: s.color });
  }
  return violations;
}

/** Canonical display order: by group (backlog → canceled), then position. */
const GROUP_ORDER: Record<WorkflowStateType, number> = {
  backlog: 0,
  unstarted: 1,
  started: 2,
  completed: 3,
  canceled: 4,
};

export function sortWorkflowStates<
  T extends Pick<WorkflowStateInput, 'type' | 'position' | 'name'>,
>(states: readonly T[]): T[] {
  return [...states].sort(
    (a, b) =>
      GROUP_ORDER[a.type] - GROUP_ORDER[b.type] ||
      a.position - b.position ||
      a.name.localeCompare(b.name),
  );
}

export const DEFAULT_WORKFLOW: readonly Omit<WorkflowStateInput, 'id'>[] = [
  { name: 'Backlog', type: 'backlog', color: '#94a3b8', position: 0, isDefault: true },
  { name: 'Todo', type: 'unstarted', color: '#64748b', position: 0, isDefault: false },
  { name: 'In Progress', type: 'started', color: '#eab308', position: 0, isDefault: false },
  { name: 'In Review', type: 'started', color: '#8b5cf6', position: 1, isDefault: false },
  { name: 'Done', type: 'completed', color: '#22c55e', position: 0, isDefault: false },
  { name: 'Canceled', type: 'canceled', color: '#ef4444', position: 0, isDefault: false },
];

/**
 * Compute a fractional position between two neighbours for drag-and-drop ordering.
 * Uses midpoints so a single row update suffices; callers renormalize when gaps get tiny.
 */
export function positionBetween(before: number | null, after: number | null): number {
  if (before === null && after === null) return 0;
  if (before === null) return (after as number) - 1;
  if (after === null) return before + 1;
  return (before + after) / 2;
}

export function needsRebalance(before: number | null, after: number | null): boolean {
  if (before === null || after === null) return false;
  return Math.abs(after - before) < 1e-9;
}
