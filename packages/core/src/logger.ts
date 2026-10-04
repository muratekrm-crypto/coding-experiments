import { pino, type Logger as PinoLogger, type LoggerOptions } from 'pino';

export type Logger = PinoLogger;

/**
 * Paths whose values are always replaced by "[REDACTED]" in log output. Covers
 * credentials in request bodies, headers, cookies, tokens and connection strings.
 * Redaction happens inside pino's serializer, so a careless `log.info({ body })`
 * still cannot write a password to disk.
 */
export const REDACT_PATHS = [
  'password',
  'newPassword',
  'currentPassword',
  'passwordHash',
  'token',
  'refreshToken',
  'accessToken',
  'secret',
  'apiKey',
  'ticket',
  'authorization',
  'cookie',
  '*.password',
  '*.newPassword',
  '*.currentPassword',
  '*.passwordHash',
  '*.token',
  '*.refreshToken',
  '*.accessToken',
  '*.secret',
  '*.secretEncrypted',
  '*.apiKey',
  '*.keyHash',
  '*.tokenHash',
  '*.ticket',
  '*.signature',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  'headers.authorization',
  'headers.cookie',
  'headers["set-cookie"]',
  'body.password',
  'body.newPassword',
  'body.currentPassword',
  'body.token',
  'body.secret',
  'body.*.password',
  'config.secret',
  'databaseUrl',
  'redisUrl',
];

/** Strips credentials from URLs (postgres://user:pass@host → postgres://user:***@host). */
export function redactUrl(value: string): string {
  return value.replace(/(\/\/[^:/@\s]+):([^@/\s]+)@/g, '$1:***@');
}

/** Removes sensitive query parameters (tokens in links) from a URL or path for logging. */
export function redactQuery(value: string): string {
  return value.replace(
    /([?&](?:token|ticket|code|state|key|signature|secret)=)[^&#\s]*/gi,
    '$1[REDACTED]',
  );
}

export interface CreateLoggerOptions {
  level?: string;
  pretty?: boolean;
  service: string;
  base?: Record<string, unknown>;
}

export function createLogger(options: CreateLoggerOptions): Logger {
  const config: LoggerOptions = {
    level: options.level ?? 'info',
    base: { service: options.service, ...options.base },
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level: (label) => ({ level: label }),
    },
    serializers: {
      err: pino.stdSerializers.err,
      error: pino.stdSerializers.err,
    },
  };
  if (options.pretty) {
    return pino({
      ...config,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:HH:MM:ss.l', ignore: 'pid,hostname' },
      },
    });
  }
  return pino(config);
}

/** A logger that discards everything (tests, scripts). */
export function silentLogger(): Logger {
  return pino({ level: 'silent' });
}
