import { and, asc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { isUuid, QUOTAS, type CustomFieldType } from '@nexus/shared';
import type { TeamCtx } from '@nexus/shared/authz';
import type { teamsContract } from '@nexus/shared/contracts';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { authorize, loadTeam, readableTeamIds } from '../../authz/resources';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors';
import { assertQuota } from '../../lib/quota';
import type { OrgContext } from '../../http/route';
import { mergeOptions, type OptionInput } from './field-options';
import { lockAndLoadTeam, lockNamespace, publishScoped } from './shared';

/**
 * Custom issue field definitions, org-wide (team_id NULL) or team-scoped. Values live in
 * `issues.custom_fields` keyed by definition id (select values hold an option id).
 * Managed by owners/admins (org-wide) or team managers ('customField' policy).
 */
type FieldRow = typeof schema.customFieldDefinitions.$inferSelect;
type CustomField = teamsContract.CustomField;

const CONFLICT = 'A custom field with this name already exists';

function toFieldDto(row: FieldRow): CustomField {
  return {
    id: row.id,
    teamId: row.teamId,
    name: row.name,
    type: row.type,
    options: row.options.map((o) => ({
      id: o.id,
      name: o.name,
      ...(o.color !== undefined ? { color: o.color } : {}),
    })),
    position: row.position,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadField(
  db: Executor,
  org: OrgContext,
  fieldId: string,
  lockTeam = false,
): Promise<{ field: FieldRow; team: TeamCtx | null }> {
  if (!isUuid(fieldId)) throw new NotFoundError('Custom field');
  const f = schema.customFieldDefinitions;
  const [field] = await db
    .select()
    .from(f)
    .where(and(eq(f.id, fieldId), eq(f.organizationId, org.id), isNull(f.archivedAt)))
    .limit(1);
  if (!field) throw new NotFoundError('Custom field');
  if (!field.teamId) return { field, team: null };
  const { ctx } = lockTeam
    ? await lockAndLoadTeam(db, org, field.teamId, 'share')
    : await loadTeam(db, org, field.teamId);
  return { field, team: ctx };
}

/** Same rule as labels: unique per scope, and team fields may not shadow org-wide ones. */
async function assertNameFree(
  tx: Executor,
  orgId: string,
  teamId: string | null,
  name: string,
  exceptId?: string,
): Promise<void> {
  const f = schema.customFieldDefinitions;
  const [clash] = await tx
    .select({ id: f.id })
    .from(f)
    .where(
      and(
        eq(f.organizationId, orgId),
        isNull(f.archivedAt),
        sql`lower(${f.name}) = lower(${name})`,
        teamId ? or(isNull(f.teamId), eq(f.teamId, teamId)) : isNull(f.teamId),
        exceptId ? ne(f.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  if (clash) throw new ConflictError(CONFLICT, 'already_exists');
}

export async function listCustomFields(
  ctx: AppContext,
  org: OrgContext,
  query: { teamId?: string },
): Promise<CustomField[]> {
  authorize(org, 'read', { kind: 'customField', team: null }, 'Custom field');
  let teamIds: string[];
  if (query.teamId) {
    const { ctx: teamCtx } = await loadTeam(ctx.db, org, query.teamId);
    authorize(org, 'read', { kind: 'customField', team: teamCtx }, 'Team');
    teamIds = [query.teamId];
  } else {
    teamIds = await readableTeamIds(ctx.db, org);
  }
  const f = schema.customFieldDefinitions;
  const rows = await ctx.db
    .select()
    .from(f)
    .where(
      and(
        eq(f.organizationId, org.id),
        isNull(f.archivedAt),
        teamIds.length > 0 ? or(isNull(f.teamId), inArray(f.teamId, teamIds)) : isNull(f.teamId),
      ),
    )
    .orderBy(asc(f.position), sql`lower(${f.name})`, asc(f.id));
  return rows.map(toFieldDto);
}

export async function getCustomField(
  ctx: AppContext,
  org: OrgContext,
  fieldId: string,
): Promise<CustomField> {
  const { field, team } = await loadField(ctx.db, org, fieldId);
  authorize(org, 'read', { kind: 'customField', team }, 'Custom field');
  return toFieldDto(field);
}

export async function createCustomField(
  ctx: AppContext,
  org: OrgContext,
  input: {
    name: string;
    type: CustomFieldType;
    teamId?: string | null;
    options?: OptionInput[];
    position?: number;
  },
): Promise<CustomField> {
  const teamId = input.teamId ?? null;
  return inTransaction(ctx, async (tx, hooks) => {
    const team = teamId ? (await lockAndLoadTeam(tx, org, teamId, 'share')).ctx : null;
    authorize(org, 'create', { kind: 'customField', team }, teamId ? 'Team' : 'Custom field');
    if ((input.options ?? []).some((o) => o.id !== undefined))
      throw new AppError('unprocessable', 'New options cannot carry ids');
    await lockNamespace(tx, 'custom-fields', org.id);
    const f = schema.customFieldDefinitions;
    await assertQuota(
      tx,
      f,
      eq(f.organizationId, org.id),
      QUOTAS.customFieldsPerOrg,
      'custom fields per organization',
    );
    await assertNameFree(tx, org.id, teamId, input.name);
    let position = input.position;
    if (position === undefined) {
      const [max] = await tx
        .select({ p: sql<number | null>`max(${f.position})` })
        .from(f)
        .where(
          and(
            eq(f.organizationId, org.id),
            teamId ? eq(f.teamId, teamId) : isNull(f.teamId),
            isNull(f.archivedAt),
          ),
        );
      position = max?.p == null ? 0 : Math.floor(Number(max.p)) + 1;
    }
    const merged = mergeOptions([], input.options ?? [], uuidv7);
    const [row] = await tx
      .insert(f)
      .values({
        organizationId: org.id,
        teamId,
        name: input.name,
        type: input.type,
        options: merged.ok ? merged.options : [],
        position,
      })
      .returning();
    const dto = toFieldDto(row!);
    hooks.afterCommit(() =>
      publishScoped(ctx, org, teamId, 'custom_field.created', { field: dto }),
    );
    return dto;
  });
}

/** Drop stored values of `fieldId` from issues (all of them, or only those holding `optionIds`). */
async function clearIssueValues(
  tx: Executor,
  orgId: string,
  fieldId: string,
  optionIds?: readonly string[],
): Promise<void> {
  const i = schema.issues;
  const value = sql`${i.customFields} ->> ${fieldId}`;
  await tx
    .update(i)
    .set({
      customFields: sql`${i.customFields} - ${fieldId}::text`,
      version: sql`${i.version} + 1`,
    })
    .where(
      and(
        eq(i.organizationId, orgId),
        optionIds ? inArray(value, [...optionIds]) : sql`${i.customFields} ? ${fieldId}`,
      ),
    );
}

export async function updateCustomField(
  ctx: AppContext,
  org: OrgContext,
  fieldId: string,
  input: { name?: string; options?: OptionInput[]; position?: number },
): Promise<CustomField> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { field, team } = await loadField(tx, org, fieldId, true);
    authorize(org, 'update', { kind: 'customField', team }, 'Custom field');
    const f = schema.customFieldDefinitions;
    // Serialize concurrent edits of the option list (read-modify-write).
    await tx
      .select({ id: f.id })
      .from(f)
      .where(and(eq(f.id, field.id), eq(f.organizationId, org.id)))
      .for('update');
    const [fresh] = await tx
      .select()
      .from(f)
      .where(and(eq(f.id, field.id), eq(f.organizationId, org.id), isNull(f.archivedAt)))
      .limit(1);
    if (!fresh) throw new NotFoundError('Custom field');
    if (input.name !== undefined && input.name !== fresh.name) {
      await lockNamespace(tx, 'custom-fields', org.id);
      await assertNameFree(tx, org.id, fresh.teamId, input.name, fresh.id);
    }
    let options: FieldRow['options'] | undefined;
    if (input.options !== undefined) {
      if (fresh.type !== 'select')
        throw new AppError('unprocessable', 'Only select fields have options');
      if (input.options.length === 0)
        throw new AppError('unprocessable', 'Select fields need at least one option');
      const merged = mergeOptions(fresh.options, input.options, uuidv7);
      if (!merged.ok)
        throw new AppError('unprocessable', 'Unknown option id', { optionIds: merged.unknownIds });
      options = merged.options;
      if (merged.removedIds.length > 0)
        await clearIssueValues(tx, org.id, fresh.id, merged.removedIds);
    }
    const [row] = await tx
      .update(f)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(options !== undefined ? { options } : {}),
      })
      .where(and(eq(f.id, fresh.id), eq(f.organizationId, org.id)))
      .returning();
    const dto = toFieldDto(row!);
    hooks.afterCommit(() =>
      publishScoped(ctx, org, fresh.teamId, 'custom_field.updated', { field: dto }),
    );
    return dto;
  });
}

/** Delete a definition and every value stored for it on issues. */
export async function deleteCustomField(
  ctx: AppContext,
  org: OrgContext,
  fieldId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { field, team } = await loadField(tx, org, fieldId, true);
    authorize(org, 'delete', { kind: 'customField', team }, 'Custom field');
    const f = schema.customFieldDefinitions;
    const deleted = await tx
      .delete(f)
      .where(and(eq(f.id, field.id), eq(f.organizationId, org.id)))
      .returning({ id: f.id });
    if (deleted.length === 0) throw new NotFoundError('Custom field');
    await clearIssueValues(tx, org.id, field.id);
    hooks.afterCommit(() =>
      publishScoped(ctx, org, field.teamId, 'custom_field.deleted', {
        fieldId: field.id,
        teamId: field.teamId,
      }),
    );
  });
}
