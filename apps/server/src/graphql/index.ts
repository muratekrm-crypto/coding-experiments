import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import {
  execute,
  getOperationAST,
  getVariableValues,
  GraphQLError,
  Kind,
  NoSchemaIntrospectionCustomRule,
  parse,
  specifiedRules,
  validate,
  type DocumentNode,
  type FragmentDefinitionNode,
  type GraphQLFormattedError,
} from 'graphql';
import { z } from 'zod';
import type { AppContext } from '../context';
import { requestMeta } from '../http/route';
import { AppError, AuthenticationError, RateLimitError } from '../lib/errors';
import { RATE_LIMITS } from '../lib/rate-limit';
import { createGqlContext } from './context';
import {
  appErrorResponse,
  formatExecutionError,
  formatRequestError,
  INTERNAL_MESSAGE,
  toAppError,
  transportError,
} from './errors';
import { GRAPHQL_LIMITS, operationCost, operationShapeRule } from './limits';
import { consumeRate, principalSubject } from './rate';
import { buildGraphqlSchema } from './schema/root';

export const GRAPHQL_PATH = '/graphql';

/**
 * GraphQL endpoint (POST /graphql, application/json). Pipeline:
 *   auth (shared Fastify hook: cookie + CSRF, bearer token or API key) → request rate limit →
 *   body shape (no batching) → document size → parse (token limit) → validate (standard rules +
 *   depth / alias / root-field limits, introspection off in production) → variable coercion →
 *   cost limit + cost rate budget → execute with per-request DataLoaders → masked errors.
 *
 * Status codes: 200 when the operation executed (field errors in `errors`); 400 for malformed
 * requests, parse / validation / variable errors and limit violations; 401 unauthenticated;
 * 403 CSRF failure; 405 for methods other than POST; 413 / 415 for oversized / non-JSON bodies;
 * 429 rate limited. Every response has `extensions.requestId` (also the x-request-id header).
 */

const requestBody = z.object({
  query: z.string().min(1, 'query is required'),
  variables: z.record(z.string(), z.unknown()).nullable().optional(),
  operationName: z.string().max(256).nullable().optional(),
  extensions: z.record(z.string(), z.unknown()).nullable().optional(),
});

interface ResponseBody {
  data?: unknown;
  errors?: readonly GraphQLFormattedError[];
}

function send(
  reply: FastifyReply,
  status: number,
  body: ResponseBody,
  extensions: Record<string, unknown> = {},
): FastifyReply {
  return reply
    .code(status)
    .header('cache-control', 'no-store')
    .type('application/json; charset=utf-8')
    .send({ ...body, extensions: { requestId: String(reply.request.id), ...extensions } });
}

function fail(reply: FastifyReply, status: number, errors: GraphQLFormattedError[]): FastifyReply {
  return send(reply, status, { errors });
}

/** Seconds clients should wait before retrying after a dependency outage (as REST). */
const OUTAGE_RETRY_AFTER = '5';

function failWithAppError(reply: FastifyReply, error: AppError): FastifyReply {
  if (error instanceof RateLimitError) reply.header('retry-after', String(error.retryAfterSeconds));
  if (error.status === 503) reply.header('retry-after', OUTAGE_RETRY_AFTER);
  const { status, error: formatted } = appErrorResponse(error);
  return fail(reply, status, [formatted]);
}

export async function registerGraphql(app: FastifyInstance, ctx: AppContext): Promise<void> {
  const schema = buildGraphqlSchema();
  const rules = [
    ...specifiedRules,
    operationShapeRule({
      maxDepth: ctx.env.GRAPHQL_MAX_DEPTH,
      maxAliases: GRAPHQL_LIMITS.maxAliases,
      maxRootFields: GRAPHQL_LIMITS.maxRootFields,
    }),
    ...(ctx.env.graphqlIntrospection ? [] : [NoSchemaIntrospectionCustomRule]),
  ];
  const hideSuggestions = ctx.env.isProd;
  const maxCost = ctx.env.GRAPHQL_MAX_COST;

  app.route({
    method: ['GET', 'POST'],
    url: GRAPHQL_PATH,
    bodyLimit: GRAPHQL_LIMITS.maxBodyBytes,
    // Transport failures (body parsing, size, content type) answer in the GraphQL error shape.
    errorHandler: (rawError: FastifyError | Error, req, reply) => {
      const error = toAppError(rawError);
      if (error instanceof AppError) {
        if (error.status >= 500) req.log.error({ err: rawError }, error.message);
        return failWithAppError(reply, error);
      }
      const fe = rawError as FastifyError;
      if (fe.code === 'FST_ERR_CTP_BODY_TOO_LARGE' || fe.statusCode === 413)
        return fail(reply, 413, [transportError('PAYLOAD_TOO_LARGE', 'Request body is too large')]);
      if (fe.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' || fe.statusCode === 415)
        return fail(reply, 415, [
          transportError('UNSUPPORTED_MEDIA_TYPE', 'Send the operation as application/json'),
        ]);
      if (typeof fe.statusCode === 'number' && fe.statusCode >= 400 && fe.statusCode < 500)
        return fail(reply, 400, [transportError('BAD_REQUEST', 'Malformed JSON body')]);
      req.log.error({ err: rawError }, 'graphql request failed');
      return fail(reply, 500, [
        transportError('INTERNAL_SERVER_ERROR', INTERNAL_MESSAGE, { requestId: String(req.id) }),
      ]);
    },
    handler: async (req, reply) => {
      if (req.method !== 'POST') {
        reply.header('allow', 'POST');
        return fail(reply, 405, [
          transportError(
            'METHOD_NOT_ALLOWED',
            'Send GraphQL operations with POST and an application/json body',
          ),
        ]);
      }
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
      if (!contentType.startsWith('application/json'))
        return fail(reply, 415, [
          transportError('UNSUPPORTED_MEDIA_TYPE', 'Send the operation as application/json'),
        ]);

      // Authentication is shared with REST; cookie sessions must pass the CSRF check.
      const principal = req.principal;
      if (!principal) return failWithAppError(reply, req.authError ?? new AuthenticationError());
      const subject = principalSubject(principal);
      const budget = await consumeRate(ctx, RATE_LIMITS.graphql, subject);
      reply.header('RateLimit-Limit', String(budget.limit));
      reply.header('RateLimit-Remaining', String(budget.remaining));

      if (Array.isArray(req.body))
        return fail(reply, 400, [
          transportError(
            'BAD_REQUEST',
            'Batched operations are not supported: send one operation per request',
          ),
        ]);
      const body = requestBody.safeParse(req.body);
      if (!body.success)
        return fail(reply, 400, [
          transportError(
            'BAD_REQUEST',
            'Expected a JSON body { query, variables?, operationName? }',
            {
              issues: body.error.issues.slice(0, 10).map((i) => ({
                path: i.path.map(String).join('.'),
                message: i.message,
              })),
            },
          ),
        ]);
      const { query, operationName } = body.data;
      const variables = body.data.variables ?? {};
      if (Buffer.byteLength(query, 'utf8') > GRAPHQL_LIMITS.maxDocumentBytes)
        return fail(reply, 413, [
          transportError(
            'PAYLOAD_TOO_LARGE',
            `The query document exceeds ${GRAPHQL_LIMITS.maxDocumentBytes} bytes`,
            { limit: 'documentBytes', max: GRAPHQL_LIMITS.maxDocumentBytes },
          ),
        ]);

      let document: DocumentNode;
      try {
        document = parse(query, { maxTokens: GRAPHQL_LIMITS.maxTokens });
      } catch (err) {
        if (err instanceof GraphQLError)
          return fail(reply, 400, [formatRequestError(err, 'GRAPHQL_PARSE_FAILED', false)]);
        throw err;
      }

      const validationErrors = validate(schema, document, rules, {
        maxErrors: GRAPHQL_LIMITS.maxValidationErrors,
      });
      if (validationErrors.length > 0)
        return fail(
          reply,
          400,
          validationErrors.map((e) =>
            formatRequestError(e, 'GRAPHQL_VALIDATION_FAILED', hideSuggestions),
          ),
        );

      const operation = getOperationAST(document, operationName ?? undefined);
      if (!operation)
        return fail(reply, 400, [
          transportError(
            'BAD_REQUEST',
            operationName
              ? `Unknown operation "${operationName}"`
              : 'The document has several operations: provide operationName',
          ),
        ]);
      if (operation.operation === 'subscription')
        return fail(reply, 400, [transportError('BAD_REQUEST', 'Subscriptions are not supported')]);

      const coerced = getVariableValues(schema, operation.variableDefinitions ?? [], variables, {
        maxErrors: GRAPHQL_LIMITS.maxValidationErrors,
      });
      if (coerced.errors)
        return fail(
          reply,
          400,
          coerced.errors.map((e) => formatRequestError(e, 'BAD_USER_INPUT', hideSuggestions)),
        );

      const fragments = new Map(
        document.definitions
          .filter((d): d is FragmentDefinitionNode => d.kind === Kind.FRAGMENT_DEFINITION)
          .map((d) => [d.name.value, d]),
      );
      const cost = operationCost(schema, fragments, operation, coerced.coerced);
      if (cost > maxCost)
        return fail(reply, 400, [
          transportError(
            'QUERY_TOO_COMPLEX',
            `Query cost ${cost} exceeds the maximum of ${maxCost}`,
            {
              cost,
              maxCost,
            },
          ),
        ]);
      await consumeRate(ctx, RATE_LIMITS.graphqlCost, subject, Math.max(1, Math.ceil(cost)));

      const requestId = String(req.id);
      const result = await execute({
        schema,
        document,
        operationName: operationName ?? undefined,
        variableValues: variables,
        rootValue: {},
        contextValue: createGqlContext(ctx, principal, requestMeta(req)),
      });
      const errors = result.errors?.map((e) =>
        formatExecutionError(e, { requestId, log: req.log }),
      );
      // A backing-service outage makes the whole response retryable (503 + Retry-After, as REST).
      const outage = errors?.some((e) => e.extensions?.code === 'SERVICE_UNAVAILABLE') ?? false;
      if (outage) reply.header('retry-after', OUTAGE_RETRY_AFTER);
      return send(
        reply,
        outage ? 503 : 200,
        { data: result.data ?? null, ...(errors && errors.length > 0 ? { errors } : {}) },
        { cost: { requested: cost, limit: maxCost } },
      );
    },
  });
}
