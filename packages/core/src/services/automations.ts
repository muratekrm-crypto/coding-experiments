import type { DbOrTx, Prisma } from '@nexus/db';
import {
  automationRuleDefinitionSchema,
  buildPage,
  type AutomationRuleDefinition,
  type Page,
} from '@nexus/shared';
import type { AutomationDto } from '@nexus/shared/schemas';
import { assertCan, teamAttrs, TEAM_ATTR_SELECT } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError, ValidationError, VersionConflictError } from '../errors.js';
import { transact } from '../events.js';
import { readCursor } from '../pagination.js';
import { asJson, iso, isoOrNull, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { audit } from './audit.js';

/*
 * Automation rule management. Rules are team-scoped or organization-wide; only team
 * leads (for their team) and organization admins may create or change them. Every id a
 * rule references is validated against the organization (and team) when saved; the
 * engine re-validates at execution time because referenced objects can change later.
 */

const RULE_SELECT = {
  id: true,
  name: true,
  description: true,
  teamId: true,
  enabled: true,
  definition: true,
  createdAt: true,
  updatedAt: true,
  lastRunAt: true,
  runCount: true,
  version: true,
  createdById: true,
  team: { select: TEAM_ATTR_SELECT },
} as const;

type RuleRow = Prisma.AutomationRuleGetPayload<{ select: typeof RULE_SELECT }>;

async function ruleDtos(
  db: DbOrTx,
  rows: RuleRow[],
): Promise<(AutomationDto & { version: number })[]> {
  const creatorIds = [
    ...new Set(rows.map((r) => r.createdById).filter((v): v is string => v !== null)),
  ];
  const users = creatorIds.length
    ? await db.user.findMany({ where: { id: { in: creatorIds } }, select: USER_SUMMARY_SELECT })
    : [];
  const byId = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => {
    const parsed = automationRuleDefinitionSchema.safeParse(r.definition);
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      teamId: r.teamId,
      enabled: r.enabled,
      // A stored definition that no longer validates is surfaced disabled-looking but intact.
      definition: (parsed.success ? parsed.data : r.definition) as AutomationRuleDefinition,
      createdBy: userSummary(r.createdById ? byId.get(r.createdById) : null),
      createdAt: iso(r.createdAt),
      updatedAt: iso(r.updatedAt),
      lastRunAt: isoOrNull(r.lastRunAt),
      runCount: r.runCount,
      version: r.version,
    };
  });
}

async function teamRef(db: DbOrTx, orgId: string, teamId: string | null | undefined) {
  if (!teamId) return null;
  const team = await db.team.findFirst({
    where: { id: teamId, organizationId: orgId },
    select: { ...TEAM_ATTR_SELECT, workflowId: true },
  });
  if (!team) throw ValidationError.field('teamId', 'Unknown team');
  return team;
}

/** Validates that every referenced object exists in the organization (and team). */
async function validateReferences(
  db: DbOrTx,
  orgId: string,
  team: { id: string; workflowId: string } | null,
  def: AutomationRuleDefinition,
): Promise<void> {
  const stateIds = new Set<string>();
  const labelIds = new Set<string>();
  const userIds = new Set<string>();
  const projectIds = new Set<string>();
  if (def.trigger.type === 'issue.status_changed' && def.trigger.toStateId)
    stateIds.add(def.trigger.toStateId);
  if (def.trigger.type === 'issue.label_added') labelIds.add(def.trigger.labelId);
  for (const a of def.actions) {
    if (a.type === 'set_state') stateIds.add(a.stateId);
    if (a.type === 'add_label' || a.type === 'remove_label') labelIds.add(a.labelId);
    if (a.type === 'notify_users') a.userIds.forEach((u) => userIds.add(u));
    if (a.type === 'assign' && a.target === 'USER' && a.userId) userIds.add(a.userId);
    if (a.type === 'move_to_project' && a.projectId) projectIds.add(a.projectId);
  }
  const fail = (what: string) => {
    throw new ValidationError(`The rule references an unknown ${what}`, [
      { path: ['definition'], message: `Unknown ${what}` },
    ]);
  };
  if (stateIds.size) {
    const n = await db.workflowState.count({
      where: {
        id: { in: [...stateIds] },
        organizationId: orgId,
        ...(team ? { workflowId: team.workflowId } : {}),
      },
    });
    if (n !== stateIds.size)
      fail(team ? "workflow state in this team's workflow" : 'workflow state');
  }
  if (labelIds.size) {
    const n = await db.label.count({
      where: {
        id: { in: [...labelIds] },
        organizationId: orgId,
        ...(team ? { OR: [{ teamId: null }, { teamId: team.id }] } : { teamId: null }),
      },
    });
    if (n !== labelIds.size) fail('label');
  }
  if (userIds.size) {
    const n = await db.membership.count({
      where: { organizationId: orgId, userId: { in: [...userIds] } },
    });
    if (n !== userIds.size) fail('member');
  }
  if (projectIds.size) {
    const n = await db.project.count({
      where: { id: { in: [...projectIds] }, organizationId: orgId, deletedAt: null },
    });
    if (n !== projectIds.size) fail('project');
  }
}

export async function listAutomations(
  deps: CoreDeps,
  ctx: OrgContext,
  q: { teamId?: string | undefined } = {},
): Promise<AutomationDto[]> {
  const team = await teamRef(deps.db, ctx.orgId, q.teamId);
  assertCan(
    ctx.principal,
    'read',
    { kind: 'automation', team: team ? teamAttrs(team) : null },
    'Automation',
  );
  const rows = await deps.db.automationRule.findMany({
    where: { organizationId: ctx.orgId, ...(q.teamId ? { teamId: q.teamId } : {}) },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: RULE_SELECT,
    take: 500,
  });
  // Rules of teams the caller cannot see are filtered out by the same policy.
  const visible = rows.filter((r) => {
    try {
      assertCan(ctx.principal, 'read', {
        kind: 'automation',
        team: r.team ? teamAttrs(r.team) : null,
      });
      return true;
    } catch {
      return false;
    }
  });
  return ruleDtos(deps.db, visible);
}

async function loadRule(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  action: 'read' | 'update' | 'delete',
): Promise<RuleRow> {
  const row = await deps.db.automationRule.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: RULE_SELECT,
  });
  if (!row) throw new NotFoundError('Automation');
  assertCan(
    ctx.principal,
    action,
    { kind: 'automation', team: row.team ? teamAttrs(row.team) : null },
    'Automation',
  );
  return row;
}

export async function getAutomation(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<AutomationDto> {
  const [dto] = await ruleDtos(deps.db, [await loadRule(deps, ctx, id, 'read')]);
  return dto as AutomationDto;
}

export async function createAutomation(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    description?: string | undefined;
    teamId?: string | null | undefined;
    enabled: boolean;
    definition: AutomationRuleDefinition;
  },
): Promise<AutomationDto> {
  const team = await teamRef(deps.db, ctx.orgId, input.teamId);
  assertCan(
    ctx.principal,
    'create',
    { kind: 'automation', team: team ? teamAttrs(team) : null },
    'Automation',
  );
  await validateReferences(deps.db, ctx.orgId, team, input.definition);
  const count = await deps.db.automationRule.count({ where: { organizationId: ctx.orgId } });
  if (count >= 200)
    throw ValidationError.field('name', 'An organization can have at most 200 automation rules');
  const row = await transact(deps.db, async (tx) => {
    const created = await tx.automationRule.create({
      data: {
        organizationId: ctx.orgId,
        teamId: team?.id ?? null,
        name: input.name,
        description: input.description ?? null,
        enabled: input.enabled,
        definition: asJson(input.definition),
        createdById: ctx.principal.userId,
      },
      select: RULE_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'automation.created',
      targetType: 'automation',
      targetId: created.id,
      metadata: {
        name: input.name,
        teamId: team?.id ?? null,
        trigger: input.definition.trigger.type,
      },
    });
    return created;
  });
  const [dto] = await ruleDtos(deps.db, [row]);
  return dto as AutomationDto;
}

export async function updateAutomation(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    description?: string | null | undefined;
    enabled?: boolean | undefined;
    definition?: AutomationRuleDefinition | undefined;
    expectedVersion?: number | undefined;
  },
): Promise<AutomationDto> {
  const rule = await loadRule(deps, ctx, id, 'update');
  if (input.definition) {
    const team = await teamRef(deps.db, ctx.orgId, rule.teamId);
    await validateReferences(deps.db, ctx.orgId, team, input.definition);
  }
  const expected = input.expectedVersion ?? rule.version;
  const row = await transact(deps.db, async (tx) => {
    const res = await tx.automationRule.updateMany({
      where: { id, version: expected },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.definition !== undefined ? { definition: asJson(input.definition) } : {}),
        version: { increment: 1 },
      },
    });
    if (res.count === 0) {
      const latest = await tx.automationRule.findUniqueOrThrow({
        where: { id },
        select: { version: true },
      });
      throw new VersionConflictError(latest.version);
    }
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'automation.updated',
      targetType: 'automation',
      targetId: id,
      metadata: { fields: Object.keys(input).filter((k) => k !== 'expectedVersion') },
    });
    return tx.automationRule.findUniqueOrThrow({ where: { id }, select: RULE_SELECT });
  });
  const [dto] = await ruleDtos(deps.db, [row]);
  return dto as AutomationDto;
}

export async function deleteAutomation(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const rule = await loadRule(deps, ctx, id, 'delete');
  await transact(deps.db, async (tx) => {
    await tx.automationRule.delete({ where: { id } });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'automation.deleted',
      targetType: 'automation',
      targetId: id,
      metadata: { name: rule.name },
    });
  });
}

export async function listAutomationRuns(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  q: { limit: number; cursor?: string | undefined },
): Promise<
  Page<{
    id: string;
    eventId: string;
    status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
    skipReason: string | null;
    depth: number;
    actions: unknown;
    error: string | null;
    durationMs: number;
    createdAt: string;
  }>
> {
  await loadRule(deps, ctx, id, 'read');
  const cursor = readCursor(q.cursor, 2);
  const rows = await deps.db.automationRun.findMany({
    where: {
      ruleId: id,
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(cursor[0] as string) } },
              { createdAt: new Date(cursor[0] as string), id: { lt: cursor[1] as string } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: q.limit + 1,
  });
  const page = buildPage(rows, q.limit, (r) => [iso(r.createdAt), r.id]);
  return {
    data: page.data.map((r) => ({
      id: r.id,
      eventId: r.eventId,
      status: r.status,
      skipReason: r.skipReason,
      depth: r.depth,
      actions: r.actions,
      error: r.error,
      durationMs: r.durationMs,
      createdAt: iso(r.createdAt),
    })),
    pageInfo: page.pageInfo,
  };
}
