import { Prisma, type Db } from '@nexus/db';
import { richTextToPlainText, type RichTextDoc } from '@nexus/shared/rich-text';
import * as Y from 'yjs';
import { asJson } from '../presenters.js';
import { FRAGMENT, loadYDoc, replaceYDocContent, yDocToRichText } from './convert.js';

/*
 * Durable storage for collaborative documents.
 *
 * Several API instances may hold the same document in memory. Each instance persists
 * by MERGING its state with the stored state (Y.mergeUpdates) under a row lock: Yjs
 * updates are commutative and idempotent, so whichever order instances persist in, the
 * stored state contains every edit any of them has seen. The derived ProseMirror JSON
 * and plain text (for REST reads, search and emails) are recomputed from the merged state.
 */

export interface PersistResult {
  version: number;
  changed: boolean;
  content: RichTextDoc;
}

export async function loadDocumentYDoc(
  db: Db,
  orgId: string,
  documentId: string,
): Promise<{ ydoc: Y.Doc; version: number } | null> {
  const row = await db.document.findFirst({
    where: { id: documentId, organizationId: orgId, deletedAt: null },
    // An explicit select overrides the global omit of ydocState.
    select: { ydocState: true, content: true, version: true },
  });
  if (!row) return null;
  return { ydoc: loadYDoc(row.ydocState, row.content as RichTextDoc | null), version: row.version };
}

export async function persistDocumentState(
  db: Db,
  orgId: string,
  documentId: string,
  state: Uint8Array,
  editorId: string | null,
): Promise<PersistResult | null> {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      { ydoc_state: Buffer | null; content: unknown; version: number }[]
    >(
      Prisma.sql`SELECT ydoc_state, content, version FROM documents WHERE id = ${documentId}::uuid AND organization_id = ${orgId}::uuid AND deleted_at IS NULL FOR UPDATE`,
    );
    const current = rows[0];
    if (!current) return null;
    const stored = current.ydoc_state
      ? new Uint8Array(current.ydoc_state)
      : Y.encodeStateAsUpdate(loadYDoc(null, current.content as RichTextDoc | null));
    const merged = Y.mergeUpdates([stored, state]);
    const ydoc = new Y.Doc();
    Y.applyUpdate(ydoc, merged);
    const content = yDocToRichText(ydoc);
    const changed = JSON.stringify(content) !== JSON.stringify(current.content);
    const encoded = Y.encodeStateAsUpdate(ydoc);
    if (
      !changed &&
      current.ydoc_state &&
      Buffer.compare(Buffer.from(encoded), current.ydoc_state) === 0
    ) {
      return { version: current.version, changed: false, content };
    }
    const updated = await tx.document.update({
      where: { id: documentId },
      data: {
        ydocState: Buffer.from(encoded),
        ...(changed
          ? {
              content: asJson(content),
              contentText: richTextToPlainText(content),
              lastEditedById: editorId,
              version: { increment: 1 },
            }
          : {}),
      },
      select: { version: true },
    });
    return { version: updated.version, changed, content };
  });
}

/**
 * Replaces a document's content from the server side (REST update, version restore).
 * Returns the Yjs update to broadcast so live editors converge on the new content.
 */
export async function replaceDocumentContent(
  db: Db,
  orgId: string,
  documentId: string,
  content: RichTextDoc,
  editorId: string | null,
): Promise<{ update: Uint8Array; result: PersistResult } | null> {
  const loaded = await loadDocumentYDoc(db, orgId, documentId);
  if (!loaded) return null;
  let update: Uint8Array | null = null;
  loaded.ydoc.on('update', (u: Uint8Array) => {
    update = update ? Y.mergeUpdates([update, u]) : u;
  });
  replaceYDocContent(loaded.ydoc, content);
  const result = await persistDocumentState(
    db,
    orgId,
    documentId,
    Y.encodeStateAsUpdate(loaded.ydoc),
    editorId,
  );
  if (!result) return null;
  return { update: update ?? new Uint8Array(), result };
}

export function documentFragmentName(): string {
  return FRAGMENT;
}
