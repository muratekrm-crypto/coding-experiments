import {
  AppError,
  PayloadTooLargeError,
  toAppError,
  toPublicError,
  UnsupportedMediaTypeError,
  ValidationError,
  type Logger,
} from '@nexus/core';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

/*
 * One error shape for every endpoint:
 *   { "error": { "code": "VALIDATION_FAILED", "message": "...", "requestId": "...", "issues": [...] } }
 * Unexpected failures are logged with their stack and returned as a generic INTERNAL
 * error; database failures map to meaningful statuses (409, 503) via toAppError.
 */

export function fromZod(err: ZodError, where: 'params' | 'query' | 'body'): ValidationError {
  return new ValidationError(
    'Request validation failed',
    err.issues.slice(0, 50).map((i) => ({
      path: [where, ...i.path.map((p) => (typeof p === 'symbol' ? String(p) : p))],
      message: i.message,
    })),
  );
}

function fromFastify(err: FastifyError): AppError | null {
  if (err.code === 'FST_ERR_CTP_BODY_TOO_LARGE' || err.statusCode === 413)
    return new PayloadTooLargeError(0);
  if (err.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' || err.statusCode === 415)
    return new UnsupportedMediaTypeError();
  if (err.code === 'FST_ERR_CTP_EMPTY_JSON_BODY')
    return ValidationError.field('body', 'Request body is empty');
  if (err.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || err instanceof SyntaxError)
    return ValidationError.field('body', 'Malformed JSON body');
  if (err.validation) return ValidationError.field('request', err.message);
  if (err.statusCode === 404) return null;
  return null;
}

export function sendError(
  reply: FastifyReply,
  req: FastifyRequest,
  raw: unknown,
  logger: Logger,
): void {
  let err: AppError;
  if (raw instanceof AppError) err = raw;
  else if (raw instanceof ZodError) err = fromZod(raw, 'body');
  else
    err =
      (raw && typeof raw === 'object' && 'code' in raw ? fromFastify(raw as FastifyError) : null) ??
      toAppError(raw);

  if (err.status >= 500)
    logger.error({ err: raw, requestId: req.id, route: req.routeOptions.url }, 'request failed');
  else if (err.status === 401 || err.status === 403)
    logger.info(
      { code: err.code, requestId: req.id, route: req.routeOptions.url },
      'request denied',
    );

  if (err.code === 'RATE_LIMITED' && err.details?.['retryAfterSeconds'] !== undefined) {
    reply.header('retry-after', String(err.details['retryAfterSeconds']));
  }
  reply.status(err.status).type('application/json').send(toPublicError(err, req.id));
}
