import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { afterAll } from 'vitest';
import { buildApp } from '../../src/app';
import { closeAppContext, createAppContext, type ContextOverrides } from '../../src/bootstrap';
import { loadEnv } from '../../src/config/env';
import type { AppContext } from '../../src/context';
import { RecordingQueueClient } from '../../src/jobs/queues';
import { MemoryRateLimiter, NoopRateLimiter } from '../../src/lib/rate-limit';

export interface TestApp {
  app: FastifyInstance;
  ctx: AppContext;
  queues: RecordingQueueClient;
}

/**
 * Build an API instance against this worker's database and Redis namespace.
 * Defaults: jobs are recorded instead of enqueued; rate limiting disabled unless requested.
 * Registers an afterAll hook that closes everything.
 */
export async function createTestApp(
  options: { rateLimit?: boolean; overrides?: ContextOverrides; env?: Record<string, string> } = {},
): Promise<TestApp> {
  const env = loadEnv({ ...process.env, ...(options.env ?? {}) });
  const queues = new RecordingQueueClient();
  const ctx = createAppContext(env, 'api', {
    queues,
    rateLimiter: options.rateLimit ? new MemoryRateLimiter() : new NoopRateLimiter(),
    collectDefaultMetrics: false,
    ...options.overrides,
  });
  const app = await buildApp(ctx, { logger: false });
  await app.ready();
  afterAll(async () => {
    await app.close();
    await closeAppContext(ctx);
  });
  return { app, ctx, queues };
}

let seq = 0;
/** Unique, readable test emails (unique across workers and runs). */
export function uniqueEmail(label = 'user'): string {
  seq += 1;
  return `${label}.${process.env.VITEST_POOL_ID ?? 0}.${Date.now().toString(36)}${seq}@example.test`;
}

export interface TestUser {
  id: string;
  email: string;
  name: string;
  password: string;
  accessToken: string;
  refreshToken: string;
}

export type Api = ReturnType<typeof apiClient>;

/**
 * Thin request helper over app.inject. `as(user)` authenticates with a bearer access token
 * (CSRF does not apply); cookie-based flows are exercised explicitly in auth tests.
 */
export function apiClient(app: FastifyInstance, auth?: { token: string } | null) {
  const request = async (
    method: InjectOptions['method'],
    url: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<LightMyRequestResponse & { json: <T = any>() => T }> => {
    const res = await app.inject({
      method,
      url,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(auth ? { authorization: `Bearer ${auth.token}` } : {}),
        ...headers,
      },
      payload: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return res as LightMyRequestResponse & { json: <T = any>() => T };
  };
  return {
    /** Arbitrary method (e.g. driven by the OpenAPI document). */
    request: (method: string, url: string, body?: unknown, headers?: Record<string, string>) =>
      request(method as InjectOptions['method'], url, body, headers),
    get: (url: string, headers?: Record<string, string>) => request('GET', url, undefined, headers),
    post: (url: string, body?: unknown, headers?: Record<string, string>) =>
      request('POST', url, body ?? {}, headers),
    patch: (url: string, body?: unknown, headers?: Record<string, string>) =>
      request('PATCH', url, body ?? {}, headers),
    put: (url: string, body?: unknown, headers?: Record<string, string>) =>
      request('PUT', url, body ?? {}, headers),
    delete: (url: string, body?: unknown, headers?: Record<string, string>) =>
      request('DELETE', url, body, headers),
    as: (user: { accessToken: string } | null) =>
      apiClient(app, user ? { token: user.accessToken } : null),
  };
}

export async function registerUser(
  app: FastifyInstance,
  input: { email?: string; name?: string; password?: string } = {},
): Promise<TestUser> {
  const email = input.email ?? uniqueEmail();
  const password = input.password ?? 'correct horse battery staple';
  const name = input.name ?? 'Test User';
  const res = await apiClient(app).post('/api/v1/auth/register', {
    email,
    password,
    name,
    tokenTransport: 'body',
  });
  if (res.statusCode !== 201) throw new Error(`register failed: ${res.statusCode} ${res.body}`);
  const body = res.json();
  return {
    id: body.user.id,
    email,
    name,
    password,
    accessToken: body.accessToken,
    refreshToken: body.refreshToken,
  };
}
