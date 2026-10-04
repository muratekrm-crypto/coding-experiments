import type { z } from 'zod';
import { ValidationError, type FieldIssue } from '../lib/errors';

/**
 * GraphQL arguments are validated with the SAME zod contracts as the REST API, so both
 * transports accept and reject exactly the same values. Issue paths are reported in GraphQL
 * terms (`input.title`, `filter.assigneeId`, `first`) instead of REST locations.
 */

/** Maps a REST-side path (segments, without the `body`/`query` prefix) to a GraphQL path. */
export type PathMapper = (segments: readonly string[]) => string;

/** Paths below one argument: `input.labelIds.0`. */
export const under =
  (argument: string): PathMapper =>
  (segments) =>
    [argument, ...segments].join('.');

/** List queries: pagination/order keys map to their own arguments, the rest to `filter.*`. */
export function listPaths(
  renamed: Record<string, string> = {},
  filterArgument: string | null = 'filter',
): PathMapper {
  const base: Record<string, string> = {
    limit: 'first',
    cursor: 'after',
    sort: 'orderBy.field',
    order: 'orderBy.direction',
    ...renamed,
  };
  return (segments) => {
    const [head = '', ...rest] = segments;
    const mapped = base[head] ?? (filterArgument ? `${filterArgument}.${head}` : head);
    return [mapped, ...rest].join('.');
  };
}

function issuesOf(error: z.ZodError, paths: PathMapper): FieldIssue[] {
  return error.issues.slice(0, 50).map((i) => ({
    path: paths(i.path.map(String)),
    message: i.message,
    code: i.code,
  }));
}

/** Parse an argument value with a REST contract schema (BAD_USER_INPUT with GraphQL paths). */
export function parseArgs<S extends z.ZodType>(
  schema: S,
  value: unknown,
  paths: PathMapper,
): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new ValidationError('Invalid arguments', issuesOf(result.error, paths));
  return result.data;
}

const REST_LOCATIONS = new Set(['body', 'query', 'params', 'headers']);

/**
 * Run a service call and rewrite the REST-located paths of its validation errors
 * (`body.labelIds`, `query.cursor`) to GraphQL argument paths. Other paths are kept.
 */
export async function withArgPaths<T>(paths: PathMapper, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ValidationError) {
      const details = err.details as { issues?: FieldIssue[] } | undefined;
      const issues = (details?.issues ?? []).map((i) => {
        const [location, ...rest] = i.path.split('.');
        return location && REST_LOCATIONS.has(location) ? { ...i, path: paths(rest) } : i;
      });
      throw new ValidationError(err.message, issues);
    }
    throw err;
  }
}

/** Drop GraphQL nulls from an optional input object (null filter values mean "not filtered"). */
export function definedEntries(input: object | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!input) return out;
  for (const [key, value] of Object.entries(input)) {
    if (value !== null && value !== undefined) out[key] = value;
  }
  return out;
}

/** Exactly one of two alternative arguments (e.g. `id` or `identifier`) must be given. */
export function exactlyOne<K extends string>(
  args: Partial<Record<K, string | null>>,
  keys: readonly [K, K],
): { key: K; value: string } {
  const given = keys.filter((k) => args[k] !== undefined && args[k] !== null);
  if (given.length !== 1) {
    const message = `Provide exactly one of ${keys.join(' or ')}`;
    throw new ValidationError(message, [{ path: keys[0], message }]);
  }
  const key = given[0]!;
  return { key, value: args[key]! };
}
