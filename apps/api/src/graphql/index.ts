import {
  AppError,
  AuthenticationError,
  RATE_LIMITS,
  RateLimitError,
  type CoreDeps,
  type services,
} from '@nexus/core';
import type { FastifyInstance } from 'fastify';
import { GraphQLError, NoSchemaIntrospectionCustomRule, parse } from 'graphql';
import { createYoga, type Plugin } from 'graphql-yoga';
import { assertCsrf, resolveAuth } from '../http/auth.js';
import { sendError } from '../http/errors.js';
import { createGraphQLContext, type GraphQLContext } from './context.js';
import { analyzeQuery, limitViolation } from './limits.js';
import { buildSchema } from './schema.js';

/*
 * GraphQL endpoint (/graphql). Authentication, CSRF and rate limiting run before Yoga
 * with the same code as REST. Security limits: max token count at parse time; depth,
 * aliases and estimated cost before execution; introspection off in production unless
 * explicitly enabled; mutations are POST-only; unexpected errors are masked.
 */

const MAX_TOKENS = 5_000;

export async function registerGraphQL(
  app: FastifyInstance,
  deps: CoreDeps,
  validator: services.sessions.SessionValidator,
): Promise<void> {
  const limits = deps.config.graphql;
  const schema = buildSchema(deps);

  const securityPlugin: Plugin<GraphQLContext> = {
    onParse({ setParseFn }) {
      setParseFn((source, options) => parse(source, { ...options, maxTokens: MAX_TOKENS }));
    },
    onValidate({ addValidationRule }) {
      if (!limits.introspection) addValidationRule(NoSchemaIntrospectionCustomRule);
    },
    onExecute({ args, setResultAndStopExecution }) {
      const analysis = analyzeQuery(
        args.schema,
        args.document,
        args.operationName,
        (args.variableValues ?? {}) as Record<string, unknown>,
      );
      const violation = limitViolation(analysis, limits);
      if (violation) {
        setResultAndStopExecution({
          errors: [
            new GraphQLError(violation, { extensions: { code: 'QUERY_TOO_COMPLEX', ...analysis } }),
          ],
        });
      }
    },
  };

  const yoga = createYoga<{ ctx: GraphQLContext }, GraphQLContext>({
    schema,
    graphqlEndpoint: '/graphql',
    graphiql: !deps.config.isProduction,
    landingPage: false,
    logging: false,
    plugins: [securityPlugin],
    context: ({ ctx }) => ctx,
    maskedErrors: {
      maskError: (error, message) => {
        const original = (error as GraphQLError).originalError;
        if (original instanceof AppError) {
          return new GraphQLError(original.expose ? original.message : 'Internal server error', {
            extensions: {
              code: original.code,
              ...(original.issues?.length ? { issues: original.issues } : {}),
            },
            ...(error instanceof GraphQLError && error.path ? { path: error.path } : {}),
          });
        }
        if (error instanceof GraphQLError && !original) return error; // validation/parse errors
        deps.logger.error({ err: original ?? error }, 'graphql resolver failed');
        return new GraphQLError(message, { extensions: { code: 'INTERNAL' } });
      },
    },
  });

  app.route({
    url: '/graphql',
    method: ['GET', 'POST'],
    handler: async (req, reply) => {
      try {
        const auth = await resolveAuth(deps, validator, req);
        if (!auth) throw new AuthenticationError('UNAUTHENTICATED', 'Authentication required');
        assertCsrf(deps, req, auth);
        const [rule, key] =
          auth.kind === 'apiKey'
            ? [RATE_LIMITS.apiKey, `key:${auth.apiKeyId}`]
            : [RATE_LIMITS.apiUser, `user:${auth.userId}`];
        const rl = await deps.rateLimiter.consume(rule, key);
        if (!rl.allowed) throw new RateLimitError(rl.retryAfterSeconds);
        req.auth = auth;
        const ctx = createGraphQLContext(deps, req, auth);
        const response = await yoga.handleNodeRequestAndResponse(req, reply, { ctx });
        response.headers.forEach((value, name) => {
          if (name !== 'content-length') reply.header(name, value);
        });
        reply.status(response.status);
        if (
          req.method === 'GET' &&
          (response.headers.get('content-type') ?? '').includes('text/html')
        ) {
          // GraphiQL (development only) needs to load its assets and run scripts.
          reply.header(
            'content-security-policy',
            "default-src 'self' https://unpkg.com; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: https:; connect-src 'self'",
          );
        }
        return reply.send(response.body);
      } catch (err) {
        return sendError(reply, req, err, deps.logger);
      }
    },
  });
}
