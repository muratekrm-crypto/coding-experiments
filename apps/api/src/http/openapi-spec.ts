import { randomBytes } from 'node:crypto';
import { loadConfig, type CoreDeps, type CoreRuntime } from '@nexus/core';
import { allRoutes, inboundRoutes } from '../routes/index.js';
import { buildOpenApi } from './openapi.js';

/** Version of the public API contract (info.version), independent of the build. */
export const API_VERSION = '1.0.0';

/** Where the committed copy lives (repo-relative); contract tests compare against it. */
export const OPENAPI_DOCUMENT_PATH = 'docs/api/openapi.json';

/**
 * The OpenAPI document as production serves it (development-only routes excluded),
 * built without connecting to anything: route definitions only capture `deps` for
 * their handlers, which never run here.
 */
export function generateOpenApiDocument(): Record<string, unknown> {
  const config = loadConfig({
    NODE_ENV: 'production',
    APP_URL: 'https://nexus.example.com',
    DATABASE_URL: 'postgresql://spec@localhost:5432/spec',
    REDIS_URL: 'redis://localhost:6379',
    AUTH_SECRET: randomBytes(32).toString('hex'),
    ENCRYPTION_KEYS: `k1:${randomBytes(32).toString('base64')}`,
    EMAIL_PROVIDER: 'log',
    LOG_LEVEL: 'silent',
  });
  const deps = { config } as CoreDeps;
  const runtime = { deps } as CoreRuntime;
  return buildOpenApi([...allRoutes(deps, runtime), ...inboundRoutes(deps)], {
    version: API_VERSION,
    serverUrl: config.appUrl,
  });
}
