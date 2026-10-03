import {
  validateWorkflow,
  type WorkflowStateInput,
  type WorkflowStateType,
  type WorkflowViolation,
} from '@nexus/shared';
import { AppError, ConflictError } from '../../lib/errors';

/**
 * Pure planning for workflow edits. Every mutation computes the *complete* resulting
 * configuration first; the service validates it with `validateWorkflow` and only then writes the
 * difference. Keeping this free of I/O lets the rules be unit- and property-tested.
 */
export interface PlannedState extends WorkflowStateInput {
  id: string;
}

/** Position after the last state of `type` (0 for an empty group). */
export function nextPosition(states: readonly PlannedState[], type: WorkflowStateType): number {
  const positions = states.filter((s) => s.type === type).map((s) => s.position);
  return positions.length === 0 ? 0 : Math.floor(Math.max(...positions)) + 1;
}

export function planCreate(
  states: readonly PlannedState[],
  input: Omit<PlannedState, 'position'> & { position?: number },
): PlannedState[] {
  const base = input.isDefault ? states.map((s) => ({ ...s, isDefault: false })) : [...states];
  return [...base, { ...input, position: input.position ?? nextPosition(states, input.type) }];
}

export function planUpdate(
  states: readonly PlannedState[],
  id: string,
  patch: Partial<Pick<PlannedState, 'name' | 'type' | 'color' | 'position'>>,
): PlannedState[] {
  return states.map((s) => {
    if (s.id !== id) return s;
    const movesGroup = patch.type !== undefined && patch.type !== s.type;
    const position =
      patch.position ??
      (movesGroup
        ? nextPosition(
            states.filter((o) => o.id !== id),
            patch.type!,
          )
        : s.position);
    return {
      ...s,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      position,
    };
  });
}

/**
 * Reassign positions so that, within each type group, states follow `orderedIds`.
 * Returns null unless `orderedIds` lists every state exactly once.
 */
export function planReorder(
  states: readonly PlannedState[],
  orderedIds: readonly string[],
): PlannedState[] | null {
  if (orderedIds.length !== states.length || new Set(orderedIds).size !== orderedIds.length)
    return null;
  const byId = new Map(states.map((s) => [s.id, s]));
  if (!orderedIds.every((id) => byId.has(id))) return null;
  const nextInGroup = new Map<WorkflowStateType, number>();
  return orderedIds.map((id) => {
    const s = byId.get(id)!;
    const position = nextInGroup.get(s.type) ?? 0;
    nextInGroup.set(s.type, position + 1);
    return { ...s, position };
  });
}

export function planSetDefault(states: readonly PlannedState[], id: string): PlannedState[] {
  return states.map((s) => ({ ...s, isDefault: s.id === id }));
}

export function planDelete(states: readonly PlannedState[], id: string): PlannedState[] {
  return states.filter((s) => s.id !== id);
}

export function describeViolation(v: WorkflowViolation): string {
  switch (v.code) {
    case 'empty':
      return 'A workflow needs at least one state';
    case 'too_many_states':
      return `A workflow can have at most ${v.max} states`;
    case 'missing_group':
      return v.group === 'initial'
        ? 'A workflow needs at least one backlog or unstarted state'
        : `A workflow needs at least one ${v.group} state`;
    case 'default_count':
      return v.count === 0
        ? 'The workflow needs a default state; make another state the default first'
        : 'Only one state can be the default';
    case 'default_not_initial':
      return 'The default state must be a backlog or unstarted state';
    case 'duplicate_name':
      return `A state named "${v.name}" already exists`;
    case 'invalid_name':
      return `Invalid state name "${v.name}"`;
    case 'invalid_color':
      return `Invalid state color "${v.color}"`;
  }
}

/**
 * Throw when the configuration is invalid: duplicate names are conflicts (409), every other
 * violation is a 422 carrying the full violation list in `details.violations`.
 */
export function assertValidWorkflow(states: readonly PlannedState[]): void {
  const violations = validateWorkflow(states);
  if (violations.length === 0) return;
  const duplicate = violations.find((v) => v.code === 'duplicate_name');
  if (duplicate)
    throw new ConflictError(describeViolation(duplicate), 'already_exists', { violations });
  throw new AppError('unprocessable', describeViolation(violations[0]!), { violations });
}

export interface WorkflowDiff {
  inserts: PlannedState[];
  /** Ordered so that default flags are cleared before one is set (unique partial index). */
  updates: PlannedState[];
  deletes: string[];
}

const sameState = (a: PlannedState, b: PlannedState): boolean =>
  a.name === b.name &&
  a.type === b.type &&
  a.color === b.color &&
  a.position === b.position &&
  a.isDefault === b.isDefault;

export function diffWorkflow(
  current: readonly PlannedState[],
  planned: readonly PlannedState[],
): WorkflowDiff {
  const before = new Map(current.map((s) => [s.id, s]));
  const after = new Set(planned.map((s) => s.id));
  const inserts: PlannedState[] = [];
  const updates: PlannedState[] = [];
  for (const s of planned) {
    const prev = before.get(s.id);
    if (!prev) inserts.push(s);
    else if (!sameState(prev, s)) updates.push(s);
  }
  updates.sort((a, b) => Number(a.isDefault) - Number(b.isDefault));
  return { inserts, updates, deletes: current.filter((s) => !after.has(s.id)).map((s) => s.id) };
}
