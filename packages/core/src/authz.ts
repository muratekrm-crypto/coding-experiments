import type { DbOrTx, Prisma } from '@nexus/db';
import type { ApiKeyScope } from '@nexus/shared';
import { orgSettingsSchema, type OrgSettings } from '@nexus/shared/schemas';
import {
  authorize,
  isHiddenDenial,
  isOrgAdmin,
  makePrincipal,
  type Action,
  type ChannelAttrs,
  type Principal,
  type ProjectAttrs,
  type ResourceRef,
  type SpaceAttrs,
  type TeamAttrs,
} from '@nexus/shared/authz';
import { ForbiddenError, NotFoundError } from './errors.js';

/*
 * Server-side half of the authorization system:
 *  - `loadPrincipal` builds the Principal for a user in an organization;
 *  - `assertCan` enforces a decision (hidden → 404, denied → 403);
 *  - attribute builders turn DB rows into policy inputs;
 *  - visibility filters translate the *same* read rules into SQL for list queries.
 *    `test/visibility-parity.int.test.ts` checks filters and policy agree on random data.
 */

export interface OrgInfo {
  id: string;
  slug: string;
  name: string;
  settings: OrgSettings;
}

export interface LoadedPrincipal {
  principal: Principal;
  org: OrgInfo;
}

export function parseOrgSettings(value: unknown): OrgSettings {
  const parsed = orgSettingsSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : orgSettingsSchema.parse({});
}

/**
 * Returns null when the user is not a member of the (non-deleted) organization; callers
 * must answer 404 so organization existence is not revealed to outsiders.
 */
export async function loadPrincipal(
  db: DbOrTx,
  userId: string,
  orgId: string,
  scopes?: readonly ApiKeyScope[] | null,
): Promise<LoadedPrincipal | null> {
  const membership = await db.membership.findUnique({
    where: { organizationId_userId: { organizationId: orgId, userId } },
    select: {
      role: true,
      organization: {
        select: { id: true, slug: true, name: true, settings: true, deletedAt: true },
      },
      teamMemberships: { select: { teamId: true, role: true } },
    },
  });
  if (!membership || membership.organization.deletedAt) return null;
  const settings = parseOrgSettings(membership.organization.settings);
  return {
    principal: makePrincipal({
      userId,
      orgId,
      role: membership.role,
      teams: membership.teamMemberships.map((t) => [t.teamId, t.role] as const),
      scopes: scopes ?? null,
      membersCanInvite: settings.membersCanInvite,
    }),
    org: {
      id: membership.organization.id,
      slug: membership.organization.slug,
      name: membership.organization.name,
      settings,
    },
  };
}

/** Throws NotFoundError for hidden resources and ForbiddenError for visible-but-denied. */
export function assertCan(
  principal: Principal,
  action: Action,
  ref: ResourceRef,
  resourceName = 'Resource',
): void {
  const decision = authorize(principal, action, ref);
  if (decision.allow) return;
  if (isHiddenDenial(decision)) throw new NotFoundError(resourceName);
  throw new ForbiddenError(undefined, { reason: decision.reason });
}

export function canDo(principal: Principal, action: Action, ref: ResourceRef): boolean {
  return authorize(principal, action, ref).allow;
}

// ---------------------------------------------------------------------------
// Attribute builders
// ---------------------------------------------------------------------------

export function teamAttrs(team: {
  id: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  archivedAt: Date | null;
}): TeamAttrs {
  return { id: team.id, visibility: team.visibility, archived: team.archivedAt !== null };
}

export const TEAM_ATTR_SELECT = { id: true, visibility: true, archivedAt: true } as const;

export const PROJECT_ATTR_SELECT = {
  leadId: true,
  createdById: true,
  teams: { select: { team: { select: TEAM_ATTR_SELECT } } },
  members: { select: { userId: true } },
} as const;

export function projectAttrs(project: {
  leadId: string | null;
  createdById: string | null;
  teams: { team: { id: string; visibility: 'PUBLIC' | 'PRIVATE'; archivedAt: Date | null } }[];
  members: { userId: string }[];
}): ProjectAttrs {
  return {
    leadId: project.leadId,
    createdById: project.createdById,
    teams: project.teams.map((t) => teamAttrs(t.team)),
    memberIds: project.members.map((m) => m.userId),
  };
}

export function spaceAttrs(
  space: {
    id: string;
    visibility: 'PUBLIC' | 'PRIVATE';
    createdById: string | null;
    members?: { userId: string; role: 'ADMIN' | 'EDITOR' | 'VIEWER' }[];
  },
  userId: string,
): SpaceAttrs {
  const role = space.members?.find((m) => m.userId === userId)?.role ?? null;
  return {
    id: space.id,
    visibility: space.visibility,
    createdById: space.createdById,
    principalRole: role,
  };
}

export function channelAttrs(
  channel: { id: string; type: 'PUBLIC' | 'PRIVATE' | 'DM' | 'GROUP_DM'; archivedAt: Date | null },
  membership: { role: 'OWNER' | 'MEMBER' } | null,
): ChannelAttrs {
  return {
    id: channel.id,
    type: channel.type,
    archived: channel.archivedAt !== null,
    principalIsMember: membership !== null,
    principalChannelRole: membership?.role ?? null,
  };
}

// ---------------------------------------------------------------------------
// Visibility filters (SQL counterparts of canRead*)
// ---------------------------------------------------------------------------

function memberTeamIds(p: Principal): string[] {
  return [...p.teams.keys()];
}

/** Mirrors canReadTeam. */
export function teamVisibilityWhere(p: Principal): Prisma.TeamWhereInput {
  if (isOrgAdmin(p)) return { organizationId: p.orgId };
  if (p.role === 'GUEST') return { organizationId: p.orgId, id: { in: memberTeamIds(p) } };
  return {
    organizationId: p.orgId,
    OR: [{ visibility: 'PUBLIC' }, { id: { in: memberTeamIds(p) } }],
  };
}

/** All team ids the principal can read (used to scope issue/search queries). */
export async function accessibleTeamIds(db: DbOrTx, p: Principal): Promise<string[]> {
  const rows = await db.team.findMany({ where: teamVisibilityWhere(p), select: { id: true } });
  return rows.map((r) => r.id);
}

/** Mirrors canReadProject. `teamIds` = accessibleTeamIds(p). */
export function projectVisibilityWhere(
  p: Principal,
  teamIds: readonly string[],
): Prisma.ProjectWhereInput {
  if (isOrgAdmin(p)) return { organizationId: p.orgId };
  const or: Prisma.ProjectWhereInput[] = [
    { leadId: p.userId },
    { members: { some: { userId: p.userId } } },
    { teams: { some: { teamId: { in: [...teamIds] } } } },
  ];
  if (p.role !== 'GUEST') or.push({ teams: { none: {} } });
  return { organizationId: p.orgId, OR: or };
}

/** Mirrors canReadSpace. */
export function spaceVisibilityWhere(p: Principal): Prisma.SpaceWhereInput {
  if (isOrgAdmin(p)) return { organizationId: p.orgId };
  if (p.role === 'GUEST')
    return { organizationId: p.orgId, members: { some: { userId: p.userId } } };
  return {
    organizationId: p.orgId,
    OR: [{ visibility: 'PUBLIC' }, { members: { some: { userId: p.userId } } }],
  };
}

export async function accessibleSpaceIds(db: DbOrTx, p: Principal): Promise<string[]> {
  const rows = await db.space.findMany({ where: spaceVisibilityWhere(p), select: { id: true } });
  return rows.map((r) => r.id);
}

/** Mirrors canReadChannel. */
export function channelVisibilityWhere(p: Principal): Prisma.ChannelWhereInput {
  const memberOf: Prisma.ChannelWhereInput = { members: { some: { userId: p.userId } } };
  if (p.role === 'GUEST') return { organizationId: p.orgId, ...memberOf };
  return { organizationId: p.orgId, OR: [{ type: 'PUBLIC' }, memberOf] };
}

export async function accessibleChannelIds(db: DbOrTx, p: Principal): Promise<string[]> {
  const rows = await db.channel.findMany({
    where: channelVisibilityWhere(p),
    select: { id: true },
  });
  return rows.map((r) => r.id);
}
