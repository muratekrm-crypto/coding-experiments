import { and, asc, eq, inArray, isNotNull, isNull, lt } from 'drizzle-orm';
import { schema } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';

/** Pending uploads never linked to content are purged after this long. */
export const PENDING_ATTACHMENT_TTL_MS = 24 * 60 * 60 * 1000;
const BATCH = 200;
/** Bound one run; the next scheduled run continues where this one stopped. */
const MAX_BATCHES = 25;

/**
 * Scheduled maintenance for the attachments module (see jobs/maintenance.ts).
 *
 *  1. Pending uploads older than 24h are soft-deleted (a concurrent link either commits first,
 *     making the row `linked`, or finds the row deleted and fails cleanly).
 *  2. Orphaned files — linked attachments whose issue, page, comment or message was permanently
 *     deleted (the foreign keys set the target to NULL) — are soft-deleted.
 *  3. Soft-deleted rows (expired uploads, deleted attachments, attachments of deleted comments,
 *     orphans) get their bytes removed from storage, then the row is hard-deleted.
 *
 * Idempotent and safe on several workers: rows are claimed with FOR UPDATE SKIP LOCKED and
 * storage deletes are idempotent. A row whose bytes could not be removed is kept for a retry.
 */
export async function cleanupAttachments(ctx: AppContext): Promise<{ affected: number }> {
  const a = schema.attachments;
  const cutoff = new Date(ctx.clock.now().getTime() - PENDING_ATTACHMENT_TTL_MS);
  let affected = 0;

  for (let i = 0; i < MAX_BATCHES; i++) {
    const expired = await inTransaction(ctx, async (tx) => {
      const rows = await tx
        .select({ id: a.id })
        .from(a)
        .where(and(eq(a.status, 'pending'), isNull(a.deletedAt), lt(a.createdAt, cutoff)))
        .orderBy(asc(a.createdAt))
        .limit(BATCH)
        .for('update', { skipLocked: true });
      if (rows.length === 0) return 0;
      await tx
        .update(a)
        .set({ deletedAt: ctx.clock.now() })
        .where(
          inArray(
            a.id,
            rows.map((r) => r.id),
          ),
        );
      return rows.length;
    });
    if (expired < BATCH) break;
  }

  // Targets only become NULL through a deletion (linking always sets one), so these rows are
  // unreachable: loadAttachment already answers 404 for them.
  const orphaned = and(
    eq(a.status, 'linked'),
    isNull(a.deletedAt),
    isNull(a.issueId),
    isNull(a.commentId),
    isNull(a.messageId),
    isNull(a.documentId),
  );
  for (let i = 0; i < MAX_BATCHES; i++) {
    const marked = await ctx.db
      .update(a)
      .set({ deletedAt: ctx.clock.now() })
      .where(
        inArray(
          a.id,
          ctx.db
            .select({ id: a.id })
            .from(a)
            .where(orphaned)
            .orderBy(asc(a.createdAt))
            .limit(BATCH),
        ),
      )
      .returning({ id: a.id });
    if (marked.length < BATCH) break;
  }

  for (let i = 0; i < MAX_BATCHES; i++) {
    const { claimed, purged } = await inTransaction(ctx, async (tx) => {
      const rows = await tx
        .select({ id: a.id, storageKey: a.storageKey })
        .from(a)
        .where(isNotNull(a.deletedAt))
        .orderBy(asc(a.deletedAt))
        .limit(BATCH)
        .for('update', { skipLocked: true });
      const removed: string[] = [];
      for (const row of rows) {
        try {
          await ctx.storage.delete(row.storageKey);
          removed.push(row.id);
        } catch (err) {
          ctx.logger.warn({ err, attachmentId: row.id }, 'attachment file removal failed');
        }
      }
      if (removed.length > 0) await tx.delete(a).where(inArray(a.id, removed));
      return { claimed: rows.length, purged: removed.length };
    });
    affected += purged;
    if (claimed < BATCH || purged === 0) break;
  }

  return { affected };
}
