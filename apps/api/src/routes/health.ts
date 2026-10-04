import {
  safeEqual,
  ServiceUnavailableError,
  AuthenticationError,
  type CoreDeps,
  type CoreRuntime,
  type PrometheusMetrics,
} from '@nexus/core';
import { z } from 'zod';
import { route, type AnyRoute } from '../http/route.js';

/*
 * Liveness (`/healthz`: the process serves requests) is separate from readiness
 * (`/readyz`: its dependencies answer), so an orchestrator restarts a wedged process but
 * only stops routing to one whose database or Redis is unavailable.
 */

async function timed<T>(
  fn: () => Promise<T>,
  timeoutMs = 2000,
): Promise<{ ok: boolean; ms: number }> {
  const started = performance.now();
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]);
    return { ok: true, ms: Math.round(performance.now() - started) };
  } catch {
    return { ok: false, ms: Math.round(performance.now() - started) };
  }
}

const check = z.object({ ok: z.boolean(), ms: z.number() });

export function healthRoutes(deps: CoreDeps, runtime: CoreRuntime): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: '/healthz',
      operationId: 'health',
      summary: 'Liveness probe',
      tags: ['Operations'],
      auth: 'none',
      response: z.object({ status: z.literal('ok'), uptimeSeconds: z.number() }),
      handler: async () => ({ status: 'ok' as const, uptimeSeconds: Math.round(process.uptime()) }),
    }),
    route({
      method: 'GET',
      path: '/readyz',
      operationId: 'ready',
      summary: 'Readiness probe (database, Redis, storage)',
      tags: ['Operations'],
      auth: 'none',
      response: z.object({
        status: z.enum(['ready', 'degraded']),
        checks: z.object({ database: check, redis: check, storage: check }),
      }),
      handler: async ({ reply }) => {
        const [database, redis, storage] = await Promise.all([
          timed(() => deps.db.$queryRaw`SELECT 1`),
          timed(() => deps.redis.ping()),
          timed(async () => {
            if (!(await deps.storage.healthy())) throw new Error('storage');
          }),
        ]);
        const ready = database.ok && redis.ok && storage.ok;
        if (!ready) reply.status(503);
        return {
          status: ready ? ('ready' as const) : ('degraded' as const),
          checks: { database, redis, storage },
        };
      },
    }),
    route({
      method: 'GET',
      path: '/metrics',
      operationId: 'metrics',
      summary: 'Prometheus metrics (bearer METRICS_TOKEN when configured)',
      tags: ['Operations'],
      auth: 'none',
      internal: true,
      produces: 'text/plain',
      handler: async ({ req, reply }) => {
        const token = deps.config.metricsToken;
        if (token) {
          const header = req.headers.authorization ?? '';
          if (!safeEqual(header, `Bearer ${token}`))
            throw new AuthenticationError('UNAUTHENTICATED', 'Metrics require a bearer token');
        }
        const metrics = runtime.deps.metrics as Partial<PrometheusMetrics>;
        if (typeof metrics.render !== 'function')
          throw new ServiceUnavailableError('Metrics are disabled');
        return reply.type('text/plain; version=0.0.4').send(await metrics.render());
      },
    }),
  ];
}
