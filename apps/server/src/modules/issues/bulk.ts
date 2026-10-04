import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { can, isConcealedDenial } from '@nexus/shared/authz';
import { LIMITS } from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import {
  assertMembers,
  teamCtxOf,
  type IssueRow,
  type TeamRow,
  issueColumns,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { NotFoundError } from '../../lib/errors';
import { snapshotOf } from './dto';
import {
  labelIdsOf,
  publishIssueEvent,
  replaceLabels,
  sameSet,
  subscribe,
  type IssueInsert,
} from './internal';
import { lifecycleFor } from './logic';
import {
  assertProject,
  checkAssignee,
  milestoneBelongsTo,
  partitionLabels,
  type StateRow,
} from './validation';

type BulkFailureCode = issuesContract.BulkFailureCode;
type BulkUpdateBody = issuesContract.BulkUpdateBody;
type BulkUpdateResponse = issuesContract.BulkUpdateResponse;

/**
 * Bulk update: every issue is authorized individually; issues that fail authorization or
 * per-issue validation are reported in `failed` and left untouched, the rest are updated in a
 * single transaction (rows locked in id order to avoid deadlocks with other bulk edits).
 * Payload-wide references (assignee, project, state, labels, milestone) must exist in the org,
 * otherwise the whole request is rejected with 404.
 */

type Patch = BulkUpdateBody['patch'];
type Changes = Record<string, { from: unknown; to: unknown }>;

interface AccessRow {
  issue: IssueRow;
  team: TeamRow;
  teamRole: 'lead' | 'member' | null;
}

async function loadAccessRows(tx: Executor, org: OrgContext, ids: string[]): Promise<AccessRow[]> {
  return tx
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
    .where(and(eq(schema.issues.organizationId, org.id), inArray(schema.issues.id, ids)));
}

function denialCode(org: OrgContext, row: AccessRow): BulkFailureCode | null {
  const decision = can(org.subject, 'update', {
    kind: 'issue',
    team: teamCtxOf(row.team, row.teamRole),
    isCreator: row.issue.creatorId === org.subject.userId,
    isAssignee: row.issue.assigneeId === org.subject.userId,
  });
  if (decision.allowed) return null;
  if (isConcealedDenial(decision.reason)) return 'not_found';
  if (decision.reason === 'archived' || decision.reason === 'invalid_target')
    return 'unprocessable';
  return 'forbidden';
}

async function assertPayloadRefs(tx: Executor, org: OrgContext, patch: Patch) {
  if (patch.assigneeId) await assertMembers(tx, org.id, [patch.assigneeId]);
  if (patch.projectId) await assertProject(tx, org, patch.projectId);
  let state: StateRow | null = null;
  if (patch.stateId) {
    const [s] = await tx
      .select()
      .from(schema.workflowStates)
      .where(
        and(
          eq(schema.workflowStates.id, patch.stateId),
          eq(schema.workflowStates.organizationId, org.id),
        ),
      )
      .limit(1);
    if (!s) throw new NotFoundError('Workflow state');
    state = s;
  }
  const labelIds = [...(patch.addLabelIds ?? []), ...(patch.removeLabelIds ?? [])];
  if (labelIds.length > 0) {
    const found = await tx
      .select({ id: schema.labels.id })
      .from(schema.labels)
      .where(and(eq(schema.labels.organizationId, org.id), inArray(schema.labels.id, labelIds)));
    if (found.length !== new Set(labelIds).size) throw new NotFoundError('Label');
  }
  if (patch.milestoneId) {
    const [m] = await tx
      .select({ id: schema.milestones.id })
      .from(schema.milestones)
      .where(
        and(
          eq(schema.milestones.id, patch.milestoneId),
          eq(schema.milestones.organizationId, org.id),
        ),
      )
      .limit(1);
    if (!m) throw new NotFoundError('Milestone');
  }
  return { state };
}

interface PlannedUpdate {
  row: AccessRow;
  set: Partial<IssueInsert>;
  changes: Changes;
  changedFields: string[];
  labelsFrom: string[];
  labelsTo: string[];
  newState: StateRow | null;
  archiveChange: 'archive' | 'restore' | null;
}

/** Compute one issue's update (reads only), or the reason it cannot be applied. */
async function plan(
  tx: Executor,
  org: OrgContext,
  row: AccessRow,
  patch: Patch,
  state: StateRow | null,
  now: Date,
): Promise<PlannedUpdate | BulkFailureCode> {
  const cur = row.issue;
  const set: Partial<IssueInsert> = {};
  const changes: Changes = {};
  const changedFields: string[] = [];
  let newState: StateRow | null = null;

  if (state && state.id !== cur.stateId) {
    if (state.teamId !== cur.teamId) return 'invalid_state';
    const [prev] = await tx
      .select({ name: schema.workflowStates.name })
      .from(schema.workflowStates)
      .where(eq(schema.workflowStates.id, cur.stateId))
      .limit(1);
    newState = state;
    set.stateId = state.id;
    Object.assign(set, lifecycleFor(cur, state.type, now));
    changes.state = { from: prev?.name ?? null, to: state.name };
    changedFields.push('stateId');
  }
  if (patch.assigneeId !== undefined && patch.assigneeId !== cur.assigneeId) {
    if (patch.assigneeId && (await checkAssignee(tx, org.id, row.team, patch.assigneeId)) !== 'ok')
      return 'invalid_assignee';
    set.assigneeId = patch.assigneeId;
    changes.assignee = { from: cur.assigneeId, to: patch.assigneeId };
    changedFields.push('assigneeId');
  }
  if (patch.priority !== undefined && patch.priority !== cur.priority) {
    set.priority = patch.priority;
    changes.priority = { from: cur.priority, to: patch.priority };
    changedFields.push('priority');
  }
  const projectId = patch.projectId !== undefined ? patch.projectId : cur.projectId;
  if (projectId !== cur.projectId) {
    set.projectId = projectId;
    changes.project = { from: cur.projectId, to: projectId };
    changedFields.push('projectId');
  }
  let milestoneId = cur.milestoneId;
  if (patch.milestoneId !== undefined) {
    if (patch.milestoneId && !(await milestoneBelongsTo(tx, org.id, patch.milestoneId, projectId)))
      return 'invalid_milestone';
    milestoneId = patch.milestoneId;
  } else if (
    milestoneId &&
    projectId !== cur.projectId &&
    !(await milestoneBelongsTo(tx, org.id, milestoneId, projectId))
  ) {
    milestoneId = null;
  }
  if (milestoneId !== cur.milestoneId) {
    set.milestoneId = milestoneId;
    changes.milestone = { from: cur.milestoneId, to: milestoneId };
    changedFields.push('milestoneId');
  }

  const labelsFrom = await labelIdsOf(tx, org.id, cur.id);
  let labelsTo = labelsFrom;
  if (patch.addLabelIds?.length || patch.removeLabelIds?.length) {
    const add = patch.addLabelIds ?? [];
    if (add.length > 0) {
      const { foreign, unknown } = await partitionLabels(tx, org.id, cur.teamId, add);
      if (foreign.length > 0 || unknown.length > 0) return 'invalid_label';
    }
    const remove = new Set(patch.removeLabelIds ?? []);
    labelsTo = [...new Set([...labelsFrom, ...add])].filter((id) => !remove.has(id)).sort();
    if (labelsTo.length > LIMITS.labelsPerIssueMax) return 'too_many_labels';
    if (!sameSet(labelsFrom, labelsTo)) {
      changes.labels = { from: labelsFrom, to: labelsTo };
      changedFields.push('labelIds');
    }
  }

  let archiveChange: PlannedUpdate['archiveChange'] = null;
  if (patch.archive === true && cur.archivedAt === null) {
    set.archivedAt = now;
    archiveChange = 'archive';
  } else if (patch.archive === false && cur.archivedAt !== null) {
    set.archivedAt = null;
    archiveChange = 'restore';
  }
  return { row, set, changes, changedFields, labelsFrom, labelsTo, newState, archiveChange };
}

export async function bulkUpdate(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  body: BulkUpdateBody,
): Promise<BulkUpdateResponse> {
  const ids = [...new Set(body.issueIds)];
  return inTransaction(ctx, async (tx, hooks) => {
    const { state } = await assertPayloadRefs(tx, org, body.patch);
    const failures = new Map<string, BulkFailureCode>();

    // Authorize on a plain read first so callers cannot lock rows they cannot write.
    const initial = new Map((await loadAccessRows(tx, org, ids)).map((r) => [r.issue.id, r]));
    const candidates: string[] = [];
    for (const id of ids) {
      const row = initial.get(id);
      const code = row ? denialCode(org, row) : 'not_found';
      if (code) failures.set(id, code);
      else candidates.push(id);
    }

    if (candidates.length > 0) {
      await tx
        .select({ id: schema.issues.id })
        .from(schema.issues)
        .where(and(eq(schema.issues.organizationId, org.id), inArray(schema.issues.id, candidates)))
        .orderBy(asc(schema.issues.id))
        .for('no key update');
    }
    // Re-read under the locks: a concurrent move may have changed the team.
    const fresh = new Map(
      (candidates.length ? await loadAccessRows(tx, org, candidates) : []).map((r) => [
        r.issue.id,
        r,
      ]),
    );
    const now = ctx.clock.now();
    const updated: string[] = [];
    for (const id of candidates) {
      const row = fresh.get(id);
      const denied = row ? denialCode(org, row) : 'not_found';
      if (!row || denied) {
        failures.set(id, denied ?? 'not_found');
        continue;
      }
      const planned = await plan(tx, org, row, body.patch, state, now);
      if (typeof planned === 'string') {
        failures.set(id, planned);
        continue;
      }
      await apply(tx, ctx, hooks, org, actor, planned, now);
      updated.push(id);
    }
    return {
      updated,
      failed: ids.filter((id) => failures.has(id)).map((id) => ({ id, code: failures.get(id)! })),
    };
  });
}

async function apply(
  tx: Executor,
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  actor: EventActor,
  p: PlannedUpdate,
  now: Date,
): Promise<void> {
  const cur = p.row.issue;
  const anyChange = p.changedFields.length > 0 || p.archiveChange !== null;
  const [prevState] = await tx
    .select({ name: schema.workflowStates.name, type: schema.workflowStates.type })
    .from(schema.workflowStates)
    .where(eq(schema.workflowStates.id, cur.stateId))
    .limit(1);
  const previous = snapshotOf(cur, p.row.team, prevState!, p.labelsFrom);
  const [updatedRow] = await tx
    .update(schema.issues)
    .set({
      ...p.set,
      version: sql`${schema.issues.version} + 1`,
      updatedAt: anyChange ? now : cur.updatedAt,
    })
    .where(and(eq(schema.issues.id, cur.id), eq(schema.issues.organizationId, org.id)))
    .returning();
  const row = updatedRow!;
  if (!anyChange) return;
  await replaceLabels(tx, org.id, row.id, p.labelsFrom, p.labelsTo);
  if (p.set.assigneeId) await subscribe(tx, org.id, row.id, [p.set.assigneeId]);
  const snapshot = snapshotOf(row, p.row.team, p.newState ?? prevState!, p.labelsTo);

  if (p.changedFields.length > 0) {
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'issue',
      entityId: row.id,
      action: 'updated',
      changes: p.changes,
      teamId: row.teamId,
      projectId: row.projectId,
    });
    await emit(tx, 'issue.updated', {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: row.id,
      actor,
      payload: { issue: snapshot, previous, changedFields: p.changedFields },
    });
    publishIssueEvent(ctx, hooks, {
      type: 'issue.updated',
      orgId: org.id,
      actor,
      issue: snapshot,
      changedFields: p.changedFields,
    });
  }
  if (p.archiveChange) {
    const type = p.archiveChange === 'archive' ? 'issue.archived' : 'issue.restored';
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'issue',
      entityId: row.id,
      action: p.archiveChange === 'archive' ? 'archived' : 'restored',
      teamId: row.teamId,
      projectId: row.projectId,
    });
    await emit(tx, type, {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: row.id,
      actor,
      payload: { issue: snapshot },
    });
    publishIssueEvent(ctx, hooks, { type, orgId: org.id, actor, issue: snapshot });
  }
}
