import { decodeBase64Url, encodeBase64Url } from './base64url';

/**
 * Keyset pagination cursors. A cursor encodes the sort key of the last row returned plus its
 * id (tie-breaker), so pages are stable under concurrent inserts and never use OFFSET.
 * Cursors are opaque to clients; they are NOT signed, so the server must treat decoded values
 * as untrusted input (they are only ever used as bound query parameters).
 */
export type CursorValue = string | number | boolean | null;

export interface Cursor {
  /** Sort key value of the last item. */
  k: CursorValue;
  /** Id of the last item. */
  id: string;
}

const MAX_CURSOR_LENGTH = 512;

export function encodeCursor(cursor: Cursor): string {
  return encodeBase64Url(JSON.stringify([cursor.k, cursor.id]));
}

export function decodeCursor(raw: string | undefined | null): Cursor | null {
  if (!raw || raw.length > MAX_CURSOR_LENGTH) return null;
  const json = decodeBase64Url(raw);
  if (json === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length !== 2) return null;
  const [k, id] = parsed as [unknown, unknown];
  if (typeof id !== 'string' || id.length === 0 || id.length > 64) return null;
  if (k !== null && !['string', 'number', 'boolean'].includes(typeof k)) return null;
  if (typeof k === 'number' && !Number.isFinite(k)) return null;
  if (typeof k === 'string' && k.length > 256) return null;
  return { k: k as CursorValue, id };
}

export interface PageInfo {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface Page<T> {
  data: T[];
  pageInfo: PageInfo;
}

/**
 * Build a page from `limit + 1` fetched rows: the extra row only signals that more exist.
 */
export function toPage<T>(rows: T[], limit: number, cursorOf: (row: T) => Cursor): Page<T> {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return {
    data,
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last !== undefined ? encodeCursor(cursorOf(last)) : null,
    },
  };
}
