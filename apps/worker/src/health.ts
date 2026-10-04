import { createServer, type Server } from 'node:http';
import { safeEqual, type CoreDeps } from '@nexus/core';
import type { RunningWorker } from './worker.js';

/*
 * Health endpoints for orchestrators and Prometheus:
 *   GET /healthz  liveness (the process is serving)
 *   GET /readyz   readiness (database, Redis, relay and queue workers OK)
 *   GET /metrics  Prometheus text (bearer METRICS_TOKEN when configured)
 */

export function startHealthServer(
  deps: CoreDeps,
  worker: RunningWorker,
  port: number,
  host: string,
): Promise<Server> {
  const server = createServer((req, res) => {
    const send = (status: number, body: string, type = 'application/json') => {
      res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    };
    const path = (req.url ?? '/').split('?')[0];
    if (req.method !== 'GET') return send(405, JSON.stringify({ error: 'Method not allowed' }));
    if (path === '/healthz') return send(200, JSON.stringify({ status: 'ok' }));
    if (path === '/readyz') {
      worker.ready().then(
        (r) =>
          send(
            r.ready ? 200 : 503,
            JSON.stringify({ status: r.ready ? 'ready' : 'degraded', checks: r.checks }),
          ),
        () => send(503, JSON.stringify({ status: 'degraded' })),
      );
      return;
    }
    if (path === '/metrics') {
      const token = deps.config.metricsToken;
      if (token && !safeEqual(req.headers.authorization ?? '', `Bearer ${token}`))
        return send(401, JSON.stringify({ error: 'Metrics require a bearer token' }));
      deps.metrics.render().then(
        (text) => send(200, text, deps.metrics.contentType),
        () => send(500, JSON.stringify({ error: 'Metrics unavailable' })),
      );
      return;
    }
    send(404, JSON.stringify({ error: 'Not found' }));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}
