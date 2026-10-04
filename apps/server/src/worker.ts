import { Redis } from 'ioredis';
import { closeAppContext, createAppContext } from './bootstrap';
import { EnvValidationError, loadEnv, type Env } from './config/env';
import { startHealthServer } from './jobs/health';
import { startWorkerRuntime } from './jobs/runtime';

/**
 * Worker process: BullMQ workers for every queue, the transactional-outbox dispatcher, the
 * maintenance scheduler, a Redis heartbeat (surfaced by the API's /ready) and a small health
 * server on WORKER_HEALTH_PORT.
 *
 * Graceful shutdown (SIGTERM/SIGINT): stop the health server and the dispatcher, let active jobs
 * finish (bounded; then force-close — their locks expire and they are retried elsewhere), then
 * release Redis and Postgres.
 */
async function main(): Promise<void> {
  let env: Env;
  try {
    env = loadEnv();
  } catch (err) {
    if (err instanceof EnvValidationError) {
      process.stderr.write(`${err.message}\n`);
      process.exit(78); // EX_CONFIG
    }
    throw err;
  }
  const ctx = createAppContext(env, 'worker');
  // BullMQ needs its own connection: no key prefix (it prefixes keys itself) and unlimited
  // retries per request (blocking commands survive reconnects).
  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    connectionName: 'nexus-worker-bullmq',
  });
  connection.on('error', (err) =>
    ctx.logger.warn({ err: { message: err.message } }, 'redis(bullmq) error'),
  );

  const runtime = await startWorkerRuntime(ctx, { connection });
  const health = await startHealthServer(ctx, runtime, env.WORKER_HEALTH_PORT, env.HOST);
  ctx.logger.info({ queues: [...runtime.workers.keys()] }, 'worker started');

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    ctx.logger.info({ signal }, 'worker shutting down');
    const timer = setTimeout(() => {
      ctx.logger.error('forced worker shutdown after timeout');
      process.exit(1);
    }, 40_000);
    timer.unref();
    try {
      await new Promise<void>((resolve) => health.close(() => resolve()));
      await runtime.stop({ timeoutMs: 25_000 });
      await connection.quit().catch(() => undefined);
      await closeAppContext(ctx);
      clearTimeout(timer);
      process.exit(0);
    } catch (err) {
      ctx.logger.error({ err }, 'error during worker shutdown');
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) =>
    ctx.logger.error({ err: reason }, 'unhandled promise rejection'),
  );
}

void main();
