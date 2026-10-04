import { asc, lt, max, sql } from 'drizzle-orm';
import * as Y from 'yjs';
import { schema } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import type { EventActor } from '../../events/outbox';
import { onContentSaved } from './events';
import { baseStatesOf, lockDocumentState, readPendingUpdates, writeSnapshot } from './persistence';
import { deriveContent, loadYDoc } from './ydoc';

/** Increments younger than this belong to an active editing session (its engine snapshots). */
export const COMPACTION_IDLE_MS = 30_000;
const BATCH = 100;

/**
 * Scheduled maintenance for the documents module (see jobs/maintenance.ts).
 *
 * Folds document_updates into documents.ydoc_state (and refreshes the content projection) for
 * documents whose last increment is older than 30 s — e.g. when an API instance died before
 * its debounced snapshot. Idempotent and safe on several workers: each document is processed
 * under its row lock taken with SKIP LOCKED, and only the increments read are deleted.
 * This is a cross-tenant system job; every write stays scoped to the locked document's org.
 */
export async function compactDocuments(ctx: AppContext): Promise<{ affected: number }> {
  const du = schema.documentUpdates;
  const cutoff = new Date(ctx.clock.now().getTime() - COMPACTION_IDLE_MS);
  const candidates = await ctx.db
    .select({ documentId: du.documentId })
    .from(du)
    .groupBy(du.documentId)
    .having(lt(max(du.createdAt), cutoff))
    .orderBy(asc(sql`min(${du.id})`))
    .limit(BATCH);

  let affected = 0;
  for (const { documentId } of candidates) {
    try {
      const compacted = await inTransaction(ctx, async (tx, hooks) => {
        const row = await lockDocumentState(tx, documentId, null, { skipLocked: true });
        if (!row) return false; // being written right now (or deleted): next run
        const pending = await readPendingUpdates(tx, documentId);
        if (pending.ids.length === 0) return false; // already folded by someone else
        const doc = loadYDoc(baseStatesOf(row, pending));
        const content = deriveContent(doc);
        const state = Y.encodeStateAsUpdate(doc);
        doc.destroy();
        const snapshot = await writeSnapshot(tx, {
          row,
          state,
          content,
          foldedIds: pending.ids,
          actorId: pending.lastUserId,
          now: ctx.clock.now(),
        });
        const actor: EventActor = pending.lastUserId
          ? { type: 'user', id: pending.lastUserId }
          : { type: 'system', id: null };
        await onContentSaved(ctx, tx, hooks, {
          orgId: row.organizationId,
          doc: { id: row.id, title: row.title, spaceId: row.spaceId },
          actor,
          snapshot,
          always: false,
        });
        return true;
      });
      if (compacted) affected += 1;
    } catch (err) {
      ctx.logger.warn({ err, documentId }, 'document compaction failed');
    }
  }
  return { affected };
}
