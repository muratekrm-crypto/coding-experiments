import { buildApp } from './app';
import { closeAppContext, createAppContext } from './bootstrap';
import { EnvValidationError, loadEnv } from './config/env';
import { markDraining } from './health/routes';

/**
 * API process: REST + GraphQL + WebSocket gateway.
 * Graceful shutdown: report not-ready for SHUTDOWN_DRAIN_MS so load balancers stop routing
 * here, then stop accepting connections, let in-flight requests finish (bounded), close
 * WebSockets with "going away", and release pools.
 */
async function main(): Promise<void> {
  let env;
  try {
    env = loadEnv();
  } catch (err) {
    if (err instanceof EnvValidationError) {
      console.error(err.message);
      process.exit(78); // EX_CONFIG
    }
    throw err;
  }
  const ctx = createAppContext(env, 'api');
  const app = await buildApp(ctx);

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    ctx.logger.info({ signal, drainMs: env.SHUTDOWN_DRAIN_MS }, 'shutting down');
    const timer = setTimeout(() => {
      ctx.logger.error('forced shutdown after timeout');
      process.exit(1);
    }, env.SHUTDOWN_DRAIN_MS + 15_000);
    timer.unref();
    try {
      markDraining(ctx);
      if (env.SHUTDOWN_DRAIN_MS > 0)
        await new Promise((resolve) => setTimeout(resolve, env.SHUTDOWN_DRAIN_MS));
      await app.close();
      await closeAppContext(ctx);
      clearTimeout(timer);
      process.exit(0);
    } catch (err) {
      ctx.logger.error({ err }, 'error during shutdown');
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) =>
    ctx.logger.error({ err: reason }, 'unhandled promise rejection'),
  );

  await app.listen({ host: env.HOST, port: env.PORT });
}

void main();
