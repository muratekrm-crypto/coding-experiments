import {
  createRuntime,
  MemoryRealtimePublisher,
  NoopRateLimiter,
  testConfig,
  type CoreRuntime,
  type EmailTransport,
  type Metrics,
  type MetricName,
  type OutgoingEmail,
  type RateLimiter,
} from '@nexus/core';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll } from 'vitest';
import { buildServer } from '../src/server.js';
import { attachRealtime } from '../src/ws/gateway.js';

/*
 * API test harness: the real Fastify app (all hooks, CSRF, validation, error mapping)
 * driven through `inject`, backed by the per-worker PostgreSQL + Redis databases.
 * `Client` keeps cookies like a browser and sends the CSRF header automatically.
 */

export class CapturingTransport implements EmailTransport {
  readonly name = 'capture';
  readonly storesBodies = true;
  readonly sent: OutgoingEmail[] = [];
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    this.sent.push(email);
    return {};
  }
}

export interface ApiEnv {
  app: FastifyInstance;
  runtime: CoreRuntime;
  emails: CapturingTransport;
  /** In-memory publisher (inject-only setups). */
  realtime: MemoryRealtimePublisher;
  /** Base URL when started with `listen: true` (real sockets, Redis fan-out). */
  baseUrl: string;
}

/** Counts database queries (the runtime reports each one as a duration observation). */
export class QueryCounter implements Metrics {
  readonly contentType = 'text/plain';
  queries = 0;
  increment(): void {}
  gauge(): void {}
  observe(name: MetricName): void {
    if (name === 'db_query_duration_seconds') this.queries += 1;
  }
  async render(): Promise<string> {
    return '';
  }
}

export async function setupApi(
  options: {
    rateLimiter?: RateLimiter;
    config?: Record<string, string>;
    listen?: boolean;
    metrics?: Metrics;
  } = {},
): Promise<ApiEnv> {
  const emails = new CapturingTransport();
  const realtime = new MemoryRealtimePublisher();
  const runtime = createRuntime(
    testConfig({ APP_URL: 'http://localhost:3000', ...options.config }),
    {
      service: 'test',
      emailTransport: emails,
      // Listening servers exercise the real Redis pub/sub path end to end.
      ...(options.listen ? {} : { realtime }),
      rateLimiter: options.rateLimiter ?? new NoopRateLimiter(),
      ...(options.metrics ? { metrics: options.metrics } : {}),
    },
  );
  const { app, validator, bus } = await buildServer({ runtime });
  let baseUrl = '';
  let gateway: { close(): Promise<void> } | null = null;
  if (options.listen) {
    gateway = await attachRealtime({ app, runtime, validator, bus });
    baseUrl = await app.listen({ port: 0, host: '127.0.0.1' });
  } else {
    await app.ready();
  }
  afterAll(async () => {
    await gateway?.close();
    await app.close();
    await runtime.shutdown();
  });
  return { app, runtime, emails, realtime, baseUrl };
}

let n = 0;
export function uniqueEmail(prefix = 'user'): string {
  n += 1;
  return `${prefix}.${Date.now().toString(36)}.${process.pid}.${n}@example.test`;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** A cookie-jar client that behaves like the web app. */
export class Client {
  readonly cookies = new Map<string, string>();
  csrf: string | null = null;
  constructor(private readonly app: FastifyInstance) {}

  async request(
    method: Method,
    url: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<LightMyRequestResponse> {
    const cookieHeader = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await this.app.inject({
      method,
      url,
      headers: {
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        ...(this.csrf && method !== 'GET' ? { 'x-csrf-token': this.csrf } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { payload: JSON.stringify(body) } : {}),
    });
    for (const c of res.cookies) {
      if (c.value === '' || (c.expires && c.expires.getTime() < Date.now()) || c.maxAge === 0)
        this.cookies.delete(c.name);
      else this.cookies.set(c.name, c.value);
    }
    const csrf = this.cookies.get('nexus_csrf');
    if (csrf) this.csrf = csrf;
    return res;
  }

  get = (url: string, headers?: Record<string, string>) =>
    this.request('GET', url, undefined, headers);
  post = (url: string, body?: unknown, headers?: Record<string, string>) =>
    this.request('POST', url, body ?? {}, headers);
  patch = (url: string, body: unknown) => this.request('PATCH', url, body);
  put = (url: string, body: unknown) => this.request('PUT', url, body);
  delete = (url: string, body?: unknown) => this.request('DELETE', url, body);

  async register(
    email = uniqueEmail(),
    password = 'correct horse battery staple',
    name = 'Test User',
  ): Promise<{ email: string; userId: string; orgSlug: string }> {
    const res = await this.post('/api/v1/auth/register', { email, password, name });
    if (res.statusCode !== 201) throw new Error(`register failed: ${res.statusCode} ${res.body}`);
    const user = res.json<{ user: { id: string } }>().user;
    const org = await this.post('/api/v1/orgs', { name: `Org ${email.split('@')[0]}` });
    if (org.statusCode !== 201) throw new Error(`create org failed: ${org.statusCode} ${org.body}`);
    return { email, userId: user.id, orgSlug: org.json<{ slug: string }>().slug };
  }
}
