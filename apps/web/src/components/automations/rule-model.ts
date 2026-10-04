import {
  AUTOMATION_ACTION_TYPES,
  AUTOMATION_TRIGGERS,
  CONDITION_FIELDS,
  CONDITION_OPS_BY_FIELD,
  TRANSITION_OPS,
  VALUELESS_OPS,
  type AutomationActionType,
  type AutomationTrigger,
  type ConditionField,
  type ConditionOp,
} from '@nexus/shared/automation';
import { automationsContract } from '@nexus/shared/contracts';

/**
 * Rule builder form model (pure): the editable draft of an automation, conversion to and from
 * the API shape (`automationRuleSchema`), validation with the shared schema, and mapping of
 * validation paths — client zod paths and server `details.issues[].path` such as
 * `body.rule.actions.2.labelId` — to the row/field that shows the error.
 *
 * Rows carry stable client keys, so errors (and focus) stay with a row when rows are reordered.
 */

export { AUTOMATION_ACTION_TYPES, AUTOMATION_TRIGGERS, CONDITION_FIELDS };
export type { AutomationActionType, AutomationTrigger, ConditionField, ConditionOp };

/** Stands for `null` in pickers (no assignee, no project); select values must be non-empty. */
export const NONE = '__none__';

export type MatchMode = 'all' | 'any';
export type ValueArity = 'none' | 'single' | 'multi';
export type AssigneeMode = 'team_lead' | 'creator' | 'user' | 'unassign';
export const ASSIGNEE_MODES: readonly AssigneeMode[] = ['team_lead', 'creator', 'user', 'unassign'];

export interface ConditionDraft {
  key: string;
  field: ConditionField;
  op: ConditionOp;
  /** Raw editor values (ids, numbers as text, NONE for null). One entry for single-value ops. */
  values: string[];
}

/**
 * One flat draft per action row: switching the type keeps what was typed for other types
 * (only the fields of the selected type are sent).
 */
export interface ActionDraft {
  key: string;
  type: AutomationActionType;
  message: string;
  userIds: string[];
  assigneeMode: AssigneeMode;
  assigneeId: string;
  priority: string;
  stateId: string;
  labelId: string;
  /** A project id or NONE (remove from project). */
  projectId: string;
  body: string;
}

export interface RuleDraft {
  name: string;
  description: string;
  /** null = org-wide. Fixed once the rule exists. */
  teamId: string | null;
  enabled: boolean;
  trigger: AutomationTrigger;
  match: MatchMode;
  conditions: ConditionDraft[];
  actions: ActionDraft[];
}

/** Loosely typed rule as sent to the API (validated by `automationRuleSchema`). */
export interface RuleInput {
  trigger: AutomationTrigger;
  match: MatchMode;
  conditions: Array<{ field: ConditionField; op: ConditionOp; value?: unknown }>;
  actions: Array<{ type: AutomationActionType } & Record<string, unknown>>;
}

export interface AutomationInput {
  name: string;
  description: string | null;
  teamId: string | null;
  enabled: boolean;
  rule: RuleInput;
}

// ------------------------------------------------------------------------------------- keys

let seq = 0;
/** Client-only row key (never sent to the API). */
export function newKey(prefix: 'c' | 'a'): string {
  seq += 1;
  return `${prefix}${seq.toString(36)}`;
}

// ------------------------------------------------------------------------------- operators

/** Operators that can match for this trigger (transition operators need a previous value). */
export function opAllowedForTrigger(op: ConditionOp, trigger: AutomationTrigger): boolean {
  if (!TRANSITION_OPS.has(op)) return true;
  if (trigger === 'issue.updated') return true;
  return trigger === 'issue.created' && op === 'changed_to';
}

/** Operator menu of a condition row: `CONDITION_OPS_BY_FIELD[field]` restricted by trigger. */
export function opsFor(field: ConditionField, trigger: AutomationTrigger): ConditionOp[] {
  return CONDITION_OPS_BY_FIELD[field].filter((op) => opAllowedForTrigger(op, trigger));
}

export function valueArity(op: ConditionOp): ValueArity {
  if (VALUELESS_OPS.has(op)) return 'none';
  return op === 'in' || op === 'not_in' ? 'multi' : 'single';
}

/** Workflow states belong to one team: state conditions need a team-scoped rule. */
export function fieldAvailable(field: ConditionField, teamId: string | null): boolean {
  return field !== 'stateId' || teamId !== null;
}

/** Fields whose value may be "nothing" (null) in eq/in/changed_to… comparisons. */
export function fieldAcceptsNone(field: ConditionField): boolean {
  return field === 'assigneeId' || field === 'projectId';
}

/** Workflow states belong to one team: setting a state needs a team-scoped rule. */
export function actionAvailable(type: AutomationActionType, teamId: string | null): boolean {
  return type !== 'set_state' || teamId !== null;
}

// ---------------------------------------------------------------------------- constructors

export function emptyCondition(trigger: AutomationTrigger, teamId: string | null): ConditionDraft {
  const field: ConditionField = teamId ? 'stateId' : 'stateType';
  const ops = opsFor(field, trigger);
  const op = trigger === 'issue.updated' && ops.includes('changed_to') ? 'changed_to' : ops[0]!;
  return { key: newKey('c'), field, op, values: [] };
}

export function emptyAction(type: AutomationActionType = 'notify_watchers'): ActionDraft {
  return {
    key: newKey('a'),
    type,
    message: '',
    userIds: [],
    assigneeMode: 'team_lead',
    assigneeId: '',
    priority: '',
    stateId: '',
    labelId: '',
    projectId: '',
    body: '',
  };
}

export function emptyDraft(teamId: string | null = null): RuleDraft {
  return {
    name: '',
    description: '',
    teamId,
    enabled: true,
    trigger: 'issue.updated',
    match: 'all',
    conditions: [],
    actions: [emptyAction()],
  };
}

// ---------------------------------------------------------------------------- row updates

/** Change a condition's field: keep the operator when the new field supports it, reset the value. */
export function withField(
  c: ConditionDraft,
  field: ConditionField,
  trigger: AutomationTrigger,
): ConditionDraft {
  if (field === c.field) return c;
  const ops = opsFor(field, trigger);
  const op = ops.includes(c.op) ? c.op : (ops[0] ?? CONDITION_OPS_BY_FIELD[field][0]!);
  return { ...c, field, op, values: [] };
}

/** Change the operator: drop values it does not take, keep the first one for single-value ops. */
export function withOp(c: ConditionDraft, op: ConditionOp): ConditionDraft {
  const arity = valueArity(op);
  const values = arity === 'none' ? [] : arity === 'single' ? c.values.slice(0, 1) : c.values;
  return { ...c, op, values };
}

/** Move an item (reordering rows with buttons); out-of-range moves return the list unchanged. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length)
    return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

// ------------------------------------------------------------------------- draft ↔ input

function toValue(field: ConditionField, raw: string): unknown {
  if (raw === NONE) return null;
  if (field === 'priority' || field === 'estimate') {
    const trimmed = raw.trim();
    if (trimmed === '') return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : raw;
  }
  return raw;
}

/** The API value of a condition row (undefined when nothing was entered yet). */
export function conditionValue(c: ConditionDraft): unknown {
  const arity = valueArity(c.op);
  if (arity === 'none') return undefined;
  const values = c.values.map((v) => toValue(c.field, v)).filter((v) => v !== undefined);
  if (arity === 'multi') return values;
  return values[0];
}

const optionalText = (s: string) => (s.trim() ? s.trim() : undefined);

export function actionInput(a: ActionDraft): RuleInput['actions'][number] {
  switch (a.type) {
    case 'notify_watchers': {
      const message = optionalText(a.message);
      return { type: a.type, ...(message ? { message } : {}) };
    }
    case 'notify_users': {
      const message = optionalText(a.message);
      return { type: a.type, userIds: a.userIds, ...(message ? { message } : {}) };
    }
    case 'assign':
      return {
        type: a.type,
        assignee:
          a.assigneeMode === 'user'
            ? a.assigneeId
            : a.assigneeMode === 'unassign'
              ? null
              : a.assigneeMode,
      };
    case 'set_priority':
      return { type: a.type, priority: a.priority === '' ? undefined : Number(a.priority) };
    case 'set_state':
      return { type: a.type, stateId: a.stateId };
    case 'add_label':
    case 'remove_label':
      return { type: a.type, labelId: a.labelId };
    case 'move_to_project':
      return { type: a.type, projectId: a.projectId === NONE ? null : a.projectId };
    case 'add_comment':
      return { type: a.type, body: a.body };
  }
}

export function ruleInput(draft: Pick<RuleDraft, 'trigger' | 'match' | 'conditions' | 'actions'>) {
  return {
    trigger: draft.trigger,
    match: draft.match,
    conditions: draft.conditions.map((c) => {
      const value = conditionValue(c);
      return { field: c.field, op: c.op, ...(value !== undefined ? { value } : {}) };
    }),
    actions: draft.actions.map(actionInput),
  } satisfies RuleInput;
}

export function draftToInput(draft: RuleDraft): AutomationInput {
  return {
    name: draft.name.trim(),
    description: draft.description.trim() ? draft.description.trim() : null,
    teamId: draft.teamId,
    enabled: draft.enabled,
    rule: ruleInput(draft),
  };
}

function fromValue(v: unknown): string {
  if (v === null) return NONE;
  return String(v);
}

export function conditionToDraft(c: {
  field: ConditionField;
  op: ConditionOp;
  value?: unknown;
}): ConditionDraft {
  const values =
    c.value === undefined
      ? []
      : Array.isArray(c.value)
        ? c.value.map(fromValue)
        : [fromValue(c.value)];
  return { key: newKey('c'), field: c.field, op: c.op, values };
}

export function actionToDraft(a: { type: AutomationActionType } & Record<string, unknown>) {
  const d = emptyAction(a.type);
  if (typeof a.message === 'string') d.message = a.message;
  if (Array.isArray(a.userIds)) d.userIds = a.userIds.map(String);
  if ('assignee' in a) {
    const assignee = a.assignee;
    if (assignee === null) d.assigneeMode = 'unassign';
    else if (assignee === 'team_lead' || assignee === 'creator') d.assigneeMode = assignee;
    else {
      d.assigneeMode = 'user';
      d.assigneeId = String(assignee);
    }
  }
  if (typeof a.priority === 'number') d.priority = String(a.priority);
  if (typeof a.stateId === 'string') d.stateId = a.stateId;
  if (typeof a.labelId === 'string') d.labelId = a.labelId;
  if ('projectId' in a) d.projectId = a.projectId === null ? NONE : String(a.projectId);
  if (typeof a.body === 'string') d.body = a.body;
  return d;
}

export function automationToDraft(a: {
  name: string;
  description: string | null;
  teamId: string | null;
  enabled: boolean;
  rule: {
    trigger: AutomationTrigger;
    match: MatchMode;
    conditions: ReadonlyArray<{ field: ConditionField; op: ConditionOp; value?: unknown }>;
    actions: ReadonlyArray<{ type: AutomationActionType }>;
  };
}): RuleDraft {
  return {
    name: a.name,
    description: a.description ?? '',
    teamId: a.teamId,
    enabled: a.enabled,
    trigger: a.rule.trigger,
    match: a.rule.match,
    conditions: a.rule.conditions.map(conditionToDraft),
    actions: a.rule.actions.map((x) =>
      actionToDraft(x as { type: AutomationActionType } & Record<string, unknown>),
    ),
  };
}

/** Same content (row keys ignored)? Used for "unsaved changes". */
export function sameDraft(a: RuleDraft, b: RuleDraft): boolean {
  const strip = (d: RuleDraft) => JSON.stringify(draftToInput(d));
  return strip(a) === strip(b);
}

// ------------------------------------------------------------------------------ templates

export const TEMPLATE_IDS = ['status-done', 'urgent-lead', 'label-project'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export function isTemplateId(v: string | null | undefined): v is TemplateId {
  return !!v && (TEMPLATE_IDS as readonly string[]).includes(v);
}

/**
 * The empty-state templates (docs/automations.md examples). Names are filled in by the caller
 * (localized); ids that depend on the workspace (label X, project Y) are left for the user.
 */
export function templateDraft(id: TemplateId, name: string, teamId: string | null): RuleDraft {
  const base = emptyDraft(teamId);
  switch (id) {
    case 'status-done':
      return {
        ...base,
        name,
        trigger: 'issue.updated',
        conditions: [
          { key: newKey('c'), field: 'stateType', op: 'changed_to', values: ['completed'] },
        ],
        actions: [emptyAction('notify_watchers')],
      };
    case 'urgent-lead':
      return {
        ...base,
        name,
        trigger: 'issue.updated',
        conditions: [{ key: newKey('c'), field: 'priority', op: 'changed_to', values: ['1'] }],
        actions: [{ ...emptyAction('assign'), assigneeMode: 'team_lead' }],
      };
    case 'label-project':
      return {
        ...base,
        name,
        trigger: 'issue.created',
        conditions: [{ key: newKey('c'), field: 'labelIds', op: 'contains', values: [] }],
        actions: [emptyAction('move_to_project')],
      };
  }
}

// ----------------------------------------------------------------------------- validation

export type DraftErrorCode =
  | 'required'
  | 'invalid'
  | 'tooLong'
  | 'tooMany'
  | 'tooFew'
  | 'opUnavailable'
  | 'teamScopeRequired'
  | 'server';

export interface DraftIssue {
  /** Where the error is shown: `name`, `cond:<key>:value`, `act:<key>:labelId`, `actions`… */
  key: string;
  code: DraftErrorCode;
  /** Server message (code `server`). */
  message?: string;
  /** For multi-value editors: which value is wrong. */
  index?: number;
}

export const conditionKey = (rowKey: string, part: 'field' | 'op' | 'value') =>
  `cond:${rowKey}:${part}`;
export const actionKey = (rowKey: string, part: string) => `act:${rowKey}:${part}`;

const ACTION_PARTS = new Set([
  'type',
  'message',
  'userIds',
  'assignee',
  'priority',
  'stateId',
  'labelId',
  'projectId',
  'body',
]);

/**
 * Map a validation path (relative to the request body: ['rule', 'actions', 2, 'labelId']) to
 * the key of the control that shows it. Unknown paths go to the form-level slot.
 */
export function pathToKey(
  path: ReadonlyArray<string | number>,
  draft: Pick<RuleDraft, 'conditions' | 'actions'>,
): { key: string; index?: number } {
  const [head, section, rawIndex, part, sub] = path;
  if (head === 'name' || head === 'description' || head === 'teamId' || head === 'enabled')
    return { key: head };
  if (head !== 'rule') return { key: 'form' };
  if (section === 'trigger' || section === 'match') return { key: section };
  if (section !== 'conditions' && section !== 'actions') return { key: 'form' };
  const index = typeof rawIndex === 'number' ? rawIndex : Number(rawIndex);
  if (rawIndex === undefined || !Number.isInteger(index)) return { key: section };
  if (section === 'conditions') {
    const row = draft.conditions[index];
    if (!row) return { key: section };
    const p = part === 'field' || part === 'op' ? part : 'value';
    const valueIndex = p === 'value' && sub !== undefined ? Number(sub) : undefined;
    return {
      key: conditionKey(row.key, p),
      ...(valueIndex !== undefined && Number.isInteger(valueIndex) ? { index: valueIndex } : {}),
    };
  }
  const row = draft.actions[index];
  if (!row) return { key: section };
  const p = typeof part === 'string' && ACTION_PARTS.has(part) ? part : 'type';
  const valueIndex = p === 'userIds' && sub !== undefined ? Number(sub) : undefined;
  return {
    key: actionKey(row.key, p),
    ...(valueIndex !== undefined && Number.isInteger(valueIndex) ? { index: valueIndex } : {}),
  };
}

/** `body.rule.conditions.0.value.1` → ['rule', 'conditions', 0, 'value', 1]. */
export function parseServerPath(path: string): Array<string | number> {
  const parts = path.split('.').filter(Boolean);
  if (parts[0] === 'body') parts.shift();
  return parts.map((p) => (/^\d+$/.test(p) ? Number(p) : p));
}

/** Server `validation_error` issues → draft issues at the exact row/field. */
export function serverIssues(
  issues: ReadonlyArray<{ path: string; message: string }>,
  draft: Pick<RuleDraft, 'conditions' | 'actions'>,
): DraftIssue[] {
  return issues.map((i) => ({
    ...pathToKey(parseServerPath(i.path), draft),
    code: 'server' as const,
    message: i.message,
  }));
}

function isBlank(v: unknown): boolean {
  return (
    v === undefined ||
    v === '' ||
    (typeof v === 'string' && v.trim() === '') ||
    (Array.isArray(v) && v.length === 0)
  );
}

function valueAt(root: unknown, path: ReadonlyArray<string | number>): unknown {
  let cur: unknown = root;
  for (const p of path) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string | number, unknown>)[p];
  }
  return cur;
}

/**
 * Client validation with the API's own schema (`createAutomationBody`, which embeds
 * `automationRuleSchema`) plus the scope rules the server would report (states need a team).
 * At most one issue per control key.
 */
export function validateDraft(draft: RuleDraft): DraftIssue[] {
  const input = draftToInput(draft);
  const issues: DraftIssue[] = [];
  const seen = new Set<string>();
  const push = (issue: DraftIssue) => {
    if (seen.has(issue.key)) return;
    seen.add(issue.key);
    issues.push(issue);
  };

  const parsed = automationsContract.createAutomationBody.safeParse(input);
  if (!parsed.success) {
    for (const zi of parsed.error.issues) {
      const path = zi.path.filter((p): p is string | number => typeof p !== 'symbol');
      const target = pathToKey(path, draft);
      const at = valueAt(input, path);
      const last = path[path.length - 1];
      let code: DraftErrorCode;
      if (last === 'op') code = 'opUnavailable';
      else if (zi.code === 'too_big') code = Array.isArray(at) ? 'tooMany' : 'tooLong';
      else if (zi.code === 'too_small' && path.length === 2 && path[1] === 'actions')
        code = 'tooFew';
      else if (isBlank(at)) code = 'required';
      else code = 'invalid';
      push({ ...target, code });
    }
  }

  if (!draft.teamId) {
    draft.conditions.forEach((c) => {
      if (c.field === 'stateId')
        push({ key: conditionKey(c.key, 'field'), code: 'teamScopeRequired' });
    });
    draft.actions.forEach((a) => {
      if (a.type === 'set_state')
        push({ key: actionKey(a.key, 'type'), code: 'teamScopeRequired' });
    });
  }
  return issues;
}

/** Issues keyed by control key (first issue wins). */
export function issuesByKey(issues: readonly DraftIssue[]): Map<string, DraftIssue> {
  const map = new Map<string, DraftIssue>();
  for (const i of issues) if (!map.has(i.key)) map.set(i.key, i);
  return map;
}

/** Order of controls on the page, to focus the first invalid one after a failed save. */
export function firstIssueKey(draft: RuleDraft, issues: readonly DraftIssue[]): string | null {
  const keys = new Set(issues.map((i) => i.key));
  const order = [
    'name',
    'description',
    'teamId',
    'trigger',
    'match',
    'conditions',
    ...draft.conditions.flatMap((c) => [
      conditionKey(c.key, 'field'),
      conditionKey(c.key, 'op'),
      conditionKey(c.key, 'value'),
    ]),
    'actions',
    ...draft.actions.flatMap((a) => [...ACTION_PARTS].map((p) => actionKey(a.key, p))),
    'form',
  ];
  return order.find((k) => keys.has(k)) ?? issues[0]?.key ?? null;
}
