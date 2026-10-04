import type { FastifyError, FastifyInstance } from 'fastify';
import type { ApiErrorBody, ErrorCode } from '@nexus/shared';
import { mapDbError } from '../../lib/db-errors';
import { mapDependencyError } from '../../lib/dependency-errors';
import { AppError } from '../../lib/errors';

function envelope(
  code: ErrorCode,
  status: number,
  message: string,
  requestId: string,
  details?: unknown,
): ApiErrorBody {
  return {
    error: { code, message, status, requestId, ...(details !== undefined ? { details } : {}) },
  };
}

/**
 * Uniform error envelope for every failure. Stack traces and internal messages are logged, never
 * returned; 5xx responses carry only a generic message plus the request id for correlation.
 */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((rawError: FastifyError | Error, req, reply) => {
    const error = mapDependencyError(mapDbError(rawError)) as Error;
    const requestId = String(req.id);

    if (error instanceof AppError) {
      if (error.status >= 500) req.log.error({ err: rawError }, error.message);
      else req.log.info({ code: error.code, status: error.status }, error.message);
      if (error.status === 503) reply.header('retry-after', '5');
      return reply
        .code(error.status)
        .send(envelope(error.code, error.status, error.message, requestId, error.details));
    }

    const fe = error as FastifyError;
    if (
      fe.code === 'FST_ERR_CTP_BODY_TOO_LARGE' ||
      fe.code === 'FST_REQ_FILE_TOO_LARGE' ||
      fe.statusCode === 413
    ) {
      return reply
        .code(413)
        .send(envelope('payload_too_large', 413, 'Request body is too large', requestId));
    }
    if (fe.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' || fe.statusCode === 415) {
      return reply
        .code(415)
        .send(envelope('unsupported_media_type', 415, 'Unsupported content type', requestId));
    }
    if (
      fe.code === 'FST_ERR_CTP_EMPTY_JSON_BODY' ||
      fe.code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
      (fe instanceof SyntaxError && fe.statusCode === 400)
    ) {
      return reply.code(400).send(envelope('bad_request', 400, 'Malformed JSON body', requestId));
    }
    if (typeof fe.statusCode === 'number' && fe.statusCode >= 400 && fe.statusCode < 500) {
      return reply
        .code(fe.statusCode)
        .send(envelope('bad_request', fe.statusCode, 'Bad request', requestId));
    }

    req.log.error({ err: rawError }, 'unhandled error');
    return reply
      .code(500)
      .send(envelope('internal_error', 500, 'An unexpected error occurred', requestId));
  });

  app.setNotFoundHandler((req, reply) => {
    reply
      .code(404)
      .send(
        envelope(
          'not_found',
          404,
          `Route ${req.method} ${req.url.split('?')[0]} not found`,
          String(req.id),
        ),
      );
  });
}
