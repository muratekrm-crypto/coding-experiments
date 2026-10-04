import { and, asc, count, desc, eq, gt, inArray, isNull, lt, max, or, sql } from 'drizzle-orm';
import * as Y from 'yjs';
import type { Node as PMNode } from '@tiptap/pm/model';
import {
  decodeCursor,
  emptyDoc,
  extractMentionedUserIds,
  extractPlainText,
  isUuid,
  LIMITS,
  needsRebalance,
  positionBetween,
  toPage,
  type Page,
  type RichTextDoc,
} from '@nexus/shared';
import { documentsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import {
  allowed,
  authorize,
  loadDocument,
  loadProject,
  loadSpace,
  readableSpaceIds,
  type DocumentAccess,
} from '../../authz/resources';
import { AppError, NotFoundError, ValidationError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { olderThan, timestampCursor, timestampKey } from '../projects/common';
import { collabFor } from './collab';
import { hasChildrenSql, summarySelect, toSummary, type SummaryRow } from './dto';
import {
  actorIdOf,
  emitDocumentUpdated,
  publishToDocs,
  publishToUser,
  publishTreeChange,
} from './events';
import { readLatestContent } from './persistence';
import { revalidateLostAudience } from './spaces';
import { ancestorChain, lockSpaceTrees, placementPosition, subtree } from './tree';
import {
  applyContentToYDoc,
  createYDocFromContent,
  deriveContent,
  InvalidContentError,
  loadYDoc,
  toProseMirrorDoc,
} from './ydoc';

/**
 * Page tree, page metadata, favorites and recents. Content (Yjs) and versions live in
 * content.ts / collab.ts.
 */

type Summary = documentsContract.DocumentSummary;
type Detail = documentsContract.DocumentDetail;

const d = schema.documents;
const fav = schema.documentFavorites;

/** Validate API rich text against the editor schema (400 on structural problems). */
export function parseContent(content: RichTextDoc, path = 'body.content'): PMNode {
  try {
    return toProseMirrorDoc(content, 'strict');
  } catch (err) {
    if (err instanceof InvalidContentError) {
      throw new ValidationError('Invalid document content', [{ path, message: err.message }]);
    }
    throw err;
  }
}

function assertNotArchived(access: { document: { archivedAt: Date | null } }) {
  if (access.document.archivedAt) {
    throw new AppError('unprocessable', 'Document is archived; restore it first', {
      reason: 'archived',
    });
  }
}

/** A document of this org inside `spaceId` (ids from bodies are never trusted). */
async function documentInSpace(
  tx: Executor,
  orgId: string,
  spaceId: string,
  docId: string,
  label: string,
): Promise<{ id: string; archivedAt: Date | null }> {
  if (!isUuid(docId)) throw new NotFoundError(label);
  const [row] = await tx
    .select({ id: d.id, archivedAt: d.archivedAt })
    .from(d)
    .where(and(eq(d.id, docId), eq(d.organizationId, orgId), eq(d.spaceId, spaceId)))
    .limit(1);
  if (!row) throw new NotFoundError(label);
  return row;
}

export async function summaryOf(db: Executor, orgId: string, docId: string): Promise<Summary> {
  const [row] = await db
    .select(summarySelect)
    .from(d)
    .where(and(eq(d.id, docId), eq(d.organizationId, orgId)))
    .limit(1);
  if (!row) throw new NotFoundError('Document');
  return toSummary(row as SummaryRow);
}

// ----------------------------------------------------------------------------- reading

export async function listChildren(
  ctx: AppContext,
  org: OrgContext,
  spaceId: string,
  query: { parentId?: string; includeArchived?: boolean; cursor?: string; limit: number },
): Promise<Page<Summary>> {
  const space = await loadSpace(ctx.db, org, spaceId);
  authorize(org, 'read', space.resource, 'Space');
  if (query.parentId) await documentInSpace(ctx.db, org.id, spaceId, query.parentId, 'Document');
  const cursor = decodeCursor(query.cursor);
  const includeArchived = query.includeArchived ?? false;
  const rows = await ctx.db
    .select({
      ...summarySelect,
      hasChildren: hasChildrenSql(includeArchived),
    })
    .from(d)
    .where(
      and(
        eq(d.organizationId, org.id),
        eq(d.spaceId, spaceId),
        query.parentId ? eq(d.parentId, query.parentId) : isNull(d.parentId),
        includeArchived ? undefined : isNull(d.archivedAt),
        cursor && typeof cursor.k === 'number'
          ? or(gt(d.position, cursor.k), and(eq(d.position, cursor.k), gt(d.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(asc(d.position), asc(d.id))
    .limit(query.limit + 1);
  const page = toPage(rows as SummaryRow[], query.limit, (r) => ({ k: r.position, id: r.id }));
  return { data: page.data.map(toSummary), pageInfo: page.pageInfo };
}

/**
 * A page may be linked to any project the caller can read (404 for hidden or foreign projects,
 * like every other cross-reference).
 */
async function assertLinkableProject(db: Executor, org: OrgContext, projectId: string) {
  const project = await loadProject(db, org, projectId);
  authorize(org, 'read', project.resource, 'Project');
}

/** Live pages linked to a project, in spaces the caller can read, most recently updated first. */
export async function listProjectDocuments(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
  query: { cursor?: string; limit: number },
): Promise<Page<Summary>> {
  await assertLinkableProject(ctx.db, org, projectId);
  const spaceIds = await readableSpaceIds(ctx.db, org);
  if (spaceIds.length === 0) return { data: [], pageInfo: { nextCursor: null, hasMore: false } };
  const cursor = timestampCursor(query.cursor);
  const rows = await ctx.db
    .select({ ...summarySelect, sortKey: timestampKey(d.updatedAt) })
    .from(d)
    .where(
      and(
        eq(d.organizationId, org.id),
        eq(d.projectId, projectId),
        inArray(d.spaceId, spaceIds),
        isNull(d.archivedAt),
        cursor ? olderThan(d.updatedAt, d.id, cursor) : undefined,
      ),
    )
    .orderBy(desc(d.updatedAt), desc(d.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: r.sortKey, id: r.id }));
  return { data: page.data.map((r) => toSummary(r as SummaryRow)), pageInfo: page.pageInfo };
}

/** Archived pages whose parent is live (or root): the entries of a space's trash. */
export async function listTrash(
  ctx: AppContext,
  org: OrgContext,
  spaceId: string,
  query: { cursor?: string; limit: number },
): Promise<Page<Summary>> {
  const space = await loadSpace(ctx.db, org, spaceId);
  authorize(org, 'read', space.resource, 'Space');
  const cursor = decodeCursor(query.cursor);
  const cursorDate =
    cursor && typeof cursor.k === 'string' && !Number.isNaN(Date.parse(cursor.k))
      ? new Date(cursor.k)
      : null;
  const rows = await ctx.db
    .select(summarySelect)
    .from(d)
    .where(
      and(
        eq(d.organizationId, org.id),
        eq(d.spaceId, spaceId),
        sql`${d.archivedAt} IS NOT NULL`,
        // Outer columns spelled out: single-table selects render unqualified names.
        sql`(documents.parent_id IS NULL OR NOT EXISTS (SELECT 1 FROM documents p WHERE p.id = documents.parent_id AND p.archived_at IS NOT NULL))`,
        cursorDate && cursor
          ? or(lt(d.archivedAt, cursorDate), and(eq(d.archivedAt, cursorDate), lt(d.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(desc(d.archivedAt), desc(d.id))
    .limit(query.limit + 1);
  const page = toPage(rows as SummaryRow[], query.limit, (r) => ({
    k: r.archivedAt!.toISOString(),
    id: r.id,
  }));
  return { data: page.data.map(toSummary), pageInfo: page.pageInfo };
}

async function buildDetail(db: Executor, org: OrgContext, access: DocumentAccess): Promise<Detail> {
  const doc = access.document;
  const [summary, content, chain, favorite] = await Promise.all([
    summaryOf(db, org.id, doc.id),
    readLatestContent(db, doc),
    ancestorChain(db, org.id, doc.id),
    db
      .select({ documentId: fav.documentId })
      .from(fav)
      .where(and(eq(fav.userId, org.subject.userId), eq(fav.documentId, doc.id)))
      .limit(1),
  ]);
  return {
    ...summary,
    content,
    breadcrumbs: chain
      .slice(1)
      .reverse()
      .map((n) => ({ id: n.id, title: n.title, icon: n.icon })),
    isFavorite: favorite.length > 0,
    permissions: {
      canEdit: allowed(org, 'update', access.resource) && doc.archivedAt === null,
      canDelete: allowed(org, 'delete', access.resource),
    },
  };
}

export async function getDocument(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
): Promise<Detail> {
  const access = await loadDocument(ctx.db, org, documentId);
  authorize(org, 'read', access.resource, 'Document');
  const detail = await buildDetail(ctx.db, org, access);
  // Interactive opens feed "recent documents"; API-key reads (integrations) do not.
  if (org.subject.scopes === undefined) await recordRecentView(ctx, org, documentId);
  return detail;
}

// ---------------------------------------------------------------------------- creation

export async function createDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  input: documentsContract.CreateDocumentInput,
): Promise<Detail> {
  const node = parseContent(input.content ?? emptyDoc());
  const id = await inTransaction(ctx, async (tx, hooks) => {
    const space = await loadSpace(tx, org, spaceId);
    authorize(org, 'create', { kind: 'document', space: space.ctx, isCreator: true }, 'Space');
    await lockSpaceTrees(tx, [spaceId]);
    const parentId = input.parentId ?? null;
    if (parentId) {
      const parent = await documentInSpace(tx, org.id, spaceId, parentId, 'Parent document');
      if (parent.archivedAt) throw new AppError('unprocessable', 'Parent document is archived');
    }
    const position = await placementPosition(tx, org.id, spaceId, parentId, input.afterId);
    const projectId = input.projectId ?? null;
    if (projectId) await assertLinkableProject(tx, org, projectId);
    const ydoc = new Y.Doc();
    applyContentToYDoc(ydoc, node);
    const content = deriveContent(ydoc);
    const state = Y.encodeStateAsUpdate(ydoc);
    ydoc.destroy();
    const [row] = await tx
      .insert(d)
      .values({
        organizationId: org.id,
        spaceId,
        parentId,
        kind: 'page',
        title: input.title ?? '',
        icon: input.icon ?? null,
        cover: input.cover ?? null,
        content,
        contentText: extractPlainText(content),
        ydocState: state,
        position,
        projectId,
        createdById: org.subject.userId,
        updatedById: org.subject.userId,
      })
      .returning({ id: d.id, title: d.title });
    const ref = { id: row!.id, title: row!.title, spaceId };
    await emit(tx, 'document.created', {
      organizationId: org.id,
      aggregateType: 'document',
      aggregateId: ref.id,
      actor,
      payload: { document: { ...ref, parentId } },
    });
    const mentioned = extractMentionedUserIds(content);
    if (mentioned.length > 0) {
      await emitDocumentUpdated(tx, org.id, actor, ref, ['content'], mentioned);
    }
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: ref.id,
      action: 'created',
      changes: { title: { from: null, to: ref.title }, parentId: { from: null, to: parentId } },
      teamId: space.space.teamId,
      // Created in a project: shown in the project's feed, like a later link.
      projectId,
    });
    publishTreeChange(ctx, hooks, org.id, actor, {
      op: 'created',
      documentId: ref.id,
      spaceId,
      parentId,
    });
    if (projectId) {
      // Creating a page in a project links it: same announcement as a link by PATCH.
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('project', projectId)], {
          type: 'project.documents_changed',
          orgId: org.id,
          actorId: actorIdOf(actor),
          data: { documentId: ref.id, projectId },
        }),
      );
    }
    return ref.id;
  });
  return buildDetail(ctx.db, org, await loadDocument(ctx.db, org, id));
}

// ------------------------------------------------------------------------------ metadata

export async function updateDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  input: documentsContract.UpdateDocumentInput,
): Promise<Summary> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'update', access.resource, 'Document');
    assertNotArchived(access);
    const [current] = await tx
      .select({ title: d.title, icon: d.icon, cover: d.cover, projectId: d.projectId })
      .from(d)
      .where(and(eq(d.id, documentId), eq(d.organizationId, org.id)))
      .for('update')
      .limit(1);
    if (!current) throw new NotFoundError('Document');
    const patch: {
      title?: string;
      icon?: string | null;
      cover?: typeof current.cover;
      projectId?: string | null;
    } = {};
    if (input.title !== undefined && input.title !== current.title) patch.title = input.title;
    if (input.icon !== undefined && input.icon !== current.icon) patch.icon = input.icon;
    if (
      input.cover !== undefined &&
      JSON.stringify(input.cover) !== JSON.stringify(current.cover)
    ) {
      patch.cover = input.cover;
    }
    if (input.projectId !== undefined && input.projectId !== current.projectId) {
      if (input.projectId) await assertLinkableProject(tx, org, input.projectId);
      patch.projectId = input.projectId;
    }
    const changedFields = Object.keys(patch);
    if (changedFields.length === 0) return;
    await tx
      .update(d)
      .set({ ...patch, updatedById: org.subject.userId })
      .where(and(eq(d.id, documentId), eq(d.organizationId, org.id)));
    const ref = {
      id: documentId,
      title: patch.title ?? current.title,
      spaceId: access.document.spaceId,
    };
    await emitDocumentUpdated(tx, org.id, actor, ref, changedFields);
    if (patch.title !== undefined) {
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: documentId,
        action: 'renamed',
        changes: { title: { from: current.title, to: patch.title } },
        projectId: patch.projectId !== undefined ? patch.projectId : current.projectId,
      });
    }
    if (patch.projectId !== undefined) {
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: documentId,
        action: 'updated',
        changes: { projectId: { from: current.projectId, to: patch.projectId } },
        // Shown in the feed of the project it joined (or left, when unlinked).
        projectId: patch.projectId ?? current.projectId,
      });
      const rooms = [current.projectId, patch.projectId].filter((id): id is string => !!id);
      hooks.afterCommit(() =>
        ctx.realtime.publish(
          rooms.map((id) => formatRoom('project', id)),
          {
            type: 'project.documents_changed',
            orgId: org.id,
            actorId: actorIdOf(actor),
            data: { documentId, projectId: patch.projectId ?? null },
          },
        ),
      );
    }
    publishToDocs(ctx, hooks, org.id, actor, [documentId], 'document.updated', {
      documentId,
      changedFields,
      title: ref.title,
      icon: patch.icon !== undefined ? patch.icon : current.icon,
      cover: patch.cover !== undefined ? patch.cover : current.cover,
    });
    publishTreeChange(ctx, hooks, org.id, actor, {
      op: 'updated',
      documentId,
      spaceId: access.document.spaceId,
      parentId: access.document.parentId,
    });
  });
  return summaryOf(ctx.db, org.id, documentId);
}

// --------------------------------------------------------------------------------- move

export async function moveDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  input: documentsContract.MoveDocumentInput,
): Promise<Summary> {
  const movedToSpace = await inTransaction(ctx, async (tx, hooks): Promise<string | null> => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'update', access.resource, 'Document');
    const sourceSpaceId = access.document.spaceId;
    const targetSpaceId = input.spaceId ?? sourceSpaceId;
    if (targetSpaceId !== sourceSpaceId) {
      const target = await loadSpace(tx, org, targetSpaceId);
      authorize(org, 'create', { kind: 'document', space: target.ctx, isCreator: true }, 'Space');
    }
    await lockSpaceTrees(tx, [sourceSpaceId, targetSpaceId]);
    // Re-read under the tree lock: a concurrent move may have changed the parent.
    const [doc] = await tx
      .select({
        parentId: d.parentId,
        spaceId: d.spaceId,
        archivedAt: d.archivedAt,
        title: d.title,
      })
      .from(d)
      .where(and(eq(d.id, documentId), eq(d.organizationId, org.id)))
      .for('update')
      .limit(1);
    if (!doc || doc.spaceId !== sourceSpaceId) throw new NotFoundError('Document');
    if (doc.archivedAt)
      throw new AppError('unprocessable', 'Document is archived; restore it first');
    const parentId =
      input.parentId !== undefined
        ? input.parentId
        : targetSpaceId !== sourceSpaceId
          ? null
          : doc.parentId;
    if (parentId) {
      if (parentId === documentId) {
        throw new AppError('unprocessable', 'A page cannot be moved into itself');
      }
      const parent = await documentInSpace(tx, org.id, targetSpaceId, parentId, 'Parent document');
      if (parent.archivedAt) throw new AppError('unprocessable', 'Parent document is archived');
      const chain = await ancestorChain(tx, org.id, parentId);
      if (chain.some((n) => n.id === documentId)) {
        throw new AppError('unprocessable', 'A page cannot be moved into one of its descendants', {
          reason: 'cycle',
        });
      }
    }
    const position = await placementPosition(
      tx,
      org.id,
      targetSpaceId,
      parentId,
      input.afterId,
      documentId,
    );
    await tx
      .update(d)
      .set({ parentId, spaceId: targetSpaceId, position })
      .where(and(eq(d.id, documentId), eq(d.organizationId, org.id)));
    let affectedIds: string[] = [];
    if (targetSpaceId !== sourceSpaceId) {
      const nodes = await subtree(tx, org.id, documentId, { kind: 'all' });
      affectedIds = nodes.slice(1).map((n) => n.id);
      for (let i = 0; i < affectedIds.length; i += 1_000) {
        await tx
          .update(d)
          .set({ spaceId: targetSpaceId })
          .where(and(eq(d.organizationId, org.id), inArray(d.id, affectedIds.slice(i, i + 1_000))));
      }
    }
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    if (parentId !== doc.parentId) changes.parentId = { from: doc.parentId, to: parentId };
    if (targetSpaceId !== sourceSpaceId) {
      changes.spaceId = { from: sourceSpaceId, to: targetSpaceId };
    }
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: documentId,
      action: 'moved',
      changes,
      projectId: access.document.projectId,
    });
    await emitDocumentUpdated(
      tx,
      org.id,
      actor,
      { id: documentId, title: doc.title, spaceId: targetSpaceId },
      ['position', ...Object.keys(changes)],
    );
    for (const spaceId of new Set([sourceSpaceId, targetSpaceId])) {
      publishTreeChange(ctx, hooks, org.id, actor, {
        op: 'moved',
        documentId,
        spaceId,
        parentId,
        ...(affectedIds.length > 0 ? { affectedIds } : {}),
      });
    }
    publishToDocs(ctx, hooks, org.id, actor, [documentId, ...affectedIds], 'document.moved', {
      documentId,
      spaceId: targetSpaceId,
      parentId,
    });
    return targetSpaceId !== sourceSpaceId ? targetSpaceId : null;
  });
  if (movedToSpace) {
    // Readers of the source space may not be allowed into the target space.
    await revalidateLostAudience(ctx, org.id, movedToSpace).catch((err: unknown) =>
      ctx.logger.warn({ err }, 'revalidation after cross-space move failed'),
    );
  }
  return summaryOf(ctx.db, org.id, documentId);
}

// ---------------------------------------------------------------------------- duplicate

export async function duplicateDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  input: documentsContract.DuplicateDocumentInput,
): Promise<Summary> {
  const copyId = await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'read', access.resource, 'Document');
    authorize(
      org,
      'create',
      { kind: 'document', space: access.spaceCtx, isCreator: true },
      'Document',
    );
    if (access.document.kind !== 'page') {
      throw new AppError('unprocessable', 'Only pages can be duplicated');
    }
    assertNotArchived(access);
    const spaceId = access.document.spaceId;
    await lockSpaceTrees(tx, [spaceId]);
    const maxNodes = documentsContract.DUPLICATE_MAX_NODES;
    const nodes = await subtree(
      tx,
      org.id,
      documentId,
      { kind: 'live', pagesOnly: true },
      input.includeDescendants ? maxNodes + 1 : 1,
    );
    if (nodes.length > maxNodes) {
      throw new AppError('unprocessable', `Too many pages to duplicate (at most ${maxNodes})`, {
        limit: maxNodes,
      });
    }
    const ids = nodes.map((n) => n.id);
    const rows = await tx
      .select({
        id: d.id,
        title: d.title,
        icon: d.icon,
        cover: d.cover,
        content: d.content,
        ydocState: d.ydocState,
        position: d.position,
        projectId: d.projectId,
      })
      .from(d)
      .where(and(eq(d.organizationId, org.id), inArray(d.id, ids)));
    const rowById = new Map(rows.map((r) => [r.id, r]));
    const du = schema.documentUpdates;
    const updates = await tx
      .select({ documentId: du.documentId, update: du.update })
      .from(du)
      .where(and(eq(du.organizationId, org.id), inArray(du.documentId, ids)))
      .orderBy(asc(du.id));
    const pendingByDoc = new Map<string, Uint8Array[]>();
    for (const u of updates) {
      const list = pendingByDoc.get(u.documentId) ?? [];
      list.push(u.update);
      pendingByDoc.set(u.documentId, list);
    }
    const idMap = new Map(ids.map((id) => [id, uuidv7()]));
    const rootPosition = await placementPosition(
      tx,
      org.id,
      spaceId,
      access.document.parentId,
      documentId,
    );
    // `nodes` is ordered by depth, so parents are inserted before their children.
    const values = nodes.map((node) => {
      const row = rowById.get(node.id)!;
      const pending = pendingByDoc.get(row.id) ?? [];
      let state: Uint8Array;
      let content: RichTextDoc;
      if (row.ydocState && pending.length === 0) {
        state = row.ydocState;
        content = row.content ?? emptyDoc();
      } else {
        const ydoc =
          row.ydocState || pending.length > 0
            ? loadYDoc([row.ydocState, ...pending])
            : createYDocFromContent(row.content, 'lenient');
        state = Y.encodeStateAsUpdate(ydoc);
        content = deriveContent(ydoc);
        ydoc.destroy();
      }
      const isRoot = row.id === documentId;
      return {
        id: idMap.get(row.id)!,
        organizationId: org.id,
        spaceId,
        parentId: isRoot ? access.document.parentId : (idMap.get(node.parentId ?? '') ?? null),
        projectId: row.projectId,
        kind: 'page' as const,
        title: isRoot
          ? (input.title ?? `${row.title} (copy)`.slice(0, LIMITS.titleMax))
          : row.title,
        icon: row.icon,
        cover: row.cover,
        content,
        contentText: extractPlainText(content),
        ydocState: state,
        position: isRoot ? rootPosition : row.position,
        createdById: org.subject.userId,
        updatedById: org.subject.userId,
      };
    });
    for (let i = 0; i < values.length; i += 50) {
      await tx.insert(d).values(values.slice(i, i + 50));
    }
    for (const v of values) {
      await emit(tx, 'document.created', {
        organizationId: org.id,
        aggregateType: 'document',
        aggregateId: v.id,
        actor,
        payload: { document: { id: v.id, title: v.title, spaceId, parentId: v.parentId } },
      });
    }
    const rootCopy = idMap.get(documentId)!;
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: rootCopy,
      action: 'created',
      changes: {
        duplicatedFrom: { from: null, to: documentId },
        pages: { from: null, to: values.length },
      },
      projectId: access.document.projectId,
    });
    publishTreeChange(ctx, hooks, org.id, actor, {
      op: 'duplicated',
      documentId: rootCopy,
      spaceId,
      parentId: access.document.parentId,
      affectedIds: values.map((v) => v.id).filter((id) => id !== rootCopy),
    });
    return rootCopy;
  });
  return summaryOf(ctx.db, org.id, copyId);
}

// ------------------------------------------------------------------- archive / restore

export async function archiveDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
): Promise<Summary> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'update', access.resource, 'Document');
    if (access.document.archivedAt) {
      throw new AppError('unprocessable', 'Document is already archived');
    }
    await lockSpaceTrees(tx, [access.document.spaceId]);
    const nodes = await subtree(tx, org.id, documentId, { kind: 'live' });
    const ids = nodes.map((n) => n.id);
    const now = ctx.clock.now();
    for (let i = 0; i < ids.length; i += 1_000) {
      await tx
        .update(d)
        .set({ archivedAt: now })
        .where(
          and(
            eq(d.organizationId, org.id),
            inArray(d.id, ids.slice(i, i + 1_000)),
            isNull(d.archivedAt),
          ),
        );
    }
    for (const n of nodes) {
      await emitDocumentUpdated(
        tx,
        org.id,
        actor,
        { id: n.id, title: n.title, spaceId: access.document.spaceId },
        ['archivedAt'],
      );
    }
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: documentId,
      action: 'archived',
      changes: {
        archivedAt: { from: null, to: now.toISOString() },
        pages: { from: null, to: ids.length },
      },
      projectId: access.document.projectId,
    });
    hooks.afterCommit(() => collabFor(ctx).setReadOnly(ids, true));
    publishToDocs(ctx, hooks, org.id, actor, ids, 'document.archived', {
      documentId,
      archivedAt: now.toISOString(),
    });
    publishTreeChange(ctx, hooks, org.id, actor, {
      op: 'archived',
      documentId,
      spaceId: access.document.spaceId,
      parentId: access.document.parentId,
      affectedIds: ids.slice(1),
    });
  });
  return summaryOf(ctx.db, org.id, documentId);
}

export async function restoreDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
): Promise<Summary> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'update', access.resource, 'Document');
    if (!access.document.archivedAt)
      throw new AppError('unprocessable', 'Document is not archived');
    const spaceId = access.document.spaceId;
    await lockSpaceTrees(tx, [spaceId]);
    // Only pages archived together with this one come back; pages trashed separately stay.
    const nodes = await subtree(tx, org.id, documentId, { kind: 'archivedWithRoot' });
    const ids = nodes.map((n) => n.id);
    let parentId = access.document.parentId;
    if (parentId) {
      const [parent] = await tx
        .select({ archivedAt: d.archivedAt })
        .from(d)
        .where(and(eq(d.id, parentId), eq(d.organizationId, org.id)))
        .limit(1);
      // The parent is still in the trash: restore to the space root instead.
      if (!parent || parent.archivedAt) parentId = null;
    }
    for (let i = 0; i < ids.length; i += 1_000) {
      await tx
        .update(d)
        .set({ archivedAt: null })
        .where(and(eq(d.organizationId, org.id), inArray(d.id, ids.slice(i, i + 1_000))));
    }
    if (parentId !== access.document.parentId) {
      const position = await placementPosition(tx, org.id, spaceId, null, undefined, documentId);
      await tx
        .update(d)
        .set({ parentId: null, position })
        .where(and(eq(d.id, documentId), eq(d.organizationId, org.id)));
    }
    for (const n of nodes) {
      await emitDocumentUpdated(tx, org.id, actor, { id: n.id, title: n.title, spaceId }, [
        'archivedAt',
        ...(n.id === documentId && parentId !== access.document.parentId ? ['parentId'] : []),
      ]);
    }
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: documentId,
      action: 'restored',
      changes: {
        archivedAt: { from: access.document.archivedAt.toISOString(), to: null },
        pages: { from: null, to: ids.length },
        ...(parentId !== access.document.parentId
          ? { parentId: { from: access.document.parentId, to: null } }
          : {}),
      },
      projectId: access.document.projectId,
    });
    hooks.afterCommit(() => collabFor(ctx).setReadOnly(ids, false));
    publishToDocs(ctx, hooks, org.id, actor, ids, 'document.restored', { documentId });
    publishTreeChange(ctx, hooks, org.id, actor, {
      op: 'restored',
      documentId,
      spaceId,
      parentId,
      affectedIds: ids.slice(1),
    });
  });
  return summaryOf(ctx.db, org.id, documentId);
}

// ------------------------------------------------------------------------------- delete

export async function deleteDocument(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  documentId: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'delete', access.resource, 'Document');
    const spaceId = access.document.spaceId;
    await lockSpaceTrees(tx, [spaceId]);
    const nodes = await subtree(tx, org.id, documentId, { kind: 'all' });
    const ids = nodes.map((n) => n.id);
    // Descendants go with it (documents_parent_fk ON DELETE CASCADE).
    await tx.delete(d).where(and(eq(d.id, documentId), eq(d.organizationId, org.id)));
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'document.deleted',
      targetType: 'document',
      targetId: documentId,
      metadata: { title: access.document.title, spaceId, pages: ids.length },
      request: meta,
    });
    for (const n of nodes) {
      await emit(tx, 'document.deleted', {
        organizationId: org.id,
        aggregateType: 'document',
        aggregateId: n.id,
        actor,
        payload: { document: { id: n.id, title: n.title, spaceId } },
      });
    }
    hooks.afterCommit(() => collabFor(ctx).forget(ids));
    publishToDocs(ctx, hooks, org.id, actor, ids, 'document.deleted', { documentId });
    publishTreeChange(ctx, hooks, org.id, actor, {
      op: 'deleted',
      documentId,
      spaceId,
      parentId: access.document.parentId,
      affectedIds: ids.slice(1),
    });
  });
}

// ---------------------------------------------------------------------------- favorites

type Favorite = documentsContract.DocumentFavorite;

const favoriteSelect = {
  ...summarySelect,
  favPosition: fav.position,
  favCreatedAt: fav.createdAt,
};

function toFavorite(row: SummaryRow & { favPosition: number; favCreatedAt: Date }): Favorite {
  return {
    documentId: row.id,
    position: row.favPosition,
    createdAt: row.favCreatedAt.toISOString(),
    document: toSummary(row),
  };
}

/** The caller's favorites that are still readable and not archived, in their order. */
export async function listFavorites(ctx: AppContext, org: OrgContext): Promise<Favorite[]> {
  const spaces = await readableSpaceIds(ctx.db, org);
  if (spaces.length === 0) return [];
  const rows = await ctx.db
    .select(favoriteSelect)
    .from(fav)
    .innerJoin(d, eq(d.id, fav.documentId))
    .where(
      and(
        eq(fav.userId, org.subject.userId),
        eq(fav.organizationId, org.id),
        eq(d.organizationId, org.id),
        isNull(d.archivedAt),
        inArray(d.spaceId, spaces),
      ),
    )
    .orderBy(asc(fav.position), asc(fav.createdAt));
  return rows.map((r) => toFavorite(r as SummaryRow & { favPosition: number; favCreatedAt: Date }));
}

export async function addFavorite(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
): Promise<Favorite> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadDocument(tx, org, documentId);
    authorize(org, 'read', access.resource, 'Document');
    // Serialize the caller's favorite list (cap + end position).
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`doc-fav:${org.id}:${org.subject.userId}`}, 0))`,
    );
    const [stats] = await tx
      .select({ n: count(), last: max(fav.position) })
      .from(fav)
      .where(and(eq(fav.userId, org.subject.userId), eq(fav.organizationId, org.id)));
    const [existing] = await tx
      .select({ documentId: fav.documentId })
      .from(fav)
      .where(and(eq(fav.userId, org.subject.userId), eq(fav.documentId, documentId)))
      .limit(1);
    if (existing) return;
    if (Number(stats?.n ?? 0) >= documentsContract.FAVORITES_MAX) {
      throw new AppError(
        'unprocessable',
        `You can keep at most ${documentsContract.FAVORITES_MAX} favorites`,
      );
    }
    await tx.insert(fav).values({
      userId: org.subject.userId,
      documentId,
      organizationId: org.id,
      position: positionBetween(stats?.last ?? null, null),
    });
    publishToUser(ctx, hooks, org.id, org.subject.userId, 'document.favorites_changed', {
      documentId,
      change: 'added',
    });
  });
  const [row] = await ctx.db
    .select(favoriteSelect)
    .from(fav)
    .innerJoin(d, eq(d.id, fav.documentId))
    .where(
      and(
        eq(fav.userId, org.subject.userId),
        eq(fav.documentId, documentId),
        eq(d.organizationId, org.id),
      ),
    )
    .limit(1);
  if (!row) throw new NotFoundError('Document');
  return toFavorite(row as SummaryRow & { favPosition: number; favCreatedAt: Date });
}

export async function removeFavorite(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const removed = await tx
      .delete(fav)
      .where(
        and(
          eq(fav.userId, org.subject.userId),
          eq(fav.organizationId, org.id),
          eq(fav.documentId, documentId),
        ),
      )
      .returning({ documentId: fav.documentId });
    if (removed.length > 0) {
      publishToUser(ctx, hooks, org.id, org.subject.userId, 'document.favorites_changed', {
        documentId,
        change: 'removed',
      });
    }
  });
}

/** Reorder: place a favorite right after `afterId` (null = first). */
export async function moveFavorite(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
  afterId: string | null,
): Promise<Favorite[]> {
  await inTransaction(ctx, async (tx, hooks) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`doc-fav:${org.id}:${org.subject.userId}`}, 0))`,
    );
    const list = await tx
      .select({ documentId: fav.documentId, position: fav.position })
      .from(fav)
      .where(and(eq(fav.userId, org.subject.userId), eq(fav.organizationId, org.id)))
      .orderBy(asc(fav.position), asc(fav.createdAt));
    if (!list.some((f) => f.documentId === documentId)) throw new NotFoundError('Favorite');
    if (afterId === documentId) {
      throw new AppError('unprocessable', 'A favorite cannot be placed after itself');
    }
    const others = list.filter((f) => f.documentId !== documentId);
    const index = afterId === null ? -1 : others.findIndex((f) => f.documentId === afterId);
    if (afterId !== null && index === -1) throw new NotFoundError('Favorite');
    const before = index >= 0 ? others[index]!.position : null;
    const after = others[index + 1]?.position ?? null;
    if (needsRebalance(before, after) || (before !== null && after !== null && before === after)) {
      const ordered = [...others];
      ordered.splice(index + 1, 0, { documentId, position: 0 });
      for (const [i, f] of ordered.entries()) {
        await tx
          .update(fav)
          .set({ position: i + 1 })
          .where(and(eq(fav.userId, org.subject.userId), eq(fav.documentId, f.documentId)));
      }
    } else {
      await tx
        .update(fav)
        .set({ position: positionBetween(before, after) })
        .where(and(eq(fav.userId, org.subject.userId), eq(fav.documentId, documentId)));
    }
    publishToUser(ctx, hooks, org.id, org.subject.userId, 'document.favorites_changed', {
      documentId,
      change: 'moved',
    });
  });
  return listFavorites(ctx, org);
}

// ------------------------------------------------------------------------------ recents

/**
 * "Recently viewed" is per-user, best-effort state: a capped Redis sorted set
 * (score = view time). Losing it is harmless; access is re-checked on every read.
 */
const RECENT_MAX = 50;
const RECENT_TTL_SECONDS = 90 * 24 * 3600;
const recentKey = (orgId: string, userId: string) => `docs:recent:${orgId}:${userId}`;

export async function recordRecentView(
  ctx: AppContext,
  org: OrgContext,
  documentId: string,
): Promise<void> {
  const key = recentKey(org.id, org.subject.userId);
  try {
    await ctx.redis
      .multi()
      .zadd(key, ctx.clock.now().getTime(), documentId)
      .zremrangebyrank(key, 0, -(RECENT_MAX + 1))
      .expire(key, RECENT_TTL_SECONDS)
      .exec();
  } catch (err) {
    ctx.logger.warn({ err }, 'recording a recent document failed');
  }
}

export async function listRecent(
  ctx: AppContext,
  org: OrgContext,
  limit: number,
): Promise<documentsContract.RecentDocument[]> {
  let raw: string[];
  try {
    raw = await ctx.redis.zrevrange(
      recentKey(org.id, org.subject.userId),
      0,
      RECENT_MAX - 1,
      'WITHSCORES',
    );
  } catch (err) {
    ctx.logger.warn({ err }, 'reading recent documents failed');
    return [];
  }
  const viewedAt = new Map<string, number>();
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const id = raw[i]!;
    if (isUuid(id)) viewedAt.set(id, Number(raw[i + 1]));
  }
  if (viewedAt.size === 0) return [];
  const spaces = await readableSpaceIds(ctx.db, org);
  if (spaces.length === 0) return [];
  const rows = await ctx.db
    .select(summarySelect)
    .from(d)
    .where(
      and(
        eq(d.organizationId, org.id),
        inArray(d.id, [...viewedAt.keys()]),
        inArray(d.spaceId, spaces),
        isNull(d.archivedAt),
      ),
    );
  return (rows as SummaryRow[])
    .sort((a, b) => viewedAt.get(b.id)! - viewedAt.get(a.id)! || (a.id < b.id ? -1 : 1))
    .slice(0, limit)
    .map((r) => ({ ...toSummary(r), viewedAt: new Date(viewedAt.get(r.id)!).toISOString() }));
}
