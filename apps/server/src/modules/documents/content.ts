import { and, desc, eq, lt } from 'drizzle-orm';
import * as Y from 'yjs';
import type { Node as PMNode } from '@tiptap/pm/model';
import { decodeCursor, emptyDoc, toPage, type Page, type RichTextDoc } from '@nexus/shared';
import type { documentsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import type { EventActor } from '../../events/outbox';
import { authorize, loadDocument } from '../../authz/resources';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { collabFor } from './collab';
import { emitDocumentUpdated, onContentSaved, publishToDocs, publishTreeChange } from './events';
import {
  baseStatesOf,
  lockDocumentState,
  nextVersionNumber,
  readLatestContent,
  readPendingUpdates,
  writeSnapshot,
} from './persistence';
import { parseContent } from './service';
import { computeReplacement, deriveContent, loadYDoc, toProseMirrorDoc } from './ydoc';

/**
 * Document content over REST and version history. Every write goes through Yjs: the new
 * content is diffed against the merged persisted + live state, the resulting update is stored
 * in the same transaction as the snapshot, and after commit it is merged into live editors
 * (this instance) and relayed to other instances — so REST writers and live editors converge.
 */

type Version = documentsContract.DocumentVersion;

const dv = schema.documentVersions;

export async function getContent(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
): Promise<documentsContract.DocumentContent> {
  const access = await loadDocument(ctx.db, org, documentId);
  authorize(org, 'read', access.resource, 'Document');
  return {
    documentId,
    content: await readLatestContent(ctx.db, access.document),
    revision: access.document.revision,
    updatedAt: access.document.updatedAt.toISOString(),
  };
}

interface ReplaceOptions {
  baseRevision?: number;
  /** Version being restored: recorded as a 'restore' version, title restored too. */
  restoreOf?: { id: string; version: number; title: string };
}

async function replaceViaYjs(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  node: PMNode,
  options: ReplaceOptions,
): Promise<documentsContract.DocumentContent> {
  const engine = collabFor(ctx);
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'update', access.resource, 'Document');
    if (access.document.archivedAt) {
      throw new AppError('unprocessable', 'Document is archived; restore it first', {
        reason: 'archived',
      });
    }
    const row = await lockDocumentState(tx, documentId, org.id);
    if (!row) throw new NotFoundError('Document');
    if (options.baseRevision !== undefined && options.baseRevision !== row.revision) {
      throw new ConflictError(
        'The document was modified since the revision you edited',
        'version_conflict',
        { currentRevision: row.revision },
      );
    }
    const pending = await readPendingUpdates(tx, documentId);
    // Diff against everything known: persisted state, pending increments and live memory.
    const { update, doc } = computeReplacement(
      [...baseStatesOf(row, pending), engine.liveState(documentId)],
      node,
    );
    const content = deriveContent(doc);
    const state = Y.encodeStateAsUpdate(doc);
    doc.destroy();
    const now = ctx.clock.now();
    const snapshot = await writeSnapshot(tx, {
      row,
      state,
      content,
      foldedIds: pending.ids,
      actorId: org.subject.userId,
      now,
    });
    let title = row.title;
    if (options.restoreOf) {
      const restored = options.restoreOf;
      if (restored.title !== row.title) {
        title = restored.title;
        await tx
          .update(schema.documents)
          .set({ title, updatedAt: snapshot.updatedAt })
          .where(eq(schema.documents.id, documentId));
        await emitDocumentUpdated(
          tx,
          org.id,
          actor,
          { id: documentId, title, spaceId: row.spaceId },
          ['title'],
        );
        publishToDocs(ctx, hooks, org.id, actor, [documentId], 'document.updated', {
          documentId,
          changedFields: ['title'],
          title,
        });
        publishTreeChange(ctx, hooks, org.id, actor, {
          op: 'updated',
          documentId,
          spaceId: row.spaceId,
          parentId: access.document.parentId,
        });
      }
      await tx.insert(dv).values({
        organizationId: org.id,
        documentId,
        version: await nextVersionNumber(tx, documentId),
        title,
        content,
        reason: 'restore',
        createdById: org.subject.userId,
        createdAt: now,
      });
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: documentId,
        action: 'version_restored',
        changes: { version: { from: null, to: restored.version } },
        projectId: row.projectId,
      });
    }
    await onContentSaved(ctx, tx, hooks, {
      orgId: org.id,
      doc: { id: documentId, title, spaceId: row.spaceId },
      actor,
      snapshot,
      always: true,
    });
    hooks.afterCommit(() => engine.applyCommitted(documentId, update, snapshot.revision));
    return {
      documentId,
      content,
      revision: snapshot.revision,
      updatedAt: snapshot.updatedAt.toISOString(),
    };
  });
}

export async function replaceContent(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  input: documentsContract.ReplaceContentInput,
): Promise<documentsContract.DocumentContent> {
  const node = parseContent(input.content);
  return replaceViaYjs(ctx, org, actor, documentId, node, {
    ...(input.baseRevision !== undefined ? { baseRevision: input.baseRevision } : {}),
  });
}

// ---------------------------------------------------------------------------- versions

const versionColumns = {
  id: dv.id,
  documentId: dv.documentId,
  version: dv.version,
  title: dv.title,
  reason: dv.reason,
  createdAt: dv.createdAt,
  userId: schema.users.id,
  userName: schema.users.name,
  userAvatar: schema.users.avatarUrl,
};

interface VersionRow {
  id: string;
  documentId: string;
  version: number;
  title: string;
  reason: 'autosave' | 'manual' | 'restore';
  createdAt: Date;
  userId: string | null;
  userName: string | null;
  userAvatar: string | null;
}

function toVersion(r: VersionRow): Version {
  return {
    id: r.id,
    documentId: r.documentId,
    version: r.version,
    title: r.title,
    reason: r.reason,
    createdBy:
      r.userId !== null ? { id: r.userId, name: r.userName ?? '', avatarUrl: r.userAvatar } : null,
    createdAt: r.createdAt.toISOString(),
  };
}

async function versionById(
  db: Executor,
  orgId: string,
  documentId: string,
  versionId: string,
): Promise<VersionRow & { content: RichTextDoc | null }> {
  const [row] = await db
    .select({ ...versionColumns, content: dv.content })
    .from(dv)
    .leftJoin(schema.users, eq(schema.users.id, dv.createdById))
    .where(and(eq(dv.id, versionId), eq(dv.documentId, documentId), eq(dv.organizationId, orgId)))
    .limit(1);
  if (!row) throw new NotFoundError('Version');
  return row;
}

/** Manual snapshot of the current content (live edits are flushed first). */
export async function createVersion(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
): Promise<Version> {
  const pre = await loadDocument(ctx.db, org, documentId);
  authorize(org, 'update', pre.resource, 'Document');
  const engine = collabFor(ctx);
  await engine.flush(documentId);
  const versionId = await inTransaction(ctx, async (tx) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'update', access.resource, 'Document');
    const row = await lockDocumentState(tx, documentId, org.id);
    if (!row) throw new NotFoundError('Document');
    const pending = await readPendingUpdates(tx, documentId);
    const live = engine.liveState(documentId);
    let content: RichTextDoc;
    if (pending.ids.length > 0 || live) {
      const merged = loadYDoc([...baseStatesOf(row, pending), live]);
      content = deriveContent(merged);
      merged.destroy();
    } else {
      content = row.content ?? emptyDoc();
    }
    const [inserted] = await tx
      .insert(dv)
      .values({
        organizationId: org.id,
        documentId,
        version: await nextVersionNumber(tx, documentId),
        title: row.title,
        content,
        reason: 'manual',
        createdById: org.subject.userId,
        createdAt: ctx.clock.now(),
      })
      .returning({ id: dv.id });
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: documentId,
      action: 'version_created',
      projectId: row.projectId,
    });
    return inserted!.id;
  });
  return toVersion(await versionById(ctx.db, org.id, documentId, versionId));
}

export async function listVersions(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
  query: { cursor?: string; limit: number },
): Promise<Page<Version>> {
  const access = await loadDocument(ctx.db, org, documentId);
  authorize(org, 'read', access.resource, 'Document');
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select(versionColumns)
    .from(dv)
    .leftJoin(schema.users, eq(schema.users.id, dv.createdById))
    .where(
      and(
        eq(dv.documentId, documentId),
        eq(dv.organizationId, org.id),
        cursor && typeof cursor.k === 'number' ? lt(dv.version, cursor.k) : undefined,
      ),
    )
    .orderBy(desc(dv.version))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: r.version, id: r.id }));
  return { data: page.data.map(toVersion), pageInfo: page.pageInfo };
}

export async function getVersion(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
  versionId: string,
): Promise<documentsContract.DocumentVersionDetail> {
  const access = await loadDocument(ctx.db, org, documentId);
  authorize(org, 'read', access.resource, 'Document');
  const row = await versionById(ctx.db, org.id, documentId, versionId);
  return { ...toVersion(row), content: row.content ?? emptyDoc() };
}

/** Restore: the version's content replaces the current one through Yjs (history is kept). */
export async function restoreVersion(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  versionId: string,
): Promise<documentsContract.DocumentContent> {
  const access = await loadDocument(ctx.db, org, documentId);
  authorize(org, 'read', access.resource, 'Document');
  const version = await versionById(ctx.db, org.id, documentId, versionId);
  const node = toProseMirrorDoc(version.content ?? emptyDoc(), 'lenient');
  return replaceViaYjs(ctx, org, actor, documentId, node, {
    restoreOf: { id: version.id, version: version.version, title: version.title },
  });
}
