import { Prisma } from '@nexus/db';
import {
  databaseViewConfigSchema,
  encodeCursor,
  keyBetween,
  parsePropertyConfig,
  validateFilter,
  validatePropertyValue,
  type DatabaseFilter,
  type DatabasePropertyLike,
  type DatabasePropertyType,
  type DatabaseSort,
  type DatabaseViewConfig,
} from '@nexus/shared';
import type {
  DatabaseDto,
  DatabasePropertyDto,
  DatabaseRowDto,
  DatabaseViewDto,
} from '@nexus/shared/schemas';
import { canDo } from '../authz.js';
import type { OrgContext } from '../context.js';
import { orderBySql, whereSql } from '../databases/filter-sql.js';
import type { CoreDeps } from '../deps.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  VersionConflictError,
} from '../errors.js';
import { realtimeEvent, recordEvent, transact } from '../events.js';
import { readCursor } from '../pagination.js';
import { asJson, iso } from '../presenters.js';
import { createDocument, loadDocument } from './docs.js';

/** Loads a database with its page and enforces read access via the page's space. */
async function loadDatabase(deps: CoreDeps, ctx: OrgContext, databaseId: string) {
  const db = await deps.db.database.findFirst({
    where: { id: databaseId, organizationId: ctx.orgId },
    select: { id: true, documentId: true },
  });
  if (!db) throw new NotFoundError('Database');
  const doc = await loadDocument(deps, ctx, db.documentId);
  const canEdit = canDo(ctx.principal, 'update', {
    kind: 'document',
    space: doc.spaceRef,
    document: { createdById: doc.createdById },
  });
  return { ...db, doc, canEdit };
}

function assertEditable(canEdit: boolean): void {
  if (!canEdit) throw new ForbiddenError('You do not have permission to edit this database');
}

async function properties(
  deps: CoreDeps,
  databaseId: string,
): Promise<(DatabasePropertyDto & DatabasePropertyLike)[]> {
  const rows = await deps.db.databaseProperty.findMany({
    where: { databaseId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    config: (p.config ?? {}) as Record<string, unknown>,
    position: p.position,
    isPrimary: p.isPrimary,
  }));
}

function viewDto(v: {
  id: string;
  name: string;
  type: 'TABLE' | 'BOARD';
  config: unknown;
  position: string;
}): DatabaseViewDto {
  return {
    id: v.id,
    name: v.name,
    type: v.type,
    config: databaseViewConfigSchema.parse(v.config ?? {}),
    position: v.position,
  };
}

export async function getDatabase(
  deps: CoreDeps,
  ctx: OrgContext,
  databaseId: string,
): Promise<DatabaseDto> {
  const db = await loadDatabase(deps, ctx, databaseId);
  const [props, views, rowCount, doc] = await Promise.all([
    properties(deps, databaseId),
    deps.db.databaseView.findMany({
      where: { databaseId },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    }),
    deps.db.databaseRow.count({ where: { databaseId, archivedAt: null } }),
    deps.db.document.findUniqueOrThrow({
      where: { id: db.documentId },
      select: { title: true, icon: true },
    }),
  ]);
  return {
    id: db.id,
    documentId: db.documentId,
    title: doc.title,
    icon: doc.icon,
    properties: props,
    views: views.map(viewDto),
    rowCount,
    viewerPermissions: { update: db.canEdit },
  };
}

export async function databaseIdForDocument(
  deps: CoreDeps,
  ctx: OrgContext,
  documentId: string,
): Promise<string> {
  await loadDocument(deps, ctx, documentId);
  const db = await deps.db.database.findFirst({
    where: { documentId, organizationId: ctx.orgId },
    select: { id: true },
  });
  if (!db) throw new NotFoundError('Database');
  return db.id;
}

export async function createDatabase(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    spaceId: string;
    parentId?: string | null | undefined;
    title: string;
    icon?: string | null | undefined;
  },
): Promise<DatabaseDto> {
  const doc = await createDocument(
    deps,
    ctx,
    {
      spaceId: input.spaceId,
      parentId: input.parentId ?? null,
      title: input.title || 'Untitled database',
      icon: input.icon ?? '🗃️',
    },
    'DATABASE',
  );
  const databaseId = await transact(deps.db, async (tx) => {
    const db = await tx.database.create({
      data: { organizationId: ctx.orgId, documentId: doc.id },
      select: { id: true },
    });
    const keys = [keyBetween(null, null)];
    keys.push(keyBetween(keys[0] as string, null));
    keys.push(keyBetween(keys[1] as string, null));
    await tx.databaseProperty.create({
      data: {
        organizationId: ctx.orgId,
        databaseId: db.id,
        name: 'Name',
        type: 'TEXT',
        config: {},
        position: keys[0] as string,
        isPrimary: true,
      },
    });
    await tx.databaseProperty.create({
      data: {
        organizationId: ctx.orgId,
        databaseId: db.id,
        name: 'Status',
        type: 'SELECT',
        config: {
          options: [
            { id: 'todo', name: 'Todo', color: 'gray' },
            { id: 'doing', name: 'In progress', color: 'blue' },
            { id: 'done', name: 'Done', color: 'green' },
          ],
        },
        position: keys[1] as string,
      },
    });
    await tx.databaseProperty.create({
      data: {
        organizationId: ctx.orgId,
        databaseId: db.id,
        name: 'Tags',
        type: 'MULTI_SELECT',
        config: { options: [] },
        position: keys[2] as string,
      },
    });
    await tx.databaseView.create({
      data: {
        organizationId: ctx.orgId,
        databaseId: db.id,
        name: 'Table',
        type: 'TABLE',
        config: asJson(databaseViewConfigSchema.parse({})),
        position: keyBetween(null, null),
      },
    });
    return db.id;
  });
  return getDatabase(deps, ctx, databaseId);
}

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

export async function createProperty(
  deps: CoreDeps,
  ctx: OrgContext,
  databaseId: string,
  input: {
    name: string;
    type: DatabasePropertyType;
    config: Record<string, unknown>;
    afterPropertyId?: string | null | undefined;
  },
): Promise<DatabaseDto> {
  const db = await loadDatabase(deps, ctx, databaseId);
  assertEditable(db.canEdit);
  let config: Record<string, unknown>;
  try {
    config = parsePropertyConfig(input.type, input.config);
  } catch {
    throw new ValidationError('Invalid property configuration', [
      { path: ['config'], message: `Invalid config for ${input.type}` },
    ]);
  }
  const props = await properties(deps, databaseId);
  if (props.length >= 100) throw new ConflictError('A database can have at most 100 properties');
  let position: string;
  if (input.afterPropertyId) {
    const idx = props.findIndex((p) => p.id === input.afterPropertyId);
    if (idx === -1)
      throw new ValidationError('Unknown property', [
        { path: ['afterPropertyId'], message: 'Not found' },
      ]);
    position = keyBetween(props[idx]?.position ?? null, props[idx + 1]?.position ?? null);
  } else {
    position = keyBetween(props[props.length - 1]?.position ?? null, null);
  }
  await deps.db.databaseProperty.create({
    data: {
      organizationId: ctx.orgId,
      databaseId,
      name: input.name,
      type: input.type,
      config: asJson(config),
      position,
    },
  });
  await publishDbChange(deps, ctx, db.documentId, 'database.schema_changed', { databaseId });
  return getDatabase(deps, ctx, databaseId);
}

async function loadProperty(deps: CoreDeps, ctx: OrgContext, propertyId: string) {
  const prop = await deps.db.databaseProperty.findFirst({
    where: { id: propertyId, organizationId: ctx.orgId },
  });
  if (!prop) throw new NotFoundError('Property');
  const db = await loadDatabase(deps, ctx, prop.databaseId);
  assertEditable(db.canEdit);
  return { prop, db };
}

export async function updateProperty(
  deps: CoreDeps,
  ctx: OrgContext,
  propertyId: string,
  input: {
    name?: string | undefined;
    config?: Record<string, unknown> | undefined;
    position?: string | undefined;
  },
): Promise<DatabaseDto> {
  const { prop, db } = await loadProperty(deps, ctx, propertyId);
  let config: Record<string, unknown> | undefined;
  if (input.config !== undefined) {
    try {
      config = parsePropertyConfig(prop.type, input.config);
    } catch {
      throw new ValidationError('Invalid property configuration', [
        { path: ['config'], message: `Invalid config for ${prop.type}` },
      ]);
    }
  }
  await transact(deps.db, async (tx) => {
    await tx.databaseProperty.update({
      where: { id: propertyId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(config ? { config: asJson(config) } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
      },
    });
    if (config && (prop.type === 'SELECT' || prop.type === 'MULTI_SELECT')) {
      // Removing an option clears it from rows (SELECT) or from row arrays (MULTI_SELECT).
      const kept = ((config['options'] as { id: string }[] | undefined) ?? []).map((o) => o.id);
      if (prop.type === 'SELECT') {
        await tx.$executeRaw(
          Prisma.sql`UPDATE database_rows SET "values" = "values" - ${propertyId} WHERE database_id = ${prop.databaseId}::uuid AND jsonb_typeof("values" -> ${propertyId}) = 'string' AND NOT (("values" ->> ${propertyId}) = ANY (${kept}::text[]))`,
        );
      } else {
        await tx.$executeRaw(Prisma.sql`
          UPDATE database_rows r SET "values" = jsonb_set(r."values", ARRAY[${propertyId}]::text[],
            COALESCE((SELECT jsonb_agg(e) FROM jsonb_array_elements_text(r."values" -> ${propertyId}) e WHERE e = ANY (${kept}::text[])), '[]'::jsonb))
           WHERE r.database_id = ${prop.databaseId}::uuid AND jsonb_typeof(r."values" -> ${propertyId}) = 'array'`);
      }
    }
  });
  await publishDbChange(deps, ctx, db.documentId, 'database.schema_changed', {
    databaseId: prop.databaseId,
  });
  return getDatabase(deps, ctx, prop.databaseId);
}

export async function deleteProperty(
  deps: CoreDeps,
  ctx: OrgContext,
  propertyId: string,
): Promise<DatabaseDto> {
  const { prop, db } = await loadProperty(deps, ctx, propertyId);
  if (prop.isPrimary) throw new ConflictError('The primary property cannot be deleted');
  await transact(deps.db, async (tx) => {
    await tx.databaseProperty.delete({ where: { id: propertyId } });
    await tx.$executeRaw(
      Prisma.sql`UPDATE database_rows SET "values" = "values" - ${propertyId} WHERE database_id = ${prop.databaseId}::uuid AND "values" ? ${propertyId}`,
    );
  });
  await publishDbChange(deps, ctx, db.documentId, 'database.schema_changed', {
    databaseId: prop.databaseId,
  });
  return getDatabase(deps, ctx, prop.databaseId);
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

function rowDto(r: {
  id: string;
  values: unknown;
  position: string;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}): DatabaseRowDto {
  return {
    id: r.id,
    values: (r.values ?? {}) as Record<string, unknown>,
    position: r.position,
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    version: r.version,
  };
}

async function normalizeValues(
  deps: CoreDeps,
  ctx: OrgContext,
  props: DatabasePropertyLike[],
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const byId = new Map(props.map((p) => [p.id, p]));
  const out: Record<string, unknown> = {};
  const people = new Set<string>();
  for (const [propertyId, value] of Object.entries(input)) {
    const prop = byId.get(propertyId);
    if (!prop)
      throw new ValidationError('Unknown property', [
        { path: ['values', propertyId], message: 'Unknown property' },
      ]);
    const result = validatePropertyValue(prop, value);
    if (!result.ok)
      throw new ValidationError(result.message, [
        { path: ['values', propertyId], message: result.message },
      ]);
    out[propertyId] = result.value;
    if (prop.type === 'PERSON' && Array.isArray(result.value))
      for (const id of result.value as string[]) people.add(id);
  }
  if (people.size) {
    const count = await deps.db.membership.count({
      where: { organizationId: ctx.orgId, userId: { in: [...people] } },
    });
    if (count !== people.size)
      throw new ValidationError('Unknown person', [
        { path: ['values'], message: 'People must be members of this organization' },
      ]);
  }
  return out;
}

function mergeValues(
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...current };
  for (const [k, val] of Object.entries(patch)) {
    if (val === null) delete next[k];
    else next[k] = val;
  }
  return next;
}

export async function listRows(
  deps: CoreDeps,
  ctx: OrgContext,
  databaseId: string,
  q: {
    viewId?: string | undefined;
    filters?: DatabaseFilter[] | undefined;
    sorts?: DatabaseSort[] | undefined;
    conjunction?: 'and' | 'or' | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<{
  data: DatabaseRowDto[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  total: number;
}> {
  await loadDatabase(deps, ctx, databaseId);
  const props = await properties(deps, databaseId);
  const byId = new Map<string, DatabasePropertyLike>(props.map((p) => [p.id, p]));
  let config: Pick<DatabaseViewConfig, 'filters' | 'sorts' | 'conjunction'> = {
    filters: [],
    sorts: [],
    conjunction: 'and',
  };
  if (q.viewId) {
    const view = await deps.db.databaseView.findFirst({
      where: { id: q.viewId, databaseId },
      select: { config: true },
    });
    if (!view) throw new NotFoundError('View');
    config = databaseViewConfigSchema.parse(view.config ?? {});
  }
  const filters = q.filters ?? config.filters;
  const sorts = q.sorts ?? config.sorts;
  const conjunction = q.conjunction ?? config.conjunction;
  for (const [i, f] of filters.entries()) {
    const check = validateFilter(f, byId.get(f.propertyId));
    if (!check.ok)
      throw new ValidationError(check.message, [{ path: ['filters', i], message: check.message }]);
  }
  // Offset cursors: database views are user-sorted by arbitrary properties, where keyset
  // pagination would need per-type tuple comparisons; views are bounded in size.
  const offset = Number((readCursor(q.cursor, 1)?.[0] as number | undefined) ?? 0);
  if (!Number.isInteger(offset) || offset < 0 || offset > 100_000)
    throw ValidationError.field('cursor', 'Invalid or expired cursor');
  const where = whereSql(filters, conjunction, byId);
  const [rows, countRows] = await Promise.all([
    deps.db.$queryRaw<
      {
        id: string;
        values: unknown;
        position: string;
        created_at: Date;
        updated_at: Date;
        version: number;
      }[]
    >(Prisma.sql`
      SELECT r.id, r."values", r.position, r.created_at, r.updated_at, r.version
        FROM database_rows r
       WHERE r.database_id = ${databaseId}::uuid AND r.organization_id = ${ctx.orgId}::uuid AND r.archived_at IS NULL AND ${where}
       ORDER BY ${orderBySql(sorts, byId)}
       LIMIT ${q.limit + 1} OFFSET ${offset}`),
    deps.db.$queryRaw<{ n: bigint }[]>(Prisma.sql`
      SELECT count(*) AS n FROM database_rows r
       WHERE r.database_id = ${databaseId}::uuid AND r.organization_id = ${ctx.orgId}::uuid AND r.archived_at IS NULL AND ${where}`),
  ]);
  const hasNextPage = rows.length > q.limit;
  return {
    data: rows.slice(0, q.limit).map((r) =>
      rowDto({
        id: r.id,
        values: r.values,
        position: r.position,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        version: r.version,
      }),
    ),
    pageInfo: { hasNextPage, endCursor: hasNextPage ? encodeCursor([offset + q.limit]) : null },
    total: Number(countRows[0]?.n ?? 0),
  };
}

export async function createRow(
  deps: CoreDeps,
  ctx: OrgContext,
  databaseId: string,
  input: { values: Record<string, unknown>; afterRowId?: string | null | undefined },
): Promise<DatabaseRowDto> {
  const db = await loadDatabase(deps, ctx, databaseId);
  assertEditable(db.canEdit);
  const props = await properties(deps, databaseId);
  const values = mergeValues({}, await normalizeValues(deps, ctx, props, input.values));
  let position: string;
  if (input.afterRowId) {
    const after = await deps.db.databaseRow.findFirst({
      where: { id: input.afterRowId, databaseId },
      select: { position: true },
    });
    if (!after)
      throw new ValidationError('Unknown row', [{ path: ['afterRowId'], message: 'Not found' }]);
    const next = await deps.db.databaseRow.findFirst({
      where: { databaseId, position: { gt: after.position } },
      orderBy: { position: 'asc' },
      select: { position: true },
    });
    position = keyBetween(after.position, next?.position ?? null);
  } else {
    const last = await deps.db.databaseRow.findFirst({
      where: { databaseId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    position = keyBetween(last?.position ?? null, null);
  }
  const row = await deps.db.databaseRow.create({
    data: {
      organizationId: ctx.orgId,
      databaseId,
      values: asJson(values),
      position,
      createdById: ctx.principal.userId,
      updatedById: ctx.principal.userId,
    },
  });
  await publishDbChange(deps, ctx, db.documentId, 'database.row_changed', {
    databaseId,
    row: rowDto(row),
  });
  return rowDto(row);
}

export async function updateRow(
  deps: CoreDeps,
  ctx: OrgContext,
  rowId: string,
  input: {
    values?: Record<string, unknown> | undefined;
    position?: string | undefined;
    expectedVersion?: number | undefined;
  },
): Promise<DatabaseRowDto> {
  const existing = await deps.db.databaseRow.findFirst({
    where: { id: rowId, organizationId: ctx.orgId, archivedAt: null },
  });
  if (!existing) throw new NotFoundError('Row');
  const db = await loadDatabase(deps, ctx, existing.databaseId);
  assertEditable(db.canEdit);
  if (input.expectedVersion !== undefined && input.expectedVersion !== existing.version)
    throw new VersionConflictError(existing.version);
  const props = await properties(deps, existing.databaseId);
  const patch = input.values ? await normalizeValues(deps, ctx, props, input.values) : {};
  // Field-level merge with optimistic retry: concurrent edits to different cells both apply.
  for (let attempt = 0; attempt < 4; attempt++) {
    const current =
      attempt === 0
        ? existing
        : await deps.db.databaseRow.findUniqueOrThrow({ where: { id: rowId } });
    const values = mergeValues((current.values ?? {}) as Record<string, unknown>, patch);
    const res = await deps.db.databaseRow.updateMany({
      where: { id: rowId, version: current.version },
      data: {
        values: asJson(values),
        ...(input.position !== undefined ? { position: input.position } : {}),
        updatedById: ctx.principal.userId,
        version: { increment: 1 },
      },
    });
    if (res.count === 1) {
      const row = await deps.db.databaseRow.findUniqueOrThrow({ where: { id: rowId } });
      await publishDbChange(deps, ctx, db.documentId, 'database.row_changed', {
        databaseId: existing.databaseId,
        row: rowDto(row),
      });
      return rowDto(row);
    }
    if (input.expectedVersion !== undefined) break;
  }
  const latest = await deps.db.databaseRow.findUniqueOrThrow({
    where: { id: rowId },
    select: { version: true },
  });
  throw new VersionConflictError(latest.version);
}

export async function deleteRow(deps: CoreDeps, ctx: OrgContext, rowId: string): Promise<void> {
  const existing = await deps.db.databaseRow.findFirst({
    where: { id: rowId, organizationId: ctx.orgId },
    select: { databaseId: true },
  });
  if (!existing) throw new NotFoundError('Row');
  const db = await loadDatabase(deps, ctx, existing.databaseId);
  assertEditable(db.canEdit);
  await deps.db.databaseRow.update({ where: { id: rowId }, data: { archivedAt: deps.now() } });
  await publishDbChange(deps, ctx, db.documentId, 'database.row_deleted', {
    databaseId: existing.databaseId,
    rowId,
  });
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function checkViewConfig(config: DatabaseViewConfig, props: DatabasePropertyLike[]): void {
  const byId = new Map(props.map((p) => [p.id, p]));
  config.filters.forEach((f, i) => {
    const r = validateFilter(f, byId.get(f.propertyId));
    if (!r.ok)
      throw new ValidationError(r.message, [
        { path: ['config', 'filters', i], message: r.message },
      ]);
  });
  if (config.groupByPropertyId) {
    const g = byId.get(config.groupByPropertyId);
    if (
      !g ||
      (g.type !== 'SELECT' &&
        g.type !== 'MULTI_SELECT' &&
        g.type !== 'PERSON' &&
        g.type !== 'CHECKBOX')
    ) {
      throw new ValidationError(
        'Boards group by a select, multi-select, person or checkbox property',
        [{ path: ['config', 'groupByPropertyId'], message: 'Invalid group property' }],
      );
    }
  }
}

export async function createView(
  deps: CoreDeps,
  ctx: OrgContext,
  databaseId: string,
  input: { name: string; type: 'TABLE' | 'BOARD'; config: DatabaseViewConfig },
): Promise<DatabaseDto> {
  const db = await loadDatabase(deps, ctx, databaseId);
  assertEditable(db.canEdit);
  checkViewConfig(input.config, await properties(deps, databaseId));
  const last = await deps.db.databaseView.findFirst({
    where: { databaseId },
    orderBy: { position: 'desc' },
    select: { position: true },
  });
  await deps.db.databaseView.create({
    data: {
      organizationId: ctx.orgId,
      databaseId,
      name: input.name,
      type: input.type,
      config: asJson(input.config),
      position: keyBetween(last?.position ?? null, null),
    },
  });
  await publishDbChange(deps, ctx, db.documentId, 'database.schema_changed', { databaseId });
  return getDatabase(deps, ctx, databaseId);
}

export async function updateView(
  deps: CoreDeps,
  ctx: OrgContext,
  viewId: string,
  input: {
    name?: string | undefined;
    type?: 'TABLE' | 'BOARD' | undefined;
    config?: DatabaseViewConfig | undefined;
  },
): Promise<DatabaseDto> {
  const view = await deps.db.databaseView.findFirst({
    where: { id: viewId, organizationId: ctx.orgId },
    select: { databaseId: true },
  });
  if (!view) throw new NotFoundError('View');
  const db = await loadDatabase(deps, ctx, view.databaseId);
  assertEditable(db.canEdit);
  if (input.config) checkViewConfig(input.config, await properties(deps, view.databaseId));
  await deps.db.databaseView.update({
    where: { id: viewId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.config !== undefined ? { config: asJson(input.config) } : {}),
    },
  });
  await publishDbChange(deps, ctx, db.documentId, 'database.schema_changed', {
    databaseId: view.databaseId,
  });
  return getDatabase(deps, ctx, view.databaseId);
}

export async function deleteView(
  deps: CoreDeps,
  ctx: OrgContext,
  viewId: string,
): Promise<DatabaseDto> {
  const view = await deps.db.databaseView.findFirst({
    where: { id: viewId, organizationId: ctx.orgId },
    select: { databaseId: true },
  });
  if (!view) throw new NotFoundError('View');
  const db = await loadDatabase(deps, ctx, view.databaseId);
  assertEditable(db.canEdit);
  const count = await deps.db.databaseView.count({ where: { databaseId: view.databaseId } });
  if (count <= 1) throw new ConflictError('A database needs at least one view');
  await deps.db.databaseView.delete({ where: { id: viewId } });
  return getDatabase(deps, ctx, view.databaseId);
}

async function publishDbChange(
  deps: CoreDeps,
  ctx: OrgContext,
  documentId: string,
  type: string,
  data: Record<string, unknown>,
): Promise<void> {
  await recordEvent(deps.db, ctx.orgId, ctx.actor, {
    type: 'document.updated',
    entityType: 'document',
    entityId: documentId,
    payload: { database: true },
  });
  await deps.realtime.publish(
    `document:${documentId}`,
    realtimeEvent(type, ctx.orgId, ctx.actor.userId, data, deps.now()),
  );
}
