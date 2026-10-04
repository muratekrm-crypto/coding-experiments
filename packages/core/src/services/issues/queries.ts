import type { Prisma } from '@nexus/db';
import {
  buildPage,
  dateOnlyToUtcDate,
  formatIssueIdentifier,
  parseIssueIdentifier,
  type CursorValue,
  type Page,
} from '@nexus/shared';
import type { IssueDetail, IssueFilter, IssueSortField, IssueSummary } from '@nexus/shared/schemas';
import { accessibleTeamIds, canDo, teamAttrs, TEAM_ATTR_SELECT } from '../../authz.js';
import type { OrgContext } from '../../context.js';
import type { CoreDeps } from '../../deps.js';
import { ValidationError } from '../../errors.js';
import { readCursor } from '../../pagination.js';
import {
  isoOrNull,
  issueSummary,
  ISSUE_SUMMARY_SELECT,
  userSummary,
  USER_SUMMARY_SELECT,
  type IssueSummaryRow,
} from '../../presenters.js';
import { resolveIssue } from './common.js';

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

export async function getIssueDetail(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  options: { includeDeleted?: boolean } = {},
): Promise<IssueDetail> {
  const core = await resolveIssue(deps, ctx, idOrIdentifier, options);
  const row = await deps.db.issue.findUniqueOrThrow({
    where: { id: core.id },
    select: {
      ...ISSUE_SUMMARY_SELECT,
      description: true,
      recurrence: true,
      customFields: true,
      startedAt: true,
      canceledAt: true,
      deletedAt: true,
      creator: { select: USER_SUMMARY_SELECT },
      parent: {
        select: {
          id: true,
          number: true,
          title: true,
          deletedAt: true,
          team: { select: { ...TEAM_ATTR_SELECT, key: true } },
        },
      },
      children: {
        where: { deletedAt: null },
        orderBy: { sortOrder: 'asc' },
        take: 200,
        select: { ...ISSUE_SUMMARY_SELECT, team: { select: { ...TEAM_ATTR_SELECT, key: true } } },
      },
      relations: {
        select: {
          id: true,
          type: true,
          relatedIssue: {
            select: {
              id: true,
              number: true,
              title: true,
              deletedAt: true,
              state: { select: { type: true } },
              team: { select: { ...TEAM_ATTR_SELECT, key: true } },
            },
          },
        },
      },
      inverseRelations: {
        select: {
          id: true,
          type: true,
          issue: {
            select: {
              id: true,
              number: true,
              title: true,
              deletedAt: true,
              state: { select: { type: true } },
              team: { select: { ...TEAM_ATTR_SELECT, key: true } },
            },
          },
        },
      },
      subscribers: { select: { userId: true } },
    },
  });
  // Linked issues in teams the viewer cannot read are omitted entirely (no title leaks).
  const readable = (t: { id: string; visibility: 'PUBLIC' | 'PRIVATE'; archivedAt: Date | null }) =>
    canDo(ctx.principal, 'read', { kind: 'issue', team: teamAttrs(t) });
  const teamRef = teamAttrs(core.team);
  const summary = issueSummary(row as unknown as IssueSummaryRow);
  return {
    ...summary,
    description: row.description ?? null,
    creator: userSummary(row.creator),
    parent:
      row.parent && !row.parent.deletedAt && readable(row.parent.team)
        ? {
            id: row.parent.id,
            identifier: formatIssueIdentifier(row.parent.team.key, row.parent.number),
            title: row.parent.title,
          }
        : null,
    subIssues: row.children
      .filter((c) => readable(c.team))
      .map((c) => issueSummary(c as unknown as IssueSummaryRow)),
    relations: [
      ...row.relations
        .filter((r) => !r.relatedIssue.deletedAt && readable(r.relatedIssue.team))
        .map((r) => ({
          id: r.id,
          type: r.type,
          direction: 'outgoing' as const,
          issue: {
            id: r.relatedIssue.id,
            identifier: formatIssueIdentifier(r.relatedIssue.team.key, r.relatedIssue.number),
            title: r.relatedIssue.title,
            stateType: r.relatedIssue.state.type,
          },
        })),
      ...row.inverseRelations
        .filter((r) => !r.issue.deletedAt && readable(r.issue.team))
        .map((r) => ({
          id: r.id,
          type: r.type,
          direction: 'incoming' as const,
          issue: {
            id: r.issue.id,
            identifier: formatIssueIdentifier(r.issue.team.key, r.issue.number),
            title: r.issue.title,
            stateType: r.issue.state.type,
          },
        })),
    ],
    watcherIds: row.subscribers.map((s) => s.userId),
    viewerIsWatching: row.subscribers.some((s) => s.userId === ctx.principal.userId),
    recurrence: row.recurrence ?? null,
    customFields: (row.customFields ?? {}) as Record<string, unknown>,
    startedAt: isoOrNull(row.startedAt),
    canceledAt: isoOrNull(row.canceledAt),
    deletedAt: isoOrNull(row.deletedAt),
    viewerPermissions: {
      update: canDo(ctx.principal, 'update', {
        kind: 'issue',
        team: teamRef,
        issue: { creatorId: core.creatorId },
      }),
      delete: canDo(ctx.principal, 'delete', {
        kind: 'issue',
        team: teamRef,
        issue: { creatorId: core.creatorId },
      }),
      comment: canDo(ctx.principal, 'create', {
        kind: 'comment',
        parent: { kind: 'issue', team: teamRef },
      }),
    },
  };
}

// ---------------------------------------------------------------------------
// List (filters + keyset pagination)
// ---------------------------------------------------------------------------

interface SortSpec {
  field: 'sortOrder' | 'priorityRank' | 'createdAt' | 'updatedAt' | 'dueDate' | 'title' | 'number';
  kind: 'string' | 'number' | 'date';
  nullable: boolean;
}

const SORTS: Record<IssueSortField, SortSpec> = {
  manual: { field: 'sortOrder', kind: 'string', nullable: false },
  priority: { field: 'priorityRank', kind: 'number', nullable: false },
  createdAt: { field: 'createdAt', kind: 'date', nullable: false },
  updatedAt: { field: 'updatedAt', kind: 'date', nullable: false },
  dueDate: { field: 'dueDate', kind: 'date', nullable: true },
  title: { field: 'title', kind: 'string', nullable: false },
  number: { field: 'number', kind: 'number', nullable: false },
};

function cursorValueOf(row: Record<string, unknown>, spec: SortSpec): CursorValue {
  const v = row[spec.field];
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  return v as CursorValue;
}

function toFieldValue(v: CursorValue, spec: SortSpec): unknown {
  if (v === null) return null;
  if (spec.kind === 'date') {
    const d = new Date(String(v));
    if (Number.isNaN(d.getTime()))
      throw ValidationError.field('cursor', 'Invalid or expired cursor');
    return d;
  }
  if (spec.kind === 'number' && typeof v !== 'number')
    throw ValidationError.field('cursor', 'Invalid or expired cursor');
  if (spec.kind === 'string' && typeof v !== 'string')
    throw ValidationError.field('cursor', 'Invalid or expired cursor');
  return v;
}

/** Keyset predicate for ORDER BY field <dir> [NULLS LAST], id <dir>. */
export function keysetWhere(
  spec: SortSpec,
  dir: 'asc' | 'desc',
  cursor: CursorValue[] | null,
): Prisma.IssueWhereInput {
  if (!cursor) return {};
  const [rawValue, rawId] = cursor;
  if (typeof rawId !== 'string') throw ValidationError.field('cursor', 'Invalid or expired cursor');
  const value = toFieldValue(rawValue ?? null, spec);
  const op = dir === 'asc' ? 'gt' : 'lt';
  const f = spec.field;
  if (value === null) {
    // Already in the NULLS LAST tail: only later nulls remain.
    return { [f]: null, id: { [op]: rawId } } as Prisma.IssueWhereInput;
  }
  const or: Prisma.IssueWhereInput[] = [
    { [f]: { [op]: value } } as Prisma.IssueWhereInput,
    { [f]: value, id: { [op]: rawId } } as Prisma.IssueWhereInput,
  ];
  if (spec.nullable) or.push({ [f]: null } as Prisma.IssueWhereInput);
  return { OR: or };
}

export async function buildIssueWhere(
  deps: CoreDeps,
  ctx: OrgContext,
  f: IssueFilter,
): Promise<Prisma.IssueWhereInput> {
  const accessible = await accessibleTeamIds(deps.db, ctx.principal);
  const teamIds = f.teamIds ? accessible.filter((id) => f.teamIds?.includes(id)) : accessible;
  const me = ctx.principal.userId;
  const and: Prisma.IssueWhereInput[] = [];

  if (f.assigneeIds?.length) {
    const ids = f.assigneeIds.filter((a) => a !== 'none').map((a) => (a === 'me' ? me : a));
    const or: Prisma.IssueWhereInput[] = [];
    if (ids.length) or.push({ assigneeId: { in: ids } });
    if (f.assigneeIds.includes('none')) or.push({ assigneeId: null });
    and.push({ OR: or });
  }
  if (f.projectIds?.length) {
    const ids = f.projectIds.filter((p) => p !== 'none');
    const or: Prisma.IssueWhereInput[] = [];
    if (ids.length) or.push({ projectId: { in: ids } });
    if (f.projectIds.includes('none')) or.push({ projectId: null });
    and.push({ OR: or });
  }
  if (f.search) {
    const q = f.search.trim();
    const or: Prisma.IssueWhereInput[] = [{ title: { contains: q, mode: 'insensitive' } }];
    const ident = parseIssueIdentifier(q);
    if (ident) {
      const team = await deps.db.team.findFirst({
        where: { organizationId: ctx.orgId, key: ident.teamKey },
        select: { id: true },
      });
      if (team) or.push({ teamId: team.id, number: ident.number });
    }
    if (/^\d{1,9}$/.test(q)) or.push({ number: Number(q) });
    and.push({ OR: or });
  }

  return {
    organizationId: ctx.orgId,
    teamId: { in: teamIds },
    deletedAt: null,
    ...(f.includeArchived ? {} : { archivedAt: null }),
    ...(f.stateIds?.length ? { stateId: { in: f.stateIds } } : {}),
    ...(f.stateTypes?.length ? { state: { type: { in: f.stateTypes } } } : {}),
    ...(f.creatorIds?.length
      ? { creatorId: { in: f.creatorIds.map((c) => (c === 'me' ? me : c)) } }
      : {}),
    ...(f.labelIds?.length ? { labels: { some: { labelId: { in: f.labelIds } } } } : {}),
    ...(f.priorities?.length ? { priority: { in: f.priorities } } : {}),
    ...(f.milestoneIds?.length ? { milestoneId: { in: f.milestoneIds } } : {}),
    ...(f.dueAfter || f.dueBefore
      ? {
          dueDate: {
            ...(f.dueAfter ? { gte: dateOnlyToUtcDate(f.dueAfter) } : {}),
            ...(f.dueBefore ? { lte: dateOnlyToUtcDate(f.dueBefore) } : {}),
          },
        }
      : {}),
    ...(f.parentId === 'none' ? { parentId: null } : f.parentId ? { parentId: f.parentId } : {}),
    ...(and.length ? { AND: and } : {}),
  };
}

export async function listIssues(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    filter: IssueFilter;
    sort: IssueSortField;
    dir: 'asc' | 'desc';
    limit: number;
    cursor?: string | undefined;
  },
): Promise<Page<IssueSummary>> {
  const spec = SORTS[q.sort];
  const cursor = readCursor(q.cursor, 2);
  const where = await buildIssueWhere(deps, ctx, q.filter);
  const keyset = keysetWhere(spec, q.dir, cursor);
  const rows = await deps.db.issue.findMany({
    where: Object.keys(keyset).length ? { AND: [where, keyset] } : where,
    orderBy: [
      spec.nullable ? { [spec.field]: { sort: q.dir, nulls: 'last' } } : { [spec.field]: q.dir },
      { id: q.dir },
    ] as Prisma.IssueOrderByWithRelationInput[],
    take: q.limit + 1,
    select: { ...ISSUE_SUMMARY_SELECT, priorityRank: true },
  });
  const page = buildPage(rows, q.limit, (r) => [
    cursorValueOf(r as unknown as Record<string, unknown>, spec),
    r.id,
  ]);
  return {
    pageInfo: page.pageInfo,
    data: page.data.map((r) => issueSummary(r as unknown as IssueSummaryRow)),
  };
}

/** Issue counts per state for a team (board column headers). */
export async function countIssuesByState(
  deps: CoreDeps,
  ctx: OrgContext,
  filter: IssueFilter,
): Promise<Record<string, number>> {
  const where = await buildIssueWhere(deps, ctx, filter);
  const rows = await deps.db.issue.groupBy({ by: ['stateId'], where, _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.stateId, r._count._all]));
}
