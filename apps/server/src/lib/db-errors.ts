import { AppError, ConflictError, ServiceUnavailableError, ValidationError } from './errors';

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
}

function pgErrorOf(err: unknown): PgError | null {
  let cur: unknown = err;
  // Drizzle wraps driver errors; walk the cause chain.
  for (let i = 0; i < 4 && cur; i++) {
    if (
      typeof cur === 'object' &&
      cur !== null &&
      typeof (cur as PgError).code === 'string' &&
      /^[0-9A-Z]{5}$/.test((cur as PgError).code!)
    ) {
      return cur as PgError;
    }
    cur = (cur as { cause?: unknown }).cause;
  }
  return null;
}

export const isUniqueViolation = (err: unknown, constraint?: string): boolean => {
  const pg = pgErrorOf(err);
  return pg?.code === '23505' && (!constraint || pg.constraint === constraint);
};

export const isForeignKeyViolation = (err: unknown): boolean => pgErrorOf(err)?.code === '23503';

export const isSerializationFailure = (err: unknown): boolean => {
  const code = pgErrorOf(err)?.code;
  return code === '40001' || code === '40P01';
};

export function constraintOf(err: unknown): string | undefined {
  return pgErrorOf(err)?.constraint;
}

/**
 * Translate well-known Postgres errors into AppErrors. Constraint names are mapped to friendly
 * messages by callers via `messages`; unmapped constraints get a generic message (constraint
 * names are internal and are not echoed to clients).
 */
export function mapDbError(err: unknown, messages: Record<string, string> = {}): unknown {
  if (err instanceof AppError) return err;
  const pg = pgErrorOf(err);
  if (!pg) return err;
  const friendly = pg.constraint ? messages[pg.constraint] : undefined;
  switch (pg.code) {
    case '23505':
      return new ConflictError(
        friendly ?? 'A resource with these values already exists',
        'already_exists',
      );
    case '23503':
      return new ValidationError(friendly ?? 'A referenced resource does not exist');
    case '23514':
    case '23502':
    case '22001':
    case '22P02':
    case '22007':
    case '22008':
      return new ValidationError(friendly ?? 'The request violates a data constraint');
    case '40001':
    case '40P01':
      return new ConflictError('The resource was modified concurrently, please retry');
    case '57014':
      return new ServiceUnavailableError('The operation took too long and was canceled');
    case '57P01':
    case '57P03':
    case '08006':
    case '08001':
      return new ServiceUnavailableError('The database is temporarily unavailable');
    default:
      return err;
  }
}
