/**
 * Secret redaction for logs, audit metadata and webhook response excerpts.
 * Keys are matched case-insensitively against SENSITIVE_KEY; string values are additionally
 * scrubbed of token-shaped substrings (bearer tokens, API keys, JWTs).
 */
const SENSITIVE_KEY =
  /pass(word)?|secret|token|authorization|cookie|api[-_]?key|signature|credential|private[-_]?key|session|otp|mfa/i;

const TOKEN_PATTERNS: RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\bnxk_[A-Za-z0-9_-]{8,}/g, // NEXUS API keys (the secret part is base64url: may contain '-')
  /\bnxe_[A-Za-z0-9_-]{8,}/g, // NEXUS inbound integration tokens (email)
  /\bwhsec_[A-Za-z0-9_-]{8,}/g, // webhook secrets
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g, // JWTs
  /\b(gh[pousr]_[A-Za-z0-9]{20,})/g, // GitHub tokens
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g, // Slack tokens
];

export const REDACTED = '[REDACTED]';

export function redactString(value: string): string {
  let out = value;
  for (const re of TOKEN_PATTERNS) out = out.replace(re, REDACTED);
  return out;
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key);
}

export function redact<T>(value: T, depth = 0): T {
  if (depth > 8) return '[Truncated]' as T;
  if (typeof value === 'string') return redactString(value) as T;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1)) as T;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = isSensitiveKey(k) ? REDACTED : redact(v, depth + 1);
    }
    return out as T;
  }
  return value;
}

/** Paths pino redacts from structured request logs. */
export const PINO_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.secret',
  '*.apiKey',
  '*.key',
  'headers.authorization',
  'headers.cookie',
];
