import { and, eq, inArray, isNull } from 'drizzle-orm';
import { can, decideRole, type Resource } from '@nexus/shared/authz';
import { formatIssueIdentifier, isUuid, type OrgRole } from '@nexus/shared';
import type { commentsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import {
  authorize,
  loadDocument,
  loadIssue,
  loadProject,
  spaceCtxOf,
  teamCtxOf,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { AppError, NotFoundError } from '../../lib/errors';
import type { EventPayloads } from '../../events/catalog';
import type { ActivityInput } from '../../events/activity';

/**
 * Comment targets and the `comment` authorization resource.
 *
 * A comment's permissions derive from its target: `parentReadable` / `parentCommentable` are
 * computed with the central policy (`can`) on the target loaded through the tenant-scoped
 * loaders, then `authorize(org, action, { kind: 'comment', … })` decides. Archived targets are
 * read-only.
 */
type CommentTargetType = commentsContract.CommentTargetType;
export type CommentRow = typeof schema.comments.$inferSelect;
export type CommentResource = Extract<Resource, { kind: 'comment' }>;

export interface TargetAccess {
  type: CommentTargetType;
  /** Id of the target row (issue / document / project update). */
  id: string;
  label: 'Issue' | 'Document' | 'Project update';
  readable: boolean;
  commentable: boolean;
  /** The target or its container (team / space) is archived: read-only. */
  archived: boolean;
  /** Realtime room whose read permission matches the target. */
  room: string;
  /** Snapshot for domain event payloads. */
  event: EventPayloads['comment.created']['target'];
  /** Where the 'commented' activity is recorded. */
  activity: Pick<ActivityInput, 'entityType' | 'entityId' | 'teamId' | 'projectId'>;
  /** Comment row column holding the target id. */
  column: 'issueId' | 'documentId' | 'projectUpdateId';
  /** Of the given org members, those allowed to read the target (mention filtering). */
  filterReaders: (db: Executor, userIds: readonly string[]) => Promise<string[]>;
}

const allowedBy = (org: OrgContext, action: 'read' | 'comment', resource: Resource) =>
  can(org.subject, action, resource).allowed;

async function rolesOf(
  db: Executor,
  orgId: string,
  userIds: readonly string[],
): Promise<Map<string, OrgRole>> {
  const ids = [...new Set(userIds)].filter(isUuid);
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ userId: schema.memberships.userId, role: schema.memberships.role })
    .from(schema.memberships)
    .where(
      and(eq(schema.memberships.organizationId, orgId), inArray(schema.memberships.userId, ids)),
    )
    .limit(ids.length);
  return new Map(rows.map((r) => [r.userId, r.role]));
}

export async function loadIssueTarget(
  db: Executor,
  org: OrgContext,
  issueIdOrIdentifier: string,
): Promise<TargetAccess> {
  const access = await loadIssue(db, org, issueIdOrIdentifier);
  const { issue, team } = access;
  const archived = issue.archivedAt !== null || team.archivedAt !== null;
  return {
    type: 'issue',
    id: issue.id,
    label: 'Issue',
    readable: allowedBy(org, 'read', access.resource),
    commentable: !archived && allowedBy(org, 'comment', access.resource),
    archived,
    room: formatRoom('issue', issue.id),
    event: {
      type: 'issue',
      id: issue.id,
      title: issue.title,
      identifier: formatIssueIdentifier(team.key, issue.number),
      teamId: team.id,
      ...(issue.projectId ? { projectId: issue.projectId } : {}),
    },
    activity: {
      entityType: 'issue',
      entityId: issue.id,
      teamId: team.id,
      projectId: issue.projectId,
    },
    column: 'issueId',
    filterReaders: async (tx, userIds) => {
      const roles = await rolesOf(tx, org.id, userIds);
      if (roles.size === 0) return [];
      const teamRoles = await tx
        .select({ userId: schema.teamMembers.userId, role: schema.teamMembers.role })
        .from(schema.teamMembers)
        .where(
          and(
            eq(schema.teamMembers.teamId, team.id),
            inArray(schema.teamMembers.userId, [...roles.keys()]),
          ),
        );
      const byUser = new Map(teamRoles.map((r) => [r.userId, r.role]));
      return [...roles].flatMap(([userId, role]) =>
        decideRole(role, 'read', {
          kind: 'issue',
          team: teamCtxOf(team, byUser.get(userId) ?? null),
          isCreator: issue.creatorId === userId,
          isAssignee: issue.assigneeId === userId,
        }).allowed
          ? [userId]
          : [],
      );
    },
  };
}

export async function loadDocumentTarget(
  db: Executor,
  org: OrgContext,
  documentId: string,
): Promise<TargetAccess> {
  const access = await loadDocument(db, org, documentId);
  const { document, space } = access;
  const archived = document.archivedAt !== null || space.archivedAt !== null;
  return {
    type: 'document',
    id: document.id,
    label: 'Document',
    readable: allowedBy(org, 'read', access.resource),
    commentable: !archived && allowedBy(org, 'comment', access.resource),
    archived,
    room: formatRoom('doc', document.id),
    event: {
      type: 'document',
      id: document.id,
      title: document.title,
      ...(document.projectId ? { projectId: document.projectId } : {}),
    },
    activity: {
      entityType: 'document',
      entityId: document.id,
      teamId: null,
      projectId: document.projectId,
    },
    column: 'documentId',
    filterReaders: async (tx, userIds) => {
      const roles = await rolesOf(tx, org.id, userIds);
      if (roles.size === 0) return [];
      const spaceRoles = await tx
        .select({ userId: schema.spaceMembers.userId, role: schema.spaceMembers.role })
        .from(schema.spaceMembers)
        .where(
          and(
            eq(schema.spaceMembers.spaceId, space.id),
            inArray(schema.spaceMembers.userId, [...roles.keys()]),
          ),
        );
      const byUser = new Map(spaceRoles.map((r) => [r.userId, r.role]));
      return [...roles].flatMap(([userId, role]) =>
        decideRole(role, 'read', {
          kind: 'document',
          space: spaceCtxOf(space, byUser.get(userId) ?? null),
          isCreator: document.createdById === userId,
        }).allowed
          ? [userId]
          : [],
      );
    },
  };
}

export async function loadProjectUpdateTarget(
  db: Executor,
  org: OrgContext,
  updateId: string,
): Promise<TargetAccess> {
  if (!isUuid(updateId)) throw new NotFoundError('Project update');
  const [update] = await db
    .select({ id: schema.projectUpdates.id, projectId: schema.projectUpdates.projectId })
    .from(schema.projectUpdates)
    .where(
      and(
        eq(schema.projectUpdates.id, updateId),
        eq(schema.projectUpdates.organizationId, org.id),
        isNull(schema.projectUpdates.deletedAt),
      ),
    )
    .limit(1);
  if (!update) throw new NotFoundError('Project update');
  const access = await loadProject(db, org, update.projectId);
  const { project } = access;
  const archived = project.archivedAt !== null;
  return {
    type: 'project_update',
    id: update.id,
    label: 'Project update',
    readable: allowedBy(org, 'read', access.resource),
    commentable: !archived && allowedBy(org, 'comment', access.resource),
    archived,
    room: formatRoom('project', project.id),
    event: { type: 'project_update', id: update.id, title: project.name, projectId: project.id },
    activity: {
      entityType: 'project',
      entityId: project.id,
      teamId: null,
      projectId: project.id,
    },
    column: 'projectUpdateId',
    filterReaders: async (tx, userIds) => {
      const roles = await rolesOf(tx, org.id, userIds);
      if (roles.size === 0) return [];
      const candidates = [...roles.keys()];
      const [teams, members] = await Promise.all([
        tx
          .select({
            teamId: schema.teams.id,
            visibility: schema.teams.visibility,
            archivedAt: schema.teams.archivedAt,
          })
          .from(schema.projectTeams)
          .innerJoin(schema.teams, eq(schema.teams.id, schema.projectTeams.teamId))
          .where(eq(schema.projectTeams.projectId, project.id)),
        tx
          .select({ userId: schema.projectMembers.userId })
          .from(schema.projectMembers)
          .where(
            and(
              eq(schema.projectMembers.projectId, project.id),
              inArray(schema.projectMembers.userId, candidates),
            ),
          ),
      ]);
      const teamRoles =
        teams.length === 0
          ? []
          : await tx
              .select({
                teamId: schema.teamMembers.teamId,
                userId: schema.teamMembers.userId,
                role: schema.teamMembers.role,
              })
              .from(schema.teamMembers)
              .where(
                and(
                  inArray(
                    schema.teamMembers.teamId,
                    teams.map((t) => t.teamId),
                  ),
                  inArray(schema.teamMembers.userId, candidates),
                ),
              );
      const memberIds = new Set(members.map((m) => m.userId));
      return [...roles].flatMap(([userId, role]) => {
        const teamCtxs = teams.map((t) =>
          teamCtxOf(
            t,
            teamRoles.find((r) => r.teamId === t.teamId && r.userId === userId)?.role ?? null,
          ),
        );
        return decideRole(role, 'read', {
          kind: 'project',
          teams: teamCtxs,
          isMember: memberIds.has(userId),
          isLead: project.leadId === userId,
          isCreator: project.createdById === userId,
        }).allowed
          ? [userId]
          : [];
      });
    },
  };
}

export function loadTarget(
  db: Executor,
  org: OrgContext,
  type: CommentTargetType,
  id: string,
): Promise<TargetAccess> {
  switch (type) {
    case 'issue':
      return loadIssueTarget(db, org, id);
    case 'document':
      return loadDocumentTarget(db, org, id);
    case 'project_update':
      return loadProjectUpdateTarget(db, org, id);
  }
}

export function targetOfRow(row: Pick<CommentRow, 'issueId' | 'documentId' | 'projectUpdateId'>): {
  type: CommentTargetType;
  id: string;
} {
  if (row.issueId) return { type: 'issue', id: row.issueId };
  if (row.documentId) return { type: 'document', id: row.documentId };
  if (row.projectUpdateId) return { type: 'project_update', id: row.projectUpdateId };
  // The comments_single_parent CHECK makes this unreachable.
  throw new Error('Comment without target');
}

/** Insert values for the comment row's target column. */
export function targetColumnValues(
  target: Pick<TargetAccess, 'column' | 'id'>,
): Pick<Partial<CommentRow>, 'issueId' | 'documentId' | 'projectUpdateId'> {
  switch (target.column) {
    case 'issueId':
      return { issueId: target.id };
    case 'documentId':
      return { documentId: target.id };
    case 'projectUpdateId':
      return { projectUpdateId: target.id };
  }
}

export function commentResource(
  org: OrgContext,
  target: TargetAccess,
  authorId: string | null,
): CommentResource {
  return {
    kind: 'comment',
    parentReadable: target.readable,
    parentCommentable: target.commentable,
    isAuthor: authorId !== null && authorId === org.subject.userId,
  };
}

/** Read access to a target's comments (404 when the target is not visible). */
export function authorizeTargetRead(org: OrgContext, target: TargetAccess): void {
  authorize(org, 'read', commentResource(org, target, null), target.label);
}

/** New comment / reaction on a target: visible, not archived, and commentable. */
export function authorizeTargetComment(org: OrgContext, target: TargetAccess): void {
  authorizeTargetRead(org, target);
  if (target.archived)
    throw new AppError('unprocessable', `${target.label} is archived`, { reason: 'archived' });
  authorize(org, 'create', commentResource(org, target, null), target.label);
}

export interface CommentAccess {
  comment: CommentRow;
  target: TargetAccess;
  resource: CommentResource;
}

/**
 * Load a comment (tenant-scoped) with its target's access context. Comments whose target the
 * caller cannot read are indistinguishable from missing ones (404).
 */
export async function loadComment(
  db: Executor,
  org: OrgContext,
  commentId: string,
  options: { forUpdate?: boolean } = {},
): Promise<CommentAccess> {
  if (!isUuid(commentId)) throw new NotFoundError('Comment');
  const query = db
    .select()
    .from(schema.comments)
    .where(and(eq(schema.comments.id, commentId), eq(schema.comments.organizationId, org.id)))
    .limit(1);
  const [comment] = options.forUpdate ? await query.for('update') : await query;
  if (!comment) throw new NotFoundError('Comment');
  const ref = targetOfRow(comment);
  let target: TargetAccess;
  try {
    target = await loadTarget(db, org, ref.type, ref.id);
  } catch (err) {
    // A deleted project update hides its comments.
    if (err instanceof NotFoundError) throw new NotFoundError('Comment');
    throw err;
  }
  const resource = commentResource(org, target, comment.authorId);
  authorize(org, 'read', resource, 'Comment');
  return { comment, target, resource };
}
