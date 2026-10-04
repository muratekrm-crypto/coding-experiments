import { and, eq, sql } from 'drizzle-orm';
import { LIMITS, sanitizeRichText, type RichTextDoc } from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import {
  allowed,
  authorize,
  loadIssue,
  loadTeam,
  type IssueRow,
  type TeamRow,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import type { Principal } from '../../auth/principal';
import { ConflictError, ValidationError } from '../../lib/errors';
import { linkAttachments } from '../attachments/link';
import { loadSnapshot, snapshotOf, toIssueDto } from './dto';
import {
  claimIdempotencyKey,
  completeIdempotencyKey,
  idempotencyScope,
  requestHash,
} from './idempotency';
import {
  allocateIssueNumber,
  descriptionText,
  insertIssue,
  labelIdsOf,
  lockIssueForWrite,
  newIssueResource,
  publishIssueEvent,
  replaceLabels,
  sameSet,
  subscribe,
  viewerOf,
  type IssueInsert,
  type NewIssueValues,
} from './internal';
import { initialNextDate, initialSortOrder, lifecycleFor, mapStateByType, utcDate } from './logic';
import {
  assertAssignee,
  assertDateOrder,
  assertLabels,
  assertMilestone,
  assertNoCycle,
  assertParent,
  assertProject,
  checkAssignee,
  defaultState,
  loadTemplateDefaults,
  lockIssueTree,
  mergeCustomFields,
  milestoneBelongsTo,
  partitionLabels,
  retainCustomFields,
  stateOfTeam,
  teamStates,
  type StateRow,
} from './validation';

type CreateIssueBody = issuesContract.CreateIssueBody;
type Issue = issuesContract.Issue;
type UpdateIssueBody = issuesContract.UpdateIssueBody;

type Changes = Record<string, { from: unknown; to: unknown }>;

const invalid = (path: string, message: string) =>
  new ValidationError(message, [{ path: `body.${path}`, message }]);

// ------------------------------------------------------------------------------------ read

export async function getIssue(ctx: AppContext, org: OrgContext, ref: string): Promise<Issue> {
  const access = await loadIssue(ctx.db, org, ref);
  authorize(org, 'read', access.resource, 'Issue');
  return toIssueDto(ctx.db, org.id, access.issue, await viewerOf(ctx.db, org));
}

// ---------------------------------------------------------------------------------- create

function safeTemplateDescription(doc: unknown): RichTextDoc | null {
  if (!doc) return null;
  try {
    return sanitizeRichText(doc);
  } catch {
    return null;
  }
}

/** Validate a create payload (template defaults fill unspecified fields, leniently). */
async function resolveCreateInput(
  tx: Executor,
  ctx: Pick<AppContext, 'clock'>,
  org: OrgContext,
  team: TeamRow,
  body: CreateIssueBody,
  creatorId: string,
): Promise<{ state: StateRow; values: NewIssueValues; labelIds: string[] }> {
  const tpl = body.templateId
    ? await loadTemplateDefaults(tx, org.id, team.id, body.templateId)
    : {};

  const title = body.title ?? tpl.title;
  if (!title) throw invalid('title', 'A title is required');

  let state: StateRow;
  if (body.stateId) state = await stateOfTeam(tx, org.id, team.id, body.stateId);
  else if (tpl.stateId)
    state = await stateOfTeam(tx, org.id, team.id, tpl.stateId).catch(() =>
      defaultState(tx, org.id, team.id),
    );
  else state = await defaultState(tx, org.id, team.id);

  let assigneeId: string | null = null;
  if (body.assigneeId !== undefined) {
    if (body.assigneeId) await assertAssignee(tx, org.id, team, body.assigneeId);
    assigneeId = body.assigneeId;
  } else if (tpl.assigneeId) {
    assigneeId =
      (await checkAssignee(tx, org.id, team, tpl.assigneeId)) === 'ok' ? tpl.assigneeId : null;
  }

  let labelIds: string[] = [];
  if (body.labelIds !== undefined)
    labelIds = await assertLabels(tx, org.id, team.id, body.labelIds);
  else if (tpl.labelIds)
    labelIds = (await partitionLabels(tx, org.id, team.id, tpl.labelIds)).valid;

  let projectId: string | null = null;
  if (body.projectId !== undefined) {
    if (body.projectId) await assertProject(tx, org, body.projectId);
    projectId = body.projectId;
  } else if (tpl.projectId) {
    projectId = await assertProject(tx, org, tpl.projectId).then(
      (p) => p.id,
      () => null,
    );
  }

  const milestoneId = body.milestoneId ?? null;
  if (milestoneId) await assertMilestone(tx, org.id, milestoneId, projectId);

  const parentId = body.parentId ?? null;
  if (parentId) await assertParent(tx, org, parentId);

  const dueDate = body.dueDate ?? null;
  const startDate = body.startDate ?? null;
  assertDateOrder(startDate, dueDate);

  const customFields = body.customFields
    ? await mergeCustomFields(tx, org.id, team.id, {}, body.customFields)
    : {};

  const today = utcDate(ctx.clock.now());
  const recurrence = body.recurrence
    ? { rule: body.recurrence, nextDate: initialNextDate(body.recurrence, today) }
    : null;

  return {
    state,
    labelIds,
    values: {
      title,
      description:
        body.description !== undefined
          ? body.description
          : safeTemplateDescription(tpl.description),
      priority: body.priority ?? tpl.priority ?? 0,
      assigneeId,
      creatorId,
      projectId,
      milestoneId,
      parentId,
      estimate: body.estimate !== undefined ? body.estimate : (tpl.estimate ?? null),
      dueDate,
      startDate,
      customFields,
      recurrence,
    },
  };
}

export interface CreateIssueResult {
  issue: Issue;
  /** True when the response replays an earlier request with the same Idempotency-Key. */
  replayed: boolean;
}

export async function createIssue(
  ctx: AppContext,
  org: OrgContext,
  principal: Principal,
  actor: EventActor,
  body: CreateIssueBody,
  idempotencyKey: string | null,
): Promise<CreateIssueResult> {
  const { team, ctx: teamCtx } = await loadTeam(ctx.db, org, body.teamId);
  authorize(org, 'create', newIssueResource(teamCtx), 'Team');

  return inTransaction(ctx, async (tx, hooks) => {
    let claimId: string | null = null;
    if (idempotencyKey) {
      const claim = await claimIdempotencyKey(tx, {
        scope: idempotencyScope(principal),
        key: idempotencyKey,
        hash: requestHash({ op: 'issues.create', orgId: org.id, body }),
        now: ctx.clock.now(),
      });
      if (claim.kind === 'replay') {
        const access = await loadIssue(tx, org, String(claim.body.issueId));
        authorize(org, 'read', access.resource, 'Issue');
        return {
          issue: await toIssueDto(tx, org.id, access.issue, await viewerOf(tx, org)),
          replayed: true,
        };
      }
      claimId = claim.id;
    }

    const input = await resolveCreateInput(tx, ctx, org, team, body, principal.userId);
    const row = await insertIssue(tx, ctx, hooks, {
      orgId: org.id,
      actor,
      team,
      state: input.state,
      values: input.values,
      labelIds: input.labelIds,
      subscriberIds: [principal.userId, input.values.assigneeId],
    });
    if (body.attachmentIds?.length) {
      await linkAttachments(tx, {
        organizationId: org.id,
        uploaderId: principal.userId,
        attachmentIds: body.attachmentIds,
        target: { type: 'issue', id: row.id },
      });
    }
    if (claimId) await completeIdempotencyKey(tx, claimId, 201, { issueId: row.id });
    return {
      issue: await toIssueDto(tx, org.id, row, await viewerOf(tx, org)),
      replayed: false,
    };
  });
}

// ---------------------------------------------------------------------------------- update

/**
 * PATCH semantics: optimistic concurrency when `version` is supplied (409 version_conflict with
 * the current issue), otherwise last-write-wins per field. The version increments on every
 * successful update.
 */
export async function updateIssue(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  body: UpdateIssueBody,
): Promise<Issue> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { row } = await applyIssueUpdate(tx, hooks, ctx, org, actor, ref, body);
    return toIssueDto(tx, org.id, row, await viewerOf(tx, org));
  });
}

export interface IssueUpdateOutcome {
  row: IssueRow;
  /** Changed fields (empty when the update was a no-op; then no event/activity is recorded). */
  changedFields: string[];
}

/**
 * The update itself, inside the caller's transaction (also used by the automation engine, whose
 * actor carries the causal chain into the emitted `issue.updated` event). Side effects are
 * registered on `hooks` and only run if the caller's transaction commits.
 */
export async function applyIssueUpdate(
  tx: Executor,
  hooks: AfterCommit,
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  body: UpdateIssueBody,
): Promise<IssueUpdateOutcome> {
  const access = await lockIssueForWrite(tx, org, ref, 'update');
  const cur = access.issue;
  if (body.version !== undefined && body.version !== cur.version) {
    const current = await toIssueDto(tx, org.id, cur, await viewerOf(tx, org));
    throw new ConflictError(
      'The issue was modified by someone else; review the current version and retry',
      'version_conflict',
      { current },
    );
  }

  const now = ctx.clock.now();
  const set: Partial<IssueInsert> = {};
  const changes: Changes = {};
  const changed: string[] = [];
  const mark = (field: string, change?: { from: unknown; to: unknown }, key = field) => {
    changed.push(field);
    if (change) changes[key] = change;
  };

  // Target team (moves).
  let team: TeamRow = access.team;
  const moving = body.teamId !== undefined && body.teamId !== cur.teamId;
  if (moving) {
    const target = await loadTeam(tx, org, body.teamId!);
    authorize(org, 'create', newIssueResource(target.ctx), 'Team');
    team = target.team;
  }

  // State.
  const [curState] = await tx
    .select()
    .from(schema.workflowStates)
    .where(eq(schema.workflowStates.id, cur.stateId))
    .limit(1);
  let state: StateRow = curState!;
  if (body.stateId !== undefined) {
    state = await stateOfTeam(tx, org.id, team.id, body.stateId);
  } else if (moving) {
    const mapped = mapStateByType(await teamStates(tx, org.id, team.id), curState!.type);
    if (!mapped) throw new ValidationError('The target team has no workflow states');
    state = mapped;
  }
  if (state.id !== cur.stateId) {
    set.stateId = state.id;
    Object.assign(set, lifecycleFor(cur, state.type, now));
    mark('stateId', { from: curState!.name, to: state.name }, 'state');
  }

  if (body.title !== undefined && body.title !== cur.title) {
    set.title = body.title;
    mark('title', { from: cur.title, to: body.title });
  }
  if (
    body.description !== undefined &&
    JSON.stringify(body.description) !== JSON.stringify(cur.description)
  ) {
    set.description = body.description;
    set.descriptionText = descriptionText(body.description);
    // Never store description content in history.
    mark('description', { from: null, to: null });
  }
  if (body.priority !== undefined && body.priority !== cur.priority) {
    set.priority = body.priority;
    mark('priority', { from: cur.priority, to: body.priority });
  }

  // Assignee (must be able to read the — possibly new — team).
  let assigneeId = cur.assigneeId;
  if (body.assigneeId !== undefined) {
    if (body.assigneeId && (body.assigneeId !== cur.assigneeId || moving))
      await assertAssignee(tx, org.id, team, body.assigneeId);
    assigneeId = body.assigneeId;
  } else if (moving && cur.assigneeId) {
    if ((await checkAssignee(tx, org.id, team, cur.assigneeId)) !== 'ok') assigneeId = null;
  }
  if (assigneeId !== cur.assigneeId) {
    set.assigneeId = assigneeId;
    mark('assigneeId', { from: cur.assigneeId, to: assigneeId }, 'assignee');
  }

  // Labels.
  const curLabels = await labelIdsOf(tx, org.id, cur.id);
  let labels = curLabels;
  if (body.labelIds !== undefined) {
    labels = await assertLabels(tx, org.id, team.id, body.labelIds);
  } else if (body.addLabelIds || body.removeLabelIds) {
    const add = body.addLabelIds
      ? await assertLabels(tx, org.id, team.id, body.addLabelIds, 'addLabelIds')
      : [];
    const remove = new Set(body.removeLabelIds ?? []);
    labels = [...new Set([...curLabels, ...add])].filter((id) => !remove.has(id));
  }
  // A moved issue keeps workspace labels and drops the old team's labels.
  if (moving) labels = (await partitionLabels(tx, org.id, team.id, labels)).valid;
  labels = [...labels].sort();
  if (labels.length > LIMITS.labelsPerIssueMax)
    throw invalid(
      body.labelIds ? 'labelIds' : 'addLabelIds',
      `An issue can have at most ${LIMITS.labelsPerIssueMax} labels`,
    );
  if (!sameSet(labels, curLabels)) mark('labelIds', { from: curLabels, to: labels }, 'labels');

  // Project & milestone.
  let projectId = cur.projectId;
  if (body.projectId !== undefined) {
    if (body.projectId && body.projectId !== cur.projectId)
      await assertProject(tx, org, body.projectId);
    projectId = body.projectId;
  }
  let milestoneId = cur.milestoneId;
  if (body.milestoneId !== undefined) {
    if (body.milestoneId) await assertMilestone(tx, org.id, body.milestoneId, projectId);
    milestoneId = body.milestoneId;
  } else if (
    projectId !== cur.projectId &&
    milestoneId &&
    !(await milestoneBelongsTo(tx, org.id, milestoneId, projectId))
  ) {
    milestoneId = null;
  }
  if (projectId !== cur.projectId) {
    set.projectId = projectId;
    mark('projectId', { from: cur.projectId, to: projectId }, 'project');
  }
  if (milestoneId !== cur.milestoneId) {
    set.milestoneId = milestoneId;
    mark('milestoneId', { from: cur.milestoneId, to: milestoneId }, 'milestone');
  }

  // Parent (sub-issue conversion), serialized per org so concurrent edits cannot form a cycle.
  if (body.parentId !== undefined && body.parentId !== cur.parentId) {
    if (body.parentId) {
      await assertParent(tx, org, body.parentId);
      await lockIssueTree(tx, org.id);
      await assertNoCycle(tx, org.id, cur.id, body.parentId);
    }
    set.parentId = body.parentId;
    mark('parentId', { from: cur.parentId, to: body.parentId }, 'parent');
  }

  // Scalars and dates.
  if (body.estimate !== undefined && body.estimate !== cur.estimate) {
    set.estimate = body.estimate;
    mark('estimate', { from: cur.estimate, to: body.estimate });
  }
  const dueDate = body.dueDate !== undefined ? body.dueDate : cur.dueDate;
  const startDate = body.startDate !== undefined ? body.startDate : cur.startDate;
  assertDateOrder(startDate, dueDate);
  if (dueDate !== cur.dueDate) {
    set.dueDate = dueDate;
    mark('dueDate', { from: cur.dueDate, to: dueDate });
  }
  if (startDate !== cur.startDate) {
    set.startDate = startDate;
    mark('startDate', { from: cur.startDate, to: startDate });
  }

  // Custom fields (definitions must apply to the target team).
  let custom = cur.customFields ?? {};
  if (moving) custom = await retainCustomFields(tx, org.id, team.id, custom);
  if (body.customFields)
    custom = await mergeCustomFields(tx, org.id, team.id, custom, body.customFields);
  if (JSON.stringify(custom) !== JSON.stringify(cur.customFields ?? {})) {
    const keys = [...new Set([...Object.keys(custom), ...Object.keys(cur.customFields ?? {})])];
    const diff = keys.filter(
      (k) => JSON.stringify(custom[k]) !== JSON.stringify(cur.customFields?.[k]),
    );
    set.customFields = custom;
    mark('customFields', {
      from: Object.fromEntries(diff.map((k) => [k, cur.customFields?.[k] ?? null])),
      to: Object.fromEntries(diff.map((k) => [k, custom[k] ?? null])),
    });
  }

  // Recurrence.
  if (body.recurrence !== undefined) {
    const recurrence = body.recurrence
      ? {
          rule: body.recurrence,
          nextDate: initialNextDate(body.recurrence, utcDate(now)),
        }
      : null;
    if (JSON.stringify(recurrence) !== JSON.stringify(cur.recurrence)) {
      set.recurrence = recurrence;
      set.nextRecurrenceDate = recurrence?.nextDate ?? null;
      mark('recurrence', {
        from: cur.recurrence?.rule.frequency ?? null,
        to: recurrence?.rule.frequency ?? null,
      });
    }
  }

  // Team move: new number in the target team, top of its column.
  if (moving) {
    // The old identifier keeps resolving (links, notifications, commits mentioning it).
    await tx
      .insert(schema.issueNumberAliases)
      .values({ organizationId: org.id, teamId: cur.teamId, number: cur.number, issueId: cur.id })
      .onConflictDoNothing();
    const number = await allocateIssueNumber(tx, org.id, team.id);
    set.teamId = team.id;
    set.number = number;
    set.sortOrder = initialSortOrder(number);
    mark('teamId', { from: cur.teamId, to: team.id }, 'team');
    changes.identifier = {
      from: `${access.team.key}-${cur.number}`,
      to: `${team.key}-${number}`,
    };
  }

  const previous = changed.length > 0 ? await loadSnapshot(tx, org.id, cur) : null;
  const [updated] = await tx
    .update(schema.issues)
    .set({
      ...set,
      version: sql`${schema.issues.version} + 1`,
      updatedAt: changed.length > 0 ? now : cur.updatedAt,
    })
    .where(and(eq(schema.issues.id, cur.id), eq(schema.issues.organizationId, org.id)))
    .returning();
  const row = updated!;

  if (previous) {
    await replaceLabels(tx, org.id, row.id, curLabels, labels);
    if (assigneeId && assigneeId !== cur.assigneeId)
      await subscribe(tx, org.id, row.id, [assigneeId]);
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'issue',
      entityId: row.id,
      action: 'updated',
      changes,
      teamId: row.teamId,
      projectId: row.projectId,
    });
    const snapshot = snapshotOf(row, team, state, labels);
    await emit(tx, 'issue.updated', {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: row.id,
      actor,
      payload: { issue: snapshot, previous, changedFields: changed },
    });
    // Readers of the old team may not see the new one: re-check the issue room's subscribers
    // now rather than at the periodic revalidation.
    if (moving)
      hooks.afterCommit(() =>
        ctx.realtime.control({
          type: 'revalidate_room',
          orgId: org.id,
          room: formatRoom('issue', row.id),
        }),
      );
    publishIssueEvent(ctx, hooks, {
      type: 'issue.updated',
      orgId: org.id,
      actor,
      issue: snapshot,
      changedFields: changed,
      previousTeamIds: moving ? [cur.teamId] : [],
    });
  }
  return { row, changedFields: changed };
}

// ------------------------------------------------------------------------ archive / restore

export async function setArchived(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  archive: boolean,
): Promise<Issue> {
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await lockIssueForWrite(tx, org, ref, 'update');
    const cur = access.issue;
    if ((cur.archivedAt !== null) === archive)
      return toIssueDto(tx, org.id, cur, await viewerOf(tx, org));
    const now = ctx.clock.now();
    const [row] = await tx
      .update(schema.issues)
      .set({
        archivedAt: archive ? now : null,
        version: sql`${schema.issues.version} + 1`,
        updatedAt: now,
      })
      .where(and(eq(schema.issues.id, cur.id), eq(schema.issues.organizationId, org.id)))
      .returning();
    const snapshot = await loadSnapshot(tx, org.id, row!);
    const type = archive ? 'issue.archived' : 'issue.restored';
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'issue',
      entityId: cur.id,
      action: archive ? 'archived' : 'restored',
      teamId: cur.teamId,
      projectId: cur.projectId,
    });
    await emit(tx, type, {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: cur.id,
      actor,
      payload: { issue: snapshot },
    });
    publishIssueEvent(ctx, hooks, { type, orgId: org.id, actor, issue: snapshot });
    return toIssueDto(tx, org.id, row!, await viewerOf(tx, org));
  });
}

// ---------------------------------------------------------------------------------- delete

/** Permanent deletion (policy 'delete'). Sub-issues become top-level issues. */
export async function deleteIssue(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await lockIssueForWrite(tx, org, ref, 'delete');
    const cur = access.issue;
    const snapshot = await loadSnapshot(tx, org.id, cur);
    await tx
      .delete(schema.issues)
      .where(and(eq(schema.issues.id, cur.id), eq(schema.issues.organizationId, org.id)));
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'issue',
      entityId: cur.id,
      action: 'deleted',
      changes: { identifier: { from: snapshot.identifier, to: null } },
      teamId: cur.teamId,
      projectId: cur.projectId,
    });
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'issue.deleted',
      targetType: 'issue',
      targetId: cur.id,
      metadata: { identifier: snapshot.identifier, teamId: cur.teamId },
      request: meta,
    });
    await emit(tx, 'issue.deleted', {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: cur.id,
      actor,
      payload: { issue: snapshot },
    });
    publishIssueEvent(ctx, hooks, { type: 'issue.deleted', orgId: org.id, actor, issue: snapshot });
  });
}

// ------------------------------------------------------------------------------- duplicate

/**
 * Copy an issue into the same team (new number, default state, caller as creator). References
 * that are no longer valid (archived labels, an assignee who lost access, an unreadable parent)
 * are dropped instead of failing the copy. Relations, comments and recurrence are not copied.
 */
export async function duplicateIssue(
  ctx: AppContext,
  org: OrgContext,
  principal: Principal,
  actor: EventActor,
  ref: string,
  input: { title?: string },
): Promise<Issue> {
  return inTransaction(ctx, async (tx, hooks) => {
    const source = await loadIssue(tx, org, ref);
    authorize(org, 'read', source.resource, 'Issue');
    authorize(org, 'create', newIssueResource(source.teamCtx), 'Team');
    const src = source.issue;
    const team = source.team;

    const labels = (
      await partitionLabels(tx, org.id, team.id, await labelIdsOf(tx, org.id, src.id))
    ).valid;
    const assigneeId =
      src.assigneeId && (await checkAssignee(tx, org.id, team, src.assigneeId)) === 'ok'
        ? src.assigneeId
        : null;
    let parentId: string | null = null;
    if (src.parentId) {
      const parent = await loadIssue(tx, org, src.parentId).catch(() => null);
      if (parent && allowed(org, 'read', parent.resource)) parentId = parent.issue.id;
    }
    const row = await insertIssue(tx, ctx, hooks, {
      orgId: org.id,
      actor,
      team,
      state: await defaultState(tx, org.id, team.id),
      values: {
        title: input.title ?? src.title,
        description: src.description ?? null,
        priority: src.priority,
        assigneeId,
        creatorId: principal.userId,
        projectId: src.projectId,
        milestoneId: src.milestoneId,
        parentId,
        estimate: src.estimate,
        dueDate: src.dueDate,
        startDate: src.startDate,
        customFields: await retainCustomFields(tx, org.id, team.id, src.customFields ?? {}),
        recurrence: null,
      },
      labelIds: labels,
      subscriberIds: [principal.userId, assigneeId],
      activityChanges: {
        duplicatedFrom: { from: null, to: `${team.key}-${src.number}` },
      },
    });
    return toIssueDto(tx, org.id, row, await viewerOf(tx, org));
  });
}
