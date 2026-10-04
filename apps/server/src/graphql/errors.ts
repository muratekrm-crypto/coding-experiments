import { GraphQLError, type GraphQLFormattedError } from 'graphql';
import type { ErrorCode } from '@nexus/shared';
import { mapDbError } from '../lib/db-errors';
import { mapDependencyError } from '../lib/dependency-errors';
import { AppError } from '../lib/errors';

/**
 * GraphQL error contract. Every error carries `extensions.code`; AppErrors from the services
 * keep their message, HTTP-equivalent `status` and safe details (field issues, denial reason,
 * retry-after). Anything else is an internal failure: logged with its stack, returned as
 * "Internal server error" with the request id. Stack traces, SQL and constraint names never
 * leave the server.
 */
export type GqlErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'BAD_USER_INPUT'
  | 'BAD_REQUEST'
  | 'VERSION_CONFLICT'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'METHOD_NOT_ALLOWED'
  | 'GRAPHQL_PARSE_FAILED'
  | 'GRAPHQL_VALIDATION_FAILED'
  | 'QUERY_TOO_COMPLEX'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_SERVER_ERROR';

const CODE_BY_APP_ERROR: Record<ErrorCode, GqlErrorCode> = {
  validation_error: 'BAD_USER_INPUT',
  bad_request: 'BAD_USER_INPUT',
  unprocessable: 'BAD_USER_INPUT',
  unauthenticated: 'UNAUTHENTICATED',
  invalid_credentials: 'UNAUTHENTICATED',
  session_expired: 'UNAUTHENTICATED',
  forbidden: 'FORBIDDEN',
  csrf_failed: 'FORBIDDEN',
  email_not_verified: 'FORBIDDEN',
  not_found: 'NOT_FOUND',
  gone: 'NOT_FOUND',
  method_not_allowed: 'METHOD_NOT_ALLOWED',
  conflict: 'CONFLICT',
  already_exists: 'CONFLICT',
  version_conflict: 'VERSION_CONFLICT',
  payload_too_large: 'PAYLOAD_TOO_LARGE',
  unsupported_media_type: 'UNSUPPORTED_MEDIA_TYPE',
  rate_limited: 'RATE_LIMITED',
  internal_error: 'INTERNAL_SERVER_ERROR',
  service_unavailable: 'SERVICE_UNAVAILABLE',
};

export const INTERNAL_MESSAGE = 'Internal server error';

/** Safe, structured details of an AppError for `extensions` (never the raw details object). */
function appErrorExtensions(error: AppError): Record<string, unknown> {
  const details = (error.details ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {
    code: CODE_BY_APP_ERROR[error.code] ?? 'INTERNAL_SERVER_ERROR',
    /** The REST error code (e.g. validation_error vs unprocessable, both BAD_USER_INPUT). */
    restCode: error.code,
    status: error.status,
  };
  if (Array.isArray(details.issues)) out.issues = details.issues;
  if (typeof details.reason === 'string') out.reason = details.reason;
  if (typeof details.retryAfterSeconds === 'number')
    out.retryAfterSeconds = details.retryAfterSeconds;
  if (error.code === 'version_conflict') {
    const current = details.current as { version?: unknown } | undefined;
    if (typeof current?.version === 'number') out.currentVersion = current.version;
  }
  return out;
}

export interface ErrorSink {
  requestId: string;
  log: { error(obj: object, msg: string): void; info(obj: object, msg: string): void };
}

/**
 * Same translation as the REST error handler: known Postgres errors become AppErrors
 * (conflicts, validation), transport failures of Postgres/Redis become 503 SERVICE_UNAVAILABLE.
 */
export function toAppError(error: unknown): unknown {
  return mapDependencyError(mapDbError(error));
}

/** Only 500s are masked: 503 (dependency outage) keeps its safe, retry-oriented message. */
const publicMessage = (error: AppError): string =>
  error.status >= 500 && error.code !== 'service_unavailable' ? INTERNAL_MESSAGE : error.message;

/** Format an execution (resolver) error. */
export function formatExecutionError(error: GraphQLError, sink: ErrorSink): GraphQLFormattedError {
  const original = error.originalError ? toAppError(error.originalError) : undefined;
  const location = {
    ...(error.locations ? { locations: error.locations } : {}),
    ...(error.path ? { path: error.path } : {}),
  };
  if (original instanceof AppError) {
    if (original.status >= 500)
      sink.log.error({ err: error.originalError, path: error.path }, original.message);
    return {
      message: publicMessage(original),
      ...location,
      extensions: { ...appErrorExtensions(original), requestId: sink.requestId },
    };
  }
  if (original instanceof GraphQLError && typeof original.extensions.code === 'string') {
    // Input coercion errors raised by our scalars (BAD_USER_INPUT).
    return {
      message: original.message,
      ...location,
      extensions: { code: original.extensions.code },
    };
  }
  sink.log.error(
    { err: error.originalError ?? error, path: error.path },
    'graphql resolver failed',
  );
  return {
    message: INTERNAL_MESSAGE,
    ...location,
    extensions: { code: 'INTERNAL_SERVER_ERROR', requestId: sink.requestId },
  };
}

const SUGGESTION = /\s*Did you mean .*\?$/s;

/** Format a request error (parse / validation / variables); suggestions are hidden in production. */
export function formatRequestError(
  error: GraphQLError,
  code: GqlErrorCode,
  hideSuggestions: boolean,
): GraphQLFormattedError {
  const message = hideSuggestions ? error.message.replace(SUGGESTION, '') : error.message;
  const own = error.extensions && typeof error.extensions.code === 'string' ? error.extensions : {};
  return {
    message,
    ...(error.locations ? { locations: error.locations } : {}),
    extensions: { code, ...own },
  };
}

/** A transport-level error (before execution), e.g. UNAUTHENTICATED or PAYLOAD_TOO_LARGE. */
export function transportError(
  code: GqlErrorCode,
  message: string,
  extensions: Record<string, unknown> = {},
): GraphQLFormattedError {
  return { message, extensions: { code, ...extensions } };
}

/** Map an AppError thrown outside resolvers (auth, rate limit) to a transport error + status. */
export function appErrorResponse(error: AppError): {
  status: number;
  error: GraphQLFormattedError;
} {
  return {
    status: error.status,
    error: {
      message: publicMessage(error),
      extensions: appErrorExtensions(error),
    },
  };
}
