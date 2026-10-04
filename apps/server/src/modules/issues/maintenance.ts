import { and, asc, eq, isNotNull, isNull, lte, notInArray, sql } from 'drizzle-orm';
import { recurrenceRuleSchema } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import type { EventActor } from '../../events/outbox';
import type { IssueRow } from '../../authz/resources';
import { insertIssue, labelIdsOf } from './internal';
import { advanceRecurrence, utcDate } from './logic';
import { checkAssignee, defaultState, orgMembersAmong, partitionLabels } from './validation';
import { issueColumns } from '../../authz/resources';

const SYSTEM: EventActor = { type: 'system', id: null };
/** Upper bound per run so one invocation cannot monopolize a worker. */
const MAX_PER_RUN = 500;

/**
 * Create the next instance of every recurring issue whose next occurrence is due (UTC date).
 *
 * Each issue is processed in its own transaction that locks the recurring issue with
 * FOR UPDATE SKIP LOCKED (concurrent workers take different rows) and advances
 * next_recurrence_date in the same transaction as the instance insert — so a run, a retry
 * or a concurrent run can never create the same occurrence twice. Missed occurrences
 * (scheduler downtime) produce a single catch-up instance.
 */
export async function runRecurringIssues(ctx: AppContext): Promise<{ affected: number }> {
  const today = utcDate(ctx.clock.now());
  const failed: string[] = [];
  let affected = 0;
  for (let n = 0; n < MAX_PER_RUN; n++) {
    const current: { id: string | null } = { id: null };
    try {
      const outcome = await inTransaction(ctx, async (tx, hooks) => {
        const [row] = await tx
          .select({ issue: issueColumns })
          .from(schema.issues)
          .innerJoin(schema.teams, eq(schema.teams.id, schema.issues.teamId))
          .innerJoin(
            schema.organizations,
            eq(schema.organizations.id, schema.issues.organizationId),
          )
          .where(
            and(
              isNotNull(schema.issues.nextRecurrenceDate),
              lte(schema.issues.nextRecurrenceDate, today),
              isNull(schema.issues.archivedAt),
              isNull(schema.teams.archivedAt),
              isNull(schema.organizations.deletedAt),
              failed.length > 0 ? notInArray(schema.issues.id, failed) : undefined,
            ),
          )
          .orderBy(asc(schema.issues.nextRecurrenceDate), asc(schema.issues.id))
          .limit(1)
          .for('no key update', { of: schema.issues, skipLocked: true });
        if (!row) return 'idle' as const;
        current.id = row.issue.id;
        return createNextInstance(tx, ctx, hooks, row.issue, today);
      });
      if (outcome === 'idle') break;
      if (outcome === 'created') affected++;
    } catch (err) {
      if (!current.id) throw err;
      ctx.logger.warn({ err, issueId: current.id }, 'recurring issue instance failed');
      failed.push(current.id);
    }
  }
  return { affected };
}

async function createNextInstance(
  tx: Executor,
  ctx: AppContext,
  hooks: Parameters<typeof insertIssue>[2],
  source: IssueRow,
  today: string,
): Promise<'created' | 'stopped'> {
  const occurrence = source.nextRecurrenceDate!;
  const parsed = recurrenceRuleSchema.safeParse(source.recurrence?.rule);
  if (!parsed.success) {
    // Corrupt rule: stop the schedule rather than retrying forever.
    await setNextDate(tx, source, null, null);
    return 'stopped';
  }
  const rule = parsed.data;

  const [team] = await tx
    .select()
    .from(schema.teams)
    .where(eq(schema.teams.id, source.teamId))
    .limit(1);
  const labels = (
    await partitionLabels(
      tx,
      source.organizationId,
      source.teamId,
      await labelIdsOf(tx, source.organizationId, source.id),
    )
  ).valid;
  const assigneeId =
    source.assigneeId &&
    (await checkAssignee(tx, source.organizationId, team!, source.assigneeId)) === 'ok'
      ? source.assigneeId
      : null;
  const [creatorIsMember] = await orgMembersAmong(tx, source.organizationId, [source.creatorId]);

  await insertIssue(tx, ctx, hooks, {
    orgId: source.organizationId,
    actor: SYSTEM,
    team: team!,
    state: await defaultState(tx, source.organizationId, source.teamId),
    values: {
      title: source.title,
      description: source.description ?? null,
      priority: source.priority,
      assigneeId,
      creatorId: source.creatorId,
      projectId: source.projectId,
      milestoneId: null,
      parentId: null,
      estimate: source.estimate,
      dueDate: occurrence,
      startDate: null,
      customFields: {},
      recurrence: null,
    },
    labelIds: labels,
    subscriberIds: [creatorIsMember ?? null, assigneeId],
    activityChanges: {
      recurrenceOf: { from: null, to: source.id },
      dueDate: { from: null, to: occurrence },
    },
  });
  await setNextDate(tx, source, rule, advanceRecurrence(rule, occurrence, today));
  return 'created';
}

async function setNextDate(
  tx: Executor,
  source: IssueRow,
  rule: NonNullable<IssueRow['recurrence']>['rule'] | null,
  nextDate: string | null,
): Promise<void> {
  await tx
    .update(schema.issues)
    .set({
      recurrence: rule ? { rule, nextDate } : null,
      nextRecurrenceDate: nextDate,
      // Scheduling is not an edit of the recurring issue: keep version and updated_at.
      updatedAt: sql`${schema.issues.updatedAt}`,
    })
    .where(eq(schema.issues.id, source.id));
}
