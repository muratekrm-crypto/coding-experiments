import { Prisma, type Tx } from '@nexus/db';
import {
  dateOnlyToUtcDate,
  isTransitionAllowed,
  keyBetween,
  lifecycleAfterTransition,
  mapStateToWorkflow,
  nextOccurrence,
  todayInTimeZone,
  type IssueSnapshot,
  type RecurrenceRule,
  jsonEqual,
} from '@nexus/shared';
import {
  extractMentionedUserIds,
  richTextToPlainText,
  type RichTextDoc,
} from '@nexus/shared/rich-text';
import type { CreateIssueInput, IssueDetail, UpdateIssueInput } from '@nexus/shared/schemas';
import { assertCan, canDo, teamAttrs, TEAM_ATTR_SELECT } from '../../authz.js';
import type { OrgContext } from '../../context.js';
import type { CoreDeps } from '../../deps.js';
import {
  AppError,
  ConflictError,
  NotFoundError,
  ValidationError,
  VersionConflictError,
  toAppError,
} from '../../errors.js';
import { realtimeEvent, recordEvent, transact, type UnitOfWork } from '../../events.js';
import { asJson, dateOnlyOrNull } from '../../presenters.js';
import { recordActivity, type FieldChanges } from '../activity.js';
import {
  assertAssignable,
  assertLabelsUsable,
  assertMilestone,
  assertProjectUsable,
  assertStateInWorkflow,
  assertValidParent,
  defaultStateFor,
  identifierOf,
  ISSUE_CORE_SELECT,
  loadIssueSummary,
  realtimeTopicsFor,
  resolveIssue,
  snapshotOf,
  validateCustomFields,
  type IssueCoreRow,
} from './common.js';
import { getIssueDetail } from './queries.js';

function nextRecurrenceDate(
  rule: RecurrenceRule | null | undefined,
  timeZone: string,
  now: Date,
): Date | null {
  if (!rule) return null;
  const next = nextOccurrence(rule, todayInTimeZone(timeZone, now));
  return next ? dateOnlyToUtcDate(next) : null;
}

async function lastSortKey(tx: Tx, teamId: string): Promise<string | null> {
  const row = await tx.issue.findFirst({
    where: { teamId, deletedAt: null },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  return row?.sortOrder ?? null;
}

/** Allocates the next per-team issue number. The row lock also serializes sort-key allocation. */
async function allocateNumber(tx: Tx, teamId: string): Promise<number> {
  const rows = await tx.$queryRaw<{ issue_counter: number }[]>(
    Prisma.sql`UPDATE teams SET issue_counter = issue_counter + 1 WHERE id = ${teamId}::uuid RETURNING issue_counter`,
  );
  const n = rows[0]?.issue_counter;
  if (!n) throw new NotFoundError('Team');
  return n;
}

function publishIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  uow: UnitOfWork,
  type: string,
  issueId: string,
  topics: string[],
  extra: Record<string, unknown> = {},
) {
  uow.afterCommit(async () => {
    const summary = await loadIssueSummary(deps.db, issueId);
    const event = realtimeEvent(
      type,
      ctx.orgId,
      ctx.actor.userId,
      { issue: summary, ...extra },
      deps.now(),
    );
    await Promise.all(topics.map((t) => deps.realtime.publish(t, event)));
  });
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

export async function createIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  input: CreateIssueInput,
): Promise<IssueDetail> {
  const team = await deps.db.team.findFirst({
    where: { id: input.teamId, organizationId: ctx.orgId },
    select: { ...TEAM_ATTR_SELECT, key: true, workflowId: true },
  });
  if (!team) throw new NotFoundError('Team');
  assertCan(ctx.principal, 'create', { kind: 'issue', team: teamAttrs(team) }, 'Team');

  // Idempotent retry: the same client mutation id returns the issue created the first time.
  if (input.clientMutationId) {
    const existing = await deps.db.issue.findFirst({
      where: {
        organizationId: ctx.orgId,
        creatorId: ctx.principal.userId,
        clientMutationId: input.clientMutationId,
      },
      select: { id: true },
    });
    if (existing) return getIssueDetail(deps, ctx, existing.id);
  }

  let merged: CreateIssueInput = input;
  if (input.templateId) {
    const tpl = await deps.db.issueTemplate.findFirst({
      where: {
        id: input.templateId,
        organizationId: ctx.orgId,
        OR: [{ teamId: null }, { teamId: team.id }],
      },
      select: { template: true },
    });
    if (!tpl)
      throw new ValidationError('Unknown template', [
        { path: ['templateId'], message: 'Template does not exist' },
      ]);
    const t = tpl.template as Partial<CreateIssueInput>;
    merged = {
      ...input,
      description: input.description ?? t.description,
      priority: input.priority || t.priority || 0,
      labelIds: input.labelIds.length ? input.labelIds : (t.labelIds ?? []),
      estimate: input.estimate ?? t.estimate ?? null,
      stateId: input.stateId ?? t.stateId,
    };
  }

  const user = await deps.db.user.findUniqueOrThrow({
    where: { id: ctx.principal.userId },
    select: { timezone: true },
  });
  const now = deps.now();
  try {
    const issueId = await transact(deps.db, async (tx, uow) => {
      const state = merged.stateId
        ? await assertStateInWorkflow(tx, ctx.orgId, team.workflowId, merged.stateId)
        : await defaultStateFor(tx, team.workflowId);
      if (merged.assigneeId) await assertAssignable(tx, ctx.orgId, team, merged.assigneeId);
      let projectId = merged.projectId ?? null;
      if (merged.milestoneId) {
        const milestone = await assertMilestone(tx, ctx.orgId, merged.milestoneId);
        if (projectId && projectId !== milestone.projectId)
          throw new ValidationError('Milestone belongs to another project', [
            { path: ['milestoneId'], message: 'Mismatched project' },
          ]);
        projectId = milestone.projectId;
      }
      if (projectId) await assertProjectUsable(tx, ctx, projectId);
      const labelIds = await assertLabelsUsable(tx, ctx.orgId, team.id, merged.labelIds);
      if (merged.parentId) await assertValidParent(tx, ctx, null, merged.parentId);
      if (merged.startDate && merged.dueDate && merged.startDate > merged.dueDate) {
        throw new ValidationError('Start date must not be after the due date', [
          { path: ['startDate'], message: 'After due date' },
        ]);
      }
      const customFields = merged.customFields
        ? await validateCustomFields(tx, ctx.orgId, team.id, merged.customFields)
        : {};

      const number = await allocateNumber(tx, team.id);
      const sortOrder = merged.sortOrder ?? keyBetween(await lastSortKey(tx, team.id), null);
      const lifecycle = lifecycleAfterTransition(
        { startedAt: null, completedAt: null, canceledAt: null },
        null,
        state.type,
        now,
      );
      const description = merged.description ?? null;

      const issue = await tx.issue.create({
        data: {
          organizationId: ctx.orgId,
          teamId: team.id,
          number,
          title: merged.title,
          ...(description ? { description: asJson(description) } : {}),
          descriptionText: description ? richTextToPlainText(description) : '',
          stateId: state.id,
          priority: merged.priority,
          assigneeId: merged.assigneeId ?? null,
          creatorId: ctx.principal.userId,
          projectId,
          milestoneId: merged.milestoneId ?? null,
          parentId: merged.parentId ?? null,
          estimate: merged.estimate ?? null,
          dueDate: merged.dueDate ? dateOnlyToUtcDate(merged.dueDate) : null,
          startDate: merged.startDate ? dateOnlyToUtcDate(merged.startDate) : null,
          sortOrder,
          ...lifecycle,
          ...(merged.recurrence
            ? {
                recurrence: merged.recurrence as Prisma.InputJsonValue,
                nextRecurrenceAt: nextRecurrenceDate(merged.recurrence, user.timezone, now),
              }
            : {}),
          customFields: customFields as Prisma.InputJsonValue,
          clientMutationId: merged.clientMutationId ?? null,
        },
        select: { id: true },
      });
      if (labelIds.length)
        await tx.issueLabel.createMany({
          data: labelIds.map((labelId) => ({
            organizationId: ctx.orgId,
            issueId: issue.id,
            labelId,
          })),
        });
      const watchers = new Set([
        ctx.principal.userId,
        ...(merged.assigneeId ? [merged.assigneeId] : []),
      ]);
      await tx.issueSubscriber.createMany({
        data: [...watchers].map((userId) => ({
          organizationId: ctx.orgId,
          issueId: issue.id,
          userId,
        })),
        skipDuplicates: true,
      });

      const created = await tx.issue.findUniqueOrThrow({
        where: { id: issue.id },
        select: ISSUE_CORE_SELECT,
      });
      const identifier = identifierOf(created);
      await recordActivity(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        entityType: 'issue',
        entityId: issue.id,
        action: 'issue.created',
        metadata: { identifier },
      });
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'issue.created',
        entityType: 'issue',
        entityId: issue.id,
        payload: {
          issue: snapshotOf(created),
          identifier,
          mentions: description ? extractMentionedUserIds(description as RichTextDoc) : [],
        },
      });
      publishIssue(deps, ctx, uow, 'issue.created', issue.id, realtimeTopicsFor(created));
      return issue.id;
    });
    return getIssueDetail(deps, ctx, issueId);
  } catch (err) {
    // A concurrent retry with the same client mutation id won the race: return its issue.
    if (input.clientMutationId && toAppError(err).code === 'ALREADY_EXISTS') {
      const existing = await deps.db.issue.findFirst({
        where: {
          organizationId: ctx.orgId,
          creatorId: ctx.principal.userId,
          clientMutationId: input.clientMutationId,
        },
        select: { id: true },
      });
      if (existing) return getIssueDetail(deps, ctx, existing.id);
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Update (field-level patch with optimistic concurrency)
// ---------------------------------------------------------------------------

const MAX_OCC_RETRIES = 3;

export async function updateIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  input: UpdateIssueInput,
): Promise<IssueDetail> {
  for (let attempt = 0; ; attempt++) {
    const issue = await resolveIssue(deps, ctx, idOrIdentifier);
    try {
      await applyIssueUpdate(deps, ctx, issue, input);
      return getIssueDetail(deps, ctx, issue.id);
    } catch (err) {
      // Someone else updated between our read and write. If the client did not pin a
      // version, re-read and re-apply its field-level patch; otherwise report a conflict.
      if (
        err instanceof StaleIssueError &&
        input.expectedVersion === undefined &&
        attempt < MAX_OCC_RETRIES
      )
        continue;
      if (err instanceof StaleIssueError) throw new VersionConflictError(err.currentVersion);
      throw err;
    }
  }
}

class StaleIssueError extends Error {
  constructor(public readonly currentVersion: number) {
    super('stale issue');
  }
}

/** Applies a patch to a loaded issue. Exported for bulk updates and automations. */
export async function applyIssueUpdate(
  deps: CoreDeps,
  ctx: OrgContext,
  issue: IssueCoreRow,
  input: UpdateIssueInput,
): Promise<void> {
  assertCan(
    ctx.principal,
    'update',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  if (input.expectedVersion !== undefined && input.expectedVersion !== issue.version)
    throw new VersionConflictError(issue.version);
  const now = deps.now();

  await transact(deps.db, async (tx, uow) => {
    const data: Prisma.IssueUncheckedUpdateInput = {};
    const changes: FieldChanges = {};
    const previous: Partial<IssueSnapshot> = {};

    if (input.title !== undefined && input.title !== issue.title) {
      data.title = input.title;
      changes['title'] = { from: issue.title, to: input.title };
      previous.title = issue.title;
    }
    let mentionsAdded: string[] = [];
    if (input.description !== undefined) {
      const before = await tx.issue.findUniqueOrThrow({
        where: { id: issue.id },
        select: { description: true },
      });
      // Re-saving identical content (autosave, retries) is not a change.
      if (!jsonEqual(before.description, input.description)) {
        data.description = asJson(input.description);
        data.descriptionText = richTextToPlainText(input.description);
        changes['description'] = { from: null, to: null };
        const oldMentions = new Set(
          extractMentionedUserIds(before.description as RichTextDoc | null),
        );
        mentionsAdded = extractMentionedUserIds(input.description).filter(
          (id) => !oldMentions.has(id),
        );
      }
    }
    if (input.stateId !== undefined && input.stateId !== issue.stateId) {
      const state = await assertStateInWorkflow(
        tx,
        ctx.orgId,
        issue.team.workflowId,
        input.stateId,
      );
      const workflow = await tx.workflow.findUniqueOrThrow({
        where: { id: issue.team.workflowId },
        select: { transitions: true },
      });
      if (
        !isTransitionAllowed(
          workflow.transitions as Record<string, string[]> | null,
          issue.stateId,
          state.id,
        )
      ) {
        throw new ValidationError(
          `Moving from "${issue.state.name}" to "${state.name}" is not allowed by this team's workflow`,
          [{ path: ['stateId'], message: 'Transition not allowed' }],
        );
      }
      data.stateId = state.id;
      Object.assign(data, lifecycleAfterTransition(issue, issue.state.type, state.type, now));
      changes['state'] = { from: issue.state.name, to: state.name };
      previous.stateId = issue.stateId;
      previous.stateType = issue.state.type;
    }
    if (input.priority !== undefined && input.priority !== issue.priority) {
      data.priority = input.priority;
      changes['priority'] = { from: issue.priority, to: input.priority };
      previous.priority = issue.priority;
    }
    if (input.assigneeId !== undefined && input.assigneeId !== issue.assigneeId) {
      if (input.assigneeId) await assertAssignable(tx, ctx.orgId, issue.team, input.assigneeId);
      data.assigneeId = input.assigneeId;
      changes['assignee'] = { from: issue.assigneeId, to: input.assigneeId };
      previous.assigneeId = issue.assigneeId;
      if (input.assigneeId) {
        await tx.issueSubscriber.createMany({
          data: [{ organizationId: ctx.orgId, issueId: issue.id, userId: input.assigneeId }],
          skipDuplicates: true,
        });
      }
    }
    let projectId = input.projectId !== undefined ? input.projectId : issue.projectId;
    if (input.milestoneId !== undefined && input.milestoneId !== issue.milestoneId) {
      if (input.milestoneId) {
        const milestone = await assertMilestone(tx, ctx.orgId, input.milestoneId);
        if (input.projectId !== undefined && input.projectId !== milestone.projectId) {
          throw new ValidationError('Milestone belongs to another project', [
            { path: ['milestoneId'], message: 'Mismatched project' },
          ]);
        }
        projectId = milestone.projectId;
      }
      data.milestoneId = input.milestoneId;
      changes['milestone'] = { from: issue.milestoneId, to: input.milestoneId };
    }
    if (projectId !== issue.projectId) {
      if (projectId) await assertProjectUsable(tx, ctx, projectId);
      data.projectId = projectId;
      changes['project'] = { from: issue.projectId, to: projectId };
      previous.projectId = issue.projectId;
      // A milestone belongs to its project; drop it when the project changes.
      if (input.milestoneId === undefined && issue.milestoneId) {
        data.milestoneId = null;
        changes['milestone'] = { from: issue.milestoneId, to: null };
      }
    }
    if (input.estimate !== undefined && input.estimate !== issue.estimate) {
      data.estimate = input.estimate;
      changes['estimate'] = { from: issue.estimate, to: input.estimate };
      previous.estimate = issue.estimate;
    }
    const currentDue = dateOnlyOrNull(issue.dueDate);
    const currentStart = dateOnlyOrNull(issue.startDate);
    const nextDue = input.dueDate !== undefined ? input.dueDate : currentDue;
    const nextStart = input.startDate !== undefined ? input.startDate : currentStart;
    if (nextDue && nextStart && nextStart > nextDue)
      throw new ValidationError('Start date must not be after the due date', [
        { path: ['startDate'], message: 'After due date' },
      ]);
    if (input.dueDate !== undefined && input.dueDate !== currentDue) {
      data.dueDate = input.dueDate ? dateOnlyToUtcDate(input.dueDate) : null;
      changes['dueDate'] = { from: currentDue, to: input.dueDate };
    }
    if (input.startDate !== undefined && input.startDate !== currentStart) {
      data.startDate = input.startDate ? dateOnlyToUtcDate(input.startDate) : null;
      changes['startDate'] = { from: currentStart, to: input.startDate };
    }
    if (input.parentId !== undefined && input.parentId !== issue.parentId) {
      if (input.parentId) await assertValidParent(tx, ctx, issue.id, input.parentId);
      data.parentId = input.parentId;
      changes['parent'] = { from: issue.parentId, to: input.parentId };
    }
    if (input.sortOrder !== undefined && input.sortOrder !== issue.sortOrder)
      data.sortOrder = input.sortOrder;
    if (input.recurrence !== undefined) {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: ctx.principal.userId },
        select: { timezone: true },
      });
      data.recurrence =
        input.recurrence === null ? Prisma.DbNull : (input.recurrence as Prisma.InputJsonValue);
      data.nextRecurrenceAt = nextRecurrenceDate(input.recurrence, user.timezone, now);
      changes['recurrence'] = {
        from: issue.recurrence ? 'set' : null,
        to: input.recurrence ? 'set' : null,
      };
    }
    if (input.customFields !== undefined) {
      const validated = await validateCustomFields(tx, ctx.orgId, issue.teamId, input.customFields);
      data.customFields = {
        ...((issue.customFields ?? {}) as Record<string, unknown>),
        ...validated,
      } as Prisma.InputJsonValue;
      for (const [k, v] of Object.entries(input.customFields))
        if (v === null) delete (data.customFields as Record<string, unknown>)[k];
      changes['customFields'] = { from: null, to: Object.keys(input.customFields) };
    }

    let labelsAdded: string[] = [];
    if (input.labelIds !== undefined) {
      const next = await assertLabelsUsable(tx, ctx.orgId, issue.teamId, input.labelIds);
      const current = new Set(issue.labels.map((l) => l.labelId));
      labelsAdded = next.filter((id) => !current.has(id));
      const removed = [...current].filter((id) => !next.includes(id));
      if (labelsAdded.length || removed.length) {
        if (removed.length)
          await tx.issueLabel.deleteMany({
            where: { issueId: issue.id, labelId: { in: removed } },
          });
        if (labelsAdded.length)
          await tx.issueLabel.createMany({
            data: labelsAdded.map((labelId) => ({
              organizationId: ctx.orgId,
              issueId: issue.id,
              labelId,
            })),
            skipDuplicates: true,
          });
        const names = await tx.label.findMany({
          where: { id: { in: [...labelsAdded, ...removed] } },
          select: { id: true, name: true },
        });
        const nameOf = (id: string) => names.find((n) => n.id === id)?.name ?? id;
        changes['labels'] = { from: removed.map(nameOf), to: labelsAdded.map(nameOf) };
        previous.labelIds = [...current];
      }
    }

    const hasFieldChanges = Object.keys(data).length > 0 || Object.keys(changes).length > 0;
    if (!hasFieldChanges) return;

    // Optimistic concurrency: only write if nobody changed the issue since we read it.
    const res = await tx.issue.updateMany({
      where: { id: issue.id, version: issue.version },
      data: { ...data, version: { increment: 1 } } as Prisma.IssueUncheckedUpdateManyInput,
    });
    if (res.count !== 1) {
      const current = await tx.issue.findUnique({
        where: { id: issue.id },
        select: { version: true },
      });
      throw new StaleIssueError(current?.version ?? issue.version + 1);
    }

    const after = await tx.issue.findUniqueOrThrow({
      where: { id: issue.id },
      select: ISSUE_CORE_SELECT,
    });
    if (Object.keys(changes).length > 0) {
      await recordActivity(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        entityType: 'issue',
        entityId: issue.id,
        action: 'issue.updated',
        changes,
        metadata: { identifier: identifierOf(issue) },
      });
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'issue.updated',
        entityType: 'issue',
        entityId: issue.id,
        payload: {
          issue: snapshotOf(after),
          previous,
          changes,
          labelsAdded,
          mentionsAdded,
          identifier: identifierOf(after),
        },
      });
    }
    publishIssue(
      deps,
      ctx,
      uow,
      'issue.updated',
      issue.id,
      realtimeTopicsFor(after, [issue.projectId]),
      { changedFields: Object.keys(changes) },
    );
  });
}

// ---------------------------------------------------------------------------
// Delete / restore / archive
// ---------------------------------------------------------------------------

export async function deleteIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
): Promise<void> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  await transact(deps.db, async (tx, uow) => {
    const res = await tx.issue.updateMany({
      where: { id: issue.id, deletedAt: null },
      data: { deletedAt: deps.now(), version: { increment: 1 } },
    });
    if (res.count === 0) return;
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: issue.id,
      action: 'issue.deleted',
      metadata: { identifier: identifierOf(issue) },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'issue.deleted',
      entityType: 'issue',
      entityId: issue.id,
      payload: { issue: snapshotOf(issue), identifier: identifierOf(issue) },
    });
    const event = realtimeEvent(
      'issue.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { issueId: issue.id, teamId: issue.teamId },
      deps.now(),
    );
    uow.afterCommit(() =>
      Promise.all(realtimeTopicsFor(issue).map((t) => deps.realtime.publish(t, event))).then(
        () => undefined,
      ),
    );
  });
}

export async function restoreIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<IssueDetail> {
  const issue = await resolveIssue(deps, ctx, id, { includeDeleted: true });
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  if (!issue.deletedAt) return getIssueDetail(deps, ctx, issue.id);
  await transact(deps.db, async (tx, uow) => {
    await tx.issue.update({
      where: { id: issue.id },
      data: { deletedAt: null, version: { increment: 1 } },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: issue.id,
      action: 'issue.restored',
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'issue.updated',
      entityType: 'issue',
      entityId: issue.id,
      payload: {
        issue: snapshotOf(issue),
        previous: {},
        changes: { restored: { from: true, to: false } },
        labelsAdded: [],
        mentionsAdded: [],
        identifier: identifierOf(issue),
      },
    });
    publishIssue(deps, ctx, uow, 'issue.created', issue.id, realtimeTopicsFor(issue));
  });
  return getIssueDetail(deps, ctx, issue.id);
}

export async function setIssueArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  archived: boolean,
): Promise<IssueDetail> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  if ((issue.archivedAt !== null) === archived) return getIssueDetail(deps, ctx, issue.id);
  await transact(deps.db, async (tx, uow) => {
    await tx.issue.update({
      where: { id: issue.id },
      data: { archivedAt: archived ? deps.now() : null, version: { increment: 1 } },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: issue.id,
      action: archived ? 'issue.archived' : 'issue.unarchived',
    });
    publishIssue(deps, ctx, uow, 'issue.updated', issue.id, realtimeTopicsFor(issue), {
      changedFields: ['archivedAt'],
    });
  });
  return getIssueDetail(deps, ctx, issue.id);
}

// ---------------------------------------------------------------------------
// Duplicate & move
// ---------------------------------------------------------------------------

export async function duplicateIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
): Promise<IssueDetail> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  const full = await deps.db.issue.findUniqueOrThrow({
    where: { id: issue.id },
    select: { description: true },
  });
  return createIssue(deps, ctx, {
    teamId: issue.teamId,
    title: issue.title.length > 490 ? issue.title.slice(0, 490) : `${issue.title} (copy)`,
    ...(full.description ? { description: full.description as unknown as RichTextDoc } : {}),
    priority: issue.priority,
    projectId: issue.projectId,
    milestoneId: issue.milestoneId,
    estimate: issue.estimate,
    labelIds: issue.labels.map((l) => l.labelId),
    parentId: issue.parentId,
  });
}

/**
 * Moves an issue to another team: new number in the target team, state mapped by
 * name/type, team-specific labels dropped, and the old identifier kept as an alias.
 */
export async function moveIssue(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  input: { teamId: string; stateId?: string | undefined },
): Promise<IssueDetail> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  if (input.teamId === issue.teamId) throw new ConflictError('The issue is already in this team');
  const target = await deps.db.team.findFirst({
    where: { id: input.teamId, organizationId: ctx.orgId },
    select: { ...TEAM_ATTR_SELECT, key: true, workflowId: true },
  });
  if (!target || !canDo(ctx.principal, 'read', { kind: 'team', team: teamAttrs(target) }))
    throw new NotFoundError('Team');
  assertCan(ctx.principal, 'create', { kind: 'issue', team: teamAttrs(target) }, 'Team');

  await transact(deps.db, async (tx, uow) => {
    let state;
    if (input.stateId)
      state = await assertStateInWorkflow(tx, ctx.orgId, target.workflowId, input.stateId);
    else {
      const states = await tx.workflowState.findMany({
        where: { workflowId: target.workflowId },
        select: { id: true, name: true, type: true, position: true, isDefault: true },
      });
      state = mapStateToWorkflow(issue.state, states);
      if (!state) throw new ValidationError('Target team has no usable state');
    }
    const number = await allocateNumber(tx, target.id);
    const sortOrder = keyBetween(await lastSortKey(tx, target.id), null);
    const teamLabels = await tx.label.findMany({
      where: { id: { in: issue.labels.map((l) => l.labelId) }, teamId: issue.teamId },
      select: { id: true },
    });
    if (teamLabels.length)
      await tx.issueLabel.deleteMany({
        where: { issueId: issue.id, labelId: { in: teamLabels.map((l) => l.id) } },
      });
    let assigneeId = issue.assigneeId;
    if (assigneeId) {
      try {
        await assertAssignable(tx, ctx.orgId, target, assigneeId);
      } catch {
        assigneeId = null; // the assignee cannot see the target team
      }
    }
    await tx.issueIdentifierAlias.create({
      data: {
        organizationId: ctx.orgId,
        teamId: issue.teamId,
        number: issue.number,
        issueId: issue.id,
      },
    });
    const res = await tx.issue.updateMany({
      where: { id: issue.id, version: issue.version },
      data: {
        teamId: target.id,
        number,
        stateId: state.id,
        sortOrder,
        assigneeId,
        version: { increment: 1 },
        ...lifecycleAfterTransition(issue, issue.state.type, state.type, deps.now()),
      },
    });
    if (res.count !== 1) throw new VersionConflictError(issue.version + 1);
    const after = await tx.issue.findUniqueOrThrow({
      where: { id: issue.id },
      select: ISSUE_CORE_SELECT,
    });
    const changes: FieldChanges = {
      team: { from: issue.team.key, to: target.key },
      identifier: { from: identifierOf(issue), to: identifierOf(after) },
    };
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: issue.id,
      action: 'issue.moved',
      changes,
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'issue.updated',
      entityType: 'issue',
      entityId: issue.id,
      payload: {
        issue: snapshotOf(after),
        previous: { teamId: issue.teamId, stateId: issue.stateId, stateType: issue.state.type },
        changes,
        labelsAdded: [],
        mentionsAdded: [],
        identifier: identifierOf(after),
      },
    });
    const removedEvent = realtimeEvent(
      'issue.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { issueId: issue.id, teamId: issue.teamId, movedTo: target.id },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`team:${issue.teamId}`, removedEvent));
    publishIssue(deps, ctx, uow, 'issue.created', issue.id, realtimeTopicsFor(after));
  });
  return getIssueDetail(deps, ctx, issue.id);
}

// ---------------------------------------------------------------------------
// Bulk edit
// ---------------------------------------------------------------------------

export interface BulkChanges {
  stateId?: string | undefined;
  priority?: number | undefined;
  assigneeId?: string | null | undefined;
  projectId?: string | null | undefined;
  milestoneId?: string | null | undefined;
  addLabelIds?: string[] | undefined;
  removeLabelIds?: string[] | undefined;
  dueDate?: string | null | undefined;
  archived?: boolean | undefined;
}

/**
 * Applies the same change to many issues. Each issue is authorized and updated in its
 * own transaction, so one failure (permission, invalid state for that team) does not
 * block the rest; failures are reported per issue.
 */
export async function bulkUpdateIssues(
  deps: CoreDeps,
  ctx: OrgContext,
  issueIds: string[],
  changes: BulkChanges,
) {
  const updated: string[] = [];
  const failed: { id: string; code: string; message: string }[] = [];
  for (const id of [...new Set(issueIds)]) {
    try {
      for (let attempt = 0; ; attempt++) {
        const issue = await resolveIssue(deps, ctx, id);
        const current = issue.labels.map((l) => l.labelId);
        const patch: UpdateIssueInput = {
          ...(changes.stateId !== undefined ? { stateId: changes.stateId } : {}),
          ...(changes.priority !== undefined ? { priority: changes.priority } : {}),
          ...(changes.assigneeId !== undefined ? { assigneeId: changes.assigneeId } : {}),
          ...(changes.projectId !== undefined ? { projectId: changes.projectId } : {}),
          ...(changes.milestoneId !== undefined ? { milestoneId: changes.milestoneId } : {}),
          ...(changes.dueDate !== undefined ? { dueDate: changes.dueDate } : {}),
          ...(changes.addLabelIds || changes.removeLabelIds
            ? {
                labelIds: [
                  ...new Set([
                    ...current.filter((l) => !(changes.removeLabelIds ?? []).includes(l)),
                    ...(changes.addLabelIds ?? []),
                  ]),
                ],
              }
            : {}),
        };
        try {
          if (Object.keys(patch).length) await applyIssueUpdate(deps, ctx, issue, patch);
          if (changes.archived !== undefined)
            await setIssueArchived(deps, ctx, issue.id, changes.archived);
          break;
        } catch (err) {
          if (err instanceof StaleIssueError && attempt < MAX_OCC_RETRIES) continue;
          throw err;
        }
      }
      updated.push(id);
    } catch (err) {
      const e = err instanceof AppError ? err : toAppError(err);
      failed.push({ id, code: e.code, message: e.expose ? e.message : 'Update failed' });
    }
  }
  return { updated, failed };
}
