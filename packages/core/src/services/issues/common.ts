import type { DbOrTx, Prisma } from '@nexus/db';
import {
  formatIssueIdentifier,
  parseIssueIdentifier,
  validatePropertyValue,
  type DatabasePropertyType,
  type IssueSnapshot,
} from '@nexus/shared';
import {
  assertCan,
  canDo,
  PROJECT_ATTR_SELECT,
  projectAttrs,
  teamAttrs,
  TEAM_ATTR_SELECT,
} from '../../authz.js';
import type { OrgContext } from '../../context.js';
import type { CoreDeps } from '../../deps.js';
import { NotFoundError, ValidationError } from '../../errors.js';
import { issueSummary, ISSUE_SUMMARY_SELECT, type IssueSummaryRow } from '../../presenters.js';

/** Columns needed to authorize, diff and snapshot an issue. */
export const ISSUE_CORE_SELECT = {
  id: true,
  organizationId: true,
  teamId: true,
  number: true,
  title: true,
  stateId: true,
  priority: true,
  assigneeId: true,
  creatorId: true,
  projectId: true,
  milestoneId: true,
  parentId: true,
  estimate: true,
  dueDate: true,
  startDate: true,
  sortOrder: true,
  startedAt: true,
  completedAt: true,
  canceledAt: true,
  archivedAt: true,
  deletedAt: true,
  recurrence: true,
  customFields: true,
  version: true,
  team: { select: { ...TEAM_ATTR_SELECT, key: true, workflowId: true } },
  state: { select: { id: true, name: true, type: true } },
  labels: { select: { labelId: true } },
} as const;

export type IssueCoreRow = Prisma.IssueGetPayload<{ select: typeof ISSUE_CORE_SELECT }>;

/**
 * Resolves an issue by UUID or human identifier (ENG-42, including identifiers of
 * issues that later moved teams) and enforces read access. Soft-deleted issues are
 * only returned when `includeDeleted` is set (trash views).
 */
export async function resolveIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  options: { includeDeleted?: boolean; db?: DbOrTx } = {},
): Promise<IssueCoreRow> {
  const db = options.db ?? deps.db;
  let where: Prisma.IssueWhereInput | null = null;
  const parsed = parseIssueIdentifier(idOrIdentifier);
  if (parsed) {
    const team = await db.team.findFirst({
      where: { organizationId: ctx.orgId, key: parsed.teamKey },
      select: { id: true },
    });
    if (team) {
      where = { organizationId: ctx.orgId, teamId: team.id, number: parsed.number };
      const direct = await db.issue.count({ where });
      if (direct === 0) {
        const alias = await db.issueIdentifierAlias.findUnique({
          where: { teamId_number: { teamId: team.id, number: parsed.number } },
          select: { issueId: true },
        });
        where = alias ? { organizationId: ctx.orgId, id: alias.issueId } : null;
      }
    }
  } else if (/^[0-9a-f-]{36}$/i.test(idOrIdentifier)) {
    where = { organizationId: ctx.orgId, id: idOrIdentifier.toLowerCase() };
  }
  const issue = where ? await db.issue.findFirst({ where, select: ISSUE_CORE_SELECT }) : null;
  if (!issue || (issue.deletedAt && !options.includeDeleted)) throw new NotFoundError('Issue');
  assertCan(
    ctx.principal,
    'read',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  return issue;
}

export function identifierOf(issue: { number: number; team: { key: string } }): string {
  return formatIssueIdentifier(issue.team.key, issue.number);
}

export async function loadIssueSummary(db: DbOrTx, issueId: string) {
  const row = await db.issue.findUniqueOrThrow({
    where: { id: issueId },
    select: ISSUE_SUMMARY_SELECT,
  });
  return issueSummary(row as IssueSummaryRow);
}

export function snapshotOf(issue: IssueCoreRow): IssueSnapshot {
  return {
    id: issue.id,
    teamId: issue.teamId,
    projectId: issue.projectId,
    stateId: issue.stateId,
    stateType: issue.state.type,
    priority: issue.priority,
    assigneeId: issue.assigneeId,
    creatorId: issue.creatorId,
    labelIds: issue.labels.map((l) => l.labelId),
    estimate: issue.estimate,
    title: issue.title,
  };
}

// ---------------------------------------------------------------------------
// Reference validation (every id in an input must belong to this org and be usable)
// ---------------------------------------------------------------------------

export async function assertStateInWorkflow(
  db: DbOrTx,
  orgId: string,
  workflowId: string,
  stateId: string,
) {
  const state = await db.workflowState.findFirst({
    where: { id: stateId, organizationId: orgId, workflowId },
    select: { id: true, name: true, type: true },
  });
  if (!state)
    throw new ValidationError("State does not belong to this team's workflow", [
      { path: ['stateId'], message: 'Invalid state for this team' },
    ]);
  return state;
}

export async function defaultStateFor(db: DbOrTx, workflowId: string) {
  const state =
    (await db.workflowState.findFirst({
      where: { workflowId, isDefault: true },
      select: { id: true, name: true, type: true },
    })) ??
    (await db.workflowState.findFirst({
      where: { workflowId, type: { in: ['UNSTARTED', 'BACKLOG'] } },
      orderBy: { position: 'asc' },
      select: { id: true, name: true, type: true },
    }));
  if (!state) throw new ValidationError('Team workflow has no default state');
  return state;
}

/**
 * Assignees must be organization members; for private teams (and for guests) they must
 * also belong to the team — otherwise the assignee could not even see the issue.
 */
export async function assertAssignable(
  db: DbOrTx,
  orgId: string,
  team: { id: string; visibility: 'PUBLIC' | 'PRIVATE' },
  userId: string,
) {
  const member = await db.membership.findUnique({
    where: { organizationId_userId: { organizationId: orgId, userId } },
    select: { role: true, teamMemberships: { where: { teamId: team.id }, select: { id: true } } },
  });
  if (!member)
    throw new ValidationError('Assignee is not a member of this organization', [
      { path: ['assigneeId'], message: 'Not a member' },
    ]);
  const inTeam = member.teamMemberships.length > 0;
  if (!inTeam && (team.visibility === 'PRIVATE' || member.role === 'GUEST')) {
    throw new ValidationError('Assignee cannot access this team', [
      { path: ['assigneeId'], message: 'Assignee must be a member of this team' },
    ]);
  }
}

export async function assertProjectUsable(db: DbOrTx, ctx: OrgContext, projectId: string) {
  const project = await db.project.findFirst({
    where: { id: projectId, organizationId: ctx.orgId, deletedAt: null },
    select: { id: true, ...PROJECT_ATTR_SELECT },
  });
  if (
    !project ||
    !canDo(ctx.principal, 'read', { kind: 'project', project: projectAttrs(project) })
  ) {
    throw new ValidationError('Unknown project', [
      { path: ['projectId'], message: 'Project does not exist' },
    ]);
  }
  return project;
}

export async function assertMilestone(db: DbOrTx, orgId: string, milestoneId: string) {
  const milestone = await db.milestone.findFirst({
    where: { id: milestoneId, organizationId: orgId },
    select: { id: true, projectId: true },
  });
  if (!milestone)
    throw new ValidationError('Unknown milestone', [
      { path: ['milestoneId'], message: 'Milestone does not exist' },
    ]);
  return milestone;
}

export async function assertLabelsUsable(
  db: DbOrTx,
  orgId: string,
  teamId: string,
  labelIds: readonly string[],
) {
  const unique = [...new Set(labelIds)];
  if (unique.length === 0) return unique;
  const found = await db.label.findMany({
    where: {
      id: { in: unique },
      organizationId: orgId,
      archivedAt: null,
      OR: [{ teamId: null }, { teamId }],
    },
    select: { id: true },
  });
  if (found.length !== unique.length)
    throw new ValidationError('Unknown label', [
      { path: ['labelIds'], message: 'One or more labels are not available for this team' },
    ]);
  return unique;
}

/** Walks up the parent chain to reject cycles (A → B → A) and over-deep nesting. */
export async function assertValidParent(
  db: DbOrTx,
  ctx: OrgContext,
  issueId: string | null,
  parentId: string,
) {
  if (issueId && parentId === issueId)
    throw new ValidationError('An issue cannot be its own parent', [
      { path: ['parentId'], message: 'Invalid parent' },
    ]);
  const parent = await db.issue.findFirst({
    where: { id: parentId, organizationId: ctx.orgId, deletedAt: null },
    select: { id: true, parentId: true, creatorId: true, team: { select: TEAM_ATTR_SELECT } },
  });
  if (!parent || !canDo(ctx.principal, 'read', { kind: 'issue', team: teamAttrs(parent.team) })) {
    throw new ValidationError('Unknown parent issue', [
      { path: ['parentId'], message: 'Parent issue does not exist' },
    ]);
  }
  let cursor: string | null = parent.parentId;
  for (let depth = 0; cursor; depth++) {
    if (cursor === issueId)
      throw new ValidationError('This would create a cycle of sub-issues', [
        { path: ['parentId'], message: 'Cycle detected' },
      ]);
    if (depth > 20)
      throw new ValidationError('Sub-issues are nested too deeply', [
        { path: ['parentId'], message: 'Too deep' },
      ]);
    const next: { parentId: string | null } | null = await db.issue.findUnique({
      where: { id: cursor },
      select: { parentId: true },
    });
    cursor = next?.parentId ?? null;
  }
}

/** Validates custom field values against active definitions for the team/org. */
export async function validateCustomFields(
  db: DbOrTx,
  orgId: string,
  teamId: string,
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const ids = Object.keys(values);
  if (ids.length === 0) return {};
  const defs = await db.customFieldDefinition.findMany({
    where: {
      id: { in: ids },
      organizationId: orgId,
      archivedAt: null,
      OR: [{ teamId: null }, { teamId }],
    },
    select: { id: true, type: true, config: true },
  });
  const byId = new Map(defs.map((d) => [d.id, d]));
  const out: Record<string, unknown> = {};
  for (const [id, value] of Object.entries(values)) {
    const def = byId.get(id);
    if (!def)
      throw new ValidationError('Unknown custom field', [
        { path: ['customFields', id], message: 'Unknown field' },
      ]);
    const result = validatePropertyValue(
      {
        id,
        type: def.type as DatabasePropertyType,
        config: (def.config ?? {}) as Record<string, unknown>,
      },
      value,
    );
    if (!result.ok)
      throw new ValidationError(result.message, [
        { path: ['customFields', id], message: result.message },
      ]);
    if (result.value !== null) out[id] = result.value;
  }
  return out;
}

export function realtimeTopicsFor(
  issue: { id: string; teamId: string; projectId: string | null },
  extraProjectIds: (string | null)[] = [],
): string[] {
  const topics = new Set([`team:${issue.teamId}`, `issue:${issue.id}`]);
  for (const p of [issue.projectId, ...extraProjectIds]) if (p) topics.add(`project:${p}`);
  return [...topics];
}
