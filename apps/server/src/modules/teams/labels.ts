import { and, asc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { isUuid, QUOTAS } from '@nexus/shared';
import type { TeamCtx } from '@nexus/shared/authz';
import type { labelsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { authorize, loadTeam, readableTeamIds } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { assertQuota } from '../../lib/quota';
import { ConflictError, NotFoundError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { lockAndLoadTeam, lockNamespace, publishScoped } from './shared';

/**
 * Issue labels. Org-wide labels (team_id NULL) are visible to every member; team labels follow
 * the team's visibility. Permissions come from the 'label' policy (see contracts/labels.ts).
 */
type LabelRow = typeof schema.labels.$inferSelect;
type Label = labelsContract.Label;

const CONFLICT = 'A label with this name already exists';

export function toLabelDto(row: LabelRow): Label {
  return {
    id: row.id,
    teamId: row.teamId,
    name: row.name,
    color: row.color,
    description: row.description,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapLabelConflict(err: unknown): unknown {
  return isUniqueViolation(err, 'labels_team_name_key') ||
    isUniqueViolation(err, 'labels_org_name_key')
    ? new ConflictError(CONFLICT, 'already_exists')
    : err;
}

/**
 * Tenant-scoped label lookup plus its authorization context. The team context comes from the
 * shared `loadTeam` loader, so labels of teams the caller cannot read are concealed (404).
 * With `lockTeam`, the label's team row is share-locked first (blocks a concurrent archive).
 */
async function loadLabel(
  db: Executor,
  org: OrgContext,
  labelId: string,
  lockTeam = false,
): Promise<{ label: LabelRow; team: TeamCtx | null }> {
  if (!isUuid(labelId)) throw new NotFoundError('Label');
  const [label] = await db
    .select()
    .from(schema.labels)
    .where(and(eq(schema.labels.id, labelId), eq(schema.labels.organizationId, org.id)))
    .limit(1);
  if (!label) throw new NotFoundError('Label');
  if (!label.teamId) return { label, team: null };
  const { ctx } = lockTeam
    ? await lockAndLoadTeam(db, org, label.teamId, 'share')
    : await loadTeam(db, org, label.teamId);
  return { label, team: ctx };
}

/**
 * Names are unique per scope (database), and a team label may not reuse an org-wide label's
 * name since both show up in the team's picker. Callers hold the org's label namespace lock.
 */
async function assertNameFree(
  tx: Executor,
  orgId: string,
  teamId: string | null,
  name: string,
  exceptId?: string,
): Promise<void> {
  const l = schema.labels;
  const [clash] = await tx
    .select({ id: l.id })
    .from(l)
    .where(
      and(
        eq(l.organizationId, orgId),
        sql`lower(${l.name}) = lower(${name})`,
        teamId ? or(isNull(l.teamId), eq(l.teamId, teamId)) : isNull(l.teamId),
        exceptId ? ne(l.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  if (clash) throw new ConflictError(CONFLICT, 'already_exists');
}

export async function listLabels(
  ctx: AppContext,
  org: OrgContext,
  query: { teamId?: string; includeArchived: boolean },
): Promise<Label[]> {
  authorize(org, 'read', { kind: 'label', team: null }, 'Label');
  let teamIds: string[];
  if (query.teamId) {
    const { ctx: teamCtx } = await loadTeam(ctx.db, org, query.teamId);
    authorize(org, 'read', { kind: 'label', team: teamCtx }, 'Team');
    teamIds = [query.teamId];
  } else {
    teamIds = await readableTeamIds(ctx.db, org);
  }
  const l = schema.labels;
  const rows = await ctx.db
    .select()
    .from(l)
    .where(
      and(
        eq(l.organizationId, org.id),
        teamIds.length > 0 ? or(isNull(l.teamId), inArray(l.teamId, teamIds)) : isNull(l.teamId),
        query.includeArchived ? undefined : isNull(l.archivedAt),
      ),
    )
    .orderBy(sql`lower(${l.name})`, asc(l.id));
  return rows.map(toLabelDto);
}

export async function getLabel(ctx: AppContext, org: OrgContext, labelId: string): Promise<Label> {
  const { label, team } = await loadLabel(ctx.db, org, labelId);
  authorize(org, 'read', { kind: 'label', team }, 'Label');
  return toLabelDto(label);
}

export async function createLabel(
  ctx: AppContext,
  org: OrgContext,
  input: { name: string; color: string; description?: string | null; teamId?: string | null },
): Promise<Label> {
  const teamId = input.teamId ?? null;
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      const team = teamId ? (await lockAndLoadTeam(tx, org, teamId, 'share')).ctx : null;
      authorize(org, 'create', { kind: 'label', team }, teamId ? 'Team' : 'Label');
      await lockNamespace(tx, 'labels', org.id);
      await assertQuota(
        tx,
        schema.labels,
        eq(schema.labels.organizationId, org.id),
        QUOTAS.labelsPerOrg,
        'labels per organization',
      );
      await assertNameFree(tx, org.id, teamId, input.name);
      const [row] = await tx
        .insert(schema.labels)
        .values({
          organizationId: org.id,
          teamId,
          name: input.name,
          color: input.color,
          description: input.description || null,
        })
        .returning();
      const dto = toLabelDto(row!);
      hooks.afterCommit(() => publishScoped(ctx, org, teamId, 'label.created', { label: dto }));
      return dto;
    });
  } catch (err) {
    throw mapLabelConflict(err);
  }
}

export async function updateLabel(
  ctx: AppContext,
  org: OrgContext,
  labelId: string,
  input: { name?: string; color?: string; description?: string | null; archived?: boolean },
): Promise<Label> {
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      const { label, team } = await loadLabel(tx, org, labelId, true);
      authorize(org, 'update', { kind: 'label', team }, 'Label');
      if (input.name !== undefined && input.name !== label.name) {
        await lockNamespace(tx, 'labels', org.id);
        await assertNameFree(tx, org.id, label.teamId, input.name, label.id);
      }
      const archivedAt =
        input.archived === undefined
          ? undefined
          : input.archived
            ? (label.archivedAt ?? ctx.clock.now())
            : null;
      const [row] = await tx
        .update(schema.labels)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          ...(input.description !== undefined ? { description: input.description || null } : {}),
          ...(archivedAt !== undefined ? { archivedAt } : {}),
        })
        .where(and(eq(schema.labels.id, label.id), eq(schema.labels.organizationId, org.id)))
        .returning();
      const dto = toLabelDto(row!);
      hooks.afterCommit(() =>
        publishScoped(ctx, org, label.teamId, 'label.updated', { label: dto }),
      );
      return dto;
    });
  } catch (err) {
    throw mapLabelConflict(err);
  }
}

/** Delete a label: issue links cascade; templates drop it from their default label ids. */
export async function deleteLabel(
  ctx: AppContext,
  org: OrgContext,
  labelId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { label, team } = await loadLabel(tx, org, labelId, true);
    authorize(org, 'delete', { kind: 'label', team }, 'Label');
    const t = schema.issueTemplates;
    await tx
      .update(t)
      .set({
        defaults: sql`jsonb_set(${t.defaults}, '{labelIds}', coalesce((SELECT jsonb_agg(e) FROM jsonb_array_elements(${t.defaults} -> 'labelIds') AS e WHERE e <> to_jsonb(${label.id}::text)), '[]'::jsonb))`,
      })
      .where(and(eq(t.organizationId, org.id), sql`(${t.defaults} -> 'labelIds') ? ${label.id}`));
    await tx
      .delete(schema.labels)
      .where(and(eq(schema.labels.id, label.id), eq(schema.labels.organizationId, org.id)));
    hooks.afterCommit(() =>
      publishScoped(ctx, org, label.teamId, 'label.deleted', {
        labelId: label.id,
        teamId: label.teamId,
      }),
    );
  });
}
