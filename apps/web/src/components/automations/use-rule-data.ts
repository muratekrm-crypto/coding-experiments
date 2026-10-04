'use client';

import type { TeamCtx } from '@nexus/shared/authz';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMemo } from 'react';
import {
  useLabels,
  useMembers,
  useProjectOptions,
  useTeams,
  useWorkflowStates,
} from '@/lib/api/org-data';
import { useOrg } from '@/lib/org/org-provider';
import type { Lookups } from './describe';

type Team = teamsContract.Team;

/** Policy context of a team for UI permission hints (`can('update', { kind: 'automation', team })`). */
export function teamCtx(team: Team): TeamCtx {
  return { visibility: team.visibility, teamRole: team.myRole, archived: team.archivedAt !== null };
}

/** Teams (archived included: their rules stay listed) indexed by id. */
export function useTeamIndex() {
  const teams = useTeams({ includeArchived: true });
  const byId = useMemo(() => new Map((teams.data ?? []).map((t) => [t.id, t])), [teams.data]);
  return { teams: teams.data ?? [], byId, isLoading: teams.isLoading };
}

/**
 * Permission hints for automations (the API stays authoritative): `read` for the list,
 * `manage(teamId)` for create/edit/delete/toggle/dry run of a rule in that scope.
 */
export function useAutomationPermissions() {
  const { can } = useOrg();
  const { teams, byId, isLoading } = useTeamIndex();
  return useMemo(() => {
    const resource = (teamId: string | null) => {
      if (!teamId) return { kind: 'automation' as const, team: null };
      const team = byId.get(teamId);
      // Unknown team (not visible): deny by describing it as an unreadable private team.
      return {
        kind: 'automation' as const,
        team: team ? teamCtx(team) : { visibility: 'private' as const, teamRole: null },
      };
    };
    const manage = (teamId: string | null) => can('update', resource(teamId));
    const canCreateIn = (teamId: string | null) => can('create', resource(teamId));
    const creatableTeams = teams.filter((t) => !t.archivedAt && canCreateIn(t.id));
    return {
      read: can('read', { kind: 'automation', team: null }),
      manage,
      canDelete: (teamId: string | null) => can('delete', resource(teamId)),
      canCreateOrgWide: canCreateIn(null),
      creatableTeams,
      canCreateAny: canCreateIn(null) || creatableTeams.length > 0,
      teamsLoading: isLoading,
    };
  }, [can, teams, byId, isLoading]);
}

/** Id → name resolution for summaries and value editors of a rule in `teamId`'s scope. */
export function useLookups(teamId: string | null): Lookups {
  const members = useMembers();
  const labels = useLabels();
  const projects = useProjectOptions();
  const { byId: teams } = useTeamIndex();
  const states = useWorkflowStates(teamId);
  return useMemo(() => {
    const memberMap = new Map((members.data ?? []).map((m) => [m.userId, m.name]));
    const labelMap = new Map((labels.data ?? []).map((l) => [l.id, l.name]));
    const projectMap = new Map((projects.data ?? []).map((p) => [p.id, p.name]));
    const stateMap = new Map((states.data ?? []).map((s) => [s.id, s.name]));
    return {
      member: (id) => memberMap.get(id),
      label: (id) => labelMap.get(id),
      project: (id) => projectMap.get(id),
      state: (id) => stateMap.get(id),
      team: (id) => teams.get(id)?.name,
    };
  }, [members.data, labels.data, projects.data, states.data, teams]);
}
