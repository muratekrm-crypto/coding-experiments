import { sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { decodeCursor, encodeCursor, isUuid } from '@nexus/shared';

/**
 * Keyset pagination over (created_at, id). Postgres timestamps have microsecond precision but
 * JS Dates only milliseconds, so the cursor carries the exact database value as text
 * (`YYYY-MM-DDTHH:MI:SS.ffffffZ`) — a millisecond cursor would skip or repeat rows created
 * within the same millisecond.
 */
export interface TimeCursor {
  at: string;
  id: string;
}

const CURSOR_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

/** Select expression producing the cursor key for a timestamptz column. */
export function cursorKeyOf(column: PgColumn): SQL<string> {
  return sql<string>`to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
}

export function encodeTimeCursor(cursor: TimeCursor): string {
  return encodeCursor({ k: cursor.at, id: cursor.id });
}

/**
 * Decode an untrusted cursor. Anything malformed yields null (first page) rather than an
 * error, matching the other list endpoints; values are only ever used as bound parameters.
 */
export function decodeTimeCursor(raw: string | undefined): TimeCursor | null {
  const decoded = decodeCursor(raw);
  if (!decoded || typeof decoded.k !== 'string') return null;
  if (!CURSOR_TS_RE.test(decoded.k) || Number.isNaN(Date.parse(decoded.k))) return null;
  if (!isUuid(decoded.id)) return null;
  return { at: decoded.k, id: decoded.id.toLowerCase() };
}

/** Row-value comparison selecting rows strictly after the cursor in the given direction. */
export function afterTimeCursor(
  createdAt: PgColumn,
  id: PgColumn,
  cursor: TimeCursor | null,
  direction: 'asc' | 'desc',
): SQL | undefined {
  if (!cursor) return undefined;
  return direction === 'asc'
    ? sql`(${createdAt}, ${id}) > (${cursor.at}::timestamptz, ${cursor.id}::uuid)`
    : sql`(${createdAt}, ${id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`;
}

/** Build `{ data, pageInfo }` from `limit + 1` rows that carry their cursor key. */
export function timePage<T extends { cursorAt: string; id: string }, D>(
  rows: T[],
  limit: number,
  toDto: (row: T) => D,
): { data: D[]; pageInfo: { nextCursor: string | null; hasMore: boolean } } {
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);
  return {
    data: page.map(toDto),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeTimeCursor({ at: last.cursorAt, id: last.id }) : null,
    },
  };
}
