import { ConfigError, createLogger, createRuntime, loadConfig } from '@nexus/core';
import { startHealthServer } from './health.js';
import { startWorker } from './worker.js';

/*
 * Worker process entry point. Fails fast on invalid configuration; on SIGTERM stops the
 * relay, lets active jobs finish (bounded by a timeout), then closes connections.
 */

async function main(): Promise<void> {
  let config;
  try {
    config = loadConfig();
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error(err.message);
      process.exit(78); // EX_CONFIG
    }
    throw err;
  }
  const logger = createLogger({
    service: 'nexus-worker',
    level: config.log.level,
    pretty: config.log.pretty,
  });
  const runtime = createRuntime(config, { service: 'worker', logger });
  const worker = await startWorker(runtime);
  const health = await startHealthServer(
    runtime.deps,
    worker,
    config.workerHealthPort,
    config.host,
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'shutting down');
    const force = setTimeout(() => {
      logger.error('forced exit after shutdown timeout');
      process.exit(1);
    }, 30_000);
    force.unref();
    try {
      await worker.close();
      health.close();
      await runtime.shutdown();
      logger.info('shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'shutdown failed');
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => logger.error({ err }, 'unhandled rejection'));

  logger.info({ healthPort: config.workerHealthPort }, 'NEXUS worker started');
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
