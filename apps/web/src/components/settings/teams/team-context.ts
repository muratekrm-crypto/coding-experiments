import type { TeamCtx } from '@nexus/shared/authz';
import type { teamsContract } from '@nexus/shared/contracts';

/** Authorization context of a team as seen by the current user (UI permission hints). */
export function teamContext(team: teamsContract.Team): TeamCtx {
  return { visibility: team.visibility, teamRole: team.myRole, archived: !!team.archivedAt };
}
