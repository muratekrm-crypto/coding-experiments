import type { WorkflowStateType } from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';
import { orderStates } from '../issue-model';

type WorkflowState = workflowsContract.WorkflowState;

export interface StatusChoice {
  value: string;
  name: string;
  type: WorkflowStateType;
  color: string;
}

const SEP = '::';

/**
 * Status options for issues of one or more teams. With one team the values are state ids.
 * Across teams (bulk edit, cross-team views) statuses are offered by name and resolved in each
 * issue's team: same name (case-insensitive), else the first status of the same type.
 */
export function buildStatusChoices(
  statesByTeam: ReadonlyMap<string, readonly WorkflowState[]>,
  teamIds: readonly string[],
): StatusChoice[] {
  const teams = [...new Set(teamIds)];
  if (teams.length === 1) {
    return orderStates(statesByTeam.get(teams[0]!) ?? []).map((s) => ({
      value: s.id,
      name: s.name,
      type: s.type,
      color: s.color,
    }));
  }
  const seen = new Map<string, StatusChoice & { position: number }>();
  for (const teamId of teams) {
    for (const s of orderStates(statesByTeam.get(teamId) ?? [])) {
      const value = `${s.type}${SEP}${s.name.toLocaleLowerCase()}`;
      if (!seen.has(value))
        seen.set(value, {
          value,
          name: s.name,
          type: s.type,
          color: s.color,
          position: s.position,
        });
    }
  }
  return orderStates([...seen.values()]).map(({ value, name, type, color }) => ({
    value,
    name,
    type,
    color,
  }));
}

/** The concrete state of `teamId` a status choice stands for (null when the team has none). */
export function resolveStatusChoice(
  value: string,
  teamStates: readonly WorkflowState[],
): WorkflowState | null {
  const byId = teamStates.find((s) => s.id === value);
  if (byId) return byId;
  const idx = value.indexOf(SEP);
  if (idx === -1) return null;
  const type = value.slice(0, idx) as WorkflowStateType;
  const name = value.slice(idx + SEP.length);
  const ordered = orderStates(teamStates);
  return (
    ordered.find((s) => s.type === type && s.name.toLocaleLowerCase() === name) ??
    ordered.find((s) => s.type === type) ??
    null
  );
}

/** The choice value matching a concrete state (to show the current status as selected). */
export function choiceValueOf(
  state: { id: string; name: string; type: WorkflowStateType },
  multiTeam: boolean,
): string {
  return multiTeam ? `${state.type}${SEP}${state.name.toLocaleLowerCase()}` : state.id;
}
