import { Prisma, type Tx } from '@nexus/db';
import { validateWorkflow, type WorkflowStateType } from '@nexus/shared';
import type { WorkflowDto } from '@nexus/shared/schemas';
import { assertCan, teamAttrs } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { transact } from '../events.js';
import { stateDto, STATE_SELECT } from '../presenters.js';
import { recordActivity } from './activity.js';
import { audit } from './audit.js';
import { loadTeam } from './teams.js';

export interface WorkflowUpdateInput {
  states: {
    id?: string | undefined;
    name: string;
    type: WorkflowStateType;
    color: string;
    isDefault: boolean;
  }[];
  replacements: Record<string, string>;
  transitions: Record<string, string[]> | null;
}

async function workflowDto(
  db: Tx | CoreDeps['db'],
  workflowId: string,
  teamId: string | null,
): Promise<WorkflowDto> {
  const wf = await db.workflow.findUniqueOrThrow({
    where: { id: workflowId },
    select: {
      id: true,
      name: true,
      transitions: true,
      states: { orderBy: { position: 'asc' }, select: STATE_SELECT },
    },
  });
  return {
    id: wf.id,
    teamId,
    name: wf.name,
    states: wf.states.map(stateDto),
    transitions: (wf.transitions as Record<string, string[]> | null) ?? null,
  };
}

export async function getTeamWorkflow(
  deps: CoreDeps,
  ctx: OrgContext,
  teamIdOrKey: string,
): Promise<WorkflowDto> {
  const team = await loadTeam(deps, ctx, teamIdOrKey);
  return workflowDto(deps.db, team.workflowId, team.id);
}

/**
 * Replaces a workflow's states atomically. Validation (shared with the UI) rejects
 * configurations the product cannot operate in; issues in removed states move to the
 * chosen replacement in the same transaction. The workflow row is locked so two
 * concurrent editors cannot interleave.
 */
async function applyWorkflowUpdate(
  tx: Tx,
  orgId: string,
  workflowId: string,
  input: WorkflowUpdateInput,
) {
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM workflows WHERE id = ${workflowId}::uuid FOR UPDATE`,
  );
  const existing = await tx.workflowState.findMany({
    where: { workflowId },
    select: { id: true, name: true, type: true },
  });
  const existingIds = new Set(existing.map((s) => s.id));
  for (const s of input.states) {
    if (s.id && !existingIds.has(s.id))
      throw new ValidationError('Unknown state', [
        { path: ['states'], message: `State ${s.id} does not belong to this workflow` },
      ]);
  }
  const counts = await tx.issue.groupBy({
    by: ['stateId'],
    where: { stateId: { in: [...existingIds] } },
    _count: { _all: true },
  });
  const issueCounts = new Map(counts.map((c) => [c.stateId, c._count._all]));
  const errors = validateWorkflow(
    input.states.map((s, position) => ({ ...s, position })),
    {
      existing,
      issueCounts,
      replacements: input.replacements,
      ...(input.transitions ? { transitions: input.transitions } : {}),
    },
  );
  if (errors.length > 0) {
    throw new ValidationError(
      errors[0]?.message ?? 'Invalid workflow',
      errors.map((e) => ({
        path:
          e.stateIndex !== undefined
            ? ['states', e.stateIndex]
            : e.stateId
              ? ['replacements', e.stateId]
              : ['states'],
        message: e.message,
        code: e.code,
      })),
    );
  }
  const keptIds = new Set(input.states.flatMap((s) => (s.id ? [s.id] : [])));
  const removed = existing.filter((s) => !keptIds.has(s.id));
  for (const r of removed) {
    const target = input.replacements[r.id];
    if (target) await tx.issue.updateMany({ where: { stateId: r.id }, data: { stateId: target } });
  }
  // Clear defaults first so the partial unique index (one default per workflow) holds.
  await tx.workflowState.updateMany({ where: { workflowId }, data: { isDefault: false } });
  if (removed.length)
    await tx.workflowState.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });
  for (const [position, s] of input.states.entries()) {
    const data = { name: s.name, type: s.type, color: s.color, position, isDefault: s.isDefault };
    if (s.id) await tx.workflowState.update({ where: { id: s.id }, data });
    else await tx.workflowState.create({ data: { ...data, organizationId: orgId, workflowId } });
  }
  await tx.workflow.update({
    where: { id: workflowId },
    data: { transitions: input.transitions ?? Prisma.DbNull },
  });
  return { removed: removed.map((r) => r.name), count: input.states.length };
}

export async function updateTeamWorkflow(
  deps: CoreDeps,
  ctx: OrgContext,
  teamIdOrKey: string,
  input: WorkflowUpdateInput,
): Promise<WorkflowDto> {
  const team = await loadTeam(deps, ctx, teamIdOrKey);
  assertCan(ctx.principal, 'update', { kind: 'workflow', team: teamAttrs(team) }, 'Workflow');
  await transact(deps.db, async (tx) => {
    const result = await applyWorkflowUpdate(tx, ctx.orgId, team.workflowId, input);
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'team',
      entityId: team.id,
      action: 'workflow.updated',
      metadata: result,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'workflow.updated',
      targetType: 'team',
      targetId: team.id,
      metadata: result,
    });
  });
  if (Object.keys(input.replacements).length > 0)
    deps.search.reindexOrganization(ctx.orgId).catch(() => undefined);
  return workflowDto(deps.db, team.workflowId, team.id);
}

export async function getOrgWorkflowTemplate(
  deps: CoreDeps,
  ctx: OrgContext,
): Promise<WorkflowDto> {
  assertCan(ctx.principal, 'read', { kind: 'workflow', team: null }, 'Workflow');
  const wf = await deps.db.workflow.findFirst({
    where: { organizationId: ctx.orgId, isTemplate: true },
    select: { id: true },
  });
  if (!wf) throw new NotFoundError('Workflow template');
  return workflowDto(deps.db, wf.id, null);
}

export async function updateOrgWorkflowTemplate(
  deps: CoreDeps,
  ctx: OrgContext,
  input: WorkflowUpdateInput,
): Promise<WorkflowDto> {
  assertCan(ctx.principal, 'update', { kind: 'workflow', team: null }, 'Workflow');
  const wf = await deps.db.workflow.findFirst({
    where: { organizationId: ctx.orgId, isTemplate: true },
    select: { id: true },
  });
  if (!wf) throw new NotFoundError('Workflow template');
  await transact(deps.db, async (tx) => {
    const result = await applyWorkflowUpdate(tx, ctx.orgId, wf.id, input);
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'workflow.template_updated',
      targetType: 'workflow',
      targetId: wf.id,
      metadata: result,
    });
  });
  return workflowDto(deps.db, wf.id, null);
}
