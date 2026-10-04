import { performance } from 'node:perf_hooks';
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';
import type { Logger } from './logger.js';

/*
 * Metrics and tracing abstractions.
 *
 * Code depends on the small `Metrics` / `Tracer` interfaces, not on a vendor SDK.
 * Metrics are exported in Prometheus text format (GET /metrics); tracing ships with a
 * no-op tracer and a slow-span logger, and an OpenTelemetry adapter can implement the
 * same interface without touching call sites (docs/operations.md#tracing).
 */

export type Labels = Record<string, string | number>;

export interface Metrics {
  increment(name: MetricName, labels?: Labels, value?: number): void;
  observe(name: MetricName, value: number, labels?: Labels): void;
  gauge(name: MetricName, value: number, labels?: Labels): void;
  /** Prometheus exposition text. */
  render(): Promise<string>;
  contentType: string;
}

const DEFINITIONS = {
  http_requests_total: {
    type: 'counter',
    help: 'HTTP requests',
    labels: ['method', 'route', 'status'],
  },
  http_request_duration_seconds: {
    type: 'histogram',
    help: 'HTTP request latency',
    labels: ['method', 'route'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  },
  graphql_operations_total: {
    type: 'counter',
    help: 'GraphQL operations',
    labels: ['type', 'outcome'],
  },
  ws_connections: { type: 'gauge', help: 'Open WebSocket connections', labels: [] },
  ws_messages_total: { type: 'counter', help: 'WebSocket messages', labels: ['direction', 'type'] },
  db_query_duration_seconds: {
    type: 'histogram',
    help: 'Database query latency',
    labels: [],
    buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 1, 5],
  },
  jobs_processed_total: {
    type: 'counter',
    help: 'Background jobs processed',
    labels: ['queue', 'outcome'],
  },
  job_duration_seconds: {
    type: 'histogram',
    help: 'Background job duration',
    labels: ['queue'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1, 5, 15, 60],
  },
  queue_jobs: {
    type: 'gauge',
    help: 'Background jobs per queue and state',
    labels: ['queue', 'state'],
  },
  outbox_events_relayed_total: { type: 'counter', help: 'Outbox events relayed', labels: [] },
  outbox_lag_seconds: {
    type: 'gauge',
    help: 'Age of the oldest unprocessed outbox event',
    labels: [],
  },
  webhook_deliveries_total: {
    type: 'counter',
    help: 'Webhook delivery attempts',
    labels: ['outcome'],
  },
  emails_sent_total: { type: 'counter', help: 'Emails sent', labels: ['template', 'outcome'] },
  rate_limit_rejections_total: {
    type: 'counter',
    help: 'Requests rejected by rate limiting',
    labels: ['bucket'],
  },
  auth_events_total: {
    type: 'counter',
    help: 'Authentication events',
    labels: ['event', 'outcome'],
  },
  search_queries_total: { type: 'counter', help: 'Search queries', labels: [] },
  search_duration_seconds: {
    type: 'histogram',
    help: 'Search latency',
    labels: [],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
  },
  attachments_uploaded_total: { type: 'counter', help: 'Attachments uploaded', labels: [] },
  automation_runs_total: {
    type: 'counter',
    help: 'Automation rule executions',
    labels: ['status'],
  },
  notifications_created_total: { type: 'counter', help: 'Notifications created', labels: ['type'] },
} as const;

export type MetricName = keyof typeof DEFINITIONS;

export class PrometheusMetrics implements Metrics {
  readonly registry = new Registry();
  readonly contentType: string;
  private readonly counters = new Map<string, Counter>();
  private readonly histograms = new Map<string, Histogram>();
  private readonly gauges = new Map<string, Gauge>();

  constructor(options: { service: string; collectDefaults?: boolean } = { service: 'nexus' }) {
    this.registry.setDefaultLabels({ service: options.service });
    this.contentType = this.registry.contentType;
    if (options.collectDefaults ?? true)
      collectDefaultMetrics({ register: this.registry, prefix: 'nexus_' });
    for (const [name, def] of Object.entries(DEFINITIONS)) {
      const common = {
        name: `nexus_${name}`,
        help: def.help,
        labelNames: [...def.labels],
        registers: [this.registry],
      };
      if (def.type === 'counter') this.counters.set(name, new Counter(common));
      else if (def.type === 'gauge') this.gauges.set(name, new Gauge(common));
      else this.histograms.set(name, new Histogram({ ...common, buckets: [...def.buckets] }));
    }
  }

  increment(name: MetricName, labels: Labels = {}, value = 1): void {
    this.counters.get(name)?.inc(labels, value);
  }

  observe(name: MetricName, value: number, labels: Labels = {}): void {
    this.histograms.get(name)?.observe(labels, value);
  }

  gauge(name: MetricName, value: number, labels: Labels = {}): void {
    this.gauges.get(name)?.set(labels, value);
  }

  render(): Promise<string> {
    return this.registry.metrics();
  }
}

export class NoopMetrics implements Metrics {
  readonly contentType = 'text/plain; version=0.0.4';
  increment(): void {}
  observe(): void {}
  gauge(): void {}
  async render(): Promise<string> {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Tracing
// ---------------------------------------------------------------------------

export interface Span {
  setAttribute(key: string, value: string | number | boolean): void;
  recordError(err: unknown): void;
  end(): void;
}

export interface Tracer {
  startSpan(name: string, attributes?: Record<string, string | number | boolean>): Span;
}

export async function withSpan<T>(
  tracer: Tracer,
  name: string,
  fn: (span: Span) => Promise<T>,
  attributes?: Record<string, string | number | boolean>,
): Promise<T> {
  const span = tracer.startSpan(name, attributes);
  try {
    return await fn(span);
  } catch (err) {
    span.recordError(err);
    throw err;
  } finally {
    span.end();
  }
}

const NOOP_SPAN: Span = { setAttribute() {}, recordError() {}, end() {} };

export class NoopTracer implements Tracer {
  startSpan(): Span {
    return NOOP_SPAN;
  }
}

/** Logs spans slower than a threshold — a zero-dependency stand-in for a tracing backend. */
export class SlowSpanTracer implements Tracer {
  constructor(
    private readonly logger: Logger,
    private readonly thresholdMs = 500,
  ) {}

  startSpan(name: string, attributes: Record<string, string | number | boolean> = {}): Span {
    const start = performance.now();
    const attrs = { ...attributes };
    let error: unknown;
    return {
      setAttribute: (k, v) => {
        attrs[k] = v;
      },
      recordError: (err) => {
        error = err;
      },
      end: () => {
        const durationMs = performance.now() - start;
        if (durationMs >= this.thresholdMs || error) {
          this.logger.warn(
            {
              span: name,
              durationMs: Math.round(durationMs),
              ...attrs,
              ...(error ? { err: error } : {}),
            },
            'slow or failed span',
          );
        }
      },
    };
  }
}
