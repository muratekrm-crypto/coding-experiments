import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { LIMITS } from '@nexus/shared';
import { randomUUID } from 'node:crypto';
import Fastify, { LogController, type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { services, type CoreRuntime } from '@nexus/core';
import { registerGraphQL } from './graphql/index.js';
import { sendError } from './http/errors.js';
import { buildOpenApi } from './http/openapi.js';
import { API_VERSION } from './http/openapi-spec.js';
import { registerRoutes, type RouteRuntime } from './http/register.js';
import type { AnyRoute } from './http/route.js';
import { bindValidator, ControlBus, withLocalControl } from './realtime/bus.js';
import { allRoutes, inboundRoutes } from './routes/index.js';

/*
 * HTTP server assembly. `buildServer` is used by main.ts and by tests (via inject), so
 * tests exercise the real middleware stack: request ids, security headers, CORS, CSRF,
 * rate limiting, validation and error mapping.
 */

export interface ServerOptions {
  runtime: CoreRuntime;
  validator?: services.sessions.SessionValidator;
  version?: string;
}

export interface BuiltServer {
  app: FastifyInstance;
  validator: services.sessions.SessionValidator;
  bus: ControlBus;
  routes: AnyRoute[];
}

const REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,128}$/;

export async function buildServer(options: ServerOptions): Promise<BuiltServer> {
  const { deps } = options.runtime;
  const config = deps.config;
  const validator = options.validator ?? new services.sessions.SessionValidator(deps);
  const bus = new ControlBus();
  bus.setMaxListeners(50);
  deps.realtime = withLocalControl(deps.realtime, bus);
  bindValidator(bus, validator);

  const app = Fastify({
    // Typed as Fastify's logger interface so the instance keeps its default generic types.
    loggerInstance: deps.logger.child({ component: 'http' }) as unknown as FastifyBaseLogger,
    // Requests are logged once, by our onResponse hook (with route and duration).
    logController: new LogController({ disableRequestLogging: true }),
    // Trust exactly the configured number of reverse-proxy hops for client IPs.
    trustProxy: (_address: string, hop: number) => hop < config.trustProxyHops,
    bodyLimit: 2 * 1024 * 1024,
    // Accept a well-formed upstream request id (from the proxy) or mint one.
    genReqId: (req) => {
      const incoming = req.headers['x-request-id'];
      const value = Array.isArray(incoming) ? incoming[0] : incoming;
      return value && REQUEST_ID_RE.test(value) ? value : randomUUID();
    },
    routerOptions: { maxParamLength: 200 },
  });

  await app.register(cookie);
  await app.register(cors, {
    // Same-origin in production (reverse proxy); an explicit allowlist otherwise.
    origin: (origin, cb) =>
      cb(null, !origin || origin === config.appUrl || config.cors.origins.includes(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: [
      'content-type',
      'authorization',
      'x-csrf-token',
      'x-request-id',
      'idempotency-key',
    ],
    exposedHeaders: [
      'x-request-id',
      'retry-after',
      'ratelimit-limit',
      'ratelimit-remaining',
      'ratelimit-reset',
    ],
    maxAge: 600,
  });
  await app.register(multipart, {
    limits: { fileSize: LIMITS.attachmentMaxBytes, files: 1, fields: 5, parts: 6 },
  });

  app.addHook('onRequest', async (req, reply) => {
    reply.header('x-request-id', req.id);
    (req as { startedAt?: bigint }).startedAt = process.hrtime.bigint();
  });

  app.addHook('onSend', async (_req, reply, payload) => {
    // API responses are data, never documents: forbid sniffing, framing and caching.
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'no-referrer');
    reply.header('x-frame-options', 'DENY');
    reply.header('cross-origin-opener-policy', 'same-origin');
    if (!reply.hasHeader('content-security-policy'))
      reply.header('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    if (config.isProduction)
      reply.header('strict-transport-security', 'max-age=63072000; includeSubDomains');
    return payload;
  });

  app.addHook('onResponse', async (req, reply) => {
    const started = (req as { startedAt?: bigint }).startedAt;
    const durationMs = started ? Number(process.hrtime.bigint() - started) / 1e6 : 0;
    const routeUrl = req.routeOptions.url ?? 'unmatched';
    deps.metrics.increment('http_requests_total', {
      method: req.method,
      route: routeUrl,
      status: String(reply.statusCode),
    });
    deps.metrics.observe('http_request_duration_seconds', durationMs / 1000, {
      method: req.method,
      route: routeUrl,
    });
    // The route pattern is logged, never the raw URL: query strings can carry tokens.
    req.log.info(
      {
        requestId: req.id,
        method: req.method,
        route: routeUrl,
        status: reply.statusCode,
        durationMs: Math.round(durationMs * 10) / 10,
        userId: req.auth?.userId,
      },
      'request',
    );
  });

  app.setErrorHandler((err, req, reply) => sendError(reply, req, err, deps.logger));
  app.setNotFoundHandler((req, reply) => {
    reply
      .status(404)
      .send({ error: { code: 'NOT_FOUND', message: 'Route not found', requestId: req.id } });
  });

  const rt: RouteRuntime = { deps, validator };
  const routes = allRoutes(deps, options.runtime);
  registerRoutes(app, rt, routes);

  // Inbound webhooks must see the exact bytes that were signed.
  await app.register(async (child) => {
    child.removeContentTypeParser(['application/json', 'text/plain']);
    child.addContentTypeParser(
      ['application/json', 'text/plain'],
      { parseAs: 'string', bodyLimit: 1024 * 1024 },
      (_req, body, done) => done(null, body),
    );
    registerRoutes(child, rt, inboundRoutes(deps));
  });

  await registerGraphQL(app, deps, validator);

  const openapi = buildOpenApi([...routes, ...inboundRoutes(deps)], {
    version: API_VERSION,
    serverUrl: config.appUrl,
  });
  app.get('/api/v1/openapi.json', async (_req, reply) => {
    reply.header('cache-control', 'public, max-age=300');
    return openapi;
  });

  return { app, validator, bus, routes: [...routes, ...inboundRoutes(deps)] };
}
