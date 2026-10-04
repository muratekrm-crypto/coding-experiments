import { Prisma, type DbOrTx } from '@nexus/db';
import { keyBetween, type SpaceRole, type Visibility } from '@nexus/shared';
import { richTextToPlainText, type RichTextDoc } from '@nexus/shared/rich-text';
import type { Cover, DocumentDetail, DocumentSummary, SpaceDto } from '@nexus/shared/schemas';
import { assertCan, canDo, spaceAttrs, spaceVisibilityWhere } from '../authz.js';
import { replaceDocumentContent } from '../collab/persistence.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { ConflictError, NotFoundError, ValidationError, VersionConflictError } from '../errors.js';
import { realtimeEvent, recordEvent, transact } from '../events.js';
import { asJson, iso, isoOrNull, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { recordActivity } from './activity.js';
import { isUniqueViolation } from '@nexus/db';

const SPACE_SELECT = (userId: string) =>
  ({
    id: true,
    name: true,
    description: true,
    icon: true,
    visibility: true,
    createdById: true,
    createdAt: true,
    archivedAt: true,
    members: { where: { userId }, select: { userId: true, role: true } },
  }) as const;

type SpaceRow = Prisma.SpaceGetPayload<{ select: ReturnType<typeof SPACE_SELECT> }>;

function spaceDto(s: SpaceRow): SpaceDto {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    icon: s.icon,
    visibility: s.visibility,
    createdAt: iso(s.createdAt),
    viewerRole: s.members[0]?.role ?? null,
    archivedAt: isoOrNull(s.archivedAt),
  };
}

export async function loadSpace(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  db: DbOrTx = deps.db,
): Promise<SpaceRow> {
  const space = await db.space.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: SPACE_SELECT(ctx.principal.userId),
  });
  if (!space) throw new NotFoundError('Space');
  assertCan(
    ctx.principal,
    'read',
    { kind: 'space', space: spaceAttrs(space, ctx.principal.userId) },
    'Space',
  );
  return space;
}

export async function listSpaces(deps: CoreDeps, ctx: OrgContext): Promise<SpaceDto[]> {
  const rows = await deps.db.space.findMany({
    where: { ...spaceVisibilityWhere(ctx.principal), archivedAt: null },
    orderBy: { name: 'asc' },
    select: SPACE_SELECT(ctx.principal.userId),
  });
  return rows.map(spaceDto);
}

export async function createSpace(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    description?: string | undefined;
    icon?: string | null | undefined;
    visibility: Visibility;
  },
): Promise<SpaceDto> {
  assertCan(ctx.principal, 'create', { kind: 'space' }, 'Space');
  const space = await transact(deps.db, async (tx) => {
    const s = await tx.space.create({
      data: {
        organizationId: ctx.orgId,
        name: input.name,
        description: input.description ?? null,
        icon: input.icon ?? null,
        visibility: input.visibility,
        createdById: ctx.principal.userId,
      },
      select: { id: true },
    });
    // The creator administers the space (and is the first member of a private one).
    await tx.spaceMember.create({
      data: {
        organizationId: ctx.orgId,
        spaceId: s.id,
        userId: ctx.principal.userId,
        role: 'ADMIN',
      },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'space',
      entityId: s.id,
      action: 'space.created',
    });
    return s;
  });
  return spaceDto(await loadSpace(deps, ctx, space.id));
}

export async function updateSpace(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    description?: string | null | undefined;
    icon?: string | null | undefined;
    visibility?: Visibility | undefined;
  },
): Promise<SpaceDto> {
  const space = await loadSpace(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'space', space: spaceAttrs(space, ctx.principal.userId) },
    'Space',
  );
  await deps.db.space.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
    },
  });
  if (input.visibility && input.visibility !== space.visibility)
    await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: 'all' });
  return spaceDto(await loadSpace(deps, ctx, id));
}

export async function setSpaceArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  archived: boolean,
): Promise<SpaceDto> {
  const space = await loadSpace(deps, ctx, id);
  assertCan(
    ctx.principal,
    'administer',
    { kind: 'space', space: spaceAttrs(space, ctx.principal.userId) },
    'Space',
  );
  await deps.db.space.update({ where: { id }, data: { archivedAt: archived ? deps.now() : null } });
  return spaceDto(await loadSpace(deps, ctx, id));
}

export async function listSpaceMembers(deps: CoreDeps, ctx: OrgContext, id: string) {
  await loadSpace(deps, ctx, id);
  const rows = await deps.db.spaceMember.findMany({
    where: { spaceId: id },
    select: {
      role: true,
      createdAt: true,
      membership: { select: { user: { select: USER_SUMMARY_SELECT } } },
    },
  });
  return rows.map((r) => ({
    user: userSummary(r.membership.user),
    role: r.role,
    joinedAt: iso(r.createdAt),
  }));
}

export async function setSpaceMember(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  userId: string,
  role: SpaceRole | null,
) {
  const space = await loadSpace(deps, ctx, id);
  assertCan(
    ctx.principal,
    'administer',
    { kind: 'space', space: spaceAttrs(space, ctx.principal.userId) },
    'Space',
  );
  if (role === null) {
    await deps.db.spaceMember.deleteMany({ where: { spaceId: id, userId } });
  } else {
    const member = await deps.db.membership.findUnique({
      where: { organizationId_userId: { organizationId: ctx.orgId, userId } },
      select: { id: true },
    });
    if (!member) throw new NotFoundError('Member');
    await deps.db.spaceMember.upsert({
      where: { spaceId_userId: { spaceId: id, userId } },
      create: { organizationId: ctx.orgId, spaceId: id, userId, role },
      update: { role },
    });
  }
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: [userId] });
  return listSpaceMembers(deps, ctx, id);
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

const DOC_SUMMARY_SELECT = {
  id: true,
  spaceId: true,
  parentId: true,
  kind: true,
  title: true,
  icon: true,
  sortOrder: true,
  projectId: true,
  updatedAt: true,
  archivedAt: true,
  database: { select: { id: true } },
  _count: { select: { children: { where: { deletedAt: null, archivedAt: null } } } },
} as const;

type DocSummaryRow = Prisma.DocumentGetPayload<{ select: typeof DOC_SUMMARY_SELECT }>;

function docSummary(d: DocSummaryRow): DocumentSummary {
  return {
    id: d.id,
    spaceId: d.spaceId,
    parentId: d.parentId,
    kind: d.kind,
    title: d.title,
    icon: d.icon,
    sortOrder: d.sortOrder,
    hasChildren: d._count.children > 0,
    projectId: d.projectId,
    updatedAt: iso(d.updatedAt),
    archivedAt: isoOrNull(d.archivedAt),
    databaseId: d.database?.id ?? null,
  };
}

/** Loads a document and its space; enforces read access. */
export async function loadDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  options: { includeDeleted?: boolean; db?: DbOrTx } = {},
) {
  const db = options.db ?? deps.db;
  const doc = await db.document.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: {
      id: true,
      spaceId: true,
      parentId: true,
      title: true,
      createdById: true,
      deletedAt: true,
      archivedAt: true,
      version: true,
      kind: true,
      space: { select: SPACE_SELECT(ctx.principal.userId) },
    },
  });
  if (!doc || (doc.deletedAt && !options.includeDeleted)) throw new NotFoundError('Document');
  const space = spaceAttrs(doc.space, ctx.principal.userId);
  assertCan(
    ctx.principal,
    'read',
    { kind: 'document', space, document: { createdById: doc.createdById } },
    'Document',
  );
  return { ...doc, spaceRef: space };
}

export async function listDocuments(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    spaceId?: string | undefined;
    parentId?: string | undefined;
    projectId?: string | undefined;
    archived: boolean;
    sort?: 'tree' | 'updated' | undefined;
    limit: number;
  },
): Promise<DocumentSummary[]> {
  if (q.spaceId) await loadSpace(deps, ctx, q.spaceId);
  const spaceIds = q.spaceId
    ? [q.spaceId]
    : (
        await deps.db.space.findMany({
          where: spaceVisibilityWhere(ctx.principal),
          select: { id: true },
        })
      ).map((s) => s.id);
  const rows = await deps.db.document.findMany({
    where: {
      organizationId: ctx.orgId,
      spaceId: { in: spaceIds },
      deletedAt: null,
      ...(q.archived ? { archivedAt: { not: null } } : { archivedAt: null }),
      ...(q.parentId === 'root' ? { parentId: null } : q.parentId ? { parentId: q.parentId } : {}),
      ...(q.projectId ? { projectId: q.projectId } : {}),
    },
    orderBy:
      q.sort === 'updated'
        ? [{ updatedAt: 'desc' }, { id: 'asc' }]
        : [{ sortOrder: 'asc' }, { id: 'asc' }],
    take: q.limit,
    select: DOC_SUMMARY_SELECT,
  });
  return rows.map(docSummary);
}

async function breadcrumbs(db: DbOrTx, startParentId: string | null) {
  const out: { id: string; title: string; icon: string | null }[] = [];
  let cursor = startParentId;
  for (let i = 0; cursor && i < 20; i++) {
    const d: { id: string; title: string; icon: string | null; parentId: string | null } | null =
      await db.document.findUnique({
        where: { id: cursor },
        select: { id: true, title: true, icon: true, parentId: true },
      });
    if (!d) break;
    out.unshift({ id: d.id, title: d.title, icon: d.icon });
    cursor = d.parentId;
  }
  return out;
}

export async function getDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<DocumentDetail> {
  const base = await loadDocument(deps, ctx, id);
  const row = await deps.db.document.findUniqueOrThrow({
    where: { id },
    select: {
      ...DOC_SUMMARY_SELECT,
      content: true,
      cover: true,
      createdAt: true,
      version: true,
      createdBy: { select: USER_SUMMARY_SELECT },
      lastEditedBy: { select: USER_SUMMARY_SELECT },
      favorites: { where: { userId: ctx.principal.userId }, select: { id: true } },
    },
  });
  const ref = {
    kind: 'document' as const,
    space: base.spaceRef,
    document: { createdById: base.createdById },
  };
  return {
    ...docSummary(row),
    content: row.content ?? null,
    cover: (row.cover as Cover | null) ?? null,
    createdBy: userSummary(row.createdBy),
    lastEditedBy: userSummary(row.lastEditedBy),
    createdAt: iso(row.createdAt),
    version: row.version,
    isFavorite: row.favorites.length > 0,
    breadcrumbs: await breadcrumbs(deps.db, row.parentId),
    viewerPermissions: {
      update: canDo(ctx.principal, 'update', ref),
      delete: canDo(ctx.principal, 'delete', ref),
      comment: canDo(ctx.principal, 'create', {
        kind: 'comment',
        parent: { kind: 'document', space: base.spaceRef },
      }),
    },
  };
}

async function siblingKey(
  db: DbOrTx,
  spaceId: string,
  parentId: string | null,
  afterId: string | null | undefined,
  beforeId?: string | null,
): Promise<string> {
  const where = { spaceId, parentId, deletedAt: null };
  if (afterId) {
    const after = await db.document.findFirst({
      where: { ...where, id: afterId },
      select: { sortOrder: true },
    });
    if (!after)
      throw new ValidationError('Unknown sibling', [
        { path: ['afterId'], message: 'Not a sibling in the target location' },
      ]);
    const next = await db.document.findFirst({
      where: { ...where, sortOrder: { gt: after.sortOrder } },
      orderBy: { sortOrder: 'asc' },
      select: { sortOrder: true },
    });
    return keyBetween(after.sortOrder, next?.sortOrder ?? null);
  }
  if (beforeId) {
    const before = await db.document.findFirst({
      where: { ...where, id: beforeId },
      select: { sortOrder: true },
    });
    if (!before)
      throw new ValidationError('Unknown sibling', [
        { path: ['beforeId'], message: 'Not a sibling in the target location' },
      ]);
    const prev = await db.document.findFirst({
      where: { ...where, sortOrder: { lt: before.sortOrder } },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    return keyBetween(prev?.sortOrder ?? null, before.sortOrder);
  }
  const last = await db.document.findFirst({
    where,
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  return keyBetween(last?.sortOrder ?? null, null);
}

export async function createDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    spaceId: string;
    parentId?: string | null | undefined;
    title: string;
    icon?: string | null | undefined;
    content?: RichTextDoc | undefined;
    projectId?: string | null | undefined;
    afterId?: string | null | undefined;
  },
  kind: 'PAGE' | 'DATABASE' = 'PAGE',
): Promise<DocumentDetail> {
  const space = await loadSpace(deps, ctx, input.spaceId);
  assertCan(
    ctx.principal,
    'create',
    { kind: 'document', space: spaceAttrs(space, ctx.principal.userId) },
    'Document',
  );
  const id = await transact(deps.db, async (tx, uow) => {
    if (input.parentId) {
      const parent = await tx.document.findFirst({
        where: {
          id: input.parentId,
          organizationId: ctx.orgId,
          spaceId: input.spaceId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!parent)
        throw new ValidationError('Unknown parent page', [
          { path: ['parentId'], message: 'Parent must be a page in the same space' },
        ]);
    }
    if (input.projectId) {
      const project = await tx.project.findFirst({
        where: { id: input.projectId, organizationId: ctx.orgId, deletedAt: null },
        select: { id: true },
      });
      if (!project)
        throw new ValidationError('Unknown project', [
          { path: ['projectId'], message: 'Project does not exist' },
        ]);
    }
    const content = input.content ?? { type: 'doc', content: [] };
    const doc = await tx.document.create({
      data: {
        organizationId: ctx.orgId,
        spaceId: input.spaceId,
        parentId: input.parentId ?? null,
        kind,
        title: input.title,
        icon: input.icon ?? null,
        content: asJson(content),
        contentText: richTextToPlainText(content),
        sortOrder: await siblingKey(tx, input.spaceId, input.parentId ?? null, input.afterId),
        projectId: input.projectId ?? null,
        createdById: ctx.principal.userId,
        lastEditedById: ctx.principal.userId,
      },
      select: { id: true },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'document',
      entityId: doc.id,
      action: 'document.created',
      metadata: { title: input.title },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'document.created',
      entityType: 'document',
      entityId: doc.id,
      payload: { title: input.title, spaceId: input.spaceId, kind },
    });
    const event = realtimeEvent(
      'document.tree_changed',
      ctx.orgId,
      ctx.actor.userId,
      { spaceId: input.spaceId, documentId: doc.id },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`org:${ctx.orgId}`, event));
    return doc.id;
  });
  return getDocument(deps, ctx, id);
}

export async function updateDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    title?: string | undefined;
    icon?: string | null | undefined;
    cover?: Cover | null | undefined;
    content?: RichTextDoc | undefined;
    projectId?: string | null | undefined;
    expectedVersion?: number | undefined;
  },
): Promise<DocumentDetail> {
  const doc = await loadDocument(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  if (input.expectedVersion !== undefined && input.expectedVersion !== doc.version)
    throw new VersionConflictError(doc.version);
  if (input.projectId) {
    const project = await deps.db.project.findFirst({
      where: { id: input.projectId, organizationId: ctx.orgId, deletedAt: null },
      select: { id: true },
    });
    if (!project)
      throw new ValidationError('Unknown project', [
        { path: ['projectId'], message: 'Project does not exist' },
      ]);
  }
  const meta = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.icon !== undefined ? { icon: input.icon } : {}),
    ...(input.cover !== undefined
      ? { cover: input.cover === null ? Prisma.DbNull : asJson(input.cover) }
      : {}),
    ...(input.projectId !== undefined ? { projectId: input.projectId } : {}),
  };
  if (Object.keys(meta).length) {
    await transact(deps.db, async (tx, uow) => {
      await tx.document.update({
        where: { id },
        data: { ...meta, lastEditedById: ctx.principal.userId, version: { increment: 1 } },
      });
      if (input.title !== undefined && input.title !== doc.title) {
        await recordActivity(tx, {
          orgId: ctx.orgId,
          actor: ctx.actor,
          entityType: 'document',
          entityId: id,
          action: 'document.renamed',
          changes: { title: { from: doc.title, to: input.title } },
        });
      }
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'document.updated',
        entityType: 'document',
        entityId: id,
        payload: { fields: Object.keys(meta) },
      });
      const event = realtimeEvent(
        'document.updated',
        ctx.orgId,
        ctx.actor.userId,
        // spaceId lets the realtime gateway deliver this only to readers of the space.
        {
          documentId: id,
          spaceId: doc.spaceId,
          fields: Object.keys(meta),
          title: input.title,
          icon: input.icon,
        },
        deps.now(),
      );
      uow.afterCommit(() =>
        Promise.all([
          deps.realtime.publish(`document:${id}`, event),
          deps.realtime.publish(`org:${ctx.orgId}`, event),
        ]).then(() => undefined),
      );
    });
  }
  if (input.content !== undefined) await replaceContent(deps, ctx, id, input.content, 'MANUAL');
  return getDocument(deps, ctx, id);
}

/** Replaces content through the CRDT layer so live editors converge (REST edits, restores). */
async function replaceContent(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  content: RichTextDoc,
  reason: 'MANUAL' | 'RESTORE',
): Promise<void> {
  await snapshotVersion(deps, ctx, id, reason, null);
  const replaced = await replaceDocumentContent(
    deps.db,
    ctx.orgId,
    id,
    content,
    ctx.principal.userId,
  );
  if (!replaced) throw new NotFoundError('Document');
  await recordEvent(deps.db, ctx.orgId, ctx.actor, {
    type: 'document.updated',
    entityType: 'document',
    entityId: id,
    payload: { fields: ['content'] },
  });
  await deps.realtime.publish(
    `document:${id}`,
    realtimeEvent(
      'doc.update',
      ctx.orgId,
      ctx.actor.userId,
      { documentId: id, update: Buffer.from(replaced.update).toString('base64') },
      deps.now(),
    ),
  );
}

/** Prevents moving a page into its own subtree. */
async function assertNotDescendant(db: DbOrTx, docId: string, newParentId: string): Promise<void> {
  const rows = await db.$queryRaw<{ found: boolean }[]>(Prisma.sql`
    WITH RECURSIVE ancestors(id, parent_id, depth) AS (
      SELECT id, parent_id, 0 FROM documents WHERE id = ${newParentId}::uuid
      UNION ALL
      SELECT d.id, d.parent_id, a.depth + 1 FROM documents d JOIN ancestors a ON d.id = a.parent_id WHERE a.depth < 100
    ) SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = ${docId}::uuid) AS found`);
  if (rows[0]?.found)
    throw new ValidationError('A page cannot be moved inside itself', [
      { path: ['parentId'], message: 'Cycle' },
    ]);
}

export async function moveDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    spaceId?: string | undefined;
    parentId: string | null;
    afterId?: string | null | undefined;
    beforeId?: string | null | undefined;
  },
): Promise<DocumentDetail> {
  const doc = await loadDocument(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  const targetSpaceId = input.spaceId ?? doc.spaceId;
  if (targetSpaceId !== doc.spaceId) {
    const target = await loadSpace(deps, ctx, targetSpaceId);
    assertCan(
      ctx.principal,
      'create',
      { kind: 'document', space: spaceAttrs(target, ctx.principal.userId) },
      'Space',
    );
  }
  await transact(deps.db, async (tx, uow) => {
    if (input.parentId) {
      const parent = await tx.document.findFirst({
        where: {
          id: input.parentId,
          organizationId: ctx.orgId,
          spaceId: targetSpaceId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!parent)
        throw new ValidationError('Unknown parent page', [
          { path: ['parentId'], message: 'Parent must be a page in the target space' },
        ]);
      await assertNotDescendant(tx, id, input.parentId);
    }
    const sortOrder = await siblingKey(
      tx,
      targetSpaceId,
      input.parentId,
      input.afterId,
      input.beforeId,
    );
    await tx.document.update({
      where: { id },
      data: { parentId: input.parentId, spaceId: targetSpaceId, sortOrder },
    });
    if (targetSpaceId !== doc.spaceId) {
      // Descendants follow their root into the new space.
      await tx.$executeRaw(Prisma.sql`
        WITH RECURSIVE sub(id) AS (
          SELECT id FROM documents WHERE parent_id = ${id}::uuid
          UNION ALL SELECT d.id FROM documents d JOIN sub ON d.parent_id = sub.id
        ) UPDATE documents SET space_id = ${targetSpaceId}::uuid WHERE id IN (SELECT id FROM sub)`);
    }
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'document',
      entityId: id,
      action: 'document.moved',
      changes: {
        parentId: { from: doc.parentId, to: input.parentId },
        spaceId: { from: doc.spaceId, to: targetSpaceId },
      },
    });
    // Readers of each affected space are told separately (someone may see only one).
    for (const spaceId of new Set([doc.spaceId, targetSpaceId])) {
      const event = realtimeEvent(
        'document.tree_changed',
        ctx.orgId,
        ctx.actor.userId,
        { spaceId, documentId: id },
        deps.now(),
      );
      uow.afterCommit(() => deps.realtime.publish(`org:${ctx.orgId}`, event));
    }
  });
  if (targetSpaceId !== doc.spaceId) {
    // The search index stores each page's space for access filtering: re-index the subtree.
    const moved = await subtreeIds(deps.db, id);
    for (const docId of moved) {
      await deps.search
        .indexEntity(ctx.orgId, 'DOCUMENT', docId)
        .catch((err: unknown) =>
          deps.logger.warn({ err, docId }, 'search reindex after move failed'),
        );
    }
  }
  return getDocument(deps, ctx, id);
}

export async function duplicateDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<DocumentDetail> {
  const doc = await loadDocument(deps, ctx, id);
  if (doc.kind === 'DATABASE') throw new ConflictError('Databases cannot be duplicated yet');
  assertCan(ctx.principal, 'create', { kind: 'document', space: doc.spaceRef }, 'Document');
  const source = await deps.db.document.findUniqueOrThrow({
    where: { id },
    select: {
      title: true,
      icon: true,
      content: true,
      cover: true,
      projectId: true,
      sortOrder: true,
    },
  });
  const created = await createDocument(deps, ctx, {
    spaceId: doc.spaceId,
    parentId: doc.parentId,
    title: `${source.title || 'Untitled'} (copy)`.slice(0, 500),
    icon: source.icon,
    content: (source.content as RichTextDoc | null) ?? undefined,
    projectId: source.projectId,
    afterId: id,
  });
  return created;
}

async function subtreeIds(db: DbOrTx, rootId: string): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    WITH RECURSIVE sub(id) AS (
      SELECT ${rootId}::uuid
      UNION ALL SELECT d.id FROM documents d JOIN sub ON d.parent_id = sub.id
    ) SELECT id FROM sub`);
  return rows.map((r) => r.id);
}

export async function setDocumentArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  archived: boolean,
): Promise<DocumentDetail> {
  const doc = await loadDocument(deps, ctx, id);
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  await transact(deps.db, async (tx, uow) => {
    const ids = await subtreeIds(tx, id);
    await tx.document.updateMany({
      where: { id: { in: ids } },
      data: { archivedAt: archived ? deps.now() : null },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'document',
      entityId: id,
      action: archived ? 'document.archived' : 'document.restored',
      metadata: { pages: ids.length },
    });
    const event = realtimeEvent(
      'document.tree_changed',
      ctx.orgId,
      ctx.actor.userId,
      { spaceId: doc.spaceId, documentId: id },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`org:${ctx.orgId}`, event));
  });
  return getDocument(deps, ctx, id);
}

/** Moves a page (and its subtree) to the trash; purged after the retention period. */
export async function deleteDocument(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const doc = await loadDocument(deps, ctx, id);
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  await transact(deps.db, async (tx, uow) => {
    const ids = await subtreeIds(tx, id);
    await tx.document.updateMany({
      where: { id: { in: ids }, deletedAt: null },
      data: { deletedAt: deps.now() },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'document',
      entityId: id,
      action: 'document.deleted',
      metadata: { pages: ids.length },
    });
    for (const docId of ids)
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'document.deleted',
        entityType: 'document',
        entityId: docId,
        payload: {},
      });
    const event = realtimeEvent(
      'document.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { spaceId: doc.spaceId, documentId: id },
      deps.now(),
    );
    uow.afterCommit(() =>
      Promise.all([
        deps.realtime.publish(`org:${ctx.orgId}`, event),
        deps.realtime.publish(`document:${id}`, event),
      ]).then(() => undefined),
    );
  });
}

export async function restoreDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<DocumentDetail> {
  const doc = await loadDocument(deps, ctx, id, { includeDeleted: true });
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  await transact(deps.db, async (tx) => {
    const ids = await subtreeIds(tx, id);
    await tx.document.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
    // A restored page whose parent is still in the trash moves to the space root.
    if (doc.parentId) {
      const parent = await tx.document.findUnique({
        where: { id: doc.parentId },
        select: { deletedAt: true },
      });
      if (!parent || parent.deletedAt)
        await tx.document.update({ where: { id }, data: { parentId: null } });
    }
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'document',
      entityId: id,
      action: 'document.restored_from_trash',
    });
  });
  deps.search.reindexOrganization(ctx.orgId).catch(() => undefined);
  return getDocument(deps, ctx, id);
}

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

export async function snapshotVersion(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  reason: 'AUTOSAVE' | 'MANUAL' | 'RESTORE',
  label: string | null,
): Promise<void> {
  const doc = await deps.db.document.findUniqueOrThrow({
    where: { id },
    select: { title: true, content: true, ydocState: true },
  });
  const last = await deps.db.documentVersion.findFirst({
    where: { documentId: id },
    orderBy: { version: 'desc' },
    select: { version: true, content: true },
  });
  if (reason === 'AUTOSAVE' && last && JSON.stringify(last.content) === JSON.stringify(doc.content))
    return;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await deps.db.documentVersion.create({
        data: {
          organizationId: ctx.orgId,
          documentId: id,
          version: (last?.version ?? 0) + 1 + attempt,
          title: doc.title,
          content: asJson(doc.content ?? { type: 'doc', content: [] }),
          ydocState: doc.ydocState,
          label,
          reason,
          createdById: ctx.principal.userId,
        },
      });
      return;
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
    }
  }
}

export async function listVersions(deps: CoreDeps, ctx: OrgContext, id: string) {
  await loadDocument(deps, ctx, id);
  const rows = await deps.db.documentVersion.findMany({
    where: { documentId: id },
    orderBy: { version: 'desc' },
    take: 200,
    select: {
      id: true,
      version: true,
      title: true,
      label: true,
      reason: true,
      createdAt: true,
      createdBy: { select: USER_SUMMARY_SELECT },
    },
  });
  return rows.map((v) => ({
    id: v.id,
    version: v.version,
    title: v.title,
    label: v.label,
    reason: v.reason,
    createdBy: userSummary(v.createdBy),
    createdAt: iso(v.createdAt),
  }));
}

export async function createManualVersion(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  label: string | undefined,
) {
  const doc = await loadDocument(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  await snapshotVersion(deps, ctx, id, 'MANUAL', label ?? null);
  return listVersions(deps, ctx, id);
}

export async function getVersion(deps: CoreDeps, ctx: OrgContext, id: string, versionId: string) {
  await loadDocument(deps, ctx, id);
  const v = await deps.db.documentVersion.findFirst({
    where: { id: versionId, documentId: id, organizationId: ctx.orgId },
    select: {
      id: true,
      version: true,
      title: true,
      content: true,
      reason: true,
      label: true,
      createdAt: true,
    },
  });
  if (!v) throw new NotFoundError('Version');
  return { ...v, createdAt: iso(v.createdAt) };
}

export async function restoreVersion(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  versionId: string,
): Promise<DocumentDetail> {
  const doc = await loadDocument(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'document', space: doc.spaceRef, document: { createdById: doc.createdById } },
    'Document',
  );
  const v = await deps.db.documentVersion.findFirst({
    where: { id: versionId, documentId: id, organizationId: ctx.orgId },
    select: { title: true, content: true, version: true },
  });
  if (!v) throw new NotFoundError('Version');
  await replaceContent(deps, ctx, id, v.content as unknown as RichTextDoc, 'RESTORE');
  if (v.title !== doc.title)
    await deps.db.document.update({ where: { id }, data: { title: v.title } });
  await recordActivity(deps.db, {
    orgId: ctx.orgId,
    actor: ctx.actor,
    entityType: 'document',
    entityId: id,
    action: 'document.version_restored',
    metadata: { version: v.version },
  });
  return getDocument(deps, ctx, id);
}

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

export async function listFavorites(deps: CoreDeps, ctx: OrgContext, orgSlug: string) {
  const rows = await deps.db.favorite.findMany({
    where: { organizationId: ctx.orgId, userId: ctx.principal.userId },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      sortOrder: true,
      document: {
        select: {
          id: true,
          title: true,
          icon: true,
          deletedAt: true,
          createdById: true,
          space: { select: SPACE_SELECT(ctx.principal.userId) },
        },
      },
      project: { select: { id: true, name: true, icon: true, deletedAt: true } },
      issue: {
        select: {
          id: true,
          number: true,
          title: true,
          deletedAt: true,
          team: { select: { key: true } },
        },
      },
      view: { select: { id: true, name: true } },
      channel: { select: { id: true, name: true, type: true } },
    },
  });
  const out = [];
  for (const f of rows) {
    if (
      f.document &&
      !f.document.deletedAt &&
      canDo(ctx.principal, 'read', {
        kind: 'document',
        space: spaceAttrs(f.document.space, ctx.principal.userId),
      })
    ) {
      out.push({
        id: f.id,
        targetType: 'DOCUMENT' as const,
        targetId: f.document.id,
        title: f.document.title || 'Untitled',
        icon: f.document.icon,
        href: `/${orgSlug}/docs/${f.document.id}`,
        sortOrder: f.sortOrder,
      });
    } else if (f.project && !f.project.deletedAt) {
      out.push({
        id: f.id,
        targetType: 'PROJECT' as const,
        targetId: f.project.id,
        title: f.project.name,
        icon: f.project.icon,
        href: `/${orgSlug}/project/${f.project.id}`,
        sortOrder: f.sortOrder,
      });
    } else if (f.issue && !f.issue.deletedAt) {
      const identifier = `${f.issue.team.key}-${f.issue.number}`;
      out.push({
        id: f.id,
        targetType: 'ISSUE' as const,
        targetId: f.issue.id,
        title: `${identifier} ${f.issue.title}`,
        icon: null,
        href: `/${orgSlug}/issue/${identifier}`,
        sortOrder: f.sortOrder,
      });
    } else if (f.view) {
      out.push({
        id: f.id,
        targetType: 'VIEW' as const,
        targetId: f.view.id,
        title: f.view.name,
        icon: null,
        href: `/${orgSlug}/views/${f.view.id}`,
        sortOrder: f.sortOrder,
      });
    } else if (f.channel) {
      out.push({
        id: f.id,
        targetType: 'CHANNEL' as const,
        targetId: f.channel.id,
        title: f.channel.name ? `#${f.channel.name}` : 'Direct message',
        icon: null,
        href: `/${orgSlug}/chat/${f.channel.id}`,
        sortOrder: f.sortOrder,
      });
    }
  }
  return out;
}

export async function addFavorite(
  deps: CoreDeps,
  ctx: OrgContext,
  orgSlug: string,
  target: {
    documentId?: string | undefined;
    projectId?: string | undefined;
    issueId?: string | undefined;
    viewId?: string | undefined;
    channelId?: string | undefined;
  },
) {
  // Validate the target exists in this org and is readable; ids from other tenants fail here.
  if (target.documentId) await loadDocument(deps, ctx, target.documentId);
  if (target.projectId) {
    const { loadProject } = await import('./projects.js');
    await loadProject(deps, ctx, target.projectId);
  }
  if (target.issueId) {
    const { resolveIssue } = await import('./issues/common.js');
    await resolveIssue(deps, ctx, target.issueId);
  }
  if (target.viewId) {
    const view = await deps.db.savedView.findFirst({
      where: {
        id: target.viewId,
        organizationId: ctx.orgId,
        OR: [{ ownerId: ctx.principal.userId }, { shared: true }],
      },
      select: { id: true },
    });
    if (!view) throw new NotFoundError('View');
  }
  if (target.channelId) {
    const member = await deps.db.channelMember.findFirst({
      where: {
        channelId: target.channelId,
        userId: ctx.principal.userId,
        organizationId: ctx.orgId,
      },
      select: { id: true },
    });
    if (!member) throw new NotFoundError('Channel');
  }
  const last = await deps.db.favorite.findFirst({
    where: { organizationId: ctx.orgId, userId: ctx.principal.userId },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  try {
    await deps.db.favorite.create({
      data: {
        organizationId: ctx.orgId,
        userId: ctx.principal.userId,
        ...target,
        sortOrder: keyBetween(last?.sortOrder ?? null, null),
      },
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err; // already a favorite: idempotent
  }
  return listFavorites(deps, ctx, orgSlug);
}

export async function removeFavorite(
  deps: CoreDeps,
  ctx: OrgContext,
  favoriteId: string,
): Promise<void> {
  const res = await deps.db.favorite.deleteMany({
    where: { id: favoriteId, organizationId: ctx.orgId, userId: ctx.principal.userId },
  });
  if (res.count === 0) throw new NotFoundError('Favorite');
}
