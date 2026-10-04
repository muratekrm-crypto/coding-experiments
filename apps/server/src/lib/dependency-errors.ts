import { ServiceUnavailableError } from './errors';

const NETWORK_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

const DRIVER_MESSAGES = [
  // ioredis
  /^Connection is closed\.?$/,
  /^Stream isn't writeable/,
  /max retries per request limit/i,
  // node-postgres
  /^Connection terminated/,
  /timeout exceeded when trying to connect/i,
  /^Client has encountered a connection error/,
];

/**
 * True when `err` (or anything in its cause chain) is a transport-level failure talking to
 * PostgreSQL or Redis — an outage of a backing service rather than a bug in the request.
 */
export function isDependencyUnavailable(err: unknown): boolean {
  let cur: unknown = err;
  for (let i = 0; i < 5 && cur && typeof cur === 'object'; i++) {
    const e = cur as { name?: unknown; code?: unknown; message?: unknown; cause?: unknown };
    if (e.name === 'MaxRetriesPerRequestError') return true;
    if (typeof e.code === 'string' && NETWORK_CODES.has(e.code)) return true;
    if (typeof e.message === 'string' && DRIVER_MESSAGES.some((re) => re.test(e.message as string)))
      return true;
    cur = e.cause;
  }
  return false;
}

/** Map backing-service outages to 503 so clients retry instead of reporting a bug. */
export function mapDependencyError(err: unknown): unknown {
  return isDependencyUnavailable(err)
    ? new ServiceUnavailableError('A backing service is temporarily unavailable, please retry')
    : err;
}
