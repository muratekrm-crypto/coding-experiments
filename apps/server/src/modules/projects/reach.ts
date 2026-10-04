import type { OrgRole, TeamRole, Visibility } from '@nexus/shared';
import { canReadProject, type TeamCtx } from '@nexus/shared/authz';

/**
 * Who gains or loses read access to a project when its team links change. Used to send
 * realtime `revalidate` controls only to the users whose subscriptions may have changed.
 * Decisions come from the shared policy (`canReadProject`), never from local rules.
 */
export interface LinkedTeam {
  id: string;
  visibility: Visibility;
  archived: boolean;
}

export interface Reader {
  userId: string;
  role: OrgRole;
  isProjectMember: boolean;
  /** The reader's role in each team they belong to (only teams relevant to the project needed). */
  teamRoles: ReadonlyMap<string, TeamRole>;
}

export function canRead(reader: Reader, teams: readonly LinkedTeam[]): boolean {
  return canReadProject(reader.role, {
    isMember: reader.isProjectMember,
    teams: teams.map((t): TeamCtx => ({
      visibility: t.visibility,
      archived: t.archived,
      teamRole: reader.teamRoles.get(t.id) ?? null,
    })),
  });
}

/** Ids of readers whose access differs between the `before` and `after` team links. */
export function readersWithChangedAccess(
  readers: readonly Reader[],
  before: readonly LinkedTeam[],
  after: readonly LinkedTeam[],
): string[] {
  return readers.filter((r) => canRead(r, before) !== canRead(r, after)).map((r) => r.userId);
}

/**
 * Whether linking/unlinking `changed` can affect users outside that team's membership: a public
 * team is readable by every member/viewer, and toggling between "no teams" and "some teams"
 * changes the team-less visibility rule for everyone.
 */
export function affectsNonTeamMembers(
  changed: Pick<LinkedTeam, 'visibility'>,
  before: readonly LinkedTeam[],
  after: readonly LinkedTeam[],
): boolean {
  return changed.visibility === 'public' || (before.length === 0) !== (after.length === 0);
}
