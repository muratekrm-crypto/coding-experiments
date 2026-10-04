import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { canReadTeam } from '@nexus/shared/authz';
import { isValidDateOnly, LIMITS } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import {
  authorize,
  loadIssue,
  loadProject,
  roleOf,
  teamCtxOf,
  type TeamRow,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { NotFoundError, ValidationError } from '../../lib/errors';

/**
 * Validation of ids and values referenced by issue payloads. Every lookup is scoped to the
 * organization: ids from another tenant are indistinguishable from unknown ids (404); ids that
 * exist in the org but do not fit this issue (another team's state or label, a milestone of
 * another project) are validation errors (400).
 */

export type StateRow = typeof schema.workflowStates.$inferSelect;

const invalid = (path: string, message: string) =>
  new ValidationError(message, [{ path: `body.${path}`, message }]);

// ---------------------------------------------------------------------------------- states

export async function teamStates(db: Executor, orgId: string, teamId: string) {
  return db
    .select()
    .from(schema.workflowStates)
    .where(
      and(
        eq(schema.workflowStates.organizationId, orgId),
        eq(schema.workflowStates.teamId, teamId),
      ),
    );
}

export async function defaultState(db: Executor, orgId: string, teamId: string) {
  const states = await teamStates(db, orgId, teamId);
  const state = states.find((s) => s.isDefault) ?? states[0];
  if (!state) throw new ValidationError('The team has no workflow states');
  return state;
}

/** A state of `teamId` (404 for unknown / other-tenant ids, 400 for another team's state). */
export async function stateOfTeam(
  db: Executor,
  orgId: string,
  teamId: string,
  stateId: string,
  path = 'stateId',
): Promise<StateRow> {
  const [state] = await db
    .select()
    .from(schema.workflowStates)
    .where(
      and(eq(schema.workflowStates.id, stateId), eq(schema.workflowStates.organizationId, orgId)),
    )
    .limit(1);
  if (!state) throw new NotFoundError('Workflow state');
  if (state.teamId !== teamId) throw invalid(path, 'The state does not belong to this team');
  return state;
}

// ---------------------------------------------------------------------------------- labels

/** Labels usable on an issue of `teamId`: org-wide or the team's own, not archived. */
export async function partitionLabels(
  db: Executor,
  orgId: string,
  teamId: string,
  labelIds: readonly string[],
): Promise<{ valid: string[]; foreign: string[]; unknown: string[] }> {
  const unique = [...new Set(labelIds)];
  if (unique.length === 0) return { valid: [], foreign: [], unknown: [] };
  const rows = await db
    .select({
      id: schema.labels.id,
      teamId: schema.labels.teamId,
      archivedAt: schema.labels.archivedAt,
    })
    .from(schema.labels)
    .where(and(eq(schema.labels.organizationId, orgId), inArray(schema.labels.id, unique)));
  const found = new Map(rows.map((r) => [r.id, r]));
  const valid: string[] = [];
  const foreign: string[] = [];
  const unknown: string[] = [];
  for (const id of unique) {
    const r = found.get(id);
    if (!r) unknown.push(id);
    else if ((r.teamId === null || r.teamId === teamId) && r.archivedAt === null) valid.push(id);
    else foreign.push(id);
  }
  return { valid, foreign, unknown };
}

export async function assertLabels(
  db: Executor,
  orgId: string,
  teamId: string,
  labelIds: readonly string[],
  path = 'labelIds',
): Promise<string[]> {
  const { valid, foreign, unknown } = await partitionLabels(db, orgId, teamId, labelIds);
  if (unknown.length > 0) throw new NotFoundError('Label');
  if (foreign.length > 0)
    throw invalid(path, 'Labels must be workspace labels or labels of this team');
  if (valid.length > LIMITS.labelsPerIssueMax)
    throw invalid(path, `An issue can have at most ${LIMITS.labelsPerIssueMax} labels`);
  return valid;
}

// -------------------------------------------------------------------------------- assignee

export type AssigneeCheck = 'ok' | 'not_member' | 'no_team_access';

/** Whether `userId` may be assigned issues of `team` (org member who can read the team). */
export async function checkAssignee(
  db: Executor,
  orgId: string,
  team: Pick<TeamRow, 'id' | 'visibility' | 'archivedAt'>,
  userId: string,
): Promise<AssigneeCheck> {
  const role = await roleOf(db, orgId, userId);
  if (!role) return 'not_member';
  const [tm] = await db
    .select({ role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .where(and(eq(schema.teamMembers.teamId, team.id), eq(schema.teamMembers.userId, userId)))
    .limit(1);
  return canReadTeam(role, teamCtxOf(team, tm?.role ?? null)) ? 'ok' : 'no_team_access';
}

export async function assertAssignee(
  db: Executor,
  orgId: string,
  team: Pick<TeamRow, 'id' | 'visibility' | 'archivedAt'>,
  userId: string,
  path = 'assigneeId',
): Promise<void> {
  const check = await checkAssignee(db, orgId, team, userId);
  if (check === 'not_member') throw new NotFoundError('User');
  if (check === 'no_team_access') throw invalid(path, 'The assignee cannot access this team');
}

/** Of `userIds`, those that are members of the org (e.g. before auto-subscribing). */
export async function orgMembersAmong(
  db: Executor,
  orgId: string,
  userIds: readonly (string | null)[],
): Promise<string[]> {
  const unique = [...new Set(userIds.filter((u): u is string => u !== null))];
  if (unique.length === 0) return [];
  const rows = await db
    .select({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .where(
      and(eq(schema.memberships.organizationId, orgId), inArray(schema.memberships.userId, unique)),
    );
  return rows.map((r) => r.userId);
}

// ------------------------------------------------------------------------ project/milestone

/** The project must exist in the org and be readable by the caller. */
export async function assertProject(db: Executor, org: OrgContext, projectId: string) {
  const access = await loadProject(db, org, projectId);
  authorize(org, 'read', access.resource, 'Project');
  return access.project;
}

export async function assertMilestone(
  db: Executor,
  orgId: string,
  milestoneId: string,
  projectId: string | null,
  path = 'milestoneId',
): Promise<void> {
  const [m] = await db
    .select({ projectId: schema.milestones.projectId })
    .from(schema.milestones)
    .where(and(eq(schema.milestones.id, milestoneId), eq(schema.milestones.organizationId, orgId)))
    .limit(1);
  if (!m) throw new NotFoundError('Milestone');
  if (projectId === null) throw invalid(path, 'A milestone requires a project');
  if (m.projectId !== projectId)
    throw invalid(path, 'The milestone does not belong to the project');
}

export async function milestoneBelongsTo(
  db: Executor,
  orgId: string,
  milestoneId: string,
  projectId: string | null,
): Promise<boolean> {
  if (projectId === null) return false;
  const [m] = await db
    .select({ id: schema.milestones.id })
    .from(schema.milestones)
    .where(
      and(
        eq(schema.milestones.id, milestoneId),
        eq(schema.milestones.organizationId, orgId),
        eq(schema.milestones.projectId, projectId),
      ),
    )
    .limit(1);
  return m !== undefined;
}

// ---------------------------------------------------------------------------------- parent

/** The parent must be an issue of the org that the caller can read. */
export async function assertParent(db: Executor, org: OrgContext, parentId: string) {
  const access = await loadIssue(db, org, parentId);
  authorize(org, 'read', access.resource, 'Parent issue');
  return access.issue;
}

/**
 * Serialize hierarchy changes within an organization so two concurrent re-parentings cannot
 * jointly create a cycle that neither would create alone (A→B and B→A at the same time).
 */
export async function lockIssueTree(db: Executor, orgId: string): Promise<void> {
  await db.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`issue-tree:${orgId}`}, 0))`,
  );
}

/** True when `issueId` is `parentId` or one of its ancestors (setting the parent would loop). */
async function wouldCreateCycle(
  db: Executor,
  orgId: string,
  issueId: string,
  parentId: string,
): Promise<boolean> {
  if (issueId === parentId) return true;
  const result = await db.execute<{ found: number }>(sql`
    WITH RECURSIVE ancestors(id, parent_id, depth) AS (
      SELECT id, parent_id, 1 FROM ${schema.issues}
       WHERE id = ${parentId} AND organization_id = ${orgId}
      UNION ALL
      SELECT i.id, i.parent_id, a.depth + 1
        FROM ${schema.issues} i JOIN ancestors a ON i.id = a.parent_id
       WHERE a.depth < 10000 AND i.organization_id = ${orgId}
    )
    SELECT 1 AS found FROM ancestors WHERE id = ${issueId} LIMIT 1`);
  return result.rows.length > 0;
}

export async function assertNoCycle(
  db: Executor,
  orgId: string,
  issueId: string,
  parentId: string,
): Promise<void> {
  if (await wouldCreateCycle(db, orgId, issueId, parentId))
    throw invalid('parentId', 'An issue cannot be a sub-issue of itself or of its own sub-issues');
}

// ---------------------------------------------------------------------------- custom fields

type CustomFieldDefinition = typeof schema.customFieldDefinitions.$inferSelect;
export type CustomFieldValue = string | number | boolean;

export async function customFieldDefinitions(
  db: Executor,
  orgId: string,
  ids: readonly string[],
): Promise<Map<string, CustomFieldDefinition>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select()
    .from(schema.customFieldDefinitions)
    .where(
      and(
        eq(schema.customFieldDefinitions.organizationId, orgId),
        inArray(schema.customFieldDefinitions.id, [...new Set(ids)]),
      ),
    );
  return new Map(rows.map((r) => [r.id, r]));
}

const definitionAppliesTo = (def: CustomFieldDefinition, teamId: string): boolean =>
  def.archivedAt === null && (def.teamId === null || def.teamId === teamId);

function valueMatches(def: CustomFieldDefinition, value: CustomFieldValue): boolean {
  switch (def.type) {
    case 'text':
      return typeof value === 'string' && value.length <= 2000;
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'select':
      return typeof value === 'string' && def.options.some((o) => o.id === value);
    case 'date':
      return typeof value === 'string' && isValidDateOnly(value);
    case 'checkbox':
      return typeof value === 'boolean';
  }
}

/**
 * Validate `input` against the definitions applicable to `teamId` and merge it into
 * `existing` (null removes a value). Returns the new value map.
 */
export async function mergeCustomFields(
  db: Executor,
  orgId: string,
  teamId: string,
  existing: Record<string, unknown>,
  input: Record<string, CustomFieldValue | null>,
): Promise<Record<string, unknown>> {
  const keys = Object.keys(input);
  const defs = await customFieldDefinitions(db, orgId, keys);
  const out: Record<string, unknown> = { ...existing };
  for (const key of keys) {
    const def = defs.get(key);
    if (!def) throw new NotFoundError('Custom field');
    const value = input[key];
    if (value === null || value === undefined) {
      delete out[key];
      continue;
    }
    if (!definitionAppliesTo(def, teamId))
      throw invalid(`customFields.${key}`, 'This custom field is not available for this team');
    if (!valueMatches(def, value))
      throw invalid(`customFields.${key}`, `Invalid value for a ${def.type} field`);
    out[key] = value;
  }
  return out;
}

/** Keep only values whose definitions apply to `teamId` (team moves, duplicates). */
export async function retainCustomFields(
  db: Executor,
  orgId: string,
  teamId: string,
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const defs = await customFieldDefinitions(db, orgId, Object.keys(values));
  return Object.fromEntries(
    Object.entries(values).filter(([k]) => {
      const def = defs.get(k);
      return def !== undefined && definitionAppliesTo(def, teamId);
    }),
  );
}

// -------------------------------------------------------------------------------- templates

/** Template defaults are stored JSON written by another module: parse defensively. */
const templateDefaultsSchema = z.object({
  priority: z.number().int().min(0).max(4).optional().catch(undefined),
  labelIds: z.array(z.uuid()).max(LIMITS.labelsPerIssueMax).optional().catch(undefined),
  estimate: z.number().min(0).max(1000).nullable().optional().catch(undefined),
  stateId: z.uuid().optional().catch(undefined),
  assigneeId: z.uuid().nullable().optional().catch(undefined),
  projectId: z.uuid().nullable().optional().catch(undefined),
});
export type TemplateDefaults = z.infer<typeof templateDefaultsSchema> & {
  title?: string;
  description?: (typeof schema.issueTemplates.$inferSelect)['description'];
};

export async function loadTemplateDefaults(
  db: Executor,
  orgId: string,
  teamId: string,
  templateId: string,
): Promise<TemplateDefaults> {
  const [tpl] = await db
    .select()
    .from(schema.issueTemplates)
    .where(
      and(
        eq(schema.issueTemplates.id, templateId),
        eq(schema.issueTemplates.organizationId, orgId),
      ),
    )
    .limit(1);
  if (!tpl) throw new NotFoundError('Template');
  if (tpl.teamId !== null && tpl.teamId !== teamId)
    throw invalid('templateId', 'The template belongs to another team');
  const parsed = templateDefaultsSchema.safeParse(tpl.defaults ?? {});
  const defaults = parsed.success ? parsed.data : {};
  return {
    ...defaults,
    ...(tpl.title.trim() ? { title: tpl.title.trim() } : {}),
    ...(tpl.description ? { description: tpl.description } : {}),
  };
}

// ------------------------------------------------------------------------------------ misc

export function assertDateOrder(startDate: string | null, dueDate: string | null): void {
  if (startDate && dueDate && startDate > dueDate)
    throw invalid('startDate', 'startDate must not be after dueDate');
}

/** Org-scoped team row lookup without authorization (for ids already authorized). */
export async function teamRow(db: Executor, orgId: string, teamId: string): Promise<TeamRow> {
  const [team] = await db
    .select()
    .from(schema.teams)
    .where(and(eq(schema.teams.id, teamId), eq(schema.teams.organizationId, orgId)))
    .limit(1);
  if (!team) throw new NotFoundError('Team');
  return team;
}
