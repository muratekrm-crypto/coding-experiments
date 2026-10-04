import { and, asc, eq, gt, or, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { decodeCursor, encodeCursor, type OrgRole } from '@nexus/shared';

/**
 * Keyset pagination of member lists (team members, space members): people ordered by
 * case-insensitive name, then user id. Each module keeps its own query (membership table,
 * scope, joins) and takes the ordering, the cursor predicate and the page shape from here.
 */
export function byMemberName(
  users: { name: PgColumn; id: PgColumn },
  rawCursor: string | undefined,
): { sortName: SQL<string>; after: SQL | undefined; orderBy: [SQL<string>, SQL] } {
  const sortName = sql<string>`lower(${users.name})`;
  // A malformed cursor reads as the first page (like every other list endpoint).
  const cursor = decodeCursor(rawCursor);
  return {
    sortName,
    after:
      cursor && typeof cursor.k === 'string'
        ? or(gt(sortName, cursor.k), and(eq(sortName, cursor.k), gt(users.id, cursor.id)))
        : undefined,
    orderBy: [sortName, asc(users.id)],
  };
}

export interface MemberRow<Role extends string> {
  userId: string;
  name: string;
  avatarUrl: string | null;
  role: Role;
  orgRole: OrgRole;
  joinedAt: Date;
  /** The `sortName` of byMemberName (the cursor key). */
  sortName: string;
}

/** `{ data, pageInfo }` from up to `limit + 1` rows in byMemberName order. */
export function memberPage<Role extends string>(
  rows: readonly MemberRow<Role>[],
  limit: number,
): {
  data: Array<{
    userId: string;
    name: string;
    avatarUrl: string | null;
    role: Role;
    orgRole: OrgRole;
    joinedAt: string;
  }>;
  pageInfo: { nextCursor: string | null; hasMore: boolean };
} {
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    data: page.map((r) => ({
      userId: r.userId,
      name: r.name,
      avatarUrl: r.avatarUrl,
      role: r.role,
      orgRole: r.orgRole,
      joinedAt: r.joinedAt.toISOString(),
    })),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortName, id: last.userId }) : null,
    },
  };
}
