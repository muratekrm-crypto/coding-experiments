import { Prisma } from '@nexus/db';
import {
  dateOnlyToUtcDate,
  nextOccurrence,
  recurrenceRuleSchema,
  utcDateToDateOnly,
} from '@nexus/shared';
import { loadPrincipal } from '../authz.js';
import type { CoreDeps } from '../deps.js';
import { AppError } from '../errors.js';
import type { MaintenanceTask } from '../queues.js';
import { jobId, QUEUE_NAMES } from '../queues.js';
import { purgeAttachments } from '../services/attachments.js';
import { createIssue } from '../services/issues/mutations.js';
import { sweepDueDeliveries } from '../services/webhooks.js';
import { dueDigests, overdueInstantEmails } from './emails.js';

/*
 * Scheduled maintenance. Every task is idempotent and works in bounded batches, so a
 * task interrupted mid-way (deploy, crash) simply continues on its next run.
 */

const DAY = 86_400_000;

export async function expireInvitations(deps: CoreDeps): Promise<number> {
  return deps.db
    .$executeRaw`UPDATE invitations SET status = 'EXPIRED' WHERE status = 'PENDING' AND expires_at < now()`;
}

export async function cleanupSessions(deps: CoreDeps): Promise<number> {
  const now = deps.now().getTime();
  const res = await deps.db.session.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date(now - 7 * DAY) } },
        { revokedAt: { lt: new Date(now - 30 * DAY) } },
      ],
    },
  });
  return res.count;
}

export async function cleanupAuthTokens(deps: CoreDeps): Promise<number> {
  const res = await deps.db.authToken.deleteMany({
    where: {
      createdAt: { lt: new Date(deps.now().getTime() - 7 * DAY) },
      OR: [{ consumedAt: { not: null } }, { expiresAt: { lt: deps.now() } }],
    },
  });
  return res.count;
}

/**
 * Creates the next instance of recurring issues that are due. Missed periods (worker
 * down) produce one catch-up instance, not a flood; the series then continues from today.
 */
export async function createRecurringIssues(deps: CoreDeps, batchSize = 100): Promise<number> {
  const today = utcDateToDateOnly(deps.now());
  const due = await deps.db.issue.findMany({
    where: {
      nextRecurrenceAt: { lte: dateOnlyToUtcDate(today) },
      deletedAt: null,
      archivedAt: null,
    },
    select: {
      id: true,
      organizationId: true,
      teamId: true,
      title: true,
      description: true,
      priority: true,
      assigneeId: true,
      projectId: true,
      estimate: true,
      creatorId: true,
      recurrence: true,
      nextRecurrenceAt: true,
      labels: { select: { labelId: true } },
    },
    take: batchSize,
  });
  let created = 0;
  for (const source of due) {
    const rule = recurrenceRuleSchema.safeParse(source.recurrence);
    const occurrence = source.nextRecurrenceAt ? utcDateToDateOnly(source.nextRecurrenceAt) : today;
    // Claim this occurrence first: a concurrent run sees the moved date and skips it.
    const next = rule.success ? nextOccurrence(rule.data, today) : null;
    const nextAt = next ? dateOnlyToUtcDate(next) : null;
    const claimed = await deps.db.issue.updateMany({
      where: { id: source.id, nextRecurrenceAt: source.nextRecurrenceAt },
      data: { nextRecurrenceAt: nextAt },
    });
    if (claimed.count === 0 || !rule.success || !source.creatorId) continue;
    const loaded = await loadPrincipal(deps.db, source.creatorId, source.organizationId);
    if (!loaded) {
      // Nobody can own the next instance: stop the series instead of failing forever.
      await deps.db.issue.update({ where: { id: source.id }, data: { nextRecurrenceAt: null } });
      deps.logger.info(
        { issueId: source.id },
        'recurring issue stopped: creator left the organization',
      );
      continue;
    }
    try {
      const instance = await createIssue(
        deps,
        {
          orgId: source.organizationId,
          principal: loaded.principal,
          actor: { type: 'SYSTEM', userId: source.creatorId },
        },
        {
          teamId: source.teamId,
          title: source.title,
          ...(source.description ? { description: source.description as never } : {}),
          priority: source.priority,
          assigneeId: source.assigneeId,
          projectId: source.projectId,
          estimate: source.estimate,
          labelIds: source.labels.map((l) => l.labelId),
          dueDate: occurrence,
          clientMutationId: `recur_${source.id.replace(/-/g, '').slice(0, 24)}_${occurrence.replace(/-/g, '')}`,
        },
      );
      await deps.db.issue.update({
        where: { id: instance.id },
        data: { recurrenceSourceId: source.id },
      });
      created++;
    } catch (err) {
      if (err instanceof AppError) {
        // Permanent (e.g. the team was archived or the creator lost access): skip it.
        deps.logger.warn({ err, issueId: source.id }, 'recurring issue occurrence skipped');
      } else {
        // Transient: release the claim so the next run retries this occurrence (the
        // client mutation id makes a retry of a half-finished attempt idempotent).
        await deps.db.issue.updateMany({
          where: { id: source.id, nextRecurrenceAt: nextAt },
          data: { nextRecurrenceAt: source.nextRecurrenceAt },
        });
        deps.logger.warn(
          { err, issueId: source.id },
          'recurring issue occurrence failed; will retry',
        );
      }
    }
  }
  return created;
}

/** Hard-deletes trashed content past each organization's retention period. */
export async function purgeTrash(deps: CoreDeps): Promise<number> {
  const retention = Prisma.sql`make_interval(days => COALESCE((o.settings ->> 'trashRetentionDays')::int, 30))`;
  const issues = await deps.db.$executeRaw(Prisma.sql`
    DELETE FROM issues i USING organizations o
     WHERE o.id = i.organization_id AND i.deleted_at IS NOT NULL AND i.deleted_at < now() - ${retention}`);
  const documents = await deps.db.$executeRaw(Prisma.sql`
    DELETE FROM documents d USING organizations o
     WHERE o.id = d.organization_id AND d.deleted_at IS NOT NULL AND d.deleted_at < now() - ${retention}`);
  const projects = await deps.db.$executeRaw(Prisma.sql`
    DELETE FROM projects p USING organizations o
     WHERE o.id = p.organization_id AND p.deleted_at IS NOT NULL AND p.deleted_at < now() - ${retention}`);
  return issues + documents + projects;
}

/** Retention for append-only and log-like tables. */
export async function applyRetention(deps: CoreDeps): Promise<Record<string, number>> {
  const ago = (days: number) => new Date(deps.now().getTime() - days * DAY);
  const audit = await deps.db.$executeRaw(Prisma.sql`
    DELETE FROM audit_logs a USING organizations o
     WHERE o.id = a.organization_id AND a.created_at < now() - make_interval(days => COALESCE((o.settings ->> 'auditRetentionDays')::int, 365))`);
  const [events, attempts, deliveries, emails, notifications, runs, integrationEvents, failures] =
    await Promise.all([
      deps.db.domainEvent.deleteMany({ where: { processedAt: { lt: ago(7) } } }),
      deps.db.webhookAttempt.deleteMany({ where: { createdAt: { lt: ago(30) } } }),
      deps.db.webhookDelivery.deleteMany({
        where: { createdAt: { lt: ago(30) }, nextAttemptAt: null },
      }),
      deps.db.emailMessage.deleteMany({ where: { createdAt: { lt: ago(30) } } }),
      deps.db.notification.deleteMany({
        where: {
          createdAt: { lt: ago(180) },
          OR: [{ archivedAt: { not: null } }, { readAt: { not: null } }],
        },
      }),
      deps.db.automationRun.deleteMany({ where: { createdAt: { lt: ago(90) } } }),
      deps.db.integrationEvent.deleteMany({ where: { createdAt: { lt: ago(30) } } }),
      deps.db.jobFailure.deleteMany({ where: { resolvedAt: { lt: ago(30) } } }),
    ]);
  return {
    audit,
    events: events.count,
    attempts: attempts.count,
    deliveries: deliveries.count,
    emails: emails.count,
    notifications: notifications.count,
    runs: runs.count,
    integrationEvents: integrationEvents.count,
    failures: failures.count,
  };
}

/** Organizations deleted more than 30 days ago are removed with all their data. */
export async function purgeDeletedOrganizations(deps: CoreDeps): Promise<number> {
  const res = await deps.db.organization.deleteMany({
    where: { deletedAt: { lt: new Date(deps.now().getTime() - 30 * DAY) } },
  });
  return res.count;
}

export async function scheduleDigests(deps: CoreDeps): Promise<number> {
  const due = await dueDigests(deps);
  const day = utcDateToDateOnly(deps.now());
  for (const d of due) {
    await deps.queues.enqueue(
      QUEUE_NAMES.email,
      'notification-digest',
      { kind: 'notification-digest', userId: d.userId, orgId: d.orgId },
      { jobId: jobId('digest', d.userId, d.orgId, day), revive: true },
    );
  }
  return due.length;
}

export async function scheduleOverdueEmails(deps: CoreDeps): Promise<number> {
  const overdue = await overdueInstantEmails(deps);
  const bucket = String(Math.floor(deps.now().getTime() / (15 * 60_000)));
  for (const o of overdue) {
    await deps.queues.enqueue(
      QUEUE_NAMES.email,
      'notification-instant',
      { kind: 'notification-instant', userId: o.userId, orgId: o.orgId },
      { jobId: jobId('instant-sweep', o.userId, o.orgId, bucket) },
    );
  }
  return overdue.length;
}

export async function runMaintenanceTask(deps: CoreDeps, task: MaintenanceTask): Promise<unknown> {
  switch (task) {
    case 'expire-invitations':
      return expireInvitations(deps);
    case 'cleanup-sessions':
      return cleanupSessions(deps);
    case 'cleanup-auth-tokens':
      return cleanupAuthTokens(deps);
    case 'notification-digests':
      return scheduleDigests(deps);
    case 'notification-email-batches':
      return scheduleOverdueEmails(deps);
    case 'recurring-issues':
      return createRecurringIssues(deps);
    case 'purge-trash':
      return (
        (await purgeTrash(deps)) +
        (await purgeAttachments(deps, new Date(deps.now().getTime() - DAY)))
      );
    case 'retention':
      return applyRetention(deps);
    case 'webhook-retry-sweep':
      return sweepDueDeliveries(deps);
    case 'purge-deleted-organizations':
      return purgeDeletedOrganizations(deps);
  }
}

/** Schedules (cron-like) for each maintenance task. */
export const MAINTENANCE_SCHEDULE: Readonly<Record<MaintenanceTask, { every: number }>> = {
  'expire-invitations': { every: 60 * 60_000 },
  'cleanup-sessions': { every: 60 * 60_000 },
  'cleanup-auth-tokens': { every: 60 * 60_000 },
  'notification-digests': { every: 5 * 60_000 },
  'notification-email-batches': { every: 5 * 60_000 },
  'recurring-issues': { every: 15 * 60_000 },
  'purge-trash': { every: 6 * 60 * 60_000 },
  retention: { every: 24 * 60 * 60_000 },
  'webhook-retry-sweep': { every: 5 * 60_000 },
  'purge-deleted-organizations': { every: 24 * 60 * 60_000 },
};
