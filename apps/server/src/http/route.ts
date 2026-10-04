import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { type z, type ZodType } from 'zod';
import type { OrgRole } from '@nexus/shared';
import type { Subject } from '@nexus/shared/authz';
import type { AppContext } from '../context';
import type { RequestMeta } from '../events/audit';
import type { EventActor } from '../events/outbox';
import {
  AuthenticationError,
  ForbiddenError,
  RateLimitError,
  ValidationError,
  type FieldIssue,
} from '../lib/errors';
import type { RateLimitRule } from '../lib/rate-limit';
import { loadOrgContext } from '../authz/org-context';
import type { Principal } from '../auth/principal';

/**
 * Declarative route definition. Every HTTP endpoint is declared with `defineRoute`, which gives
 * us, uniformly:
 *   - zod validation of params / query / body (TypeScript types are never trusted at runtime),
 *   - authentication (cookie session, bearer token or API key) and CSRF protection,
 *   - tenant context loading for org-scoped routes (non-members get 404),
 *   - rate limiting,
 *   - response validation outside production (catches contract drift in tests),
 *   - OpenAPI generation from the same definitions (see ./openapi.ts).
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface OrgContext {
  id: string;
  slug: string;
  name: string;
  role: OrgRole;
  /** Authorization subject for @nexus/shared/authz `can()`. */
  subject: Subject;
}

export interface HandlerArgs<P, Q, B> {
  ctx: AppContext;
  req: FastifyRequest;
  reply: FastifyReply;
  params: P;
  query: Q;
  body: B;
  principal: Principal | null;
  meta: RequestMeta;
}

export interface AuthedArgs<P, Q, B> extends HandlerArgs<P, Q, B> {
  principal: Principal;
  /** The actor recorded in activity / audit / outbox events. */
  actor: EventActor;
}

export interface OrgArgs<P, Q, B> extends AuthedArgs<P, Q, B> {
  org: OrgContext;
}

type ResponseMap = Partial<Record<200 | 201 | 202 | 204, ZodType>>;
type SuccessBody<R extends ResponseMap> = R extends { 200: infer S extends ZodType }
  ? z.input<S>
  : R extends { 201: infer S extends ZodType }
    ? z.input<S>
    : R extends { 202: infer S extends ZodType }
      ? z.input<S>
      : void;

type Infer<T> = T extends ZodType ? z.output<T> : undefined;

export type RateLimitSpec =
  | { rule: RateLimitRule; by: 'ip' | 'principal' | 'org' }
  | { rule: RateLimitRule; key: (args: HandlerArgs<unknown, unknown, unknown>) => string };

interface BaseSpec<P, Q, B, R extends ResponseMap> {
  method: HttpMethod;
  url: string;
  tags: string[];
  summary: string;
  description?: string;
  params?: P;
  query?: Q;
  body?: B;
  response: R;
  rateLimit?: RateLimitSpec[];
  /** Override Fastify's body limit (bytes). */
  bodyLimit?: number;
  /** Hide from OpenAPI (internal/dev routes). */
  hidden?: boolean;
  /** Content type of the request body for OpenAPI (default application/json). */
  consumes?: string;
  /**
   * Keep the exact JSON request body text on `req.rawBody` (inbound webhooks verify HMAC
   * signatures over the raw bytes, which a parse/serialize round trip would not reproduce).
   */
  rawBody?: boolean;
}

export type RouteSpec<
  P = ZodType | undefined,
  Q = ZodType | undefined,
  B = ZodType | undefined,
  R extends ResponseMap = ResponseMap,
> =
  | (BaseSpec<P, Q, B, R> & {
      auth: 'none' | 'optional';
      org?: false;
      handler: (args: HandlerArgs<Infer<P>, Infer<Q>, Infer<B>>) => Promise<SuccessBody<R>>;
    })
  | (BaseSpec<P, Q, B, R> & {
      auth: 'required';
      org?: false;
      /** API keys are org-bound; account-level routes reject them by default. */
      allowApiKey?: boolean;
      handler: (args: AuthedArgs<Infer<P>, Infer<Q>, Infer<B>>) => Promise<SuccessBody<R>>;
    })
  | (BaseSpec<P, Q, B, R> & {
      auth: 'required';
      org: true;
      allowApiKey?: boolean;
      handler: (args: OrgArgs<Infer<P>, Infer<Q>, Infer<B>>) => Promise<SuccessBody<R>>;
    });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyRoute = RouteSpec<any, any, any, any>;

/** Identity function that gives handlers precise types inferred from their schemas. */
export function defineRoute<
  P extends ZodType | undefined = undefined,
  Q extends ZodType | undefined = undefined,
  B extends ZodType | undefined = undefined,
  R extends ResponseMap = ResponseMap,
>(spec: RouteSpec<P, Q, B, R>): RouteSpec<P, Q, B, R> {
  return spec;
}

function issuesOf(error: z.ZodError, location: string): FieldIssue[] {
  return error.issues.slice(0, 50).map((i) => ({
    path: [location, ...i.path.map(String)].join('.'),
    message: i.message,
    code: i.code,
  }));
}

function parsePart<T extends ZodType | undefined>(
  schema: T,
  value: unknown,
  location: string,
): Infer<T> {
  if (!schema) return undefined as Infer<T>;
  const result = schema.safeParse(value ?? (location === 'body' ? undefined : {}));
  if (!result.success)
    throw new ValidationError(`Invalid request ${location}`, issuesOf(result.error, location));
  return result.data as Infer<T>;
}

export function requestMeta(req: FastifyRequest): RequestMeta {
  const ua = req.headers['user-agent'];
  return {
    ip: req.ip ?? null,
    userAgent: typeof ua === 'string' ? ua.slice(0, 512) : null,
    requestId: String(req.id),
  };
}

export function actorOf(principal: Principal): EventActor {
  return principal.apiKey
    ? { type: 'api_key', id: principal.userId }
    : { type: 'user', id: principal.userId };
}

const READ_METHODS: ReadonlySet<HttpMethod> = new Set(['GET']);

function successStatus(response: ResponseMap): number {
  for (const s of [200, 201, 202, 204] as const) if (response[s]) return s;
  return 204;
}

async function applyRateLimit(
  ctx: AppContext,
  spec: RateLimitSpec,
  args: HandlerArgs<unknown, unknown, unknown>,
  orgId?: string,
) {
  let subject: string;
  if ('key' in spec) subject = spec.key(args);
  else if (spec.by === 'ip') subject = args.meta.ip ?? 'unknown';
  else if (spec.by === 'org') subject = orgId ?? 'none';
  else subject = args.principal?.apiKey?.id ?? args.principal?.userId ?? args.meta.ip ?? 'unknown';
  const result = await ctx.rateLimiter.consume(spec.rule, subject);
  args.reply.header('RateLimit-Limit', String(result.limit));
  args.reply.header('RateLimit-Remaining', String(result.remaining));
  if (!result.allowed) {
    ctx.metrics.rateLimitedTotal.inc({ rule: spec.rule.name });
    const retry = Math.max(1, Math.ceil(result.resetMs / 1000));
    args.reply.header('Retry-After', String(retry));
    throw new RateLimitError(retry);
  }
}

export function registerRoute(app: FastifyInstance, ctx: AppContext, spec: AnyRoute): void {
  app.route({
    method: spec.method,
    url: spec.url,
    bodyLimit: spec.bodyLimit,
    config: { routeSpec: spec },
    handler: async (req, reply) => {
      const principal = req.principal;
      const meta = requestMeta(req);

      if (spec.auth === 'required') {
        if (!principal) throw req.authError ?? new AuthenticationError();
        if (principal.apiKey && !spec.allowApiKey && !spec.org) {
          throw new ForbiddenError('API keys cannot access account-level endpoints');
        }
      }

      const params = parsePart(spec.params, req.params, 'params');
      const query = parsePart(spec.query, req.query, 'query');
      const body = parsePart(spec.body, req.body, 'body');

      const args: HandlerArgs<unknown, unknown, unknown> = {
        ctx,
        req,
        reply,
        params,
        query,
        body,
        principal,
        meta,
      };

      let orgId: string | undefined;
      if (spec.auth === 'required' && spec.org) {
        orgId = (params as { orgId?: string } | undefined)?.orgId;
        if (!orgId) throw new Error(`Route ${spec.url} is org-scoped but has no orgId param`);
        if (principal!.apiKey && spec.allowApiKey === false)
          throw new ForbiddenError('This endpoint does not accept API keys');
        (args as OrgArgs<unknown, unknown, unknown>).org = await loadOrgContext(
          ctx,
          principal!,
          orgId,
        );
      }
      if (spec.auth === 'required')
        (args as AuthedArgs<unknown, unknown, unknown>).actor = actorOf(principal!);
      // Backstop for writes the policy treats as self-service (leave, watch, favorite, mark
      // read): they authorize with `read`, so a read-only key would otherwise pass. A key needs
      // at least one write scope for any state-changing request.
      if (
        principal?.apiKey &&
        !READ_METHODS.has(spec.method) &&
        principal.apiKey.scopes.every((s) => s === 'read')
      )
        throw new ForbiddenError('The API key does not have the required scope');

      for (const rl of spec.rateLimit ?? []) await applyRateLimit(ctx, rl, args, orgId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (spec.handler as (a: any) => Promise<unknown>)(args);

      if (reply.sent) return reply;
      const status = reply.statusCode !== 200 ? reply.statusCode : successStatus(spec.response);
      // A handler may set a non-success status for the same payload shape (e.g. /ready → 503
      // with the dependency report): validate it against the success schema and send it.
      const schema =
        spec.response[status as 200 | 201 | 202 | 204] ??
        (status >= 300 && result !== undefined
          ? spec.response[successStatus(spec.response)]
          : undefined);
      if (status === 204 || !schema) {
        reply.code(status);
        return reply.send();
      }
      if (!ctx.env.isProd) {
        const check = schema.safeParse(result);
        if (!check.success) {
          req.log.error(
            { issues: check.error.issues.slice(0, 10), url: spec.url },
            'response failed contract validation',
          );
          if (ctx.env.isTest)
            throw new Error(
              `Response contract violation on ${spec.method} ${spec.url}: ${check.error.message}`,
            );
        }
      }
      reply.code(status);
      return result;
    },
  });
}

declare module 'fastify' {
  interface FastifyContextConfig {
    routeSpec?: AnyRoute;
  }
  interface FastifyRequest {
    /** Raw JSON body text; set only for routes declared with `rawBody: true`. */
    rawBody?: string;
  }
}
