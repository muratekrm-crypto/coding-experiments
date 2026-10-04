import { createLogger, createRuntime, loadConfig, ConfigError, CONTROL_CHANNEL } from '@nexus/core';
import { buildServer } from './server.js';
import { attachRealtime } from './ws/gateway.js';

/*
 * API process entry point: validates configuration (fails fast with a readable list of
 * problems), starts HTTP + WebSocket on one port, and shuts down gracefully on SIGTERM:
 * stop accepting, close sockets with a "server shutdown" code, drain in-flight
 * requests, then close database/Redis connections.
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
    service: 'nexus-api',
    level: config.log.level,
    pretty: config.log.pretty,
  });
  const runtime = createRuntime(config, { service: 'api', logger });
  const { app, validator, bus } = await buildServer({
    runtime,
    version: process.env['npm_package_version'] ?? '1.0.0',
  });
  const realtime = await attachRealtime({ app, runtime, validator, bus });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'shutting down');
    const force = setTimeout(() => {
      logger.error('forced exit after shutdown timeout');
      process.exit(1);
    }, 15_000);
    force.unref();
    try {
      await realtime.close();
      await app.close();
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

  await app.listen({ port: config.port, host: config.host });
  logger.info({ port: config.port, control: CONTROL_CHANNEL }, 'NEXUS API listening');
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
