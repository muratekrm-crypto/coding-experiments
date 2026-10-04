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
  webhookDeliveryMs: 30 * DAY,
  /** Automation run history. */
  automationRunMs: 30 * DAY,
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

const ago = (ctx: AppContext, ms: number) => new Date(ctx.clock.now().getTime() - ms);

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

async function retention(ctx: AppContext): Promise<{ affected: number }> {
  const oe = schema.outboxEvents;
  const eo = schema.emailOutbox;
  const wd = schema.webhookDeliveries;
  const wa = schema.webhookDeliveryAttempts;
  const jf = schema.jobFailures;
  const ik = schema.idempotencyKeys;
  const rs = schema.recentSearches;
  const ar = schema.automationRuns;
  const counts = {
    outboxEvents: await batchedDelete(
      ctx,
      oe,
      and(isNotNull(oe.dispatchedAt), lt(oe.dispatchedAt, ago(ctx, RETENTION.dispatchedOutboxMs)))!,
    ),
    emailOutbox: await batchedDelete(ctx, eo, lt(eo.createdAt, ago(ctx, RETENTION.emailOutboxMs))),
    webhookAttempts: await batchedDelete(
      ctx,
      wa,
      lt(wa.createdAt, ago(ctx, RETENTION.webhookDeliveryMs)),
    ),
    // Remaining attempts of old deliveries cascade.
    webhookDeliveries: await batchedDelete(
      ctx,
      wd,
      lt(wd.createdAt, ago(ctx, RETENTION.webhookDeliveryMs)),
    ),
    automationRuns: await batchedDelete(
      ctx,
      ar,
      lt(ar.createdAt, ago(ctx, RETENTION.automationRunMs)),
    ),
    jobFailures: await batchedDelete(
      ctx,
      jf,
      and(isNotNull(jf.resolvedAt), lt(jf.resolvedAt, ago(ctx, RETENTION.resolvedJobFailureMs)))!,
    ),
    idempotencyKeys: await batchedDelete(ctx, ik, lt(ik.expiresAt, ctx.clock.now())),
    recentSearches: await batchedDelete(
      ctx,
      rs,
      sql`${rs.id} IN (SELECT ranked.id FROM (SELECT id, row_number() OVER (PARTITION BY user_id, organization_id ORDER BY created_at DESC, id DESC) AS rn FROM ${rs}) ranked WHERE ranked.rn > ${RETENTION.recentSearchesKept})`,
    ),
  };
  const affected = Object.values(counts).reduce((a, b) => a + b, 0);
  if (affected) ctx.logger.info(counts, 'retention cleanup');
  return { affected };
}

/**
 * Hard-delete organizations soft-deleted more than 30 days ago. Per organization:
 *  1. delete attachment bytes from storage, then their rows (storage first: a crash leaves rows
 *     pointing at missing objects, which the next run cleans — never orphaned files);
 *  2. delete append-only activity rows first (their SET NULL foreign keys to projects/teams
 *     could otherwise UPDATE them mid-cascade — depending on trigger order — which the
 *     append-only trigger forbids) and high-volume tables in batches, so the final statement
 *     stays bounded;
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
      for (const table of [
        schema.activities,
        schema.auditLogs,
        schema.notifications,
        schema.outboxEvents,
        schema.emailOutbox,
        schema.webhookDeliveryAttempts,
        schema.webhookDeliveries,
        schema.documentUpdates,
        schema.messages,
      ]) {
        await batchedDelete(ctx, table, eq(table.organizationId, id));
      }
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
