import { and, eq, getTableColumns, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  isConcealedDenial,
  can,
  canReadChannel,
  canReadSpace,
  canReadTeam,
  type Action,
  type ChannelCtx,
  type Resource,
  type SpaceCtx,
  type TeamCtx,
} from '@nexus/shared/authz';
import { isUuid, parseIssueIdentifier, type OrgRole } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { AppError, ForbiddenError, NotFoundError } from '../lib/errors';
import type { OrgContext } from '../http/route';

/**
 * Centralized authorization: resource-context loaders + assertion helper.
 *
 * Every loader is tenant-scoped (`organization_id = org.id` in the WHERE clause), so an id from
 * another organization is indistinguishable from a non-existent id. Callers then use
 * `authorize(org, action, resource)` — never ad-hoc role checks.
 */

/** Throw 404 for concealed denials (no membership / not visible), 403 otherwise. */
export function authorize(
  org: OrgContext,
  action: Action,
  resource: Resource,
  label = 'Resource',
): void {
  const decision = can(org.subject, action, resource);
  if (decision.allowed) return;
  if (isConcealedDenial(decision.reason)) throw new NotFoundError(label);
  if (decision.reason === 'scope')
    throw new ForbiddenError('The API key does not have the required scope');
  // Not a permission problem: the action cannot apply to this target (e.g. the owner leaving
  // without transferring ownership, editing an archived team).
  if (decision.reason === 'invalid_target')
    throw new AppError('unprocessable', 'This action cannot be applied to this target', {
      reason: decision.reason,
    });
  if (decision.reason === 'archived')
    throw new AppError('unprocessable', `${archivedContainer(resource) ?? label} is archived`, {
      reason: decision.reason,
    });
  throw new ForbiddenError(undefined, { reason: decision.reason });
}

/**
 * The archived container that makes `resource` read-only, so that the message names it ("Team
 * is archived" when restoring an issue of an archived team, not "Issue is archived").
 */
function archivedContainer(resource: Resource): string | null {
  const r = resource as {
    team?: { archived?: boolean } | null;
    space?: { archived?: boolean } | null;
    channel?: { archived?: boolean } | null;
  };
  if (resource.kind !== 'team' && r.team?.archived) return 'Team';
  if (resource.kind !== 'space' && r.space?.archived) return 'Space';
  if (resource.kind !== 'channel' && r.channel?.archived) return 'Channel';
  return null;
}

export function allowed(org: OrgContext, action: Action, resource: Resource): boolean {
  return can(org.subject, action, resource).allowed;
}

// ------------------------------------------------------------------------------------- Teams

export type TeamRow = typeof schema.teams.$inferSelect;

export async function loadTeam(
  db: Executor,
  org: OrgContext,
  teamId: string,
): Promise<{ team: TeamRow; ctx: TeamCtx }> {
  if (!isUuid(teamId)) throw new NotFoundError('Team');
  const [row] = await db
    .select({ team: schema.teams, teamRole: schema.teamMembers.role })
    .from(schema.teams)
    .leftJoin(
      schema.teamMembers,
      and(
        eq(schema.teamMembers.teamId, schema.teams.id),
        eq(schema.teamMembers.userId, org.subject.userId),
      ),
    )
    .where(and(eq(schema.teams.id, teamId), eq(schema.teams.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Team');
  return { team: row.team, ctx: teamCtxOf(row.team, row.teamRole) };
}

export function teamCtxOf(
  team: Pick<TeamRow, 'visibility' | 'archivedAt'>,
  teamRole: 'lead' | 'member' | null,
): TeamCtx {
  return { visibility: team.visibility, teamRole, archived: team.archivedAt !== null };
}

/** Team ids the caller may read in this org (drives every list/search filter). */
export async function readableTeamIds(db: Executor, org: OrgContext): Promise<string[]> {
  const rows = await db
    .select({
      id: schema.teams.id,
      visibility: schema.teams.visibility,
      archivedAt: schema.teams.archivedAt,
      teamRole: schema.teamMembers.role,
    })
    .from(schema.teams)
    .leftJoin(
      schema.teamMembers,
      and(
        eq(schema.teamMembers.teamId, schema.teams.id),
        eq(schema.teamMembers.userId, org.subject.userId),
      ),
    )
    .where(eq(schema.teams.organizationId, org.id));
  return rows.filter((r) => canReadTeam(org.role, teamCtxOf(r, r.teamRole))).map((r) => r.id);
}

// ------------------------------------------------------------------------------------ Issues

/**
 * The issue columns the application reads. `search_vector` (generated) and `description_text`
 * (plain-text projection) exist for search predicates only and are the widest parts of a row, so
 * loads and lists leave them out.
 */
const {
  searchVector: _searchVector,
  descriptionText: _descriptionText,
  ...readableIssueColumns
} = getTableColumns(schema.issues);
export const issueColumns = readableIssueColumns;
export type IssueRow = Omit<typeof schema.issues.$inferSelect, 'searchVector' | 'descriptionText'>;

export interface IssueAccess {
  issue: IssueRow;
  team: TeamRow;
  teamCtx: TeamCtx;
  resource: Extract<Resource, { kind: 'issue' }>;
}

/**
 * The issue a human identifier ("ENG-42") refers to, including former identifiers: the team may
 * have been renamed (team_key_aliases) or the issue moved to another team (issue_number_aliases).
 * Live keys and numbers always win over aliases. Null when nothing matches.
 */
export async function resolveIssueIdentifier(
  db: Executor,
  orgId: string,
  identifier: string,
): Promise<string | null> {
  const parsed = parseIssueIdentifier(identifier);
  if (!parsed) return null;
  const res = await db.execute(sql`
    WITH team AS (
      SELECT id FROM (
        SELECT id, 0 AS rank FROM teams WHERE organization_id = ${orgId} AND key = ${parsed.teamKey}
        UNION ALL
        SELECT team_id, 1 FROM team_key_aliases
         WHERE organization_id = ${orgId} AND key = ${parsed.teamKey}
      ) candidates ORDER BY rank LIMIT 1
    )
    SELECT id FROM (
      SELECT i.id, 0 AS rank FROM issues i, team
       WHERE i.organization_id = ${orgId} AND i.team_id = team.id AND i.number = ${parsed.number}
      UNION ALL
      SELECT a.issue_id, 1 FROM issue_number_aliases a, team
       WHERE a.organization_id = ${orgId} AND a.team_id = team.id AND a.number = ${parsed.number}
    ) found ORDER BY rank LIMIT 1`);
  const row = res.rows[0] as { id: string } | undefined;
  return row?.id ?? null;
}

/** Load an issue by uuid or human identifier (e.g. "ENG-42", or a former one), tenant-scoped. */
export async function loadIssue(
  db: Executor,
  org: OrgContext,
  idOrIdentifier: string,
): Promise<IssueAccess> {
  let condition;
  if (isUuid(idOrIdentifier)) {
    condition = eq(schema.issues.id, idOrIdentifier);
  } else {
    const id = await resolveIssueIdentifier(db, org.id, idOrIdentifier);
    if (!id) throw new NotFoundError('Issue');
    condition = eq(schema.issues.id, id);
  }
  const [row] = await db
    .select({ issue: issueColumns, team: schema.teams, teamRole: schema.teamMembers.role })
    .from(schema.issues)
    .innerJoin(schema.teams, eq(schema.teams.id, schema.issues.teamId))
    .leftJoin(
      schema.teamMembers,
      and(
        eq(schema.teamMembers.teamId, schema.teams.id),
        eq(schema.teamMembers.userId, org.subject.userId),
      ),
    )
    .where(and(condition, eq(schema.issues.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Issue');
  const teamCtx = teamCtxOf(row.team, row.teamRole);
  return {
    issue: row.issue,
    team: row.team,
    teamCtx,
    resource: {
      kind: 'issue',
      team: teamCtx,
      isCreator: row.issue.creatorId === org.subject.userId,
      isAssignee: row.issue.assigneeId === org.subject.userId,
    },
  };
}

// ---------------------------------------------------------------------------------- Projects

export type ProjectRow = typeof schema.projects.$inferSelect;

export interface ProjectAccess {
  project: ProjectRow;
  teamIds: string[];
  resource: Extract<Resource, { kind: 'project' }>;
}

export async function loadProject(
  db: Executor,
  org: OrgContext,
  projectId: string,
): Promise<ProjectAccess> {
  if (!isUuid(projectId)) throw new NotFoundError('Project');
  const [project] = await db
    .select()
    .from(schema.projects)
    .where(and(eq(schema.projects.id, projectId), eq(schema.projects.organizationId, org.id)))
    .limit(1);
  if (!project) throw new NotFoundError('Project');
  const [teams, membership] = await Promise.all([
    db
      .select({
        id: schema.teams.id,
        visibility: schema.teams.visibility,
        archivedAt: schema.teams.archivedAt,
        teamRole: schema.teamMembers.role,
      })
      .from(schema.projectTeams)
      .innerJoin(schema.teams, eq(schema.teams.id, schema.projectTeams.teamId))
      .leftJoin(
        schema.teamMembers,
        and(
          eq(schema.teamMembers.teamId, schema.teams.id),
          eq(schema.teamMembers.userId, org.subject.userId),
        ),
      )
      .where(eq(schema.projectTeams.projectId, projectId)),
    db
      .select({ userId: schema.projectMembers.userId })
      .from(schema.projectMembers)
      .where(
        and(
          eq(schema.projectMembers.projectId, projectId),
          eq(schema.projectMembers.userId, org.subject.userId),
        ),
      )
      .limit(1),
  ]);
  return {
    project,
    teamIds: teams.map((t) => t.id),
    resource: {
      kind: 'project',
      teams: teams.map((t) => teamCtxOf(t, t.teamRole)),
      isMember: membership.length > 0,
      isLead: project.leadId === org.subject.userId,
      isCreator: project.createdById === org.subject.userId,
    },
  };
}

/**
 * SQL condition selecting projects readable by the caller — mirrors `canReadProject`:
 * owner/admin: all; explicit project members; team-less projects (member/viewer);
 * projects linked to at least one readable team.
 */
export function readableProjectCondition(org: OrgContext, readableTeams: readonly string[]) {
  return readableProjectConditionFor(org.role, org.subject.userId, readableTeams);
}

/** `readableProjectCondition` for callers holding only the role and user id (issue DTOs). */
export function readableProjectConditionFor(
  role: OrgRole,
  userId: string,
  readableTeams: readonly string[],
) {
  if (role === 'owner' || role === 'admin') return sql`true`;
  const p = schema.projects;
  const member = sql`EXISTS (SELECT 1 FROM ${schema.projectMembers} pm WHERE pm.project_id = ${p.id} AND pm.user_id = ${userId})`;
  const teamless = sql`NOT EXISTS (SELECT 1 FROM ${schema.projectTeams} pt WHERE pt.project_id = ${p.id})`;
  const viaTeam =
    readableTeams.length > 0
      ? sql`EXISTS (SELECT 1 FROM ${schema.projectTeams} pt WHERE pt.project_id = ${p.id} AND pt.team_id IN (${sql.join(
          readableTeams.map((id) => sql`${id}::uuid`),
          sql`, `,
        )}))`
      : sql`false`;
  const parts = [member, viaTeam];
  if (role === 'member' || role === 'viewer') parts.push(teamless);
  return or(...parts)!;
}

// ----------------------------------------------------------------------- Spaces & documents

export type SpaceRow = typeof schema.spaces.$inferSelect;
export type DocumentRow = typeof schema.documents.$inferSelect;

export function spaceCtxOf(
  space: Pick<SpaceRow, 'visibility' | 'archivedAt'>,
  spaceRole: 'admin' | 'member' | null,
): SpaceCtx {
  return { visibility: space.visibility, spaceRole, archived: space.archivedAt !== null };
}

export async function loadSpace(
  db: Executor,
  org: OrgContext,
  spaceId: string,
): Promise<{ space: SpaceRow; ctx: SpaceCtx; resource: Extract<Resource, { kind: 'space' }> }> {
  if (!isUuid(spaceId)) throw new NotFoundError('Space');
  const [row] = await db
    .select({ space: schema.spaces, spaceRole: schema.spaceMembers.role })
    .from(schema.spaces)
    .leftJoin(
      schema.spaceMembers,
      and(
        eq(schema.spaceMembers.spaceId, schema.spaces.id),
        eq(schema.spaceMembers.userId, org.subject.userId),
      ),
    )
    .where(and(eq(schema.spaces.id, spaceId), eq(schema.spaces.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Space');
  const ctx = spaceCtxOf(row.space, row.spaceRole);
  return {
    space: row.space,
    ctx,
    resource: {
      kind: 'space',
      space: ctx,
      isCreator: row.space.createdById === org.subject.userId,
    },
  };
}

export async function readableSpaceIds(db: Executor, org: OrgContext): Promise<string[]> {
  const rows = await db
    .select({
      id: schema.spaces.id,
      visibility: schema.spaces.visibility,
      archivedAt: schema.spaces.archivedAt,
      spaceRole: schema.spaceMembers.role,
    })
    .from(schema.spaces)
    .leftJoin(
      schema.spaceMembers,
      and(
        eq(schema.spaceMembers.spaceId, schema.spaces.id),
        eq(schema.spaceMembers.userId, org.subject.userId),
      ),
    )
    .where(eq(schema.spaces.organizationId, org.id));
  return rows.filter((r) => canReadSpace(org.role, spaceCtxOf(r, r.spaceRole))).map((r) => r.id);
}

export interface DocumentAccess {
  document: DocumentRow;
  space: SpaceRow;
  spaceCtx: SpaceCtx;
  resource: Extract<Resource, { kind: 'document' }>;
}

export async function loadDocument(
  db: Executor,
  org: OrgContext,
  documentId: string,
): Promise<DocumentAccess> {
  if (!isUuid(documentId)) throw new NotFoundError('Document');
  const [row] = await db
    .select({
      document: schema.documents,
      space: schema.spaces,
      spaceRole: schema.spaceMembers.role,
    })
    .from(schema.documents)
    .innerJoin(schema.spaces, eq(schema.spaces.id, schema.documents.spaceId))
    .leftJoin(
      schema.spaceMembers,
      and(
        eq(schema.spaceMembers.spaceId, schema.spaces.id),
        eq(schema.spaceMembers.userId, org.subject.userId),
      ),
    )
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Document');
  const spaceCtx = spaceCtxOf(row.space, row.spaceRole);
  return {
    document: row.document,
    space: row.space,
    spaceCtx,
    resource: {
      kind: 'document',
      space: spaceCtx,
      isCreator: row.document.createdById === org.subject.userId,
    },
  };
}

// ----------------------------------------------------------------------------------- Channels

export type ChannelRow = typeof schema.channels.$inferSelect;

export function channelCtxOf(
  channel: Pick<ChannelRow, 'type' | 'archivedAt' | 'createdById'>,
  membershipRole: 'admin' | 'member' | null,
  userId: string,
): ChannelCtx {
  return {
    channelType: channel.type,
    isChannelMember: membershipRole !== null,
    channelRole: membershipRole,
    isCreator: channel.createdById === userId,
    archived: channel.archivedAt !== null,
  };
}

export async function loadChannel(
  db: Executor,
  org: OrgContext,
  channelId: string,
): Promise<{ channel: ChannelRow; ctx: ChannelCtx; lastReadSeq: number | null }> {
  if (!isUuid(channelId)) throw new NotFoundError('Channel');
  const [row] = await db
    .select({
      channel: schema.channels,
      role: schema.channelMembers.role,
      lastReadSeq: schema.channelMembers.lastReadSeq,
    })
    .from(schema.channels)
    .leftJoin(
      schema.channelMembers,
      and(
        eq(schema.channelMembers.channelId, schema.channels.id),
        eq(schema.channelMembers.userId, org.subject.userId),
      ),
    )
    .where(and(eq(schema.channels.id, channelId), eq(schema.channels.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Channel');
  return {
    channel: row.channel,
    ctx: channelCtxOf(row.channel, row.role, org.subject.userId),
    lastReadSeq: row.lastReadSeq,
  };
}

export async function readableChannelIds(db: Executor, org: OrgContext): Promise<string[]> {
  const rows = await db
    .select({
      id: schema.channels.id,
      type: schema.channels.type,
      archivedAt: schema.channels.archivedAt,
      createdById: schema.channels.createdById,
      role: schema.channelMembers.role,
    })
    .from(schema.channels)
    .leftJoin(
      schema.channelMembers,
      and(
        eq(schema.channelMembers.channelId, schema.channels.id),
        eq(schema.channelMembers.userId, org.subject.userId),
      ),
    )
    .where(
      and(
        eq(schema.channels.organizationId, org.id),
        // Only public channels or channels the user belongs to can ever be readable.
        or(eq(schema.channels.type, 'public'), sql`${schema.channelMembers.userId} IS NOT NULL`),
      ),
    );
  return rows
    .filter((r) => canReadChannel(org.role, channelCtxOf(r, r.role, org.subject.userId)))
    .map((r) => r.id);
}

// ------------------------------------------------------------------------------------ Members

/** Role of an arbitrary user in the org (null if not a member). */
export async function roleOf(db: Executor, orgId: string, userId: string): Promise<OrgRole | null> {
  const [row] = await db
    .select({ role: schema.memberships.role })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.organizationId, orgId), eq(schema.memberships.userId, userId)))
    .limit(1);
  return row?.role ?? null;
}

/** Assert every user id is a member of the org (assignees, mentions, invitees to channels). */
export async function assertMembers(
  db: Executor,
  orgId: string,
  userIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  if (!unique.every(isUuid)) throw new NotFoundError('User');
  const rows = await db
    .select({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .where(
      and(eq(schema.memberships.organizationId, orgId), inArray(schema.memberships.userId, unique)),
    );
  if (rows.length !== unique.length) throw new NotFoundError('User');
}

/** Org-scoped existence check for teams referenced in a payload. */
export async function assertTeamsInOrg(
  db: Executor,
  orgId: string,
  teamIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(teamIds)];
  if (unique.length === 0) return;
  if (!unique.every(isUuid)) throw new NotFoundError('Team');
  const rows = await db
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(
      and(
        eq(schema.teams.organizationId, orgId),
        inArray(schema.teams.id, unique),
        isNull(schema.teams.archivedAt),
      ),
    );
  if (rows.length !== unique.length) throw new NotFoundError('Team');
}
