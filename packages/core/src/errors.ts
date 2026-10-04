import { classifyDbError } from '@nexus/db';
import { ERROR_CODES, type ErrorCode, type ErrorIssue } from '@nexus/shared';
import type { ZodError } from 'zod';

/**
 * Application error hierarchy. Services throw these; transports (REST, GraphQL,
 * WebSocket) translate them into wire responses with a stable `code`. Anything that is
 * not an AppError becomes INTERNAL with a generic message — stack traces and internal
 * messages never reach clients in production.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly issues: ErrorIssue[] | undefined;
  readonly details: Record<string, unknown> | undefined;
  /** Whether `message` is safe to show to end users. */
  readonly expose: boolean;

  constructor(
    code: ErrorCode,
    message: string,
    options: {
      issues?: ErrorIssue[];
      details?: Record<string, unknown>;
      cause?: unknown;
      expose?: boolean;
    } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.code = code;
    this.status = ERROR_CODES[code].status;
    this.issues = options.issues;
    this.details = options.details;
    this.expose = options.expose ?? this.status < 500;
  }
}

export class ValidationError extends AppError {
  constructor(
    message = 'Request validation failed',
    issues: ErrorIssue[] = [],
    details?: Record<string, unknown>,
  ) {
    super('VALIDATION_FAILED', message, { issues, ...(details ? { details } : {}) });
  }

  static fromZod(err: ZodError, prefix: (string | number)[] = []): ValidationError {
    return new ValidationError(
      'Request validation failed',
      err.issues.slice(0, 50).map((i) => ({
        path: [...prefix, ...i.path.map((p) => (typeof p === 'symbol' ? String(p) : p))],
        message: i.message,
        code: i.code,
      })),
    );
  }

  static field(path: string, message: string): ValidationError {
    return new ValidationError(message, [{ path: [path], message }]);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: Record<string, unknown>) {
    super('BAD_REQUEST', message, details ? { details } : {});
  }
}

export class AuthenticationError extends AppError {
  constructor(
    code: Extract<
      ErrorCode,
      | 'UNAUTHENTICATED'
      | 'INVALID_CREDENTIALS'
      | 'SESSION_EXPIRED'
      | 'SESSION_REVOKED'
      | 'TOKEN_INVALID'
      | 'REFRESH_TOKEN_REUSED'
      | 'REFRESH_TOKEN_ROTATED'
      | 'MFA_REQUIRED'
    > = 'UNAUTHENTICATED',
    message = 'Authentication required',
  ) {
    super(code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = 'You do not have permission to perform this action',
    details?: Record<string, unknown>,
  ) {
    super('FORBIDDEN', message, details ? { details } : {});
  }
}

export class EmailNotVerifiedError extends AppError {
  constructor() {
    super('EMAIL_NOT_VERIFIED', 'Verify your email address to continue');
  }
}

export class CsrfError extends AppError {
  constructor() {
    super('CSRF_FAILED', 'Missing or invalid CSRF token');
  }
}

/** Also used for authorization read-denials, so existence is never revealed. */
export class NotFoundError extends AppError {
  constructor(resource = 'Resource', details?: Record<string, unknown>) {
    super('NOT_FOUND', `${resource} not found`, details ? { details } : {});
  }
}

export class ConflictError extends AppError {
  constructor(
    message = 'The request conflicts with the current state',
    details?: Record<string, unknown>,
  ) {
    super('CONFLICT', message, details ? { details } : {});
  }
}

export class AlreadyExistsError extends AppError {
  constructor(message = 'Already exists', details?: Record<string, unknown>) {
    super('ALREADY_EXISTS', message, details ? { details } : {});
  }
}

export class VersionConflictError extends AppError {
  constructor(currentVersion: number, details?: Record<string, unknown>) {
    super('VERSION_CONFLICT', 'This item was changed by someone else. Reload and try again.', {
      details: { currentVersion, ...details },
    });
  }
}

export class GoneError extends AppError {
  constructor(message = 'This link has expired or was already used') {
    super('GONE', message);
  }
}

export class RateLimitError extends AppError {
  constructor(public readonly retryAfterSeconds: number) {
    super('RATE_LIMITED', 'Too many requests. Please slow down.', {
      details: { retryAfterSeconds },
    });
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(limitBytes: number) {
    super('PAYLOAD_TOO_LARGE', 'Payload too large', { details: { limitBytes } });
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message = 'Unsupported media type') {
    super('UNSUPPORTED_MEDIA_TYPE', message);
  }
}

export class UnprocessableError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('UNPROCESSABLE', message, details ? { details } : {});
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service temporarily unavailable', cause?: unknown) {
    super('SERVICE_UNAVAILABLE', message, { cause, expose: true });
  }
}

export class InternalError extends AppError {
  constructor(message = 'Internal server error', cause?: unknown) {
    super('INTERNAL', message, { cause, expose: false });
  }
}

/**
 * Normalizes any thrown value into an AppError. Known database failure modes map to
 * meaningful codes (a racing unique insert becomes 409, a dropped connection 503).
 */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const db = classifyDbError(err);
  switch (db.kind) {
    case 'unique_violation':
      return new AlreadyExistsError(
        'A conflicting record already exists',
        db.constraint ? { constraint: db.constraint } : undefined,
      );
    case 'foreign_key_violation':
      return new ConflictError('A referenced record does not exist or belongs elsewhere');
    case 'check_violation':
      return new ValidationError(
        'Value violates a database constraint',
        [],
        db.constraint ? { constraint: db.constraint } : undefined,
      );
    case 'serialization_failure':
    case 'deadlock':
      return new ConflictError('Concurrent update detected; please retry');
    case 'record_not_found':
      return new NotFoundError();
    case 'connection':
    case 'timeout':
      return new ServiceUnavailableError('Database temporarily unavailable', err);
    default:
      return new InternalError('Internal server error', err);
  }
}

export interface PublicErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    requestId?: string;
    issues?: ErrorIssue[];
    details?: Record<string, unknown>;
  };
}

/** Wire representation. Internal errors never leak their message or stack. */
export function toPublicError(err: AppError, requestId?: string): PublicErrorBody {
  return {
    error: {
      code: err.code,
      message: err.expose ? err.message : 'Internal server error',
      ...(requestId ? { requestId } : {}),
      ...(err.issues && err.issues.length ? { issues: err.issues } : {}),
      ...(err.details && err.expose ? { details: err.details } : {}),
    },
  };
}
