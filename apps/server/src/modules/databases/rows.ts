import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { type databasesContract as c } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import type { EventActor } from '../../events/outbox';
import { AppError, NotFoundError, type FieldIssue } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import {
  assertCanEdit,
  assertCanRead,
  loadProperties,
  lockDatabase,
  publishToDoc,
  throwIfIssues,
  toRowDto,
  type DatabaseAccess,
} from './access';
import type { PropertyDef, RowRecord, StoredValue } from './model';
import { truncate, validateRowInput, type RowInputResult } from './values';

const r = schema.databaseRows;
const POSITION_STEP = 1024;

const inDatabase = (org: OrgContext, databaseId: string) =>
  and(eq(r.databaseId, databaseId), eq(r.organizationId, org.id));

/** Person cells must reference current members of the organization. */
async function checkPersons(
  tx: Executor,
  org: OrgContext,
  inputs: readonly RowInputResult[],
): Promise<FieldIssue[]> {
  const persons = inputs.flatMap((i) => i.persons);
  if (persons.length === 0) return [];
  const ids = [...new Set(persons.map((p) => p.userId))];
  const members = await tx
    .select({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .where(
      and(eq(schema.memberships.organizationId, org.id), inArray(schema.memberships.userId, ids)),
    );
  const known = new Set(members.map((m) => m.userId));
  return persons
    .filter((p) => !known.has(p.userId))
    .map((p) => ({ path: p.path, message: 'Not a member of this organization' }));
}

async function validateInputs(
  tx: Executor,
  org: OrgContext,
  props: readonly PropertyDef[],
  inputs: ReadonlyArray<{ title?: string; values?: Record<string, unknown> }>,
  pathOf: (i: number) => string,
): Promise<RowInputResult[]> {
  const results = inputs.map((input, i) => validateRowInput(props, input, pathOf(i)));
  const issues = results.flatMap((res) => res.issues);
  throwIfIssues(issues, 'Invalid row values');
  throwIfIssues(await checkPersons(tx, org, results), 'Invalid row values');
  return results;
}

function applyInput(
  stored: Record<string, unknown>,
  input: RowInputResult,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...stored };
  for (const key of input.clear) delete next[key];
  Object.assign(next, input.set);
  return next;
}

/** Display-safe summary of a cell for activity entries. */
function summarize(v: unknown): unknown {
  if (typeof v === 'string') return truncate(v, 200);
  return v ?? null;
}

function diffRow(
  before: RowRecord,
  title: string,
  values: Record<string, unknown>,
): Record<string, { from: unknown; to: unknown }> {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  if (title !== before.title)
    changes.title = { from: summarize(before.title), to: summarize(title) };
  const keys = new Set([...Object.keys(before.values ?? {}), ...Object.keys(values)]);
  for (const key of keys) {
    const a = (before.values ?? {})[key];
    const b = values[key];
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null))
      changes[key] = { from: summarize(a), to: summarize(b) };
  }
  return changes;
}

// ------------------------------------------------------------------------------- positions

async function endPosition(tx: Executor, org: OrgContext, databaseId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number | null>`max(${r.position})` })
    .from(r)
    .where(inDatabase(org, databaseId));
  return (row?.max ?? 0) + POSITION_STEP;
}

async function renumber(tx: Executor, org: OrgContext, databaseId: string): Promise<void> {
  await tx.execute(sql`
    UPDATE ${r} SET "position" = s.rn * ${POSITION_STEP}::float8
    FROM (
      SELECT ${r.id} AS id, row_number() OVER (ORDER BY ${r.position}, ${r.id}) AS rn
      FROM ${r}
      WHERE ${r.databaseId} = ${databaseId}::uuid AND ${r.organizationId} = ${org.id}::uuid
        AND ${r.archivedAt} IS NULL
    ) s
    WHERE ${r.id} = s.id`);
}

/**
 * Position for a row placed right after `afterId` (null = top) among active rows. Caller must
 * hold the database lock FOR UPDATE. Ties / exhausted float precision trigger a renumbering.
 */
async function positionAfter(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  afterId: string | null,
  movingId: string | null,
): Promise<number> {
  const active = and(
    inDatabase(org, databaseId),
    isNull(r.archivedAt),
    movingId ? ne(r.id, movingId) : undefined,
  );
  if (afterId === null) {
    const [first] = await tx
      .select({ position: r.position })
      .from(r)
      .where(active)
      .orderBy(asc(r.position), asc(r.id))
      .limit(1);
    return first ? first.position - POSITION_STEP : 0;
  }
  if (afterId.toLowerCase() === movingId)
    throwIfIssues([{ path: 'body.afterId', message: 'A row cannot be placed after itself' }]);
  for (let attempt = 0; attempt < 2; attempt++) {
    const [after] = await tx
      .select({ id: r.id, position: r.position })
      .from(r)
      .where(and(active, eq(r.id, afterId.toLowerCase())))
      .limit(1);
    if (!after) throw new NotFoundError('Row');
    const [next] = await tx
      .select({ position: r.position })
      .from(r)
      .where(
        and(active, sql`(${r.position}, ${r.id}) > (${after.position}::float8, ${after.id}::uuid)`),
      )
      .orderBy(asc(r.position), asc(r.id))
      .limit(1);
    if (!next) return after.position + POSITION_STEP;
    const mid = (after.position + next.position) / 2;
    if (mid > after.position && mid < next.position) return mid;
    await renumber(tx, org, databaseId);
  }
  throw new Error('row positions could not be renumbered');
}

// ------------------------------------------------------------------------------------ CRUD

async function lockRow(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  rowId: string,
): Promise<RowRecord> {
  const [row] = await tx
    .select()
    .from(r)
    .where(and(inDatabase(org, databaseId), eq(r.id, rowId.toLowerCase())))
    .for('update')
    .limit(1);
  if (!row) throw new NotFoundError('Row');
  return row;
}

export async function getRow(
  ctx: AppContext,
  org: OrgContext,
  access: DatabaseAccess,
  rowId: string,
): Promise<c.DatabaseRow> {
  assertCanRead(org, access);
  const [row] = await ctx.db
    .select()
    .from(r)
    .where(and(inDatabase(org, access.database.id), eq(r.id, rowId.toLowerCase())))
    .limit(1);
  if (!row) throw new NotFoundError('Row');
  return toRowDto(row, await loadProperties(ctx.db, org, access.database.id));
}

export async function createRow(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  input: c.CreateRowInput,
): Promise<c.DatabaseRow> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    // Inserting at a specific place may renumber positions: that needs the exclusive lock.
    await lockDatabase(tx, org, databaseId, input.afterId !== undefined ? 'update' : 'share');
    const props = await loadProperties(tx, org, databaseId);
    const [v] = await validateInputs(tx, org, props, [input], () => 'body');
    const position =
      input.afterId === undefined
        ? await endPosition(tx, org, databaseId)
        : await positionAfter(tx, org, databaseId, input.afterId, null);
    const [row] = await tx
      .insert(r)
      .values({
        organizationId: org.id,
        databaseId,
        title: v!.title ?? '',
        values: applyInput({}, v!),
        position,
        createdById: org.subject.userId,
      })
      .returning();
    const dto = toRowDto(row!, props);
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: 'database.row_created',
      changes: { row: { from: null, to: { id: dto.id, title: summarize(dto.title) } } },
    });
    publishToDoc(ctx, hooks, org, actor, access, 'database.row.created', { row: dto });
    return dto;
  });
}

export async function bulkCreateRows(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  rows: ReadonlyArray<{ title?: string; values?: Record<string, unknown> }>,
): Promise<c.DatabaseRow[]> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const props = await loadProperties(tx, org, databaseId);
    const inputs = await validateInputs(tx, org, props, rows, (i) => `body.rows.${i}`);
    const start = await endPosition(tx, org, databaseId);
    const inserted = await tx
      .insert(r)
      .values(
        inputs.map((v, i) => ({
          organizationId: org.id,
          databaseId,
          title: v.title ?? '',
          values: applyInput({}, v),
          position: start + i * POSITION_STEP,
          createdById: org.subject.userId,
        })),
      )
      .returning();
    const ordered = inserted
      .sort((a, b) => a.position - b.position)
      .map((row) => toRowDto(row, props));
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: 'database.rows_created',
      changes: { rows: { from: null, to: ordered.length } },
    });
    publishToDoc(ctx, hooks, org, actor, access, 'database.rows.created', {
      rowIds: ordered.map((row) => row.id),
    });
    return ordered;
  });
}

async function writeRowUpdate(
  tx: Executor,
  org: OrgContext,
  row: RowRecord,
  input: RowInputResult,
): Promise<{ updated: RowRecord; changes: Record<string, { from: unknown; to: unknown }> }> {
  if (row.archivedAt !== null) throw new AppError('unprocessable', 'Row is archived');
  const title = input.title ?? row.title;
  const values = applyInput(row.values ?? {}, input);
  const changes = diffRow(row, title, values);
  if (Object.keys(changes).length === 0) return { updated: row, changes };
  const [updated] = await tx
    .update(r)
    .set({ title, values })
    .where(and(eq(r.id, row.id), eq(r.organizationId, org.id)))
    .returning();
  return { updated: updated!, changes };
}

export async function updateRow(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  rowId: string,
  input: c.UpdateRowInput,
): Promise<c.DatabaseRow> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const props = await loadProperties(tx, org, databaseId);
    const row = await lockRow(tx, org, databaseId, rowId);
    const [v] = await validateInputs(tx, org, props, [input], () => 'body');
    const { updated, changes } = await writeRowUpdate(tx, org, row, v!);
    const dto = toRowDto(updated, props);
    if (Object.keys(changes).length > 0) {
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: access.database.documentId,
        action: 'database.row_updated',
        changes: { ...changes, rowId: { from: row.id, to: row.id } },
      });
      publishToDoc(ctx, hooks, org, actor, access, 'database.row.updated', { row: dto });
    }
    return dto;
  });
}

export async function bulkUpdateRows(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  items: ReadonlyArray<{ id: string; title?: string; values?: Record<string, unknown> }>,
): Promise<c.DatabaseRow[]> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const props = await loadProperties(tx, org, databaseId);
    const ids = items.map((item) => item.id.toLowerCase());
    // Lock in id order: concurrent bulk updates over overlapping rows cannot deadlock.
    const rows = await tx
      .select()
      .from(r)
      .where(and(inDatabase(org, databaseId), inArray(r.id, ids)))
      .orderBy(asc(r.id))
      .for('update');
    if (rows.length !== new Set(ids).size) throw new NotFoundError('Row');
    const inputs = await validateInputs(tx, org, props, items, (i) => `body.rows.${i}`);
    const byRowId = new Map(rows.map((row) => [row.id, row]));
    const out: c.DatabaseRow[] = [];
    let changedCount = 0;
    for (const [i, id] of ids.entries()) {
      const { updated, changes } = await writeRowUpdate(tx, org, byRowId.get(id)!, inputs[i]!);
      if (Object.keys(changes).length > 0) changedCount += 1;
      out.push(toRowDto(updated, props));
    }
    if (changedCount > 0) {
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: access.database.documentId,
        action: 'database.rows_updated',
        changes: { rows: { from: null, to: changedCount } },
      });
      publishToDoc(ctx, hooks, org, actor, access, 'database.rows.updated', { rowIds: ids });
    }
    return out;
  });
}

export async function deleteRow(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  rowId: string,
): Promise<void> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  await inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const [row] = await tx
      .delete(r)
      .where(and(inDatabase(org, databaseId), eq(r.id, rowId.toLowerCase())))
      .returning({ id: r.id, title: r.title });
    if (!row) throw new NotFoundError('Row');
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: 'database.row_deleted',
      changes: { row: { from: { id: row.id, title: summarize(row.title) }, to: null } },
    });
    publishToDoc(ctx, hooks, org, actor, access, 'database.row.deleted', { rowId: row.id });
  });
}

export async function setRowArchived(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  rowId: string,
  archived: boolean,
): Promise<c.DatabaseRow> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const props = await loadProperties(tx, org, databaseId);
    const row = await lockRow(tx, org, databaseId, rowId);
    if ((row.archivedAt !== null) === archived) return toRowDto(row, props); // idempotent
    const [updated] = await tx
      .update(r)
      .set({ archivedAt: archived ? ctx.clock.now() : null })
      .where(and(eq(r.id, row.id), eq(r.organizationId, org.id)))
      .returning();
    const dto = toRowDto(updated!, props);
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: archived ? 'database.row_archived' : 'database.row_restored',
      changes: { row: { from: row.id, to: row.id } },
    });
    publishToDoc(
      ctx,
      hooks,
      org,
      actor,
      access,
      archived ? 'database.row.archived' : 'database.row.restored',
      { row: dto },
    );
    return dto;
  });
}

export async function moveRow(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  rowId: string,
  afterId: string | null,
): Promise<c.DatabaseRow> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'update');
    const props = await loadProperties(tx, org, databaseId);
    const row = await lockRow(tx, org, databaseId, rowId);
    if (row.archivedAt !== null) throw new AppError('unprocessable', 'Row is archived');
    const position = await positionAfter(tx, org, databaseId, afterId, row.id);
    const [updated] = await tx
      .update(r)
      .set({ position })
      .where(and(eq(r.id, row.id), eq(r.organizationId, org.id)))
      .returning();
    const dto = toRowDto(updated!, props);
    publishToDoc(ctx, hooks, org, actor, access, 'database.row.moved', {
      rowId: dto.id,
      position: dto.position,
    });
    return dto;
  });
}

export type { StoredValue };
