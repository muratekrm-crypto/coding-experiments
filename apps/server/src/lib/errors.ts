import { ERROR_CODES, type ErrorCode } from '@nexus/shared';

/**
 * Error hierarchy. Services throw AppErrors; the HTTP error handler and the GraphQL error
 * formatter translate them into the public error envelope. Anything that is not an AppError
 * is treated as an internal failure: logged with its stack, returned as a generic 500.
 */
export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = new.target.name;
    this.status = ERROR_CODES[code];
  }
}

export interface FieldIssue {
  path: string;
  message: string;
  code?: string;
}

export class ValidationError extends AppError {
  constructor(message = 'Request validation failed', issues: FieldIssue[] = []) {
    super('validation_error', message, { issues });
  }
}

export class AuthenticationError extends AppError {
  constructor(
    message = 'Authentication required',
    code: 'unauthenticated' | 'invalid_credentials' | 'session_expired' = 'unauthenticated',
  ) {
    super(code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action', details?: unknown) {
    super('forbidden', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super('not_found', `${resource} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(
    message = 'The resource was modified concurrently',
    code: 'conflict' | 'version_conflict' | 'already_exists' = 'conflict',
    details?: unknown,
  ) {
    super(code, message, details);
  }
}

export class RateLimitError extends AppError {
  constructor(readonly retryAfterSeconds: number) {
    super('rate_limited', 'Too many requests, please slow down', { retryAfterSeconds });
  }
}

export class GoneError extends AppError {
  constructor(message = 'This link has expired or was already used') {
    super('gone', message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'A dependency is temporarily unavailable') {
    super('service_unavailable', message);
  }
}

export const isAppError = (err: unknown): err is AppError => err instanceof AppError;
