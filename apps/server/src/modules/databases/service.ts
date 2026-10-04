import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { LIMITS, type DatabasePropertyType, type DatabaseViewType } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize, loadDocument, loadSpace } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { AppError, ConflictError, NotFoundError, type FieldIssue } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import {
  assertCanEdit,
  assertCanRead,
  byId,
  canEdit,
  loadDatabase,
  loadPropertyRows,
  loadViewRows,
  lockDatabase,
  publishToDoc,
  throwIfIssues,
  toPropertyDto,
  toViewDto,
  type DatabaseAccess,
} from './access';
import {
  isSelectType,
  toPropertyDef,
  type PropertyConfig,
  type PropertyDef,
  type PropertyRow,
  type SelectOption,
  type StoredValue,
} from './model';
import { convertColumn, resolveOptions } from './values';
import {
  defaultViewConfig,
  isGroupable,
  readViewConfig,
  sanitizeViewConfig,
  validateViewConfig,
  type ViewConfig,
  type ViewConfigPatch,
} from './view-config';

const PROPERTY_NAME_KEY = 'database_properties_db_name_key';
const POSITION_STEP = 1024;
const TITLE_PROPERTY_NAME = 'Name';
const DEFAULT_VIEW_NAME = 'Table';

function duplicateNameError(): ConflictError {
  return new ConflictError('A property with this name already exists', 'already_exists');
}

// ------------------------------------------------------------------------------ databases

export async function getDatabase(
  ctx: AppContext,
  org: OrgContext,
  access: DatabaseAccess,
): Promise<c.Database> {
  assertCanRead(org, access);
  const [props, views] = await Promise.all([
    loadPropertyRows(ctx.db, org, access.database.id),
    loadViewRows(ctx.db, org, access.database.id),
  ]);
  const doc = access.doc.document;
  return {
    id: access.database.id,
    documentId: doc.id,
    spaceId: doc.spaceId,
    parentId: doc.parentId,
    title: doc.title,
    icon: doc.icon,
    archivedAt: doc.archivedAt?.toISOString() ?? null,
    canEdit: canEdit(org, access),
    properties: props.map(toPropertyDto),
    views: views.map(toViewDto),
    createdAt: access.database.createdAt.toISOString(),
    updatedAt: access.database.updatedAt.toISOString(),
  };
}

/** Validate a property's type-specific config (options are resolved by the caller). */
function checkConfigShape(
  type: DatabasePropertyType,
  config: c.CreatePropertyInput['config'],
  path: string,
  /** The stored number format when updating an existing number property. */
  currentFormat?: string,
): FieldIssue[] {
  const issues: FieldIssue[] = [];
  if (!config) return issues;
  if (config.options !== undefined && !isSelectType(type))
    issues.push({ path: `${path}.options`, message: 'Only select properties have options' });
  if ((config.numberFormat !== undefined || config.currency !== undefined) && type !== 'number')
    issues.push({ path: `${path}.numberFormat`, message: 'Only number properties have a format' });
  if (config.currency !== undefined && (config.numberFormat ?? currentFormat) !== 'currency')
    issues.push({ path: `${path}.currency`, message: 'Set numberFormat to "currency"' });
  return issues;
}

function storedConfig(
  type: DatabasePropertyType,
  options: readonly SelectOption[],
  number: { numberFormat?: PropertyConfig['numberFormat']; currency?: string },
  isTitle = false,
): PropertyConfig {
  const config: PropertyConfig = {};
  if (isTitle) config.isTitle = true;
  if (isSelectType(type)) config.options = [...options];
  if (type === 'number') {
    if (number.numberFormat) config.numberFormat = number.numberFormat;
    if (number.numberFormat === 'currency' && number.currency) config.currency = number.currency;
  }
  return config;
}

export async function createDatabase(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: c.CreateDatabaseInput,
): Promise<c.Database> {
  const space = await loadSpace(ctx.db, org, input.spaceId);
  authorize(org, 'create', { kind: 'document', space: space.ctx, isCreator: true }, 'Space');
  const parentId = input.parentId ?? null;
  if (parentId) {
    const parent = await loadDocument(ctx.db, org, parentId);
    authorize(org, 'read', parent.resource, 'Document');
    if (parent.document.spaceId !== space.space.id)
      throwIfIssues([{ path: 'body.parentId', message: 'The parent must be in the same space' }]);
    if (parent.document.archivedAt !== null)
      throw new AppError('unprocessable', 'The parent document is archived');
  }

  const issues: FieldIssue[] = [];
  const extra = (input.properties ?? []).map((p, i) => {
    const path = `body.properties.${i}`;
    issues.push(...checkConfigShape(p.type, p.config, `${path}.config`));
    const resolved = resolveOptions([], p.config?.options ?? [], uuidv7, `${path}.config.options`);
    issues.push(...resolved.issues);
    return { ...p, options: resolved.options };
  });
  const names = new Set([TITLE_PROPERTY_NAME.toLowerCase()]);
  extra.forEach((p, i) => {
    const key = p.name.toLowerCase();
    if (names.has(key))
      issues.push({ path: `body.properties.${i}.name`, message: 'Duplicate property name' });
    names.add(key);
  });
  throwIfIssues(issues);

  const result = await inTransaction(ctx, async (tx, hooks) => {
    const [pos] = await tx
      .select({ max: sql<number | null>`max(${schema.documents.position})` })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.organizationId, org.id),
          eq(schema.documents.spaceId, space.space.id),
          parentId ? eq(schema.documents.parentId, parentId) : isNull(schema.documents.parentId),
        ),
      );
    const [doc] = await tx
      .insert(schema.documents)
      .values({
        organizationId: org.id,
        spaceId: space.space.id,
        parentId,
        kind: 'database',
        title: input.title,
        icon: input.icon ?? null,
        position: (pos?.max ?? 0) + POSITION_STEP,
        createdById: org.subject.userId,
        updatedById: org.subject.userId,
      })
      .returning();
    const [database] = await tx
      .insert(schema.databases)
      .values({ organizationId: org.id, documentId: doc!.id })
      .returning();
    await tx.insert(schema.databaseProperties).values([
      {
        organizationId: org.id,
        databaseId: database!.id,
        name: TITLE_PROPERTY_NAME,
        type: 'text',
        config: storedConfig('text', [], {}, true),
        position: 0,
      },
      ...extra.map((p, i) => ({
        organizationId: org.id,
        databaseId: database!.id,
        name: p.name,
        type: p.type,
        config: storedConfig(p.type, p.options, p.config ?? {}),
        position: i + 1,
      })),
    ]);
    await tx.insert(schema.databaseViews).values({
      organizationId: org.id,
      databaseId: database!.id,
      name: DEFAULT_VIEW_NAME,
      type: 'table',
      config: defaultViewConfig(),
      position: 0,
    });
    await emit(tx, 'document.created', {
      organizationId: org.id,
      aggregateType: 'document',
      aggregateId: doc!.id,
      actor,
      payload: {
        document: { id: doc!.id, title: doc!.title, spaceId: doc!.spaceId, parentId },
      },
    });
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: doc!.id,
      action: 'database.created',
      changes: { title: { from: null, to: doc!.title } },
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('space', doc!.spaceId)], {
        type: 'document.created',
        orgId: org.id,
        actorId: actor.id,
        data: {
          id: doc!.id,
          spaceId: doc!.spaceId,
          parentId,
          kind: 'database',
          title: doc!.title,
          icon: doc!.icon,
          databaseId: database!.id,
        },
      }),
    );
    return database!.id;
  });
  return getDatabase(ctx, org, await loadDatabase(ctx.db, org, result));
}

export async function updateDatabase(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  input: { title?: string; icon?: string | null },
): Promise<c.Database> {
  assertCanEdit(org, access);
  const before = access.doc.document;
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  if (input.title !== undefined && input.title !== before.title)
    changes.title = { from: before.title, to: input.title };
  if (input.icon !== undefined && input.icon !== before.icon)
    changes.icon = { from: before.icon, to: input.icon };
  if (Object.keys(changes).length > 0) {
    await inTransaction(ctx, async (tx, hooks) => {
      const [doc] = await tx
        .update(schema.documents)
        .set({
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          updatedById: org.subject.userId,
        })
        .where(and(eq(schema.documents.id, before.id), eq(schema.documents.organizationId, org.id)))
        .returning();
      if (!doc) throw new NotFoundError('Database');
      await emit(tx, 'document.updated', {
        organizationId: org.id,
        aggregateType: 'document',
        aggregateId: doc.id,
        actor,
        payload: {
          document: { id: doc.id, title: doc.title, spaceId: doc.spaceId },
          changedFields: Object.keys(changes),
        },
      });
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: doc.id,
        action: 'database.updated',
        changes,
      });
      const data = { id: doc.id, title: doc.title, icon: doc.icon, databaseId: access.database.id };
      publishToDoc(ctx, hooks, org, actor, access, 'database.updated', {
        title: doc.title,
        icon: doc.icon,
      });
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('space', doc.spaceId)], {
          type: 'document.updated',
          orgId: org.id,
          actorId: actor.id,
          data,
        }),
      );
    });
  }
  return getDatabase(ctx, org, await loadDatabase(ctx.db, org, access.database.id));
}

// ----------------------------------------------------------------------------- properties

async function findProperty(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  propertyId: string,
): Promise<{ rows: PropertyRow[]; target: PropertyRow }> {
  const rows = await loadPropertyRows(tx, org, databaseId);
  const target = rows.find((p) => p.id === propertyId.toLowerCase());
  if (!target) throw new NotFoundError('Property');
  return { rows, target };
}

/** Rewrite one property's cells (null clears) in a single statement per chunk. */
async function writeCells(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  propertyId: string,
  cells: ReadonlyArray<{ rowId: string; value: StoredValue | null }>,
): Promise<void> {
  const r = schema.databaseRows;
  for (let i = 0; i < cells.length; i += 500) {
    const chunk = JSON.stringify(
      cells.slice(i, i + 500).map((cell) => ({ id: cell.rowId, v: cell.value })),
    );
    await tx.execute(sql`
      UPDATE ${r} SET
        "values" = CASE WHEN u.v IS NULL THEN ${r.values} - ${propertyId}::text
                        ELSE jsonb_set(${r.values}, ARRAY[${propertyId}::text], u.v) END,
        "updated_at" = now()
      FROM jsonb_to_recordset(${chunk}::jsonb) AS u(id uuid, v jsonb)
      WHERE ${r.id} = u.id AND ${r.organizationId} = ${org.id}::uuid
        AND ${r.databaseId} = ${databaseId}::uuid`);
  }
}

/** Re-validate every view of the database against the (changed) properties. */
async function sanitizeViews(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  props: readonly PropertyDef[],
  retypedPropertyId?: string,
): Promise<string[]> {
  const views = await loadViewRows(tx, org, databaseId);
  const map = byId(props);
  const changed: string[] = [];
  for (const view of views) {
    const current = readViewConfig(view.config);
    const next = sanitizeViewConfig(current, map, retypedPropertyId);
    if (JSON.stringify(next) === JSON.stringify(current)) continue;
    await tx
      .update(schema.databaseViews)
      .set({ config: next })
      .where(
        and(eq(schema.databaseViews.id, view.id), eq(schema.databaseViews.organizationId, org.id)),
      );
    changed.push(view.id);
  }
  return changed;
}

export async function createProperty(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  input: c.CreatePropertyInput,
): Promise<c.DatabaseProperty> {
  assertCanEdit(org, access);
  const issues = checkConfigShape(input.type, input.config, 'body.config');
  const resolved = resolveOptions([], input.config?.options ?? [], uuidv7, 'body.config.options');
  throwIfIssues([...issues, ...resolved.issues]);
  const databaseId = access.database.id;
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      await lockDatabase(tx, org, databaseId, 'update');
      const rows = await loadPropertyRows(tx, org, databaseId);
      if (rows.length >= LIMITS.databasePropertiesMax)
        throw new AppError(
          'unprocessable',
          `A database can have at most ${LIMITS.databasePropertiesMax} properties`,
        );
      if (rows.some((p) => p.name.toLowerCase() === input.name.toLowerCase()))
        throw duplicateNameError();
      const position = Math.max(-1, ...rows.map((p) => p.position)) + 1;
      const [row] = await tx
        .insert(schema.databaseProperties)
        .values({
          organizationId: org.id,
          databaseId,
          name: input.name,
          type: input.type,
          config: storedConfig(input.type, resolved.options, input.config ?? {}),
          position,
        })
        .returning();
      const dto = toPropertyDto(row!);
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'document',
        entityId: access.database.documentId,
        action: 'database.property_created',
        changes: { property: { from: null, to: { id: dto.id, name: dto.name, type: dto.type } } },
      });
      publishToDoc(ctx, hooks, org, actor, access, 'database.property.created', { property: dto });
      return dto;
    });
  } catch (err) {
    if (isUniqueViolation(err, PROPERTY_NAME_KEY)) throw duplicateNameError();
    throw err;
  }
}

export async function updateProperty(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  propertyId: string,
  input: c.UpdatePropertyInput,
): Promise<c.DatabaseProperty> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      await lockDatabase(tx, org, databaseId, 'update');
      const { rows, target } = await findProperty(tx, org, databaseId, propertyId);
      const def = toPropertyDef(target);
      const newType = input.type ?? def.type;
      const typeChanged = newType !== def.type;
      if (def.isTitle && typeChanged)
        throw new AppError('unprocessable', 'The title property cannot change type');
      const issues = checkConfigShape(
        newType,
        input.config,
        'body.config',
        def.type === 'number' ? target.config.numberFormat : undefined,
      );
      const currentOptions = isSelectType(def.type) ? def.options : [];
      let options: SelectOption[] = isSelectType(newType) ? [...currentOptions] : [];
      if (input.config?.options !== undefined && isSelectType(newType)) {
        const resolved = resolveOptions(
          currentOptions,
          input.config.options,
          uuidv7,
          'body.config.options',
        );
        issues.push(...resolved.issues);
        options = resolved.options;
      }
      throwIfIssues(issues);
      if (
        input.name !== undefined &&
        rows.some((p) => p.id !== def.id && p.name.toLowerCase() === input.name!.toLowerCase())
      )
        throw duplicateNameError();

      const kept = new Set(options.map((o) => o.id));
      const optionsRemoved = currentOptions.some((o) => !kept.has(o.id));
      let rewritten = 0;
      if (!def.isTitle && (typeChanged || (isSelectType(newType) && optionsRemoved))) {
        const result = await convertProperty(tx, org, databaseId, def, newType, options);
        options = result.options;
        rewritten = result.rewritten;
      }

      const number =
        newType === 'number'
          ? {
              numberFormat:
                input.config?.numberFormat ??
                (def.type === 'number' ? target.config.numberFormat : undefined),
              currency:
                input.config?.currency ??
                (def.type === 'number' ? target.config.currency : undefined),
            }
          : {};
      const [row] = await tx
        .update(schema.databaseProperties)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          type: newType,
          config: storedConfig(newType, options, number, def.isTitle),
        })
        .where(
          and(
            eq(schema.databaseProperties.id, def.id),
            eq(schema.databaseProperties.organizationId, org.id),
          ),
        )
        .returning();
      const nextProps = rows.map((p) => toPropertyDef(p.id === def.id ? row! : p));
      const viewsChanged = await sanitizeViews(
        tx,
        org,
        databaseId,
        nextProps,
        typeChanged ? def.id : undefined,
      );
      const dto = toPropertyDto(row!);
      const changes: Record<string, { from: unknown; to: unknown }> = {};
      if (input.name !== undefined && input.name !== def.name)
        changes.name = { from: def.name, to: input.name };
      if (typeChanged) changes.type = { from: def.type, to: newType };
      if (input.config !== undefined) changes.config = { from: null, to: 'updated' };
      if (Object.keys(changes).length > 0)
        await recordActivity(tx, {
          organizationId: org.id,
          actor,
          entityType: 'document',
          entityId: access.database.documentId,
          action: 'database.property_updated',
          changes: { ...changes, propertyId: { from: def.id, to: def.id } },
        });
      publishToDoc(ctx, hooks, org, actor, access, 'database.property.updated', {
        property: dto,
        rowsChanged: rewritten,
        viewIds: viewsChanged,
      });
      return dto;
    });
  } catch (err) {
    if (isUniqueViolation(err, PROPERTY_NAME_KEY)) throw duplicateNameError();
    throw err;
  }
}

/** Convert / prune every stored cell of `def` for its new type and option list. */
async function convertProperty(
  tx: Executor,
  org: OrgContext,
  databaseId: string,
  def: PropertyDef,
  newType: DatabasePropertyType,
  options: SelectOption[],
): Promise<{ options: SelectOption[]; rewritten: number }> {
  const r = schema.databaseRows;
  const cells = await tx
    .select({ rowId: r.id, value: sql<unknown>`${r.values} -> ${def.id}::text` })
    .from(r)
    .where(
      and(
        eq(r.databaseId, databaseId),
        eq(r.organizationId, org.id),
        sql`jsonb_exists(${r.values}, ${def.id}::text)`,
      ),
    )
    .orderBy(asc(r.position), asc(r.id));
  const userNames = new Map<string, string>();
  if (def.type === 'person') {
    const ids = [
      ...new Set(cells.map((cell) => cell.value).filter((v): v is string => typeof v === 'string')),
    ];
    if (ids.length > 0) {
      const users = await tx
        .select({ id: schema.users.id, name: schema.users.name })
        .from(schema.users)
        .innerJoin(
          schema.memberships,
          and(
            eq(schema.memberships.userId, schema.users.id),
            eq(schema.memberships.organizationId, org.id),
          ),
        )
        .where(
          inArray(
            schema.users.id,
            ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id)),
          ),
        );
      for (const u of users) userNames.set(u.id, u.name);
    }
  }
  const result = convertColumn(def, { type: newType, options }, cells, {
    userNames,
    newOptionId: uuidv7,
  });
  const before = new Map(cells.map((cell) => [cell.rowId, JSON.stringify(cell.value)]));
  const changed = result.cells.filter(
    (cell) => JSON.stringify(cell.value ?? null) !== before.get(cell.rowId),
  );
  await writeCells(tx, org, databaseId, def.id, changed);
  return { options: result.options, rewritten: changed.length };
}

export async function deleteProperty(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  propertyId: string,
): Promise<void> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  await inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'update');
    const { rows, target } = await findProperty(tx, org, databaseId, propertyId);
    if (toPropertyDef(target).isTitle)
      throw new AppError('unprocessable', 'The title property cannot be deleted');
    await tx
      .delete(schema.databaseProperties)
      .where(
        and(
          eq(schema.databaseProperties.id, target.id),
          eq(schema.databaseProperties.organizationId, org.id),
        ),
      );
    const r = schema.databaseRows;
    await tx
      .update(r)
      .set({ values: sql`${r.values} - ${target.id}::text` })
      .where(
        and(
          eq(r.databaseId, databaseId),
          eq(r.organizationId, org.id),
          sql`jsonb_exists(${r.values}, ${target.id}::text)`,
        ),
      );
    const remaining = rows.filter((p) => p.id !== target.id).map(toPropertyDef);
    const viewIds = await sanitizeViews(tx, org, databaseId, remaining);
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: 'database.property_deleted',
      changes: { property: { from: { id: target.id, name: target.name }, to: null } },
    });
    publishToDoc(ctx, hooks, org, actor, access, 'database.property.deleted', {
      propertyId: target.id,
      viewIds,
    });
  });
}

function assertPermutation(current: readonly string[], ids: readonly string[], what: string): void {
  const wanted = ids.map((id) => id.toLowerCase());
  const set = new Set(current);
  if (wanted.length !== current.length || !wanted.every((id) => set.has(id)))
    throwIfIssues([
      { path: 'body.ids', message: `Provide every ${what} id of this database exactly once` },
    ]);
}

export async function reorderProperties(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  ids: string[],
): Promise<c.DatabaseProperty[]> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'update');
    const rows = await loadPropertyRows(tx, org, databaseId);
    assertPermutation(
      rows.map((p) => p.id),
      ids,
      'property',
    );
    for (const [i, id] of ids.entries()) {
      await tx
        .update(schema.databaseProperties)
        .set({ position: i })
        .where(
          and(
            eq(schema.databaseProperties.id, id.toLowerCase()),
            eq(schema.databaseProperties.organizationId, org.id),
          ),
        );
    }
    const updated = (await loadPropertyRows(tx, org, databaseId)).map(toPropertyDto);
    publishToDoc(ctx, hooks, org, actor, access, 'database.properties.reordered', {
      propertyIds: updated.map((p) => p.id),
    });
    return updated;
  });
}

// --------------------------------------------------------------------------------- views

function firstGroupable(props: ReadonlyMap<string, PropertyDef>): string | null {
  for (const p of props.values()) if (isGroupable(p)) return p.id;
  return null;
}

function buildViewConfig(
  patch: ViewConfigPatch,
  base: ViewConfig,
  viewType: DatabaseViewType,
  props: ReadonlyMap<string, PropertyDef>,
): ViewConfig {
  // A board needs a group-by property: default to the first groupable one unless the request
  // explicitly cleared it.
  const effective: ViewConfigPatch = { ...patch };
  if (
    viewType === 'board' &&
    effective.groupByPropertyId === undefined &&
    base.groupByPropertyId === null
  ) {
    const auto = firstGroupable(props);
    if (auto) effective.groupByPropertyId = auto;
  }
  const { config, issues } = validateViewConfig(effective, base, viewType, props, 'body.config');
  throwIfIssues(issues, 'Invalid view configuration');
  return config;
}

async function findView(tx: Executor, org: OrgContext, databaseId: string, viewId: string) {
  const [view] = await tx
    .select()
    .from(schema.databaseViews)
    .where(
      and(
        eq(schema.databaseViews.id, viewId),
        eq(schema.databaseViews.databaseId, databaseId),
        eq(schema.databaseViews.organizationId, org.id),
      ),
    )
    .for('update')
    .limit(1);
  if (!view) throw new NotFoundError('View');
  return view;
}

export async function listViews(
  ctx: AppContext,
  org: OrgContext,
  access: DatabaseAccess,
): Promise<c.DatabaseView[]> {
  assertCanRead(org, access);
  return (await loadViewRows(ctx.db, org, access.database.id)).map(toViewDto);
}

export async function createView(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  input: { name: string; type: DatabaseViewType; config?: ViewConfigPatch },
): Promise<c.DatabaseView> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const props = byId((await loadPropertyRows(tx, org, databaseId)).map(toPropertyDef));
    const config = buildViewConfig(input.config ?? {}, defaultViewConfig(), input.type, props);
    const [stats] = await tx
      .select({ n: count(), max: sql<number | null>`max(${schema.databaseViews.position})` })
      .from(schema.databaseViews)
      .where(
        and(
          eq(schema.databaseViews.databaseId, databaseId),
          eq(schema.databaseViews.organizationId, org.id),
        ),
      );
    if (Number(stats?.n ?? 0) >= c.DATABASE_VIEWS_MAX)
      throw new AppError(
        'unprocessable',
        `A database can have at most ${c.DATABASE_VIEWS_MAX} views`,
      );
    const [row] = await tx
      .insert(schema.databaseViews)
      .values({
        organizationId: org.id,
        databaseId,
        name: input.name,
        type: input.type,
        config,
        position: (stats?.max ?? -1) + 1,
      })
      .returning();
    const dto = toViewDto(row!);
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: 'database.view_created',
      changes: { view: { from: null, to: { id: dto.id, name: dto.name, type: dto.type } } },
    });
    publishToDoc(ctx, hooks, org, actor, access, 'database.view.created', { view: dto });
    return dto;
  });
}

export async function updateView(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  viewId: string,
  input: { name?: string; type?: DatabaseViewType; config?: ViewConfigPatch },
): Promise<c.DatabaseView> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const view = await findView(tx, org, databaseId, viewId);
    const props = byId((await loadPropertyRows(tx, org, databaseId)).map(toPropertyDef));
    const type = input.type ?? view.type;
    const config = buildViewConfig(input.config ?? {}, readViewConfig(view.config), type, props);
    const [row] = await tx
      .update(schema.databaseViews)
      .set({ ...(input.name !== undefined ? { name: input.name } : {}), type, config })
      .where(
        and(eq(schema.databaseViews.id, view.id), eq(schema.databaseViews.organizationId, org.id)),
      )
      .returning();
    const dto = toViewDto(row!);
    publishToDoc(ctx, hooks, org, actor, access, 'database.view.updated', { view: dto });
    return dto;
  });
}

export async function deleteView(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  viewId: string,
): Promise<void> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  await inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    // Lock all views (stable order) so two concurrent deletes cannot remove the last two views.
    const views = await tx
      .select({ id: schema.databaseViews.id, name: schema.databaseViews.name })
      .from(schema.databaseViews)
      .where(
        and(
          eq(schema.databaseViews.databaseId, databaseId),
          eq(schema.databaseViews.organizationId, org.id),
        ),
      )
      .orderBy(asc(schema.databaseViews.id))
      .for('update');
    const target = views.find((v) => v.id === viewId.toLowerCase());
    if (!target) throw new NotFoundError('View');
    if (views.length <= 1)
      throw new AppError('unprocessable', 'A database needs at least one view');
    await tx
      .delete(schema.databaseViews)
      .where(
        and(
          eq(schema.databaseViews.id, target.id),
          eq(schema.databaseViews.organizationId, org.id),
        ),
      );
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'document',
      entityId: access.database.documentId,
      action: 'database.view_deleted',
      changes: { view: { from: { id: target.id, name: target.name }, to: null } },
    });
    publishToDoc(ctx, hooks, org, actor, access, 'database.view.deleted', { viewId: target.id });
  });
}

export async function reorderViews(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  access: DatabaseAccess,
  ids: string[],
): Promise<c.DatabaseView[]> {
  assertCanEdit(org, access);
  const databaseId = access.database.id;
  return inTransaction(ctx, async (tx, hooks) => {
    await lockDatabase(tx, org, databaseId, 'share');
    const views = await tx
      .select({ id: schema.databaseViews.id })
      .from(schema.databaseViews)
      .where(
        and(
          eq(schema.databaseViews.databaseId, databaseId),
          eq(schema.databaseViews.organizationId, org.id),
        ),
      )
      .orderBy(asc(schema.databaseViews.id))
      .for('update');
    assertPermutation(
      views.map((v) => v.id),
      ids,
      'view',
    );
    for (const [i, id] of ids.entries()) {
      await tx
        .update(schema.databaseViews)
        .set({ position: i })
        .where(
          and(
            eq(schema.databaseViews.id, id.toLowerCase()),
            eq(schema.databaseViews.organizationId, org.id),
          ),
        );
    }
    const updated = (await loadViewRows(tx, org, databaseId)).map(toViewDto);
    publishToDoc(ctx, hooks, org, actor, access, 'database.views.reordered', {
      viewIds: updated.map((v) => v.id),
    });
    return updated;
  });
}
