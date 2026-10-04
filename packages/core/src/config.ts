import { z } from 'zod';

/**
 * Environment configuration, validated once at process start. Every service reads
 * configuration from the returned object — never from `process.env` directly — so a
 * misconfigured deployment fails fast with a readable report instead of misbehaving
 * at runtime.
 */

const bool = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', 'yes', 'no', ''])])
  .transform((v) => v === true || v === 'true' || v === '1' || v === 'yes');

const csv = z.string().transform((v) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

const url = z.string().url();

const PLACEHOLDER_PATTERN = /change[-_ ]?me|dev[-_ ]only|insecure|placeholder|example/i;

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /** Public origin of the web app, e.g. https://nexus.example.com — used in emails and CORS. */
    APP_URL: url.default('http://localhost:3000'),
    /** Public origin of the API when it differs from APP_URL (direct WebSocket in dev). */
    API_PUBLIC_URL: url.optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.string().default('0.0.0.0'),
    WORKER_HEALTH_PORT: z.coerce.number().int().min(1).max(65535).default(4001),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),
    DATABASE_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15_000),
    REDIS_URL: z.string().min(1, 'REDIS_URL is required'),

    /** HMAC key for access tokens and signed cookies. >= 32 chars of entropy. */
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
    /**
     * Encryption keys for secrets at rest: "kid:base64key[,kid2:base64key]".
     * The first key encrypts; all keys decrypt (supports rotation).
     */
    ENCRYPTION_KEYS: z.string().min(1, 'ENCRYPTION_KEYS is required'),

    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    /** Lifetime of sessions created without "remember me". */
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    /** Sessions unused for this long are rejected. */
    SESSION_IDLE_TIMEOUT_HOURS: z.coerce.number().int().min(1).max(720).default(168),
    /** Window in which a just-rotated refresh token is treated as a concurrent-tab race, not theft. */
    REFRESH_REUSE_GRACE_SECONDS: z.coerce.number().int().min(0).max(120).default(30),
    REQUIRE_EMAIL_VERIFICATION: bool.default(false),

    CORS_ORIGINS: csv.optional(),
    COOKIE_SECURE: bool.optional(),
    COOKIE_DOMAIN: z.string().optional(),
    /** Number of trusted reverse proxies in front of the API (for X-Forwarded-For). */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),

    EMAIL_PROVIDER: z.enum(['dev', 'smtp', 'log']).default('dev'),
    SMTP_URL: z.string().optional(),
    EMAIL_FROM: z.string().default('NEXUS <no-reply@nexus.local>'),

    STORAGE_DRIVER: z.enum(['local']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('.data/uploads'),

    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_PRETTY: bool.default(false),
    /** Bearer token required to scrape /metrics (unset = only from loopback). */
    METRICS_TOKEN: z.string().min(16).optional(),

    OAUTH_GITHUB_CLIENT_ID: z.string().optional(),
    OAUTH_GITHUB_CLIENT_SECRET: z.string().optional(),
    OAUTH_GOOGLE_CLIENT_ID: z.string().optional(),
    OAUTH_GOOGLE_CLIENT_SECRET: z.string().optional(),
    /** Enables the built-in mock OAuth provider (development/test only). */
    OAUTH_DEV_ENABLED: bool.default(false),

    /** Allow webhooks to private/loopback addresses (development/testing only). */
    WEBHOOK_ALLOW_PRIVATE_NETWORKS: bool.default(false),
    WEBHOOK_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30_000).default(10_000),
    WEBHOOK_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(8),

    RATE_LIMIT_ENABLED: bool.default(true),
    GRAPHQL_INTROSPECTION: bool.optional(),
    GRAPHQL_MAX_DEPTH: z.coerce.number().int().min(2).max(30).default(10),
    GRAPHQL_MAX_COST: z.coerce.number().int().min(100).max(100_000).default(5_000),
    GRAPHQL_MAX_ALIASES: z.coerce.number().int().min(1).max(200).default(30),

    UPLOAD_MAX_BYTES: z.coerce
      .number()
      .int()
      .min(1024)
      .max(100 * 1024 * 1024)
      .default(25 * 1024 * 1024),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (PLACEHOLDER_PATTERN.test(env.AUTH_SECRET)) {
        ctx.addIssue({
          code: 'custom',
          path: ['AUTH_SECRET'],
          message: 'Placeholder secret is not allowed in production',
        });
      }
      if (PLACEHOLDER_PATTERN.test(env.ENCRYPTION_KEYS)) {
        ctx.addIssue({
          code: 'custom',
          path: ['ENCRYPTION_KEYS'],
          message: 'Placeholder key is not allowed in production',
        });
      }
      if (env.OAUTH_DEV_ENABLED) {
        ctx.addIssue({
          code: 'custom',
          path: ['OAUTH_DEV_ENABLED'],
          message: 'The mock OAuth provider cannot be enabled in production',
        });
      }
      if (env.EMAIL_PROVIDER === 'dev') {
        ctx.addIssue({
          code: 'custom',
          path: ['EMAIL_PROVIDER'],
          message: 'Use "smtp" (or "log") in production',
        });
      }
      if (env.WEBHOOK_ALLOW_PRIVATE_NETWORKS) {
        ctx.addIssue({
          code: 'custom',
          path: ['WEBHOOK_ALLOW_PRIVATE_NETWORKS'],
          message: 'Private webhook targets are not allowed in production (SSRF)',
        });
      }
    }
    if (env.EMAIL_PROVIDER === 'smtp' && !env.SMTP_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_URL'],
        message: 'SMTP_URL is required when EMAIL_PROVIDER=smtp',
      });
    }
    try {
      parseEncryptionKeys(env.ENCRYPTION_KEYS);
    } catch (err) {
      ctx.addIssue({ code: 'custom', path: ['ENCRYPTION_KEYS'], message: (err as Error).message });
    }
  });

export type Env = z.infer<typeof envSchema>;

export interface EncryptionKey {
  id: string;
  key: Buffer;
}

export function parseEncryptionKeys(value: string): EncryptionKey[] {
  const keys = value.split(',').map((entry) => {
    const [id, b64] = entry.trim().split(':');
    if (!id || !b64 || !/^[a-zA-Z0-9_-]{1,16}$/.test(id)) {
      throw new Error('Each key must look like "<kid>:<base64 32-byte key>"');
    }
    const key = Buffer.from(b64, 'base64');
    if (key.length !== 32)
      throw new Error(`Key "${id}" must decode to exactly 32 bytes (got ${key.length})`);
    return { id, key };
  });
  if (new Set(keys.map((k) => k.id)).size !== keys.length)
    throw new Error('Duplicate encryption key ids');
  return keys;
}

export interface Config {
  env: Env['NODE_ENV'];
  isProduction: boolean;
  isTest: boolean;
  appUrl: string;
  apiPublicUrl: string;
  port: number;
  host: string;
  workerHealthPort: number;
  database: { url: string; poolMax: number; statementTimeoutMs: number };
  redisUrl: string;
  auth: {
    secret: string;
    accessTokenTtlSeconds: number;
    refreshTokenTtlDays: number;
    sessionTtlHours: number;
    sessionIdleTimeoutHours: number;
    refreshReuseGraceSeconds: number;
    requireEmailVerification: boolean;
  };
  encryptionKeys: EncryptionKey[];
  cors: { origins: string[] };
  cookies: { secure: boolean; domain: string | undefined };
  trustProxyHops: number;
  email: { provider: Env['EMAIL_PROVIDER']; smtpUrl: string | undefined; from: string };
  storage: { driver: Env['STORAGE_DRIVER']; localDir: string };
  log: { level: Env['LOG_LEVEL']; pretty: boolean };
  metricsToken: string | undefined;
  oauth: {
    github: { clientId: string; clientSecret: string } | null;
    google: { clientId: string; clientSecret: string } | null;
    devEnabled: boolean;
  };
  webhooks: { allowPrivateNetworks: boolean; timeoutMs: number; maxAttempts: number };
  rateLimitEnabled: boolean;
  graphql: { introspection: boolean; maxDepth: number; maxCost: number; maxAliases: number };
  uploadMaxBytes: number;
}

export class ConfigError extends Error {
  constructor(public readonly issues: { path: string; message: string }[]) {
    super(
      `Invalid environment configuration:\n${issues.map((i) => `  - ${i.path}: ${i.message}`).join('\n')}`,
    );
    this.name = 'ConfigError';
  }
}

export function loadConfig(source: Record<string, string | undefined> = process.env): Config {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new ConfigError(
      parsed.error.issues.map((i) => ({ path: i.path.join('.') || '(root)', message: i.message })),
    );
  }
  const e = parsed.data;
  const isProduction = e.NODE_ENV === 'production';
  return {
    env: e.NODE_ENV,
    isProduction,
    isTest: e.NODE_ENV === 'test',
    appUrl: e.APP_URL.replace(/\/$/, ''),
    apiPublicUrl: (e.API_PUBLIC_URL ?? e.APP_URL).replace(/\/$/, ''),
    port: e.PORT,
    host: e.HOST,
    workerHealthPort: e.WORKER_HEALTH_PORT,
    database: {
      url: e.DATABASE_URL,
      poolMax: e.DATABASE_POOL_MAX,
      statementTimeoutMs: e.DATABASE_STATEMENT_TIMEOUT_MS,
    },
    redisUrl: e.REDIS_URL,
    auth: {
      secret: e.AUTH_SECRET,
      accessTokenTtlSeconds: e.ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenTtlDays: e.REFRESH_TOKEN_TTL_DAYS,
      sessionTtlHours: e.SESSION_TTL_HOURS,
      sessionIdleTimeoutHours: e.SESSION_IDLE_TIMEOUT_HOURS,
      refreshReuseGraceSeconds: e.REFRESH_REUSE_GRACE_SECONDS,
      requireEmailVerification: e.REQUIRE_EMAIL_VERIFICATION,
    },
    encryptionKeys: parseEncryptionKeys(e.ENCRYPTION_KEYS),
    cors: {
      origins:
        e.CORS_ORIGINS && e.CORS_ORIGINS.length > 0
          ? e.CORS_ORIGINS
          : [e.APP_URL.replace(/\/$/, '')],
    },
    cookies: { secure: e.COOKIE_SECURE ?? isProduction, domain: e.COOKIE_DOMAIN || undefined },
    trustProxyHops: e.TRUST_PROXY_HOPS,
    email: { provider: e.EMAIL_PROVIDER, smtpUrl: e.SMTP_URL, from: e.EMAIL_FROM },
    storage: { driver: e.STORAGE_DRIVER, localDir: e.STORAGE_LOCAL_DIR },
    log: { level: e.LOG_LEVEL, pretty: e.LOG_PRETTY },
    metricsToken: e.METRICS_TOKEN,
    oauth: {
      github:
        e.OAUTH_GITHUB_CLIENT_ID && e.OAUTH_GITHUB_CLIENT_SECRET
          ? { clientId: e.OAUTH_GITHUB_CLIENT_ID, clientSecret: e.OAUTH_GITHUB_CLIENT_SECRET }
          : null,
      google:
        e.OAUTH_GOOGLE_CLIENT_ID && e.OAUTH_GOOGLE_CLIENT_SECRET
          ? { clientId: e.OAUTH_GOOGLE_CLIENT_ID, clientSecret: e.OAUTH_GOOGLE_CLIENT_SECRET }
          : null,
      devEnabled: e.OAUTH_DEV_ENABLED,
    },
    webhooks: {
      allowPrivateNetworks: e.WEBHOOK_ALLOW_PRIVATE_NETWORKS,
      timeoutMs: e.WEBHOOK_TIMEOUT_MS,
      maxAttempts: e.WEBHOOK_MAX_ATTEMPTS,
    },
    rateLimitEnabled: e.RATE_LIMIT_ENABLED,
    graphql: {
      introspection: e.GRAPHQL_INTROSPECTION ?? !isProduction,
      maxDepth: e.GRAPHQL_MAX_DEPTH,
      maxCost: e.GRAPHQL_MAX_COST,
      maxAliases: e.GRAPHQL_MAX_ALIASES,
    },
    uploadMaxBytes: e.UPLOAD_MAX_BYTES,
  };
}

/** Deterministic, clearly-labelled configuration for tests. */
export function testConfig(overrides: Record<string, string> = {}): Config {
  return loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL:
      process.env['DATABASE_URL'] ?? 'postgresql://nexus:nexus@localhost:5432/nexus_test',
    REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379/15',
    AUTH_SECRET: 'test-only-auth-secret-0123456789abcdef0123456789',
    ENCRYPTION_KEYS: `k1:${Buffer.alloc(32, 7).toString('base64')}`,
    WEBHOOK_ALLOW_PRIVATE_NETWORKS: 'true',
    OAUTH_DEV_ENABLED: 'true',
    LOG_LEVEL: 'silent',
    ...overrides,
  });
}
