/**
 * Stable, machine-readable error codes returned by REST (`error.code`) and GraphQL
 * (`extensions.code`). Clients branch on these, never on human-readable messages.
 */
export const ERROR_CODES = {
  VALIDATION_FAILED: { status: 400 },
  BAD_REQUEST: { status: 400 },
  UNAUTHENTICATED: { status: 401 },
  INVALID_CREDENTIALS: { status: 401 },
  SESSION_EXPIRED: { status: 401 },
  SESSION_REVOKED: { status: 401 },
  TOKEN_INVALID: { status: 401 },
  REFRESH_TOKEN_REUSED: { status: 401 },
  /** A concurrent request already rotated this refresh token; the client should retry with the new cookie. */
  REFRESH_TOKEN_ROTATED: { status: 401 },
  MFA_REQUIRED: { status: 401 },
  EMAIL_NOT_VERIFIED: { status: 403 },
  CSRF_FAILED: { status: 403 },
  FORBIDDEN: { status: 403 },
  NOT_FOUND: { status: 404 },
  METHOD_NOT_ALLOWED: { status: 405 },
  CONFLICT: { status: 409 },
  /** Optimistic concurrency failure: the resource changed since the client read it. */
  VERSION_CONFLICT: { status: 409 },
  ALREADY_EXISTS: { status: 409 },
  GONE: { status: 410 },
  PAYLOAD_TOO_LARGE: { status: 413 },
  UNSUPPORTED_MEDIA_TYPE: { status: 415 },
  UNPROCESSABLE: { status: 422 },
  RATE_LIMITED: { status: 429 },
  INTERNAL: { status: 500 },
  SERVICE_UNAVAILABLE: { status: 503 },
} as const satisfies Record<string, { status: number }>;

export type ErrorCode = keyof typeof ERROR_CODES;

export interface ErrorIssue {
  /** JSON path to the offending field, e.g. `["labels", 2]`. */
  path: (string | number)[];
  message: string;
  code?: string;
}

/** Wire format of every non-2xx REST response body. */
export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    requestId?: string;
    issues?: ErrorIssue[];
    /** Extra machine-readable context (e.g. `retryAfterSeconds`, `currentVersion`). */
    details?: Record<string, unknown>;
  };
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.hasOwn(ERROR_CODES, value);
}

export function statusForCode(code: ErrorCode): number {
  return ERROR_CODES[code].status;
}
