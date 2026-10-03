import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

/**
 * Metrics abstraction (Prometheus exposition via prom-client). Application code depends only on
 * this narrow interface, so another backend (OTLP, StatsD) can replace it.
 */
export interface Metrics {
  registry: Registry;
  httpRequestDuration: Histogram<'method' | 'route' | 'status'>;
  httpRequestsTotal: Counter<'method' | 'route' | 'status'>;
  wsConnections: Gauge;
  wsMessagesTotal: Counter<'direction' | 'type'>;
  jobsTotal: Counter<'queue' | 'name' | 'outcome'>;
  jobDuration: Histogram<'queue' | 'name'>;
  outboxLag: Gauge;
  dbPool: Gauge<'state'>;
  rateLimitedTotal: Counter<'rule'>;
}

export function createMetrics(service: string, collectDefaults = true): Metrics {
  const registry = new Registry();
  registry.setDefaultLabels({ service });
  if (collectDefaults) collectDefaultMetrics({ register: registry });
  return {
    registry,
    httpRequestDuration: new Histogram({
      name: 'nexus_http_request_duration_seconds',
      help: 'HTTP request latency',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [registry],
    }),
    httpRequestsTotal: new Counter({
      name: 'nexus_http_requests_total',
      help: 'HTTP requests',
      labelNames: ['method', 'route', 'status'],
      registers: [registry],
    }),
    wsConnections: new Gauge({
      name: 'nexus_ws_connections',
      help: 'Open WebSocket connections',
      registers: [registry],
    }),
    wsMessagesTotal: new Counter({
      name: 'nexus_ws_messages_total',
      help: 'WebSocket messages',
      labelNames: ['direction', 'type'],
      registers: [registry],
    }),
    jobsTotal: new Counter({
      name: 'nexus_jobs_total',
      help: 'Background jobs processed',
      labelNames: ['queue', 'name', 'outcome'],
      registers: [registry],
    }),
    jobDuration: new Histogram({
      name: 'nexus_job_duration_seconds',
      help: 'Background job duration',
      labelNames: ['queue', 'name'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 5, 15, 60],
      registers: [registry],
    }),
    outboxLag: new Gauge({
      name: 'nexus_outbox_pending',
      help: 'Undispatched outbox events',
      registers: [registry],
    }),
    dbPool: new Gauge({
      name: 'nexus_db_pool_clients',
      help: 'Postgres pool clients',
      labelNames: ['state'],
      registers: [registry],
    }),
    rateLimitedTotal: new Counter({
      name: 'nexus_rate_limited_total',
      help: 'Requests rejected by rate limiting',
      labelNames: ['rule'],
      registers: [registry],
    }),
  };
}
