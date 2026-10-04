import { and, asc, count, desc, eq, inArray, max } from 'drizzle-orm';
import * as Y from 'yjs';
import {
  emptyDoc,
  extractMentionedUserIds,
  extractPlainText,
  type RichTextDoc,
} from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { NotFoundError } from '../../lib/errors';
import { createYDocFromContent, deriveContent, loadYDoc } from './ydoc';

/**
 * Database persistence of collaborative document state.
 *
 *   documents.ydoc_state   compacted Yjs state (full update)
 *   document_updates       accepted increments not yet folded into ydoc_state
 *   documents.content /    derived projections (sanitized rich text, plain text)
 *     content_text
 *
 * Invariant: ydoc_state ⊕ document_updates is always the complete persisted state. Writers
 * fold updates into ydoc_state while holding the document row lock (`SELECT … FOR UPDATE`) and
 * delete exactly the update rows they read (never a range: a concurrent append with a lower id
 * may commit after the read).
 */

/** An automatic 'autosave' version is recorded at most this often per document. */
export const AUTOSAVE_INTERVAL_MS = 10 * 60_000;

const d = schema.documents;
const du = schema.documentUpdates;
const dv = schema.documentVersions;

const stateColumns = {
  id: d.id,
  organizationId: d.organizationId,
  spaceId: d.spaceId,
  projectId: d.projectId,
  title: d.title,
  revision: d.revision,
  ydocState: d.ydocState,
  content: d.content,
  archivedAt: d.archivedAt,
  updatedAt: d.updatedAt,
  updatedById: d.updatedById,
};

export interface DocStateRow {
  id: string;
  organizationId: string;
  spaceId: string;
  projectId: string | null;
  title: string;
  revision: number;
  ydocState: Uint8Array | null;
  content: RichTextDoc | null;
  archivedAt: Date | null;
  updatedAt: Date;
  updatedById: string | null;
}

/**
 * Lock a document row for a state write. `orgId` scopes the lookup to the tenant; the
 * maintenance job (cross-tenant by design) passes null and uses SKIP LOCKED.
 */
export async function lockDocumentState(
  tx: Executor,
  docId: string,
  orgId: string | null,
  options: { skipLocked?: boolean } = {},
): Promise<DocStateRow | null> {
  const [row] = await tx
    .select(stateColumns)
    .from(d)
    .where(and(eq(d.id, docId), orgId ? eq(d.organizationId, orgId) : undefined))
    .for('update', options.skipLocked ? { skipLocked: true } : undefined)
    .limit(1);
  return row ?? null;
}

export interface PendingUpdates {
  ids: number[];
  updates: Uint8Array[];
  /** Author of the most recent increment (attributed as updated_by on compaction). */
  lastUserId: string | null;
}

export async function readPendingUpdates(tx: Executor, docId: string): Promise<PendingUpdates> {
  const rows = await tx
    .select({ id: du.id, update: du.update, userId: du.userId })
    .from(du)
    .where(eq(du.documentId, docId))
    .orderBy(asc(du.id));
  return {
    ids: rows.map((r) => r.id),
    updates: rows.map((r) => r.update),
    lastUserId: rows.at(-1)?.userId ?? null,
  };
}

const DELETE_CHUNK = 5_000;

async function deleteFoldedUpdates(tx: Executor, docId: string, ids: readonly number[]) {
  for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
    await tx
      .delete(du)
      .where(and(eq(du.documentId, docId), inArray(du.id, ids.slice(i, i + DELETE_CHUNK))));
  }
}

/** Base Yjs states for a locked row: stored state (or an initial state built from content). */
export function baseStatesOf(row: DocStateRow, pending: PendingUpdates): Uint8Array[] {
  if (row.ydocState) return [row.ydocState, ...pending.updates];
  if (pending.updates.length > 0) return pending.updates;
  const init = createYDocFromContent(row.content, 'lenient');
  const state = Y.encodeStateAsUpdate(init);
  init.destroy();
  return [state];
}

function sameContent(a: RichTextDoc | null | undefined, b: RichTextDoc): boolean {
  return a !== null && a !== undefined && JSON.stringify(a) === JSON.stringify(b);
}

export interface SnapshotInput {
  row: DocStateRow;
  /** Complete encoded Yjs state to store. */
  state: Uint8Array;
  content: RichTextDoc;
  /** document_updates rows folded into `state` (deleted). */
  foldedIds: readonly number[];
  /** Recorded as updated_by (null keeps the previous value). */
  actorId: string | null;
  now: Date;
}

export interface SnapshotResult {
  revision: number;
  updatedAt: Date;
  contentChanged: boolean;
  newlyMentionedUserIds: string[];
  autoVersionCreated: boolean;
}

/**
 * Persist a snapshot: state + projections, revision++, folded increments removed, and an
 * 'autosave' version when the last version is older than AUTOSAVE_INTERVAL_MS.
 * Caller must hold the row lock (lockDocumentState).
 */
export async function writeSnapshot(tx: Executor, input: SnapshotInput): Promise<SnapshotResult> {
  const { row, content } = input;
  const [updated] = await tx
    .update(d)
    .set({
      ydocState: input.state,
      content,
      contentText: extractPlainText(content),
      revision: row.revision + 1,
      updatedAt: input.now,
      ...(input.actorId ? { updatedById: input.actorId } : {}),
    })
    .where(eq(d.id, row.id))
    .returning({ revision: d.revision, updatedAt: d.updatedAt });
  await deleteFoldedUpdates(tx, row.id, input.foldedIds);

  const before = new Set(extractMentionedUserIds(row.content));
  const newlyMentionedUserIds = extractMentionedUserIds(content).filter((id) => !before.has(id));

  const [latest] = await tx
    .select({ version: dv.version, createdAt: dv.createdAt, content: dv.content })
    .from(dv)
    .where(eq(dv.documentId, row.id))
    .orderBy(desc(dv.version))
    .limit(1);
  let autoVersionCreated = false;
  if (
    (!latest || input.now.getTime() - latest.createdAt.getTime() >= AUTOSAVE_INTERVAL_MS) &&
    !sameContent(latest?.content, content)
  ) {
    await tx.insert(dv).values({
      organizationId: row.organizationId,
      documentId: row.id,
      version: (latest?.version ?? 0) + 1,
      title: row.title,
      content,
      reason: 'autosave',
      createdById: input.actorId ?? row.updatedById,
      createdAt: input.now,
    });
    autoVersionCreated = true;
  }

  return {
    revision: updated!.revision,
    updatedAt: updated!.updatedAt,
    contentChanged: !sameContent(row.content, content),
    newlyMentionedUserIds,
    autoVersionCreated,
  };
}

/** Next version number for a document whose row the caller has locked. */
export async function nextVersionNumber(tx: Executor, docId: string): Promise<number> {
  const [r] = await tx
    .select({ v: max(dv.version) })
    .from(dv)
    .where(eq(dv.documentId, docId));
  return (r?.v ?? 0) + 1;
}

/**
 * Make sure a document has Yjs state before collaborative editing starts. Documents created
 * before Yjs (seeded/imported rows) are initialized from their content JSON exactly once —
 * under the row lock, so two API instances can never create divergent initial structures
 * (which would duplicate the content when merged).
 */
export async function ensureYState(ctx: AppContext, orgId: string, docId: string): Promise<void> {
  const [row] = await ctx.db
    .select({ id: d.id, ydocState: d.ydocState })
    .from(d)
    .where(and(eq(d.id, docId), eq(d.organizationId, orgId)))
    .limit(1);
  if (!row) throw new NotFoundError('Document');
  if (row.ydocState) return;
  await inTransaction(ctx, async (tx) => {
    const locked = await lockDocumentState(tx, docId, orgId);
    if (!locked) throw new NotFoundError('Document');
    if (locked.ydocState) return;
    const [pending] = await tx.select({ n: count() }).from(du).where(eq(du.documentId, docId));
    if (Number(pending?.n ?? 0) > 0) return;
    const init = createYDocFromContent(locked.content, 'lenient');
    await tx
      .update(d)
      .set({ ydocState: Y.encodeStateAsUpdate(init), updatedAt: locked.updatedAt })
      .where(eq(d.id, docId));
    init.destroy();
  });
}

/**
 * Consistent read of the persisted state (stored state + pending increments).
 * Call `ensureYState` first so pre-Yjs rows are initialized.
 */
export async function readDocumentState(
  ctx: AppContext,
  orgId: string,
  docId: string,
): Promise<{ row: DocStateRow; pending: PendingUpdates }> {
  // REPEATABLE READ: compaction may fold + delete increments between the two reads otherwise.
  return inTransaction(
    ctx,
    async (tx) => {
      const [row] = await tx
        .select(stateColumns)
        .from(d)
        .where(and(eq(d.id, docId), eq(d.organizationId, orgId)))
        .limit(1);
      if (!row) throw new NotFoundError('Document');
      return { row, pending: await readPendingUpdates(tx, docId) };
    },
    { isolationLevel: 'repeatable read' },
  );
}

/**
 * The latest persisted content: the stored projection, or — when increments are waiting for
 * compaction — the projection of the merged state.
 */
export async function readLatestContent(
  db: Executor,
  row: { id: string; content: RichTextDoc | null; ydocState: Uint8Array | null },
): Promise<RichTextDoc> {
  const pending = await db
    .select({ update: du.update })
    .from(du)
    .where(eq(du.documentId, row.id))
    .orderBy(asc(du.id));
  if (pending.length === 0 || !row.ydocState) return row.content ?? emptyDoc();
  const merged = loadYDoc([row.ydocState, ...pending.map((p) => p.update)]);
  const content = deriveContent(merged);
  merged.destroy();
  return content;
}
