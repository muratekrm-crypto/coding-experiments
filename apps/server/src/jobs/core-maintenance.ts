import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { schema } from '@nexus/db';
import { inTransaction, type AppContext } from '../context';

/**
 * Platform-level maintenance tasks (scheduled in jobs/scheduler.ts). Each one is idempotent,
 * safe to run on several workers at once and works in bounded batches so no statement holds
 * locks for long. Each returns the number of rows (or objects) it affected.
 */
const MINUTE = 60_000;
const DAY = 24 * 3600_000;

export const RETENTION = {
  /** Pending invitations this long past their expiry are revoked (frees the email for a new invite). */
  invitationExpiredMs: 30 * DAY,
  /** Sessions revoked or expired this long ago are deleted (refresh tokens cascade). */
  sessionMs: 30 * DAY,
  /** Verification tokens expired or consumed this long ago are deleted. */
  verificationTokenMs: 7 * DAY,
  dispatchedOutboxMs: 7 * DAY,
  emailOutboxMs: 14 * DAY,
  /** Webhook deliveries (their attempts cascade). */
  webhookDeliveryMs: 30 * DAY,
  /** Inbound and outbound integration event log (dedup keys outlive outbox redelivery). */
  integrationEventMs: 30 * DAY,
  /** Automation run history. */
  automationRunMs: 30 * DAY,
  /** Archived notifications are deleted this long after they were created… */
  archivedNotificationMs: 90 * DAY,
  /** …and every notification, archived or not, after this long (bounds each inbox). */
  notificationMs: 365 * DAY,
  /**
   * Autosave snapshots of documents older than this are deleted. Manual and restore versions are
   * kept, and so is each document's latest version (version numbers stay monotonic).
   */
  autosaveVersionMs: 90 * DAY,
  resolvedJobFailureMs: 30 * DAY,
  /** Soft-deleted organizations are purged after this grace period. */
  deletedOrgMs: 30 * DAY,
  /** Recent searches kept per (user, organization). */
  recentSearchesKept: 10,
  /** Pending emails older than this are re-enqueued by the sweeper. */
  emailSweepAfterMs: MINUTE,
  /** Pending emails older than this are no longer re-enqueued. */
  emailSweepMaxAgeMs: DAY,
  /** Delivery attempts after which a pending email is marked failed. */
  emailMaxAttempts: 5,
} as const;

const BATCH = 1_000;
/** Upper bound of batches per table per run (the next run continues). */
const MAX_ROUNDS = 200;
const PURGE_ORGS_PER_RUN = 5;

const ago = (ctx: Pick<AppContext, 'clock'>, ms: number) =>
  new Date(ctx.clock.now().getTime() - ms);

/**
 * Delete rows matching `where` in batches of BATCH (by ctid, so composite-key tables work too).
 */
export async function batchedDelete(
  ctx: Pick<AppContext, 'db'>,
  table: PgTable,
  where: SQL,
  batch = BATCH,
): Promise<number> {
  let total = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const res = await ctx.db.execute(
      sql`DELETE FROM ${table} WHERE ctid IN (SELECT ctid FROM ${table} WHERE ${where} LIMIT ${batch})`,
    );
    const affected = res.rowCount ?? 0;
    total += affected;
    if (affected < batch) break;
  }
  return total;
}

async function expireInvitations(ctx: AppContext): Promise<{ affected: number }> {
  const inv = schema.invitations;
  const cutoff = ago(ctx, RETENTION.invitationExpiredMs);
  let affected = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const ids = ctx.db
      .select({ id: inv.id })
      .from(inv)
      .where(and(isNull(inv.acceptedAt), isNull(inv.revokedAt), lt(inv.expiresAt, cutoff)))
      .limit(BATCH);
    const rows = await ctx.db
      .update(inv)
      .set({ revokedAt: ctx.clock.now() })
      .where(and(inArray(inv.id, ids), isNull(inv.acceptedAt), isNull(inv.revokedAt)))
      .returning({ id: inv.id });
    affected += rows.length;
    if (rows.length < BATCH) break;
  }
  return { affected };
}

async function cleanupSessions(ctx: AppContext): Promise<{ affected: number }> {
  const s = schema.sessions;
  const cutoff = ago(ctx, RETENTION.sessionMs);
  return {
    affected: await batchedDelete(ctx, s, or(lt(s.revokedAt, cutoff), lt(s.expiresAt, cutoff))!),
  };
}

async function cleanupVerificationTokens(ctx: AppContext): Promise<{ affected: number }> {
  const v = schema.verificationTokens;
  const cutoff = ago(ctx, RETENTION.verificationTokenMs);
  return {
    affected: await batchedDelete(ctx, v, or(lt(v.expiresAt, cutoff), lt(v.consumedAt, cutoff))!),
  };
}

/** One batched delete: which rows of which table. */
export interface DeleteScope {
  name: string;
  table: PgTable;
  where: SQL;
}

/**
 * What the daily retention job deletes. Each predicate is served by an index (asserted in
 * test/jobs/maintenance.test.ts), so a batch reads its rows instead of scanning the table —
 * and re-scanning the dead tuples of the previous batches.
 */
export function retentionScopes(ctx: Pick<AppContext, 'clock'>): DeleteScope[] {
  const oe = schema.outboxEvents;
  const eo = schema.emailOutbox;
  const wd = schema.webhookDeliveries;
  const ie = schema.integrationEvents;
  const jf = schema.jobFailures;
  const ik = schema.idempotencyKeys;
  const ar = schema.automationRuns;
  const n = schema.notifications;
  const dv = schema.documentVersions;
  const archivedCutoff = ago(ctx, RETENTION.archivedNotificationMs);
  return [
    {
      name: 'outboxEvents',
      table: oe,
      where: and(
        isNotNull(oe.dispatchedAt),
        lt(oe.dispatchedAt, ago(ctx, RETENTION.dispatchedOutboxMs)),
      )!,
    },
    { name: 'emailOutbox', table: eo, where: lt(eo.createdAt, ago(ctx, RETENTION.emailOutboxMs)) },
    // Attempts cascade: an attempt is never older than its delivery.
    {
      name: 'webhookDeliveries',
      table: wd,
      where: lt(wd.createdAt, ago(ctx, RETENTION.webhookDeliveryMs)),
    },
    {
      name: 'integrationEvents',
      table: ie,
      where: lt(ie.createdAt, ago(ctx, RETENTION.integrationEventMs)),
    },
    {
      name: 'automationRuns',
      table: ar,
      where: lt(ar.createdAt, ago(ctx, RETENTION.automationRunMs)),
    },
    {
      name: 'jobFailures',
      table: jf,
      where: and(
        isNotNull(jf.resolvedAt),
        lt(jf.resolvedAt, ago(ctx, RETENTION.resolvedJobFailureMs)),
      )!,
    },
    { name: 'idempotencyKeys', table: ik, where: lt(ik.expiresAt, ctx.clock.now()) },
    {
      // The created_at bound lets notifications_created_idx serve both rules.
      name: 'notifications',
      table: n,
      where: and(
        lt(n.createdAt, archivedCutoff),
        or(
          and(isNotNull(n.archivedAt), lt(n.archivedAt, archivedCutoff)),
          lt(n.createdAt, ago(ctx, RETENTION.notificationMs)),
        ),
      )!,
    },
    {
      name: 'documentVersions',
      table: dv,
      where: sql`${dv.reason} = 'autosave' AND ${dv.createdAt} < ${ago(ctx, RETENTION.autosaveVersionMs)} AND EXISTS (SELECT 1 FROM ${dv} AS newer WHERE newer.document_id = ${dv.documentId} AND newer.version > ${dv.version})`,
    },
  ];
}

async function retention(ctx: AppContext): Promise<{ affected: number }> {
  const rs = schema.recentSearches;
  const counts: Record<string, number> = {};
  for (const scope of retentionScopes(ctx))
    counts[scope.name] = await batchedDelete(ctx, scope.table, scope.where);
  counts.recentSearches = await batchedDelete(
    ctx,
    rs,
    sql`${rs.id} IN (SELECT ranked.id FROM (SELECT id, row_number() OVER (PARTITION BY user_id, organization_id ORDER BY created_at DESC, id DESC) AS rn FROM ${rs}) ranked WHERE ranked.rn > ${RETENTION.recentSearchesKept})`,
  );
  const affected = Object.values(counts).reduce((a, b) => a + b, 0);
  if (affected) ctx.logger.info(counts, 'retention cleanup');
  return { affected };
}

/**
 * High-volume tenant tables emptied in batches before an organization row is deleted, each
 * through an index-backed path (asserted in test/jobs/maintenance.test.ts). Selecting a batch by
 * `organization_id` alone would be a sequential scan on tables without an organization-leading
 * index (messages, notifications, webhook deliveries, document updates) — repeated for every
 * batch, so purging an org cost O(batches × table size). The organization predicate stays on
 * every scope as a guard. Rows these paths miss (e.g. notifications of a user removed in a race)
 * go with the final cascade, as do the outbox and email tables, which retention has already
 * emptied for an org deleted 30 days ago.
 *
 * Activity rows go first: their SET NULL foreign keys to projects/teams would otherwise UPDATE
 * them mid-cascade.
 */
export function purgeScopes(orgId: string): DeleteScope[] {
  const a = schema.activities;
  const al = schema.auditLogs;
  const n = schema.notifications;
  const wd = schema.webhookDeliveries;
  const du = schema.documentUpdates;
  const m = schema.messages;
  const ie = schema.integrationEvents;
  return [
    { name: 'activities', table: a, where: eq(a.organizationId, orgId) },
    { name: 'auditLogs', table: al, where: eq(al.organizationId, orgId) },
    {
      name: 'notifications',
      table: n,
      where: and(
        eq(n.organizationId, orgId),
        inArray(
          n.userId,
          sql`(SELECT ${schema.memberships.userId} FROM ${schema.memberships} WHERE ${schema.memberships.organizationId} = ${orgId})`,
        ),
      )!,
    },
    // Attempts cascade from their delivery.
    {
      name: 'webhookDeliveries',
      table: wd,
      where: and(
        eq(wd.organizationId, orgId),
        inArray(
          wd.endpointId,
          sql`(SELECT ${schema.webhookEndpoints.id} FROM ${schema.webhookEndpoints} WHERE ${schema.webhookEndpoints.organizationId} = ${orgId})`,
        ),
      )!,
    },
    {
      name: 'integrationEvents',
      table: ie,
      where: and(
        eq(ie.organizationId, orgId),
        inArray(
          ie.integrationId,
          sql`(SELECT ${schema.integrations.id} FROM ${schema.integrations} WHERE ${schema.integrations.organizationId} = ${orgId})`,
        ),
      )!,
    },
    {
      name: 'documentUpdates',
      table: du,
      where: and(
        eq(du.organizationId, orgId),
        inArray(
          du.documentId,
          sql`(SELECT ${schema.documents.id} FROM ${schema.documents} WHERE ${schema.documents.organizationId} = ${orgId})`,
        ),
      )!,
    },
    // Thread replies cascade from their root.
    {
      name: 'messages',
      table: m,
      where: and(
        eq(m.organizationId, orgId),
        inArray(
          m.channelId,
          sql`(SELECT ${schema.channels.id} FROM ${schema.channels} WHERE ${schema.channels.organizationId} = ${orgId})`,
        ),
      )!,
    },
  ];
}

/**
 * Hard-delete organizations soft-deleted more than 30 days ago. Per organization:
 *  1. delete attachment bytes from storage, then their rows (storage first: a crash leaves rows
 *     pointing at missing objects, which the next run cleans — never orphaned files);
 *  2. empty the high-volume tables in index-backed batches (`purgeScopes`), so the final
 *     statement stays bounded;
 *  3. delete the organization row: ON DELETE CASCADE removes every remaining tenant row.
 */
async function purgeDeletedOrgs(ctx: AppContext): Promise<{ affected: number }> {
  const o = schema.organizations;
  const cutoff = ago(ctx, RETENTION.deletedOrgMs);
  const due = and(isNotNull(o.deletedAt), lt(o.deletedAt, cutoff))!;
  const orgs = await ctx.db
    .select({ id: o.id })
    .from(o)
    .where(due)
    .orderBy(asc(o.deletedAt))
    .limit(PURGE_ORGS_PER_RUN);
  let purged = 0;
  for (const { id } of orgs) {
    try {
      const files = await purgeAttachments(ctx, id);
      for (const scope of purgeScopes(id)) await batchedDelete(ctx, scope.table, scope.where);
      const deleted = await inTransaction(ctx, async (tx) => {
        await tx.execute(sql`SET LOCAL statement_timeout = '300s'`);
        return tx
          .delete(o)
          .where(and(eq(o.id, id), due))
          .returning({ id: o.id });
      });
      if (deleted.length) {
        purged += 1;
        ctx.logger.info({ organizationId: id, files }, 'purged deleted organization');
      }
    } catch (err) {
      ctx.logger.error({ err, organizationId: id }, 'organization purge failed; will retry');
    }
  }
  return { affected: purged };
}

async function purgeAttachments(ctx: AppContext, orgId: string): Promise<number> {
  const a = schema.attachments;
  let files = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const rows = await ctx.db
      .select({ id: a.id, storageKey: a.storageKey })
      .from(a)
      .where(eq(a.organizationId, orgId))
      .limit(200);
    if (rows.length === 0) break;
    for (const r of rows) {
      await ctx.storage.delete(r.storageKey);
      files += 1;
    }
    await ctx.db.delete(a).where(
      and(
        eq(a.organizationId, orgId),
        inArray(
          a.id,
          rows.map((r) => r.id),
        ),
      ),
    );
  }
  return files;
}

/** Re-enqueue emails stuck in 'pending' (enqueue lost, Redis down); give up after max attempts. */
async function sweepEmails(ctx: AppContext): Promise<{ affected: number }> {
  const eo = schema.emailOutbox;
  const exhausted = await ctx.db
    .update(eo)
    .set({ status: 'failed' })
    .where(and(eq(eo.status, 'pending'), gte(eo.attempts, RETENTION.emailMaxAttempts)))
    .returning({ id: eo.id });
  const stuck = await ctx.db
    .select({ id: eo.id })
    .from(eo)
    .where(
      and(
        eq(eo.status, 'pending'),
        lt(eo.createdAt, ago(ctx, RETENTION.emailSweepAfterMs)),
        gte(eo.createdAt, ago(ctx, RETENTION.emailSweepMaxAgeMs)),
      ),
    )
    .orderBy(asc(eo.createdAt))
    .limit(500);
  // Same job id as EmailService.queue: BullMQ ignores the add while the original job exists.
  for (const { id } of stuck)
    await ctx.queues.enqueue('email:send', { emailId: id }, { jobId: `email-${id}` });
  return { affected: exhausted.length + stuck.length };
}

export const coreMaintenance = {
  expireInvitations,
  cleanupSessions,
  cleanupVerificationTokens,
  retention,
  purgeDeletedOrgs,
  sweepEmails,
};
