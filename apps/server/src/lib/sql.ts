/**
 * Escape `%`, `_` and the escape character itself so user input matches literally inside a
 * LIKE / ILIKE pattern (PostgreSQL's default escape character is the backslash).
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
