import {
  INITIAL_STATE_TYPES,
  validateWorkflow,
  WORKFLOW_STATE_TYPES,
  type WorkflowStateType,
  type WorkflowViolation,
} from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';

/**
 * Pure workflow-editor logic: grouping, reorder computation (keyboard and drag), the optimistic
 * result of a reorder, and client-side validation of planned changes (the server re-validates
 * the same rules with `validateWorkflow`).
 */
export type WorkflowState = workflowsContract.WorkflowState;

export interface StateGroup {
  type: WorkflowStateType;
  states: WorkflowState[];
}

const byPosition = (a: WorkflowState, b: WorkflowState) =>
  a.position - b.position || a.name.localeCompare(b.name);

/** Every type group in canonical order (backlog → canceled), including empty ones. */
export function groupStates(states: readonly WorkflowState[]): StateGroup[] {
  return WORKFLOW_STATE_TYPES.map((type) => ({
    type,
    states: states.filter((s) => s.type === type).sort(byPosition),
  }));
}

/** Flattened canonical order of state ids (what the reorder endpoint expects). */
export function canonicalOrder(states: readonly WorkflowState[]): string[] {
  return groupStates(states).flatMap((g) => g.states.map((s) => s.id));
}

/**
 * Move `stateId` within its type group to `toIndex` (clamped). Returns the full ordered id list
 * for the reorder endpoint, or null when nothing changes.
 */
export function moveWithinGroup(
  states: readonly WorkflowState[],
  stateId: string,
  toIndex: number,
): string[] | null {
  const groups = groupStates(states);
  const group = groups.find((g) => g.states.some((s) => s.id === stateId));
  if (!group) return null;
  const from = group.states.findIndex((s) => s.id === stateId);
  const target = Math.max(0, Math.min(group.states.length - 1, toIndex));
  if (from === target) return null;
  const reordered = [...group.states];
  const [moved] = reordered.splice(from, 1);
  reordered.splice(target, 0, moved!);
  return groups.flatMap((g) => (g === group ? reordered : g.states).map((s) => s.id));
}

/** Keyboard reordering: one step up (-1) or down (+1) within the group. */
export function moveByStep(
  states: readonly WorkflowState[],
  stateId: string,
  step: -1 | 1,
): string[] | null {
  const group = groupStates(states).find((g) => g.states.some((s) => s.id === stateId));
  if (!group) return null;
  const from = group.states.findIndex((s) => s.id === stateId);
  const to = from + step;
  if (to < 0 || to >= group.states.length) return null;
  return moveWithinGroup(states, stateId, to);
}

/** Drag-and-drop: move `activeId` to where `overId` is (both must be in the same group). */
export function moveOnto(
  states: readonly WorkflowState[],
  activeId: string,
  overId: string,
): string[] | null {
  const active = states.find((s) => s.id === activeId);
  const over = states.find((s) => s.id === overId);
  if (!active || !over || active.type !== over.type || activeId === overId) return null;
  const group = groupStates(states).find((g) => g.type === active.type)!;
  return moveWithinGroup(
    states,
    activeId,
    group.states.findIndex((s) => s.id === overId),
  );
}

/**
 * The optimistic result of a reorder: positions reassigned 0..n within each group in the given
 * order (mirrors the server's `planReorder`). Ids not in `orderedIds` keep their place at the end.
 */
export function applyOrder(
  states: readonly WorkflowState[],
  orderedIds: readonly string[],
): WorkflowState[] {
  const byId = new Map(states.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const ordered: WorkflowState[] = [];
  for (const id of orderedIds) {
    const s = byId.get(id);
    if (s && !seen.has(id)) {
      ordered.push(s);
      seen.add(id);
    }
  }
  for (const s of states) if (!seen.has(s.id)) ordered.push(s);
  const next = new Map<WorkflowStateType, number>();
  return ordered.map((s) => {
    const position = next.get(s.type) ?? 0;
    next.set(s.type, position + 1);
    return { ...s, position };
  });
}

/** Only backlog/unstarted states may be the default for new issues. */
export function canBeDefault(state: Pick<WorkflowState, 'type'>): boolean {
  return INITIAL_STATE_TYPES.includes(state.type);
}

/** Replacement candidates when deleting a state: same type first, then canonical order. */
export function replacementCandidates(
  states: readonly WorkflowState[],
  deletingId: string,
): WorkflowState[] {
  const target = states.find((s) => s.id === deletingId);
  const others = groupStates(states)
    .flatMap((g) => g.states)
    .filter((s) => s.id !== deletingId);
  if (!target) return others;
  return [
    ...others.filter((s) => s.type === target.type),
    ...others.filter((s) => s.type !== target.type),
  ];
}

type Planned = Parameters<typeof validateWorkflow>[0][number];

const toPlanned = (s: WorkflowState): Planned => ({
  id: s.id,
  name: s.name,
  type: s.type,
  color: s.color,
  position: s.position,
  isDefault: s.isDefault,
});

export type WorkflowChange =
  | { kind: 'create'; name: string; type: WorkflowStateType; color: string; isDefault?: boolean }
  | {
      kind: 'update';
      id: string;
      patch: Partial<Pick<WorkflowState, 'name' | 'type' | 'color'>>;
    }
  | { kind: 'delete'; id: string }
  | { kind: 'setDefault'; id: string };

/** Validate the configuration that would result from `change` (same rules as the server). */
export function violationsAfter(
  states: readonly WorkflowState[],
  change: WorkflowChange,
): WorkflowViolation[] {
  let planned = states.map(toPlanned);
  switch (change.kind) {
    case 'create':
      planned = [
        ...(change.isDefault ? planned.map((s) => ({ ...s, isDefault: false })) : planned),
        {
          name: change.name.trim(),
          type: change.type,
          color: change.color,
          position: Number.MAX_SAFE_INTEGER,
          isDefault: !!change.isDefault,
        },
      ];
      break;
    case 'update':
      planned = planned.map((s) =>
        s.id === change.id
          ? {
              ...s,
              ...(change.patch.name !== undefined ? { name: change.patch.name.trim() } : {}),
              ...(change.patch.type !== undefined ? { type: change.patch.type } : {}),
              ...(change.patch.color !== undefined ? { color: change.patch.color } : {}),
            }
          : s,
      );
      break;
    case 'delete':
      planned = planned.filter((s) => s.id !== change.id);
      break;
    case 'setDefault':
      planned = planned.map((s) => ({ ...s, isDefault: s.id === change.id }));
      break;
  }
  return validateWorkflow(planned);
}

/** Violations from a 422/409 workflow error response (`details.violations`). */
export function violationsFromDetails(details: unknown): WorkflowViolation[] {
  const v = (details as { violations?: unknown } | undefined)?.violations;
  return Array.isArray(v)
    ? v.filter(
        (x): x is WorkflowViolation => !!x && typeof (x as { code?: unknown }).code === 'string',
      )
    : [];
}
