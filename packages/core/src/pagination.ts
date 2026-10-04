import { CursorError, decodeCursor, type CursorValue } from '@nexus/shared';
import { ValidationError } from './errors.js';

/** Decodes an optional cursor, turning malformed/tampered input into a 400. */
export function readCursor(cursor: string | undefined | null, arity: number): CursorValue[] | null {
  if (!cursor) return null;
  try {
    return decodeCursor(cursor, arity);
  } catch (err) {
    if (err instanceof CursorError)
      throw ValidationError.field('cursor', 'Invalid or expired cursor');
    throw err;
  }
}

/** Keyset predicate for `ORDER BY createdAt DESC, id DESC` (newest first). */
export function beforeCreatedAt<T extends string>(
  cursor: CursorValue[] | null,
  field: T = 'createdAt' as T,
) {
  if (!cursor) return {};
  const [at, id] = cursor as [string, string];
  const date = new Date(at);
  if (Number.isNaN(date.getTime()))
    throw ValidationError.field('cursor', 'Invalid or expired cursor');
  return { OR: [{ [field]: { lt: date } }, { [field]: date, id: { lt: id } }] } as Record<
    string,
    unknown
  >;
}
