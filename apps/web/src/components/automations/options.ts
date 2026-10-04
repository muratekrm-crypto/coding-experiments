import type {
  labelsContract,
  Member,
  projectsContract,
  teamsContract,
  workflowsContract,
} from '@nexus/shared/contracts';
import { WORKFLOW_STATE_TYPES } from '@nexus/shared';
import { PRIORITY_KEYS, stateTypeLabel, type Translate } from './describe';
import { NONE, fieldAcceptsNone, type ConditionField } from './rule-model';

/**
 * Options of the value pickers, per condition field / action payload, for a rule's scope.
 * Pure: the builder passes the cached reference data in (members, teams, states, labels,
 * projects from lib/api/org-data).
 */
export interface Option {
  value: string;
  label: string;
}

export interface ReferenceData {
  members: readonly Member[];
  teams: readonly teamsContract.Team[];
  /** Workflow states of the rule's team (empty for org-wide rules). */
  states: readonly workflowsContract.WorkflowState[];
  labels: readonly labelsContract.Label[];
  projects: readonly projectsContract.Project[];
}

export const EMPTY_REFERENCE_DATA: ReferenceData = {
  members: [],
  teams: [],
  states: [],
  labels: [],
  projects: [],
};

export function priorityOptions(t: Translate): Option[] {
  return PRIORITY_KEYS.map((k, i) => ({
    value: String(i),
    label: t(`automations.priorities.${k}`),
  }));
}

export function stateTypeOptions(t: Translate): Option[] {
  return WORKFLOW_STATE_TYPES.map((type) => ({ value: type, label: stateTypeLabel(type, t) }));
}

export function stateOptions(data: ReferenceData): Option[] {
  return [...data.states]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({ value: s.id, label: s.name }));
}

/** People who can be picked (guests and viewers included: they can be assignees/recipients). */
export function memberOptions(data: ReferenceData): Option[] {
  return [...data.members]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({ value: m.userId, label: m.name }));
}

/**
 * Labels usable in the scope: workspace labels, plus the rule team's labels for team rules
 * (org-wide rules only use workspace labels). `forAdding` leaves out archived labels.
 */
export function labelOptions(
  data: ReferenceData,
  teamId: string | null,
  forAdding = false,
): Option[] {
  return data.labels
    .filter(
      (l) =>
        (l.teamId === null || (teamId !== null && l.teamId === teamId)) &&
        (!forAdding || !l.archivedAt),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((l) => ({ value: l.id, label: l.name }));
}

export function projectOptions(data: ReferenceData): Option[] {
  return data.projects.filter((p) => !p.archivedAt).map((p) => ({ value: p.id, label: p.name }));
}

/** A team rule only sees its own team; org-wide rules can compare with any active team. */
export function teamOptions(data: ReferenceData, teamId: string | null): Option[] {
  return data.teams
    .filter((t) => (teamId ? t.id === teamId : !t.archivedAt))
    .map((t) => ({ value: t.id, label: `${t.name} (${t.key})` }));
}

/** Options of a condition's value picker; null for free input (estimate, title). */
export function conditionOptions(
  field: ConditionField,
  data: ReferenceData,
  teamId: string | null,
  t: Translate,
): Option[] | null {
  const none = (label: string): Option[] =>
    fieldAcceptsNone(field) ? [{ value: NONE, label }] : [];
  switch (field) {
    case 'stateId':
      return stateOptions(data);
    case 'stateType':
      return stateTypeOptions(t);
    case 'priority':
      return priorityOptions(t);
    case 'assigneeId':
      return [...none(t('automations.values.unassigned')), ...memberOptions(data)];
    case 'labelIds':
      return labelOptions(data, teamId);
    case 'projectId':
      return [...none(t('automations.values.noProject')), ...projectOptions(data)];
    case 'teamId':
      return teamOptions(data, teamId);
    case 'estimate':
    case 'title':
      return null;
  }
}

/**
 * Keep a value that is not among the options visible (a deleted label, a project beyond the
 * first page…): it is shown with `fallback` wording instead of silently disappearing.
 */
export function withCurrent(
  options: Option[],
  current: readonly string[],
  fallback: (value: string) => string,
): Option[] {
  const known = new Set(options.map((o) => o.value));
  const extra = current
    .filter((v) => v && !known.has(v))
    .map((v) => ({ value: v, label: fallback(v) }));
  return extra.length ? [...options, ...extra] : options;
}
