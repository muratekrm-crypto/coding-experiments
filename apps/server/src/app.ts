import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import { LIMITS, MAX_PAGE_BODY } from './http/limits';
import { uuidv7 } from '@nexus/db';
import type { AppContext } from './context';
import { authRoutes } from './auth/routes';
import { healthRoutes } from './health/routes';
import { buildOpenApi } from './http/openapi';
import { registerAuth } from './http/plugins/auth';
import { registerErrorHandling } from './http/plugins/errors';
import { registerRoute, type AnyRoute } from './http/route';
import { loggerOptions } from './lib/logger';
import { moduleRoutes } from './modules';
import { closeWebSocketsGoingAway } from './realtime/gateway';
import { registerExtensions } from './modules/extensions';

const REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,64}$/;

export interface BuildAppOptions {
  /** Expose a logger instance or options; tests pass `false` for silence. */
  logger?: boolean;
}

export function allRoutes(): AnyRoute[] {
  return [...healthRoutes, ...authRoutes, ...moduleRoutes()];
}

export async function buildApp(
  ctx: AppContext,
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      options.logger === false
        ? false
        : loggerOptions({
            level: ctx.env.LOG_LEVEL,
            pretty: ctx.env.LOG_PRETTY,
            service: 'nexus-api',
          }),
    genReqId: (req) => {
      const incoming = req.headers['x-request-id'];
      return typeof incoming === 'string' && REQUEST_ID_RE.test(incoming) ? incoming : uuidv7();
    },
    // Trust exactly N reverse-proxy hops for X-Forwarded-For (client IP used by rate limits & audit).
    trustProxy:
      ctx.env.TRUST_PROXY_HOPS > 0
        ? (_address: string, hop: number) => hop < ctx.env.TRUST_PROXY_HOPS
        : false,
    bodyLimit: MAX_PAGE_BODY,
    routerOptions: { ignoreTrailingSlash: true, maxParamLength: 200 },
  });

  // Prototype-pollution defense for every JSON body: reject __proto__ / constructor.prototype keys.
  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string', bodyLimit: MAX_PAGE_BODY },
    (req, body, done) => {
      if (req.routeOptions.config.routeSpec?.rawBody) req.rawBody = body as string;
      if (body === '' || body === undefined) return done(null, undefined);
      try {
        done(
          null,
          JSON.parse(body as string, (key, value) =>
            key === '__proto__' || key === 'constructor' ? undefined : value,
          ),
        );
      } catch {
        const err = new Error('Malformed JSON body') as Error & {
          statusCode: number;
          code: string;
        };
        err.statusCode = 400;
        err.code = 'FST_ERR_CTP_INVALID_JSON_BODY';
        done(err, undefined);
      }
    },
  );

  app.addHook('onRequest', async (req, reply) => {
    reply.header('x-request-id', String(req.id));
  });
  // Responses carry per-user, permission-filtered data: never store them in shared or browser
  // caches unless a route opts in explicitly (e.g. attachment downloads set `private` + ETag).
  app.addHook('onSend', async (_req, reply, payload) => {
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    return payload;
  });
  app.addHook('onResponse', async (req, reply) => {
    const route = req.routeOptions.url ?? 'unmatched';
    const labels = { method: req.method, route, status: String(reply.statusCode) };
    ctx.metrics.httpRequestsTotal.inc(labels);
    ctx.metrics.httpRequestDuration.observe(labels, reply.elapsedTime / 1000);
  });

  await app.register(helmet, {
    // API responses are JSON; the strictest CSP applies. The web app sets its own CSP.
    contentSecurityPolicy: {
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], formAction: ["'self'"] },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
    hsts: ctx.env.isProd ? { maxAge: 31_536_000, includeSubDomains: true } : false,
  });
  await app.register(cors, {
    origin: (origin, cb) => cb(null, !origin || ctx.env.corsOrigins.includes(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'content-type',
      'authorization',
      'x-csrf-token',
      'x-request-id',
      'idempotency-key',
    ],
    exposedHeaders: ['x-request-id', 'retry-after', 'ratelimit-limit', 'ratelimit-remaining'],
    maxAge: 600,
  });
  await app.register(cookie);
  await app.register(multipart, {
    limits: {
      fileSize: LIMITS.attachmentBytesMax,
      files: 1,
      fields: 10,
      fieldSize: 1024,
      parts: 12,
      headerPairs: 50,
    },
  });
  await app.register(websocket, {
    options: { maxPayload: 2 * 1024 * 1024 },
    // Close sockets with 1001 "going away" on shutdown (the default sends no status code).
    preClose: closeWebSocketsGoingAway,
  });

  registerErrorHandling(app);
  await registerAuth(app, ctx);

  const routes = allRoutes();
  for (const route of routes) registerRoute(app, ctx, route);

  const openapi = buildOpenApi(routes, { version: '1.0.0', serverUrl: ctx.env.API_PUBLIC_URL });
  app.get('/api/v1/openapi.json', async () => openapi);

  await registerExtensions(app, ctx);
  return app;
}
