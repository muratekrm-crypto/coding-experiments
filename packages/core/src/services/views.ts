import type { Prisma } from '@nexus/db';
import {
  savedViewConfigSchema,
  type SavedViewConfig,
  type SavedViewDto,
} from '@nexus/shared/schemas';
import { assertCan, canDo, teamAttrs, TEAM_ATTR_SELECT } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { asJson, iso } from '../presenters.js';

/*
 * Saved issue views: a named filter/sort/grouping/layout. Personal by default; shared
 * views are visible to everyone who can see their team (or, without a team, to all
 * non-guest members). A view stores *criteria*, never results: opening a shared view
 * still returns only the issues the viewer may read.
 */

const VIEW_SELECT = {
  id: true,
  name: true,
  teamId: true,
  shared: true,
  ownerId: true,
  config: true,
  createdAt: true,
  updatedAt: true,
  team: { select: TEAM_ATTR_SELECT },
} as const;

type ViewRow = Prisma.SavedViewGetPayload<{ select: typeof VIEW_SELECT }>;

function viewDto(v: ViewRow): SavedViewDto {
  const parsed = savedViewConfigSchema.safeParse(v.config ?? {});
  return {
    id: v.id,
    name: v.name,
    teamId: v.teamId,
    shared: v.shared,
    ownerId: v.ownerId,
    config: parsed.success ? parsed.data : savedViewConfigSchema.parse({}),
    createdAt: iso(v.createdAt),
    updatedAt: iso(v.updatedAt),
  };
}

function viewRef(v: ViewRow) {
  return { ownerId: v.ownerId, shared: v.shared, team: v.team ? teamAttrs(v.team) : null };
}

export async function listSavedViews(
  deps: CoreDeps,
  ctx: OrgContext,
  q: { teamId?: string | undefined } = {},
): Promise<SavedViewDto[]> {
  const rows = await deps.db.savedView.findMany({
    where: {
      organizationId: ctx.orgId,
      OR: [{ ownerId: ctx.principal.userId }, { shared: true }],
      ...(q.teamId ? { teamId: q.teamId } : {}),
    },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    take: 500,
    select: VIEW_SELECT,
  });
  return rows
    .filter((v) => canDo(ctx.principal, 'read', { kind: 'view', view: viewRef(v) }))
    .map(viewDto);
}

async function loadView(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  action: 'read' | 'update' | 'delete',
): Promise<ViewRow> {
  const row = await deps.db.savedView.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: VIEW_SELECT,
  });
  if (!row) throw new NotFoundError('View');
  assertCan(ctx.principal, action, { kind: 'view', view: viewRef(row) }, 'View');
  return row;
}

export async function getSavedView(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<SavedViewDto> {
  return viewDto(await loadView(deps, ctx, id, 'read'));
}

async function assertTeamReadable(
  deps: CoreDeps,
  ctx: OrgContext,
  teamId: string | null | undefined,
): Promise<string | null> {
  if (!teamId) return null;
  const team = await deps.db.team.findFirst({
    where: { id: teamId, organizationId: ctx.orgId },
    select: TEAM_ATTR_SELECT,
  });
  if (!team || !canDo(ctx.principal, 'read', { kind: 'team', team: teamAttrs(team) }))
    throw ValidationError.field('teamId', 'Unknown team');
  return team.id;
}

export async function createSavedView(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    teamId?: string | null | undefined;
    shared: boolean;
    config: SavedViewConfig;
  },
): Promise<SavedViewDto> {
  assertCan(ctx.principal, 'create', { kind: 'view', shared: input.shared }, 'View');
  const teamId = await assertTeamReadable(deps, ctx, input.teamId);
  const count = await deps.db.savedView.count({
    where: { organizationId: ctx.orgId, ownerId: ctx.principal.userId },
  });
  if (count >= 200) throw ValidationError.field('name', 'You can have at most 200 saved views');
  const row = await deps.db.savedView.create({
    data: {
      organizationId: ctx.orgId,
      ownerId: ctx.principal.userId,
      teamId,
      name: input.name,
      shared: input.shared,
      config: asJson(input.config),
    },
    select: VIEW_SELECT,
  });
  return viewDto(row);
}

export async function updateSavedView(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    shared?: boolean | undefined;
    config?: SavedViewConfig | undefined;
  },
): Promise<SavedViewDto> {
  const view = await loadView(deps, ctx, id, 'update');
  // Sharing a personal view is the same decision as creating a shared one.
  if (input.shared === true && !view.shared)
    assertCan(ctx.principal, 'create', { kind: 'view', shared: true }, 'View');
  const row = await deps.db.savedView.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.shared !== undefined ? { shared: input.shared } : {}),
      ...(input.config !== undefined ? { config: asJson(input.config) } : {}),
    },
    select: VIEW_SELECT,
  });
  return viewDto(row);
}

export async function deleteSavedView(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  await loadView(deps, ctx, id, 'delete');
  await deps.db.savedView.delete({ where: { id } });
}
