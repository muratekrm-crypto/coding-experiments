import type { Prisma } from '@nexus/db';
import { formatIssueIdentifier, utcDateToDateOnly } from '@nexus/shared';
import type { IssueSummary, LabelDto, UserSummary, WorkflowStateDto } from '@nexus/shared/schemas';

/*
 * Presenters convert database rows into API DTOs (the shapes in
 * packages/shared/src/schemas). REST and GraphQL both return these, so the two APIs
 * cannot drift apart on field names or formats.
 */

export const iso = (d: Date): string => d.toISOString();
export const isoOrNull = (d: Date | null | undefined): string | null =>
  d ? d.toISOString() : null;
export const dateOnlyOrNull = (d: Date | null | undefined): string | null =>
  d ? utcDateToDateOnly(d) : null;

export const USER_SUMMARY_SELECT = { id: true, name: true, avatarUrl: true } as const;

export function userSummary(
  u: { id: string; name: string; avatarUrl: string | null } | null | undefined,
): UserSummary | null {
  return u ? { id: u.id, name: u.name, avatarUrl: u.avatarUrl } : null;
}

export const STATE_SELECT = {
  id: true,
  name: true,
  type: true,
  color: true,
  position: true,
  isDefault: true,
} as const;

export function stateDto(s: {
  id: string;
  name: string;
  type: WorkflowStateDto['type'];
  color: string;
  position: number;
  isDefault: boolean;
}): WorkflowStateDto {
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    color: s.color,
    position: s.position,
    isDefault: s.isDefault,
  };
}

export const LABEL_SELECT = {
  id: true,
  name: true,
  color: true,
  description: true,
  teamId: true,
} as const;

export function labelDto(l: {
  id: string;
  name: string;
  color: string;
  description: string | null;
  teamId: string | null;
}): LabelDto {
  return { id: l.id, name: l.name, color: l.color, description: l.description, teamId: l.teamId };
}

/** Prisma select for everything an IssueSummary needs, in one query (no N+1). */
export const ISSUE_SUMMARY_SELECT = {
  id: true,
  number: true,
  teamId: true,
  title: true,
  priority: true,
  projectId: true,
  milestoneId: true,
  estimate: true,
  dueDate: true,
  startDate: true,
  parentId: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  archivedAt: true,
  version: true,
  team: { select: { key: true } },
  state: { select: STATE_SELECT },
  assignee: { select: { user: { select: USER_SUMMARY_SELECT } } },
  labels: { select: { label: { select: LABEL_SELECT } } },
  _count: {
    select: { children: { where: { deletedAt: null } }, comments: { where: { deletedAt: null } } },
  },
} as const;

export interface IssueSummaryRow {
  id: string;
  number: number;
  teamId: string;
  title: string;
  priority: number;
  projectId: string | null;
  milestoneId: string | null;
  estimate: number | null;
  dueDate: Date | null;
  startDate: Date | null;
  parentId: string | null;
  sortOrder: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  archivedAt: Date | null;
  version: number;
  team: { key: string };
  state: Parameters<typeof stateDto>[0];
  assignee: { user: { id: string; name: string; avatarUrl: string | null } } | null;
  labels: { label: Parameters<typeof labelDto>[0] }[];
  _count: { children: number; comments: number };
}

export function issueSummary(row: IssueSummaryRow): IssueSummary {
  return {
    id: row.id,
    identifier: formatIssueIdentifier(row.team.key, row.number),
    number: row.number,
    teamId: row.teamId,
    title: row.title,
    state: stateDto(row.state),
    priority: row.priority,
    assignee: userSummary(row.assignee?.user),
    projectId: row.projectId,
    milestoneId: row.milestoneId,
    labels: row.labels.map((l) => labelDto(l.label)).sort((a, b) => a.name.localeCompare(b.name)),
    estimate: row.estimate,
    dueDate: dateOnlyOrNull(row.dueDate),
    startDate: dateOnlyOrNull(row.startDate),
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    subIssueCount: row._count.children,
    commentCount: row._count.comments,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    completedAt: isoOrNull(row.completedAt),
    archivedAt: isoOrNull(row.archivedAt),
    version: row.version,
  };
}

/** Groups reactions into { emoji, count, userIds } summaries in first-seen order. */
export function summarizeReactions(
  rows: { emoji: string; userId: string }[],
): { emoji: string; count: number; userIds: string[] }[] {
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.emoji, [...(map.get(r.emoji) ?? []), r.userId]);
  return [...map.entries()].map(([emoji, userIds]) => ({ emoji, count: userIds.length, userIds }));
}

/** Typed bridge from validated domain JSON (rich text, configs) to Prisma JSON input. */
export function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}
