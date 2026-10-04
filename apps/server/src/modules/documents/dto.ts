import { sql } from 'drizzle-orm';
import type { documentsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';

const d = schema.documents;

/** Columns of a tree/list item (never the content or Yjs state). */
export const summaryColumns = {
  id: d.id,
  spaceId: d.spaceId,
  parentId: d.parentId,
  projectId: d.projectId,
  kind: d.kind,
  title: d.title,
  icon: d.icon,
  cover: d.cover,
  position: d.position,
  revision: d.revision,
  createdById: d.createdById,
  updatedById: d.updatedById,
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
  archivedAt: d.archivedAt,
};

/**
 * `EXISTS (children)` for the current (unaliased) `documents` row; archived children are hidden
 * unless asked. The outer columns are spelled out because Drizzle renders single-table selects
 * unqualified, which would bind to the inner alias.
 */
export function hasChildrenSql(includeArchived = false) {
  return sql<boolean>`EXISTS (SELECT 1 FROM documents c WHERE c.parent_id = documents.id AND c.organization_id = documents.organization_id${
    includeArchived ? sql`` : sql` AND c.archived_at IS NULL`
  })`;
}

export const summarySelect = { ...summaryColumns, hasChildren: hasChildrenSql() };

export interface SummaryRow {
  id: string;
  spaceId: string;
  parentId: string | null;
  projectId: string | null;
  kind: 'page' | 'database';
  title: string;
  icon: string | null;
  cover: { type: 'color' | 'gradient' | 'image'; value: string; position?: number } | null;
  position: number;
  revision: number;
  createdById: string | null;
  updatedById: string | null;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
  hasChildren: boolean;
}

export function toSummary(row: SummaryRow): documentsContract.DocumentSummary {
  return {
    id: row.id,
    spaceId: row.spaceId,
    parentId: row.parentId,
    projectId: row.projectId,
    kind: row.kind,
    title: row.title,
    icon: row.icon,
    cover: row.cover
      ? {
          type: row.cover.type,
          value: row.cover.value,
          ...(row.cover.position !== undefined ? { position: row.cover.position } : {}),
        }
      : null,
    position: row.position,
    hasChildren: Boolean(row.hasChildren),
    revision: row.revision,
    createdById: row.createdById,
    updatedById: row.updatedById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString() ?? null,
  };
}
