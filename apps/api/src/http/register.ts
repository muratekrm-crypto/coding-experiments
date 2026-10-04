import {
  AuthenticationError,
  ForbiddenError,
  RATE_LIMITS,
  RateLimitError,
  type CoreDeps,
  type OrgContext,
  type RateLimitRule,
  type services,
} from '@nexus/core';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { assertCsrf, resolveAuth, resolveOrgContext, type AuthState } from './auth.js';
import { fromZod } from './errors.js';
import type { AnyRoute } from './route.js';

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthState | null;
  }
}

export interface RouteRuntime {
  deps: CoreDeps;
  validator: services.sessions.SessionValidator;
}

function parse<S extends z.ZodType | undefined>(
  schema: S,
  value: unknown,
  where: 'params' | 'query' | 'body',
): unknown {
  if (!schema) return undefined;
  const result = schema.safeParse(value ?? (where === 'body' ? undefined : {}));
  if (!result.success) throw fromZod(result.error, where);
  return result.data;
}

async function consume(
  rt: RouteRuntime,
  reply: FastifyReply,
  rule: RateLimitRule,
  key: string,
  setHeaders: boolean,
): Promise<void> {
  const r = await rt.deps.rateLimiter.consume(rule, key);
  if (setHeaders) {
    reply.header('ratelimit-limit', String(r.limit));
    reply.header('ratelimit-remaining', String(Math.max(0, r.remaining)));
    reply.header('ratelimit-reset', String(r.resetSeconds));
  }
  if (!r.allowed) {
    rt.deps.metrics.increment('rate_limit_rejections_total', { bucket: rule.name });
    throw new RateLimitError(r.retryAfterSeconds);
  }
}

/** Global per-caller budget plus the route's own limit, if any. */
async function rateLimit(
  rt: RouteRuntime,
  req: FastifyRequest,
  reply: FastifyReply,
  def: AnyRoute,
  auth: AuthState | null,
): Promise<void> {
  const [rule, key] =
    auth?.kind === 'apiKey'
      ? [RATE_LIMITS.apiKey, `key:${auth.apiKeyId}`]
      : auth
        ? [RATE_LIMITS.apiUser, `user:${auth.userId}`]
        : [RATE_LIMITS.apiAnonymous, `ip:${req.ip}`];
  await consume(rt, reply, rule, key, true);
  if (def.rateLimit)
    await consume(rt, reply, def.rateLimit, auth ? `u:${auth.userId}` : `ip:${req.ip}`, false);
}

export function registerRoute(app: FastifyInstance, rt: RouteRuntime, def: AnyRoute): void {
  app.route({
    method: def.method,
    url: def.path,
    handler: async (req, reply) => {
      let auth: AuthState | null = null;
      if (def.auth !== 'none') {
        auth = await resolveAuth(rt.deps, rt.validator, req);
        if ((def.auth === 'user' || def.auth === 'org') && !auth)
          throw new AuthenticationError('UNAUTHENTICATED', 'Authentication required');
        if (auth?.kind === 'apiKey' && (def.auth === 'user' || def.apiKeys === false)) {
          throw new ForbiddenError('API keys cannot be used for this endpoint');
        }
        assertCsrf(rt.deps, req, auth);
      }
      req.auth = auth;
      await rateLimit(rt, req, reply, def, auth);
      const params = parse(def.params, req.params, 'params');
      const query = parse(def.query, req.query, 'query');
      const body = def.rawBody ? req.body : parse(def.body, req.body, 'body');
      let org: OrgContext | undefined;
      if (def.auth === 'org') {
        org = await resolveOrgContext(
          rt.deps,
          req,
          auth as AuthState,
          (params as { org: string }).org,
        );
      }
      const result = await def.handler({
        req,
        reply,
        params,
        query,
        body,
        auth,
        org: org as OrgContext,
      });
      if (reply.sent) return reply;
      if (result === undefined) return reply.status(def.status ?? 204).send();
      return reply.status(def.status ?? 200).send(result);
    },
  });
}

export function registerRoutes(
  app: FastifyInstance,
  rt: RouteRuntime,
  defs: readonly AnyRoute[],
): void {
  for (const def of defs) registerRoute(app, rt, def);
}
