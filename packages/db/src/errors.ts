/**
 * Classification of database errors surfaced through Prisma + the pg driver adapter.
 *
 * Prisma 7 with driver adapters reports constraint details under
 * `meta.driverAdapterError.cause` (original SQLSTATE, constraint/index name), while the
 * classic engine used `meta.target`. These helpers understand both so callers can map
 * specific constraints to precise API errors (e.g. duplicate slug -> 409 ALREADY_EXISTS).
 */

export type DbErrorKind =
  | 'unique_violation'
  | 'foreign_key_violation'
  | 'check_violation'
  | 'not_null_violation'
  | 'serialization_failure'
  | 'deadlock'
  | 'record_not_found'
  | 'connection'
  | 'timeout'
  | 'unknown';

export interface DbErrorInfo {
  kind: DbErrorKind;
  code: string | null;
  sqlState: string | null;
  constraint: string | null;
}

interface PrismaLikeError {
  code?: unknown;
  meta?: Record<string, unknown>;
  message?: unknown;
  name?: unknown;
}

function asObject(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null;
}

export function classifyDbError(err: unknown): DbErrorInfo {
  const e = asObject(err) as PrismaLikeError | null;
  if (!e) return { kind: 'unknown', code: null, sqlState: null, constraint: null };
  const code = typeof e.code === 'string' ? e.code : null;
  const meta = asObject(e.meta) ?? {};
  const adapterErr = asObject(meta['driverAdapterError']);
  const cause = asObject(adapterErr?.['cause']) ?? asObject((e as { cause?: unknown }).cause);
  const sqlState =
    (typeof cause?.['originalCode'] === 'string' ? (cause['originalCode'] as string) : null) ??
    (code && /^[0-9A-Z]{5}$/.test(code) && !code.startsWith('P') ? code : null);
  const causeKind = typeof cause?.['kind'] === 'string' ? (cause['kind'] as string) : null;

  let constraint: string | null = null;
  const c = asObject(cause?.['constraint']);
  if (c) {
    if (typeof c['index'] === 'string') constraint = c['index'];
    else if (typeof c['name'] === 'string') constraint = c['name'];
    else if (Array.isArray(c['fields'])) constraint = (c['fields'] as unknown[]).join(',');
  }
  if (!constraint && typeof meta['constraint'] === 'string') constraint = meta['constraint'];
  if (!constraint && typeof meta['target'] === 'string') constraint = meta['target'];
  if (!constraint && Array.isArray(meta['target']))
    constraint = (meta['target'] as unknown[]).join(',');
  if (!constraint && typeof meta['field_name'] === 'string') constraint = meta['field_name'];
  if (!constraint && typeof e.message === 'string') {
    const m = /constraint[: ]+[`"]?([a-zA-Z0-9_]+)[`"]?/.exec(e.message);
    if (m) constraint = m[1] ?? null;
  }

  let kind: DbErrorKind = 'unknown';
  if (code === 'P2002' || sqlState === '23505' || causeKind === 'UniqueConstraintViolation')
    kind = 'unique_violation';
  else if (
    code === 'P2003' ||
    sqlState === '23503' ||
    causeKind === 'ForeignKeyConstraintViolation'
  )
    kind = 'foreign_key_violation';
  else if (code === 'P2011' || sqlState === '23502' || causeKind === 'NullConstraintViolation')
    kind = 'not_null_violation';
  else if (sqlState === '23514' || causeKind === 'CheckConstraintViolation')
    kind = 'check_violation';
  else if (code === 'P2034' || sqlState === '40001' || causeKind === 'TransactionWriteConflict')
    kind = 'serialization_failure';
  else if (sqlState === '40P01') kind = 'deadlock';
  else if (code === 'P2025' || code === 'P2001') kind = 'record_not_found';
  else if (
    code === 'P1001' ||
    code === 'P1017' ||
    causeKind === 'DatabaseNotReachable' ||
    causeKind === 'ConnectionClosed'
  )
    kind = 'connection';
  else if (
    code === 'P1008' ||
    code === 'P2024' ||
    sqlState === '57014' ||
    causeKind === 'SocketTimeout'
  )
    kind = 'timeout';
  return { kind, code, sqlState, constraint };
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const info = classifyDbError(err);
  if (info.kind !== 'unique_violation') return false;
  return (
    constraint === undefined || (info.constraint !== null && info.constraint.includes(constraint))
  );
}

export function isForeignKeyViolation(err: unknown): boolean {
  return classifyDbError(err).kind === 'foreign_key_violation';
}

export function isRetryableTransactionError(err: unknown): boolean {
  const kind = classifyDbError(err).kind;
  return kind === 'serialization_failure' || kind === 'deadlock';
}
