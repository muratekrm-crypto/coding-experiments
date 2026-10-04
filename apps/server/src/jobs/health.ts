import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sql } from 'drizzle-orm';
import type { AppContext } from '../context';
import type { WorkerRuntime } from './runtime';

/**
 * Tiny HTTP health endpoint for the worker process (WORKER_HEALTH_PORT):
 *  - GET /health: liveness (the event loop answers).
 *  - GET /ready:  database + Redis reachable and every queue worker running → 200, else 503.
 * No other paths, no request bodies, nothing sensitive in responses.
 */
async function check(fn: () => Promise<unknown>, timeoutMs: number) {
  const started = performance.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
      }),
    ]);
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      error: String((err as Error).message).slice(0, 200),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function workerReadiness(ctx: AppContext, runtime: WorkerRuntime) {
  const [database, redis] = await Promise.all([
    check(() => ctx.db.execute(sql`select 1`), 2_000),
    check(() => ctx.redis.ping(), 1_000),
  ]);
  const status = runtime.status();
  const queuesOk = Object.values(status.queues).every((q) => q.running);
  const ready = database.ok && redis.ok && queuesOk;
  return {
    status: ready ? ('ready' as const) : ('degraded' as const),
    checks: { database, redis, queues: status.queues, dispatcher: status.dispatcher },
  };
}

export function startHealthServer(
  ctx: AppContext,
  runtime: WorkerRuntime,
  port: number,
  host = '0.0.0.0',
): Promise<Server> {
  const server = createServer((req, res) => {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const path = (req.url ?? '/').split('?')[0];
    if (req.method !== 'GET') return send(405, { error: 'method_not_allowed' });
    if (path === '/health')
      return send(200, { status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
    if (path === '/ready') {
      workerReadiness(ctx, runtime)
        .then((r) => send(r.status === 'ready' ? 200 : 503, r))
        .catch(() => send(503, { status: 'degraded' }));
      return;
    }
    send(404, { error: 'not_found' });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      ctx.logger.info(
        { port: (server.address() as AddressInfo).port },
        'worker health server listening',
      );
      resolve(server);
    });
  });
}
