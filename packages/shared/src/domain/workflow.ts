import { LIMITS, WORKFLOW_STATE_TYPES, type WorkflowStateType } from '../constants.js';

export interface WorkflowStateLike {
  id: string;
  name: string;
  type: WorkflowStateType;
  color: string;
  position: number;
  isDefault: boolean;
}

export type WorkflowStateDraft = Omit<WorkflowStateLike, 'id'> & { id?: string };

export const DEFAULT_WORKFLOW_STATES: readonly Omit<WorkflowStateLike, 'id'>[] = [
  { name: 'Backlog', type: 'BACKLOG', color: '#95a2b3', position: 0, isDefault: false },
  { name: 'Todo', type: 'UNSTARTED', color: '#8a8f98', position: 1, isDefault: true },
  { name: 'In Progress', type: 'STARTED', color: '#f2c94c', position: 2, isDefault: false },
  { name: 'In Review', type: 'STARTED', color: '#5e6ad2', position: 3, isDefault: false },
  { name: 'Done', type: 'COMPLETED', color: '#4cb782', position: 4, isDefault: false },
  { name: 'Canceled', type: 'CANCELED', color: '#95a2b3', position: 5, isDefault: false },
  { name: 'Duplicate', type: 'CANCELED', color: '#95a2b3', position: 6, isDefault: false },
];

export const STATE_TYPE_ORDER: Readonly<Record<WorkflowStateType, number>> = {
  BACKLOG: 0,
  UNSTARTED: 1,
  STARTED: 2,
  COMPLETED: 3,
  CANCELED: 4,
};

export type WorkflowErrorCode =
  | 'EMPTY'
  | 'TOO_MANY_STATES'
  | 'NAME_REQUIRED'
  | 'NAME_TOO_LONG'
  | 'DUPLICATE_NAME'
  | 'INVALID_COLOR'
  | 'INVALID_TYPE'
  | 'MISSING_ENTRY_STATE'
  | 'MISSING_COMPLETED_STATE'
  | 'MISSING_CANCELED_STATE'
  | 'DEFAULT_COUNT'
  | 'DEFAULT_NOT_ENTRY'
  | 'REMOVED_STATE_IN_USE'
  | 'INVALID_REPLACEMENT'
  | 'INVALID_TRANSITION_RULE';

export interface WorkflowError {
  code: WorkflowErrorCode;
  message: string;
  stateIndex?: number;
  stateId?: string;
}

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const NAME_MAX = 60;

export interface WorkflowChangeContext {
  /** States currently persisted (needed to detect removals). */
  existing?: readonly Pick<WorkflowStateLike, 'id'>[];
  /** Number of issues currently in each existing state. */
  issueCounts?: ReadonlyMap<string, number>;
  /** For removed states that still have issues: where those issues should move. */
  replacements?: Readonly<Record<string, string>>;
  /** Optional transition restrictions: fromStateId -> allowed target ids. */
  transitions?: Readonly<Record<string, readonly string[]>>;
}

/**
 * Validates a complete desired workflow configuration. The rules prevent states of
 * the world the product cannot operate in: no way to create issues (no entry state),
 * no way to close them (no completed/canceled state), ambiguous defaults, or deleting
 * a state that issues still point to without saying where those issues should go.
 */
export function validateWorkflow(
  states: readonly WorkflowStateDraft[],
  ctx: WorkflowChangeContext = {},
): WorkflowError[] {
  const errors: WorkflowError[] = [];
  if (states.length === 0) {
    return [{ code: 'EMPTY', message: 'A workflow needs at least one state.' }];
  }
  if (states.length > LIMITS.workflowStatesMax) {
    errors.push({
      code: 'TOO_MANY_STATES',
      message: `A workflow can have at most ${LIMITS.workflowStatesMax} states.`,
    });
  }

  const seenNames = new Map<string, number>();
  states.forEach((s, i) => {
    const name = s.name.trim();
    if (name.length === 0) {
      errors.push({ code: 'NAME_REQUIRED', message: 'State name is required.', stateIndex: i });
    } else if (name.length > NAME_MAX) {
      errors.push({
        code: 'NAME_TOO_LONG',
        message: `State names are limited to ${NAME_MAX} characters.`,
        stateIndex: i,
      });
    } else {
      const key = name.toLocaleLowerCase('en-US');
      if (seenNames.has(key)) {
        errors.push({
          code: 'DUPLICATE_NAME',
          message: `Duplicate state name "${name}".`,
          stateIndex: i,
        });
      } else {
        seenNames.set(key, i);
      }
    }
    if (!COLOR_PATTERN.test(s.color)) {
      errors.push({ code: 'INVALID_COLOR', message: 'Colors must be #RRGGBB.', stateIndex: i });
    }
    if (!(WORKFLOW_STATE_TYPES as readonly string[]).includes(s.type)) {
      errors.push({ code: 'INVALID_TYPE', message: 'Unknown state type.', stateIndex: i });
    }
  });

  const types = new Set(states.map((s) => s.type));
  if (!types.has('BACKLOG') && !types.has('UNSTARTED')) {
    errors.push({
      code: 'MISSING_ENTRY_STATE',
      message: 'At least one Backlog or Unstarted state is required.',
    });
  }
  if (!types.has('COMPLETED')) {
    errors.push({
      code: 'MISSING_COMPLETED_STATE',
      message: 'At least one Completed state is required.',
    });
  }
  if (!types.has('CANCELED')) {
    errors.push({
      code: 'MISSING_CANCELED_STATE',
      message: 'At least one Canceled state is required.',
    });
  }

  const defaults = states.filter((s) => s.isDefault);
  if (defaults.length !== 1) {
    errors.push({ code: 'DEFAULT_COUNT', message: 'Exactly one state must be the default.' });
  } else if (defaults[0] && defaults[0].type !== 'BACKLOG' && defaults[0].type !== 'UNSTARTED') {
    errors.push({
      code: 'DEFAULT_NOT_ENTRY',
      message: 'The default state must be a Backlog or Unstarted state.',
    });
  }

  // Removed states that still hold issues need a valid replacement.
  const keptIds = new Set(states.flatMap((s) => (s.id ? [s.id] : [])));
  for (const old of ctx.existing ?? []) {
    if (keptIds.has(old.id)) continue;
    const count = ctx.issueCounts?.get(old.id) ?? 0;
    if (count === 0) continue;
    const replacement = ctx.replacements?.[old.id];
    if (replacement === undefined) {
      errors.push({
        code: 'REMOVED_STATE_IN_USE',
        message: `A removed state still has ${count} issue(s); choose where to move them.`,
        stateId: old.id,
      });
    } else if (!keptIds.has(replacement)) {
      errors.push({
        code: 'INVALID_REPLACEMENT',
        message: 'Replacement state must remain in the workflow.',
        stateId: old.id,
      });
    }
  }

  if (ctx.transitions) {
    for (const [from, targets] of Object.entries(ctx.transitions)) {
      if (!keptIds.has(from) || targets.some((t) => !keptIds.has(t))) {
        errors.push({
          code: 'INVALID_TRANSITION_RULE',
          message: 'Transition rules may only reference states in this workflow.',
          stateId: from,
        });
      }
    }
  }
  return errors;
}

/**
 * Whether moving from `fromId` to `toId` is allowed. Workflows without explicit
 * transition rules (the default) allow every move, like Linear; teams that need a
 * Jira-style process can restrict targets per state. Staying put is always allowed.
 */
export function isTransitionAllowed(
  transitions: Readonly<Record<string, readonly string[]>> | null | undefined,
  fromId: string,
  toId: string,
): boolean {
  if (fromId === toId) return true;
  if (!transitions) return true;
  const allowed = transitions[fromId];
  if (allowed === undefined) return true;
  return allowed.includes(toId);
}

export interface LifecycleTimestamps {
  startedAt: Date | null;
  completedAt: Date | null;
  canceledAt: Date | null;
}

/** Lifecycle timestamps after an issue moves into a state of type `to`. */
export function lifecycleAfterTransition(
  current: LifecycleTimestamps,
  from: WorkflowStateType | null,
  to: WorkflowStateType,
  now: Date,
): LifecycleTimestamps {
  // Always return exactly the three timestamps: callers pass whole rows as `current`
  // and spread the result into update payloads.
  if (from === to)
    return {
      startedAt: current.startedAt,
      completedAt: current.completedAt,
      canceledAt: current.canceledAt,
    };
  switch (to) {
    case 'BACKLOG':
    case 'UNSTARTED':
      return { startedAt: null, completedAt: null, canceledAt: null };
    case 'STARTED':
      return { startedAt: current.startedAt ?? now, completedAt: null, canceledAt: null };
    case 'COMPLETED':
      return { startedAt: current.startedAt ?? now, completedAt: now, canceledAt: null };
    case 'CANCELED':
      return { startedAt: current.startedAt, completedAt: null, canceledAt: now };
  }
}

export function defaultState<T extends Pick<WorkflowStateLike, 'isDefault' | 'type' | 'position'>>(
  states: readonly T[],
): T | undefined {
  return (
    states.find((s) => s.isDefault) ??
    [...states]
      .filter((s) => s.type === 'UNSTARTED' || s.type === 'BACKLOG')
      .sort((a, b) => a.position - b.position)[0]
  );
}

/**
 * Picks the equivalent state in another workflow (used when moving issues between
 * teams): same name and type, else the first state of the same type, else default.
 */
export function mapStateToWorkflow<
  T extends Pick<WorkflowStateLike, 'name' | 'type' | 'position' | 'isDefault'>,
>(from: Pick<WorkflowStateLike, 'name' | 'type'>, target: readonly T[]): T | undefined {
  const sameName = target.find(
    (s) =>
      s.type === from.type &&
      s.name.toLocaleLowerCase('en-US') === from.name.toLocaleLowerCase('en-US'),
  );
  if (sameName) return sameName;
  const sameType = [...target]
    .filter((s) => s.type === from.type)
    .sort((a, b) => a.position - b.position)[0];
  return sameType ?? defaultState(target);
}

export function isClosedStateType(type: WorkflowStateType): boolean {
  return type === 'COMPLETED' || type === 'CANCELED';
}
