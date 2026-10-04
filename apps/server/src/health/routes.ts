import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { AppContext } from '../context';
import { defineRoute, type AnyRoute } from '../http/route';
import { AppError } from '../lib/errors';
import { safeEqual } from '../lib/crypto';

/**
 * Shutdown drain: once a process starts shutting down it reports not-ready (503 "draining")
 * so load balancers stop routing new requests to it before connections are closed.
 */
const draining = new WeakSet<AppContext>();
export function markDraining(ctx: AppContext): void {
  draining.add(ctx);
}
export function isDraining(ctx: AppContext): boolean {
  return draining.has(ctx);
}

export const WORKER_HEARTBEAT_KEY = 'worker:heartbeat';
export const WORKER_HEARTBEAT_TTL_SECONDS = 30;

async function timed<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const started = performance.now();
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]);
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      error: (err as Error).message.slice(0, 200),
    };
  }
}

export async function dependencyStatus(ctx: AppContext) {
  const [database, redis] = await Promise.all([
    timed(() => ctx.db.execute(sql`select 1`), 2000),
    timed(() => ctx.redis.ping(), 1000),
  ]);
  let worker: { ok: boolean; lastHeartbeat: string | null } = { ok: false, lastHeartbeat: null };
  if (redis.ok) {
    const hb = await ctx.redis.get(WORKER_HEARTBEAT_KEY).catch(() => null);
    worker = { ok: hb !== null, lastHeartbeat: hb };
  }
  return {
    database,
    redis,
    worker,
    pool: { total: ctx.pool.totalCount, idle: ctx.pool.idleCount, waiting: ctx.pool.waitingCount },
  };
}

const depSchema = z.object({
  ok: z.boolean(),
  latencyMs: z.number(),
  error: z.string().optional(),
});

export const healthRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/health',
    tags: ['Health'],
    summary: 'Liveness probe (process is up; no dependency checks)',
    auth: 'none',
    response: { 200: z.object({ status: z.literal('ok'), uptimeSeconds: z.number() }) },
    handler: async () => ({ status: 'ok' as const, uptimeSeconds: Math.round(process.uptime()) }),
  }),
  defineRoute({
    method: 'GET',
    url: '/ready',
    tags: ['Health'],
    summary: 'Readiness probe (database and Redis reachable)',
    description:
      'Returns 503 when the database or Redis is unavailable. Worker liveness is reported but does not affect API readiness.',
    auth: 'none',
    response: {
      200: z.object({
        status: z.enum(['ready', 'degraded', 'draining']),
        checks: z.object({
          database: depSchema,
          redis: depSchema,
          worker: z.object({ ok: z.boolean(), lastHeartbeat: z.string().nullable() }),
          pool: z.object({ total: z.number(), idle: z.number(), waiting: z.number() }),
        }),
      }),
    },
    handler: async ({ ctx, reply }) => {
      const checks = await dependencyStatus(ctx);
      ctx.metrics.dbPool.set({ state: 'total' }, checks.pool.total);
      ctx.metrics.dbPool.set({ state: 'idle' }, checks.pool.idle);
      ctx.metrics.dbPool.set({ state: 'waiting' }, checks.pool.waiting);
      const ready = checks.database.ok && checks.redis.ok;
      if (!ready || isDraining(ctx)) reply.code(503);
      const status = isDraining(ctx)
        ? ('draining' as const)
        : ready
          ? ('ready' as const)
          : ('degraded' as const);
      return { status, checks };
    },
  }),
  defineRoute({
    method: 'GET',
    url: '/metrics',
    tags: ['Health'],
    summary: 'Prometheus metrics (requires METRICS_TOKEN bearer token when configured)',
    hidden: true,
    auth: 'none',
    response: { 200: z.string() },
    handler: async ({ ctx, req, reply }) => {
      const token = ctx.env.METRICS_TOKEN;
      if (token) {
        const header = req.headers.authorization ?? '';
        if (!safeEqual(header, `Bearer ${token}`))
          throw new AppError('unauthenticated', 'Metrics token required');
      } else if (ctx.env.isProd) {
        throw new AppError('forbidden', 'Configure METRICS_TOKEN to expose metrics in production');
      }
      reply.type(ctx.metrics.registry.contentType);
      return reply.send(await ctx.metrics.registry.metrics());
    },
  }),
];
