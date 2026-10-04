import { and, count, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { decodeCursor, formatIssueIdentifier, isUuid, toPage, type Page } from '@nexus/shared';
import type { Resource } from '@nexus/shared/authz';
import {
  automationRuleSchema,
  explainRule,
  type AutomationEvent,
  type IssueSnapshot,
} from '@nexus/shared/automation';
import type { automationsContract as AC } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit, type AuditAction, type RequestMeta } from '../../events/audit';
import type { EventActor } from '../../events/outbox';
import {
  authorize,
  loadIssue,
  loadTeam,
  readableTeamIds,
  type TeamRow,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import { loadSnapshot } from '../issues/dto';
import { toAutomationDto, toAutomationDtos, toRunDtos, type AutomationRow } from './dto';
import { simulateActions, toIssueSnapshot } from './engine';
import { assertRuleReferences } from './references';

/** Every event of an organization is evaluated against all its enabled rules: keep it bounded. */
export const MAX_AUTOMATIONS_PER_ORG = 200;

const a = schema.automations;
const runs = schema.automationRuns;

type AutomationResource = Extract<Resource, { kind: 'automation' }>;

interface AutomationAccess {
  row: AutomationRow;
  team: TeamRow | null;
  resource: AutomationResource;
}

const ORG_WIDE: AutomationResource = { kind: 'automation', team: null };

const creatorOf = (actor: EventActor) =>
  actor.type === 'user' || actor.type === 'api_key' ? actor.id : null;

/** Tenant-scoped load + the caller's view of the rule's team (read is authorized here: 404). */
async function loadAutomation(
  db: Executor,
  org: OrgContext,
  automationId: string,
  options: { forUpdate?: boolean } = {},
): Promise<AutomationAccess> {
  if (!isUuid(automationId)) throw new NotFoundError('Automation');
  const query = db
    .select()
    .from(a)
    .where(and(eq(a.id, automationId), eq(a.organizationId, org.id)))
    .limit(1);
  const [row] = options.forUpdate ? await query.for('update') : await query;
  if (!row) throw new NotFoundError('Automation');
  let team: TeamRow | null = null;
  let resource: AutomationResource = ORG_WIDE;
  if (row.teamId) {
    const loaded = await loadTeam(db, org, row.teamId);
    team = loaded.team;
    resource = { kind: 'automation', team: loaded.ctx };
  }
  authorize(org, 'read', resource, 'Automation');
  return { row, team, resource };
}

// ------------------------------------------------------------------------------------- read

export async function listAutomations(
  ctx: AppContext,
  org: OrgContext,
  query: AC.ListAutomationsQuery,
): Promise<Page<AC.Automation>> {
  authorize(org, 'read', ORG_WIDE, 'Automation');
  const readable = await readableTeamIds(ctx.db, org);
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select()
    .from(a)
    .where(
      and(
        eq(a.organizationId, org.id),
        // Rules of teams the caller cannot read are invisible.
        readable.length > 0 ? or(isNull(a.teamId), inArray(a.teamId, readable)) : isNull(a.teamId),
        query.teamId === 'none'
          ? isNull(a.teamId)
          : query.teamId
            ? eq(a.teamId, query.teamId)
            : undefined,
        query.enabled !== undefined ? eq(a.enabled, query.enabled) : undefined,
        query.trigger ? sql`${a.rule}->>'trigger' = ${query.trigger}` : undefined,
        cursor && isUuid(cursor.id) ? lt(a.id, cursor.id) : undefined,
      ),
    )
    .orderBy(desc(a.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  return { data: await toAutomationDtos(ctx.db, page.data), pageInfo: page.pageInfo };
}

export async function getAutomation(
  ctx: AppContext,
  org: OrgContext,
  automationId: string,
): Promise<AC.Automation> {
  const { row } = await loadAutomation(ctx.db, org, automationId);
  return toAutomationDto(ctx.db, row);
}

export async function listRuns(
  ctx: AppContext,
  org: OrgContext,
  automationId: string,
  query: AC.ListAutomationRunsQuery,
): Promise<Page<AC.AutomationRun>> {
  const { row } = await loadAutomation(ctx.db, org, automationId);
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select()
    .from(runs)
    .where(
      and(
        eq(runs.automationId, row.id),
        eq(runs.organizationId, org.id),
        query.status?.length ? inArray(runs.status, query.status) : undefined,
        cursor && isUuid(cursor.id) ? lt(runs.id, cursor.id) : undefined,
      ),
    )
    .orderBy(desc(runs.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  const readable = new Set(await readableTeamIds(ctx.db, org));
  return { data: await toRunDtos(ctx.db, org.id, page.data, readable), pageInfo: page.pageInfo };
}

// ----------------------------------------------------------------------------------- writes

export async function createAutomation(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: AC.CreateAutomationBody,
  meta: RequestMeta,
): Promise<AC.Automation> {
  let team: TeamRow | null = null;
  let resource: AutomationResource = ORG_WIDE;
  if (input.teamId) {
    const loaded = await loadTeam(ctx.db, org, input.teamId);
    team = loaded.team;
    resource = { kind: 'automation', team: loaded.ctx };
  }
  authorize(org, 'create', resource, 'Automation');
  await assertRuleReferences(ctx.db, org.id, team, input.rule);

  const row = await inTransaction(ctx, async (tx) => {
    // Serialize concurrent creations per org so the cap holds.
    await tx
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, org.id))
      .for('update');
    const [existing] = await tx.select({ n: count() }).from(a).where(eq(a.organizationId, org.id));
    if (Number(existing?.n ?? 0) >= MAX_AUTOMATIONS_PER_ORG)
      throw new AppError(
        'unprocessable',
        `An organization can have at most ${MAX_AUTOMATIONS_PER_ORG} automations`,
      );
    const [created] = await tx
      .insert(a)
      .values({
        organizationId: org.id,
        teamId: team?.id ?? null,
        name: input.name,
        description: input.description || null,
        enabled: input.enabled,
        rule: input.rule,
        createdById: creatorOf(actor),
      })
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'automation.created',
      targetType: 'automation',
      targetId: created!.id,
      metadata: auditSummary(created!),
      request: meta,
    });
    return created!;
  });
  return toAutomationDto(ctx.db, row);
}

function auditSummary(row: AutomationRow) {
  return {
    name: row.name,
    teamId: row.teamId,
    enabled: row.enabled,
    trigger: row.rule.trigger,
    actions: row.rule.actions.map((x) => x.type),
  };
}

export async function updateAutomation(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  automationId: string,
  input: AC.UpdateAutomationBody,
  meta: RequestMeta,
): Promise<AC.Automation> {
  const row = await inTransaction(ctx, async (tx) => {
    const {
      row: current,
      team,
      resource,
    } = await loadAutomation(tx, org, automationId, {
      forUpdate: true,
    });
    authorize(org, 'update', resource, 'Automation');
    if (input.version !== undefined && input.version !== current.version)
      throw new ConflictError(
        'The automation was modified by someone else; review the current version and retry',
        'version_conflict',
        { current: await toAutomationDto(tx, current) },
      );
    if (input.rule) await assertRuleReferences(tx, org.id, team, input.rule);

    const reenabling = input.enabled === true && !current.enabled;
    const [updated] = await tx
      .update(a)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.rule !== undefined ? { rule: input.rule } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        // Enabling gives the rule a fresh start; a manual disable clears the automatic reason.
        ...(reenabling ? { consecutiveFailures: 0, disabledReason: null } : {}),
        ...(input.enabled === false ? { disabledReason: null } : {}),
        version: current.version + 1,
      })
      .where(and(eq(a.id, current.id), eq(a.organizationId, org.id)))
      .returning();

    const fields = Object.entries(input)
      .filter(([k, v]) => v !== undefined && k !== 'version')
      .map(([k]) => k);
    const toggleOnly = fields.length === 1 && fields[0] === 'enabled';
    const action: AuditAction = toggleOnly
      ? input.enabled
        ? 'automation.enabled'
        : 'automation.disabled'
      : 'automation.updated';
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action,
      targetType: 'automation',
      targetId: current.id,
      metadata: { fields, ...auditSummary(updated!) },
      request: meta,
    });
    return updated!;
  });
  return toAutomationDto(ctx.db, row);
}

export async function deleteAutomation(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  automationId: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx) => {
    const { row, resource } = await loadAutomation(tx, org, automationId, { forUpdate: true });
    authorize(org, 'delete', resource, 'Automation');
    // Runs cascade.
    await tx.delete(a).where(and(eq(a.id, row.id), eq(a.organizationId, org.id)));
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'automation.deleted',
      targetType: 'automation',
      targetId: row.id,
      metadata: auditSummary(row),
      request: meta,
    });
  });
}

// ---------------------------------------------------------------------------------- dry run

async function previousSnapshot(
  db: Executor,
  orgId: string,
  after: IssueSnapshot,
  previous: AC.TestAutomationBody['previous'],
): Promise<IssueSnapshot> {
  const before: IssueSnapshot = { ...after, labelIds: [...after.labelIds] };
  if (!previous) return before;
  if (previous.stateId !== undefined) {
    const [state] = await db
      .select({ id: schema.workflowStates.id, type: schema.workflowStates.type })
      .from(schema.workflowStates)
      .where(
        and(
          eq(schema.workflowStates.id, previous.stateId),
          eq(schema.workflowStates.organizationId, orgId),
        ),
      )
      .limit(1);
    if (!state)
      throw new ValidationError('Unknown workflow state', [
        { path: 'body.previous.stateId', message: 'Unknown workflow state' },
      ]);
    before.stateId = state.id;
    before.stateType = state.type;
  }
  if (previous.priority !== undefined) before.priority = previous.priority;
  if (previous.assigneeId !== undefined) before.assigneeId = previous.assigneeId;
  if (previous.labelIds !== undefined) before.labelIds = [...new Set(previous.labelIds)].sort();
  if (previous.projectId !== undefined) before.projectId = previous.projectId;
  if (previous.estimate !== undefined) before.estimate = previous.estimate;
  if (previous.title !== undefined) before.title = previous.title;
  return before;
}

/**
 * Dry run: evaluate the rule against an issue the caller can read and simulate its actions in
 * a transaction that is always rolled back. Requires permission to edit the rule.
 */
export async function testAutomation(
  ctx: AppContext,
  org: OrgContext,
  automationId: string,
  input: AC.TestAutomationBody,
): Promise<AC.AutomationTestResult> {
  const { row, resource } = await loadAutomation(ctx.db, org, automationId);
  authorize(org, 'update', resource, 'Automation');
  const parsed = automationRuleSchema.safeParse(row.rule);
  if (!parsed.success) throw new AppError('unprocessable', 'The stored rule is no longer valid');
  const rule = parsed.data;

  const access = await loadIssue(ctx.db, org, input.issue);
  authorize(org, 'read', access.resource, 'Issue');
  const after = toIssueSnapshot(await loadSnapshot(ctx.db, org.id, access.issue));
  const before =
    rule.trigger === 'issue.updated'
      ? await previousSnapshot(ctx.db, org.id, after, input.previous)
      : null;
  const event: AutomationEvent = { type: rule.trigger, before, after };
  const explained = explainRule(rule, event);
  const inScope = !row.teamId || access.issue.teamId === row.teamId;
  const actions = await simulateActions(
    ctx,
    { id: org.id, slug: org.slug, name: org.name },
    row,
    access.issue.id,
    rule.actions,
  );
  return {
    wouldRun: explained.matches && inScope,
    conditionsMatch: explained.matches,
    inScope,
    trigger: rule.trigger,
    issue: {
      id: access.issue.id,
      identifier: formatIssueIdentifier(access.team.key, access.issue.number),
      title: access.issue.title,
      teamId: access.issue.teamId,
    },
    conditions: explained.conditions.map((c) => ({
      index: c.index,
      field: c.condition.field,
      op: c.condition.op,
      ...(c.condition.value !== undefined ? { value: c.condition.value } : {}),
      result: c.result,
      actual: c.actual,
      ...('previous' in c ? { previous: c.previous } : {}),
    })),
    actions,
  };
}
