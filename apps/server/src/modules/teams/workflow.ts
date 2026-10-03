import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import {
  formatIssueIdentifier,
  sortWorkflowStates,
  type IssuePriority,
  type WorkflowStateType,
} from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit, type IssueSnapshotPayload } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize, loadTeam, type TeamRow } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import {
  assertValidWorkflow,
  diffWorkflow,
  planCreate,
  planDelete,
  planReorder,
  planSetDefault,
  planUpdate,
  type PlannedState,
} from './workflow-plan';
import { lockAndLoadTeam, publishToTeam } from './shared';

type StateRow = typeof schema.workflowStates.$inferSelect;
type WorkflowState = workflowsContract.WorkflowState;

const toPlanned = (s: StateRow): PlannedState => ({
  id: s.id,
  name: s.name,
  type: s.type,
  color: s.color,
  position: s.position,
  isDefault: s.isDefault,
});

/** Issues per state (archived issues included: they reference the state too). */
async function issueCountsByState(
  db: Executor,
  orgId: string,
  teamId: string,
): Promise<Map<string, number>> {
  const rows = await db
    .select({ stateId: schema.issues.stateId, n: count() })
    .from(schema.issues)
    .where(and(eq(schema.issues.organizationId, orgId), eq(schema.issues.teamId, teamId)))
    .groupBy(schema.issues.stateId);
  return new Map(rows.map((r) => [r.stateId, Number(r.n)]));
}

async function readStates(db: Executor, orgId: string, teamId: string): Promise<StateRow[]> {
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

async function toDtos(db: Executor, orgId: string, teamId: string): Promise<WorkflowState[]> {
  const [rows, counts] = await Promise.all([
    readStates(db, orgId, teamId),
    issueCountsByState(db, orgId, teamId),
  ]);
  return sortWorkflowStates(rows).map((s) => ({
    id: s.id,
    teamId: s.teamId,
    name: s.name,
    type: s.type,
    color: s.color,
    position: s.position,
    isDefault: s.isDefault,
    issueCount: counts.get(s.id) ?? 0,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));
}

export async function listStates(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
): Promise<WorkflowState[]> {
  const { ctx: teamCtx } = await loadTeam(ctx.db, org, teamId);
  authorize(org, 'read', { kind: 'team', team: teamCtx }, 'Team');
  return toDtos(ctx.db, org.id, teamId);
}

interface LockedWorkflow {
  tx: Executor;
  hooks: AfterCommit;
  team: TeamRow;
  states: StateRow[];
}

/**
 * Run a workflow mutation with the team's states locked (`SELECT … FOR UPDATE`, in id order so
 * concurrent editors cannot deadlock). Every writer takes these locks first, so validation and
 * write happen against a configuration nobody else can change in between. The states are
 * re-read after locking: in READ COMMITTED a locking SELECT does not see rows inserted by the
 * transaction it waited for, a fresh statement does.
 */
async function withLockedWorkflow<T>(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  fn: (w: LockedWorkflow) => Promise<T>,
): Promise<{ result: T; states: WorkflowState[] }> {
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
      authorize(org, 'administer', { kind: 'team', team: teamCtx }, 'Team');
      await tx
        .select({ id: schema.workflowStates.id })
        .from(schema.workflowStates)
        .where(
          and(
            eq(schema.workflowStates.organizationId, org.id),
            eq(schema.workflowStates.teamId, team.id),
          ),
        )
        .orderBy(asc(schema.workflowStates.id))
        .for('update');
      const states = await readStates(tx, org.id, team.id);
      const result = await fn({ tx, hooks, team, states });
      const after = await toDtos(tx, org.id, team.id);
      hooks.afterCommit(() =>
        publishToTeam(ctx, org, team.id, 'workflow.updated', { teamId: team.id, states: after }),
      );
      return { result, states: after };
    });
  } catch (err) {
    // Backstop for the case-insensitive unique index (validation normally catches it first).
    if (isUniqueViolation(err, 'workflow_states_team_name_key'))
      throw new ConflictError('A state with this name already exists', 'already_exists');
    throw err;
  }
}

/** Persist the difference between the locked configuration and the validated plan. */
async function applyPlan(
  w: LockedWorkflow,
  orgId: string,
  planned: readonly PlannedState[],
): Promise<void> {
  assertValidWorkflow(planned);
  const diff = diffWorkflow(w.states.map(toPlanned), planned);
  const ws = schema.workflowStates;
  if (diff.deletes.length > 0)
    await w.tx
      .delete(ws)
      .where(
        and(eq(ws.organizationId, orgId), eq(ws.teamId, w.team.id), inArray(ws.id, diff.deletes)),
      );
  for (const s of diff.updates) {
    await w.tx
      .update(ws)
      .set({
        name: s.name,
        type: s.type,
        color: s.color,
        position: s.position,
        isDefault: s.isDefault,
      })
      .where(and(eq(ws.organizationId, orgId), eq(ws.teamId, w.team.id), eq(ws.id, s.id)));
  }
  if (diff.inserts.length > 0)
    await w.tx.insert(ws).values(
      diff.inserts.map((s) => ({
        id: s.id,
        organizationId: orgId,
        teamId: w.team.id,
        name: s.name,
        type: s.type,
        color: s.color,
        position: s.position,
        isDefault: s.isDefault,
      })),
    );
}

function findState(states: readonly StateRow[], id: string): StateRow {
  const state = states.find((s) => s.id === id);
  if (!state) throw new NotFoundError('Workflow state');
  return state;
}

export async function createState(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  input: {
    name: string;
    type: WorkflowStateType;
    color: string;
    position?: number;
    isDefault: boolean;
  },
): Promise<WorkflowState> {
  const id = uuidv7();
  const { states } = await withLockedWorkflow(ctx, org, teamId, async (w) => {
    await applyPlan(w, org.id, planCreate(w.states.map(toPlanned), { id, ...input }));
  });
  return states.find((s) => s.id === id)!;
}

/**
 * Update a state. Changing its type moves its issues into another status category, so their
 * lifecycle timestamps are adjusted and `issue.updated` is emitted for each (same transaction).
 */
export async function updateState(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  stateId: string,
  patch: { name?: string; type?: WorkflowStateType; color?: string; position?: number },
): Promise<WorkflowState> {
  const { states } = await withLockedWorkflow(ctx, org, teamId, async (w) => {
    const current = findState(w.states, stateId);
    const planned = planUpdate(w.states.map(toPlanned), stateId, patch);
    await applyPlan(w, org.id, planned);
    const next = planned.find((s) => s.id === stateId)!;
    if (next.type !== current.type) await moveIssues(ctx, w, org, actor, current, next);
  });
  return states.find((s) => s.id === stateId)!;
}

export async function reorderStates(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  stateIds: readonly string[],
): Promise<WorkflowState[]> {
  const { states } = await withLockedWorkflow(ctx, org, teamId, async (w) => {
    const planned = planReorder(w.states.map(toPlanned), stateIds);
    if (!planned)
      throw new AppError('unprocessable', "stateIds must list every one of the team's states once");
    await applyPlan(w, org.id, planned);
  });
  return states;
}

export async function setDefaultState(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  stateId: string,
): Promise<WorkflowState[]> {
  const { states } = await withLockedWorkflow(ctx, org, teamId, async (w) => {
    findState(w.states, stateId);
    await applyPlan(w, org.id, planSetDefault(w.states.map(toPlanned), stateId));
  });
  return states;
}

/** Issue timestamps implied by moving into a state of `type` (mirrors issue state changes). */
function stateTimestampsSql(type: WorkflowStateType, now: Date) {
  const i = schema.issues;
  return {
    startedAt:
      type === 'started'
        ? sql`coalesce(${i.startedAt}, ${now})`
        : type === 'backlog' || type === 'unstarted'
          ? sql`NULL`
          : sql`${i.startedAt}`,
    completedAt: type === 'completed' ? sql`coalesce(${i.completedAt}, ${now})` : sql`NULL`,
    canceledAt: type === 'canceled' ? sql`coalesce(${i.canceledAt}, ${now})` : sql`NULL`,
  };
}

const ID_CHUNK = 1_000;

async function labelIdsByIssue(
  tx: Executor,
  orgId: string,
  issueIds: readonly string[],
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (let i = 0; i < issueIds.length; i += ID_CHUNK) {
    const rows = await tx
      .select({ issueId: schema.issueLabels.issueId, labelId: schema.issueLabels.labelId })
      .from(schema.issueLabels)
      .where(
        and(
          eq(schema.issueLabels.organizationId, orgId),
          inArray(schema.issueLabels.issueId, issueIds.slice(i, i + ID_CHUNK)),
        ),
      );
    for (const r of rows) out.set(r.issueId, [...(out.get(r.issueId) ?? []), r.labelId]);
  }
  return out;
}

type StateRef = Pick<StateRow, 'id' | 'name' | 'type'>;

/**
 * Move every issue (archived ones included) from `from` to `to`, keeping lifecycle timestamps
 * consistent with the new state type, and emit `issue.updated` for each so webhooks,
 * automations and notifications observe the change.
 *
 * Also used when a state is retyped in place (`from.id === to.id`, different type): its issues
 * then change status category (e.g. become completed) without changing state id, and the event
 * reports `changedFields: ['stateType']`.
 */
async function moveIssues(
  ctx: AppContext,
  w: LockedWorkflow,
  org: OrgContext,
  actor: EventActor,
  from: StateRef,
  to: StateRef,
): Promise<number> {
  const retype = from.id === to.id;
  const now = ctx.clock.now();
  const i = schema.issues;
  const moved = await w.tx
    .update(i)
    .set({
      stateId: to.id,
      version: sql`${i.version} + 1`,
      updatedAt: now,
      ...stateTimestampsSql(to.type, now),
    })
    .where(and(eq(i.organizationId, org.id), eq(i.teamId, w.team.id), eq(i.stateId, from.id)))
    .returning({
      id: i.id,
      number: i.number,
      title: i.title,
      priority: i.priority,
      assigneeId: i.assigneeId,
      creatorId: i.creatorId,
      projectId: i.projectId,
      estimate: i.estimate,
      dueDate: i.dueDate,
      parentId: i.parentId,
    });
  if (moved.length === 0) return 0;
  const labels = await labelIdsByIssue(
    w.tx,
    org.id,
    moved.map((m) => m.id),
  );
  for (const m of moved) {
    const issue: IssueSnapshotPayload = {
      id: m.id,
      identifier: formatIssueIdentifier(w.team.key, m.number),
      title: m.title,
      teamId: w.team.id,
      stateId: to.id,
      stateType: to.type,
      stateName: to.name,
      priority: m.priority as IssuePriority,
      assigneeId: m.assigneeId,
      creatorId: m.creatorId,
      projectId: m.projectId,
      labelIds: labels.get(m.id) ?? [],
      estimate: m.estimate,
      dueDate: m.dueDate,
      parentId: m.parentId,
    };
    await emit(w.tx, 'issue.updated', {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: m.id,
      actor,
      payload: {
        issue,
        previous: { ...issue, stateId: from.id, stateType: from.type, stateName: from.name },
        changedFields: retype ? ['stateType'] : ['stateId'],
      },
    });
    await recordActivity(w.tx, {
      organizationId: org.id,
      actor,
      entityType: 'issue',
      entityId: m.id,
      action: 'updated',
      changes: retype
        ? { stateType: { from: from.type, to: to.type } }
        : { state: { from: from.name, to: to.name } },
      projectId: m.projectId,
      teamId: w.team.id,
    });
  }
  return moved.length;
}

/**
 * Delete a state. When issues use it, `replacementStateId` is required and they are moved in
 * the same transaction (the states are locked, so no issue can be put into the state meanwhile:
 * the issue's foreign-key check waits for our row lock and then fails cleanly).
 */
export async function deleteState(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  stateId: string,
  replacementStateId: string | undefined,
): Promise<{ movedIssues: number }> {
  const { result } = await withLockedWorkflow(ctx, org, teamId, async (w) => {
    const target = findState(w.states, stateId);
    const replacement =
      replacementStateId !== undefined ? findState(w.states, replacementStateId) : null;
    if (replacement?.id === target.id)
      throw new AppError('unprocessable', 'The replacement must be a different state');
    const planned = planDelete(w.states.map(toPlanned), stateId);
    assertValidWorkflow(planned);

    const [usage] = await w.tx
      .select({ n: count() })
      .from(schema.issues)
      .where(
        and(
          eq(schema.issues.organizationId, org.id),
          eq(schema.issues.teamId, w.team.id),
          eq(schema.issues.stateId, target.id),
        ),
      );
    const inUse = Number(usage?.n ?? 0);
    if (inUse > 0 && !replacement)
      throw new AppError(
        'unprocessable',
        `${inUse} issue(s) are in "${target.name}"; choose a replacement state to move them to`,
        { issueCount: inUse },
      );
    const movedIssues = replacement ? await moveIssues(ctx, w, org, actor, target, replacement) : 0;

    // Templates must not keep pointing at a state that no longer exists.
    await w.tx
      .update(schema.issueTemplates)
      .set({ defaults: sql`${schema.issueTemplates.defaults} - 'stateId'` })
      .where(
        and(
          eq(schema.issueTemplates.organizationId, org.id),
          eq(schema.issueTemplates.teamId, w.team.id),
          sql`${schema.issueTemplates.defaults} ->> 'stateId' = ${target.id}`,
        ),
      );
    await applyPlan(w, org.id, planned);
    if (movedIssues > 0)
      w.hooks.afterCommit(() =>
        publishToTeam(ctx, org, w.team.id, 'issues.state_moved', {
          teamId: w.team.id,
          fromStateId: target.id,
          toStateId: replacement!.id,
          count: movedIssues,
        }),
      );
    return { movedIssues };
  });
  return result;
}
