/**
 * Opaque keyset-pagination cursors.
 *
 * A cursor encodes the sort-key tuple of the last row on a page (always ending in the
 * row id as a unique tiebreaker). Clients must treat cursors as opaque strings; the
 * server validates the decoded shape so tampered cursors produce a 400, never a 500.
 */

export type CursorValue = string | number | boolean | null;

const MAX_CURSOR_LENGTH = 1024;

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(input)) throw new CursorError('invalid cursor encoding');
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  let binary: string;
  try {
    binary = atob(padded + pad);
  } catch {
    throw new CursorError('invalid cursor encoding');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export class CursorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CursorError';
  }
}

/** Encodes a tuple of sort values. A version prefix allows future format changes. */
export function encodeCursor(values: readonly CursorValue[]): string {
  const json = JSON.stringify(['v1', ...values]);
  return toBase64Url(new TextEncoder().encode(json));
}

/**
 * Decodes a cursor produced by {@link encodeCursor}. `arity` is the expected number
 * of values; any mismatch, non-primitive member, or malformed payload throws
 * {@link CursorError}.
 */
export function decodeCursor(cursor: string, arity: number): CursorValue[] {
  if (cursor.length === 0 || cursor.length > MAX_CURSOR_LENGTH) {
    throw new CursorError('invalid cursor length');
  }
  let parsed: unknown;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(fromBase64Url(cursor));
    parsed = JSON.parse(text);
  } catch (err) {
    if (err instanceof CursorError) throw err;
    throw new CursorError('invalid cursor payload');
  }
  if (!Array.isArray(parsed) || parsed[0] !== 'v1') throw new CursorError('unsupported cursor');
  const values = parsed.slice(1) as unknown[];
  if (values.length !== arity) throw new CursorError('cursor does not match sort order');
  for (const v of values) {
    const t = typeof v;
    if (!(v === null || t === 'string' || t === 'number' || t === 'boolean')) {
      throw new CursorError('invalid cursor value');
    }
    if (t === 'number' && !Number.isFinite(v as number))
      throw new CursorError('invalid cursor value');
  }
  return values as CursorValue[];
}

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface Page<T> {
  data: T[];
  pageInfo: PageInfo;
}

/**
 * Given `limit + 1` fetched rows, trims the probe row and builds page info.
 * `cursorOf` must return the full sort tuple (ending with the id) for a row.
 */
export function buildPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => readonly CursorValue[],
): Page<T> {
  const hasNextPage = rows.length > limit;
  const data = hasNextPage ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return {
    data,
    pageInfo: {
      hasNextPage,
      endCursor: hasNextPage && last !== undefined ? encodeCursor(cursorOf(last)) : null,
    },
  };
}
