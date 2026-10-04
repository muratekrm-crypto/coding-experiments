import { isUniqueViolation } from '@nexus/db';
import type { LabelDto } from '@nexus/shared/schemas';
import { assertCan, canDo, teamAttrs, TEAM_ATTR_SELECT } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { AlreadyExistsError, NotFoundError } from '../errors.js';
import { transact } from '../events.js';
import { labelDto, LABEL_SELECT } from '../presenters.js';
import { recordActivity } from './activity.js';

/** Organization-wide labels plus labels of teams the caller can read. */
export async function listLabels(
  deps: CoreDeps,
  ctx: OrgContext,
  teamId?: string,
): Promise<LabelDto[]> {
  const rows = await deps.db.label.findMany({
    where: {
      organizationId: ctx.orgId,
      archivedAt: null,
      ...(teamId ? { OR: [{ teamId }, { teamId: null }] } : {}),
    },
    orderBy: { name: 'asc' },
    select: { ...LABEL_SELECT, team: { select: TEAM_ATTR_SELECT } },
  });
  return rows
    .filter((l) =>
      canDo(ctx.principal, 'read', { kind: 'label', team: l.team ? teamAttrs(l.team) : null }),
    )
    .map(labelDto);
}

async function loadLabel(deps: CoreDeps, ctx: OrgContext, id: string) {
  const label = await deps.db.label.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: { ...LABEL_SELECT, team: { select: TEAM_ATTR_SELECT } },
  });
  if (!label) throw new NotFoundError('Label');
  assertCan(
    ctx.principal,
    'read',
    { kind: 'label', team: label.team ? teamAttrs(label.team) : null },
    'Label',
  );
  return label;
}

export async function createLabel(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    color: string;
    description?: string | undefined;
    teamId?: string | null | undefined;
  },
): Promise<LabelDto> {
  let teamRef = null;
  if (input.teamId) {
    const team = await deps.db.team.findFirst({
      where: { id: input.teamId, organizationId: ctx.orgId },
      select: TEAM_ATTR_SELECT,
    });
    if (!team) throw new NotFoundError('Team');
    teamRef = teamAttrs(team);
  }
  assertCan(ctx.principal, 'create', { kind: 'label', team: teamRef }, 'Label');
  try {
    const label = await transact(deps.db, async (tx) => {
      const l = await tx.label.create({
        data: {
          organizationId: ctx.orgId,
          teamId: input.teamId ?? null,
          name: input.name,
          nameKey: input.name.toLowerCase(),
          color: input.color,
          description: input.description ?? null,
          createdById: ctx.principal.userId,
        },
        select: LABEL_SELECT,
      });
      await recordActivity(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        entityType: 'label',
        entityId: l.id,
        action: 'label.created',
        metadata: { name: l.name },
      });
      return l;
    });
    return labelDto(label);
  } catch (err) {
    if (isUniqueViolation(err))
      throw new AlreadyExistsError(`A label named "${input.name}" already exists`, {
        field: 'name',
      });
    throw err;
  }
}

export async function updateLabel(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    color?: string | undefined;
    description?: string | null | undefined;
  },
): Promise<LabelDto> {
  const label = await loadLabel(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'label', team: label.team ? teamAttrs(label.team) : null },
    'Label',
  );
  try {
    const row = await deps.db.label.update({
      where: { id },
      data: {
        ...(input.name !== undefined
          ? { name: input.name, nameKey: input.name.toLowerCase() }
          : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
      select: LABEL_SELECT,
    });
    return labelDto(row);
  } catch (err) {
    if (isUniqueViolation(err))
      throw new AlreadyExistsError(`A label named "${input.name}" already exists`, {
        field: 'name',
      });
    throw err;
  }
}

export async function deleteLabel(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const label = await loadLabel(deps, ctx, id);
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'label', team: label.team ? teamAttrs(label.team) : null },
    'Label',
  );
  await transact(deps.db, async (tx) => {
    await tx.label.delete({ where: { id } });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'label',
      entityId: id,
      action: 'label.deleted',
      metadata: { name: label.name },
    });
  });
}
