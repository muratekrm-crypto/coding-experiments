import { and, asc, eq } from 'drizzle-orm';
import { isUuid } from '@nexus/shared';
import { type databasesContract as c } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import type { AfterCommit, AppContext } from '../../context';
import type { EventActor } from '../../events/outbox';
import { allowed, authorize, loadDocument, type DocumentAccess } from '../../authz/resources';
import { AppError, NotFoundError, ValidationError, type FieldIssue } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import {
  toPropertyDef,
  type DatabaseRecord,
  type PropertyDef,
  type PropertyRow,
  type RowRecord,
  type ViewRecord,
} from './model';
import { readCell } from './values';
import { readViewConfig } from './view-config';

/**
 * Loading + authorization for databases. A database inherits every permission from its hosting
 * document (kind 'database'): read = document read, any change = document update.
 */
export interface DatabaseAccess {
  database: DatabaseRecord;
  doc: DocumentAccess;
}

export async function loadDatabase(
  db: Executor,
  org: OrgContext,
  databaseId: string,
): Promise<DatabaseAccess> {
  if (!isUuid(databaseId)) throw new NotFoundError('Database');
  const [database] = await db
    .select()
    .from(schema.databases)
    .where(and(eq(schema.databases.id, databaseId), eq(schema.databases.organizationId, org.id)))
    .limit(1);
  if (!database) throw new NotFoundError('Database');
  const doc = await loadDocument(db, org, database.documentId);
  if (doc.document.kind !== 'database') throw new NotFoundError('Database');
  return { database, doc };
}

export async function loadDatabaseByDocument(
  db: Executor,
  org: OrgContext,
  documentId: string,
): Promise<DatabaseAccess> {
  const doc = await loadDocument(db, org, documentId);
  authorize(org, 'read', doc.resource, 'Database');
  const [database] = await db
    .select()
    .from(schema.databases)
    .where(
      and(eq(schema.databases.documentId, documentId), eq(schema.databases.organizationId, org.id)),
    )
    .limit(1);
  if (!database || doc.document.kind !== 'database') throw new NotFoundError('Database');
  return { database, doc };
}

export function assertCanRead(org: OrgContext, access: DatabaseAccess): void {
  authorize(org, 'read', access.doc.resource, 'Database');
}

export function assertCanEdit(org: OrgContext, access: DatabaseAccess): void {
  authorize(org, 'update', access.doc.resource, 'Database');
  if (access.doc.document.archivedAt !== null)
    throw new AppError('unprocessable', 'Database is archived', { reason: 'archived' });
}

export function canEdit(org: OrgContext, access: DatabaseAccess): boolean {
  return allowed(org, 'update', access.doc.resource) && access.doc.document.archivedAt === null;
}

/**
 * Lock the database row. Schema changes (properties, row ordering) take FOR UPDATE; row writes
 * and view edits take FOR SHARE — so value validation always sees a stable set of properties
 * while independent row writes still run concurrently.
 */
export async function lockDatabase(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  mode: 'update' | 'share',
): Promise<void> {
  const [row] = await tx
    .select({ id: schema.databases.id })
    .from(schema.databases)
    .where(and(eq(schema.databases.id, databaseId), eq(schema.databases.organizationId, org.id)))
    .for(mode)
    .limit(1);
  if (!row) throw new NotFoundError('Database');
}

export async function loadPropertyRows(
  db: Executor,
  org: OrgContext,
  databaseId: string,
): Promise<PropertyRow[]> {
  return db
    .select()
    .from(schema.databaseProperties)
    .where(
      and(
        eq(schema.databaseProperties.databaseId, databaseId),
        eq(schema.databaseProperties.organizationId, org.id),
      ),
    )
    .orderBy(asc(schema.databaseProperties.position), asc(schema.databaseProperties.id));
}

export async function loadProperties(
  db: Executor,
  org: OrgContext,
  databaseId: string,
): Promise<PropertyDef[]> {
  return (await loadPropertyRows(db, org, databaseId)).map(toPropertyDef);
}

export const byId = (props: readonly PropertyDef[]): Map<string, PropertyDef> =>
  new Map(props.map((p) => [p.id, p]));

export async function loadViewRows(
  db: Executor,
  org: OrgContext,
  databaseId: string,
): Promise<ViewRecord[]> {
  return db
    .select()
    .from(schema.databaseViews)
    .where(
      and(
        eq(schema.databaseViews.databaseId, databaseId),
        eq(schema.databaseViews.organizationId, org.id),
      ),
    )
    .orderBy(asc(schema.databaseViews.position), asc(schema.databaseViews.id));
}

export function throwIfIssues(issues: FieldIssue[], message = 'Invalid database input'): void {
  if (issues.length > 0) throw new ValidationError(message, issues.slice(0, 50));
}

// ----------------------------------------------------------------------------------- DTOs

export function toPropertyDto(row: PropertyRow): c.DatabaseProperty {
  const def = toPropertyDef(row);
  const config: c.DatabaseProperty['config'] = {};
  if (def.type === 'select' || def.type === 'multi_select') config.options = def.options;
  if (def.type === 'number') {
    if (row.config.numberFormat) config.numberFormat = row.config.numberFormat;
    if (row.config.currency) config.currency = row.config.currency;
  }
  return {
    id: row.id,
    databaseId: row.databaseId,
    name: row.name,
    type: row.type,
    isTitle: def.isTitle,
    config,
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toViewDto(row: ViewRecord): c.DatabaseView {
  return {
    id: row.id,
    databaseId: row.databaseId,
    name: row.name,
    type: row.type,
    config: readViewConfig(row.config),
    position: row.position,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Row DTO: values of known (non-title) properties only; checkboxes are always booleans. */
export function toRowDto(row: RowRecord, props: readonly PropertyDef[]): c.DatabaseRow {
  const values: c.DatabaseRow['values'] = {};
  const stored = row.values ?? {};
  for (const p of props) {
    if (p.isTitle) continue;
    const v = readCell(p, stored[p.id]);
    if (v !== undefined) values[p.id] = v;
  }
  return {
    id: row.id,
    databaseId: row.databaseId,
    title: row.title,
    values,
    position: row.position,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString() ?? null,
  };
}

// ------------------------------------------------------------------------------- realtime

/** Publish a database change to the hosting document's room once the transaction commits. */
export function publishToDoc(
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  type: string,
  data: Record<string, unknown>,
): void {
  hooks.afterCommit(() =>
    ctx.realtime.publish([formatRoom('doc', access.database.documentId)], {
      type,
      orgId: org.id,
      actorId: actor.id,
      data: { databaseId: access.database.id, ...data },
    }),
  );
}
