import pino, { type Logger, type LoggerOptions } from 'pino';
import { PINO_REDACT_PATHS, redactString } from './redact';
import { currentTraceId } from './tracing';

export type { Logger };

export function loggerOptions(opts: {
  level: string;
  pretty: boolean;
  service: string;
}): LoggerOptions {
  return {
    level: opts.level,
    base: { service: opts.service, pid: process.pid },
    timestamp: pino.stdTimeFunctions.isoTime,
    // Correlate logs with traces when an OpenTelemetry SDK is registered (no-op otherwise).
    mixin: traceMixin,
    redact: { paths: PINO_REDACT_PATHS, censor: '[REDACTED]' },
    serializers: {
      err: pino.stdSerializers.err,
      req(req: { method?: string; url?: string; id?: string; ip?: string }) {
        // Query strings may carry one-time tokens (e.g. WebSocket tickets): scrub them.
        return {
          method: req.method,
          url: req.url ? scrubUrl(req.url) : undefined,
          id: req.id,
          ip: req.ip,
        };
      },
      res(res: { statusCode?: number }) {
        return { statusCode: res.statusCode };
      },
    },
    ...(opts.pretty
      ? {
          transport: {
            target: 'pino-pretty',
            options: { colorize: true, translateTime: 'HH:MM:ss.l', ignore: 'pid,hostname' },
          },
        }
      : {}),
  };
}

export function traceMixin(): { traceId?: string } {
  const traceId = currentTraceId();
  return traceId ? { traceId } : {};
}

const SENSITIVE_QUERY = /([?&](?:token|ticket|code|state|key|secret|signature)=)[^&#]*/gi;

export function scrubUrl(url: string): string {
  return redactString(url.replace(SENSITIVE_QUERY, '$1[REDACTED]'));
}

export function createLogger(opts: { level: string; pretty: boolean; service: string }): Logger {
  return pino(loggerOptions(opts));
}
