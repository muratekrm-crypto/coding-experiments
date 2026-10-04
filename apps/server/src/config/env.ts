import { z } from 'zod';

/**
 * Environment validation. The process refuses to start with an invalid configuration and
 * reports every problem at once (never echoing secret values).
 */
const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

/**
 * Rejects secrets that are obviously not random: placeholder words, the sample values shipped in
 * .env.example / docker-compose.yml / CI, long runs of a repeating pattern, or too few distinct
 * characters. Not an entropy proof — a tripwire against deploying sample configuration.
 */
export function isWeakSecret(value: string): boolean {
  if (
    /change-?me|example|insecure|placeholder|dev-only|test-only|ci-only|secret-secret/i.test(value)
  )
    return true;
  const hex = value.toLowerCase();
  // Repeating short pattern ("0123456789abcdef" × 4, "00112233…", "aaaa…").
  for (let period = 1; period <= 16; period++) {
    if (hex.length >= period * 3 && hex === hex.slice(0, period).repeat(hex.length / period))
      return true;
  }
  if (/^(0123456789abcdef)+$|^(00112233445566778899aabbccddeeff)+$/.test(hex)) return true;
  return new Set(value).size < 10;
}

const secret = (name: string, min = 32) =>
  z.string().min(min, `${name} must be at least ${min} characters`);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_PRETTY: bool.default(false),

    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    WORKER_HEALTH_PORT: z.coerce.number().int().min(1).max(65535).default(4001),
    /** Public URL of the web app (links in emails, CORS, cookie scoping). */
    APP_URL: z.url().default('http://localhost:3000'),
    /** Public URL of the API/WebSocket server as seen by browsers. */
    API_PUBLIC_URL: z.url().default('http://localhost:4000'),
    /** Comma-separated extra origins allowed by CORS (the APP_URL origin is always allowed). */
    CORS_ORIGINS: z.string().default(''),
    /** Number of trusted reverse-proxy hops in front of the API (for client IP resolution). */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),

    DATABASE_URL: z.string().min(1),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),
    DATABASE_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).default(15_000),
    DATABASE_LOG_QUERIES: bool.default(false),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
    REDIS_KEY_PREFIX: z.string().default('nexus:'),

    JWT_SECRET: secret('JWT_SECRET'),
    /** 32-byte key (base64 or hex) for AES-256-GCM encryption of stored secrets. */
    ENCRYPTION_KEY: z.string().min(32),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    COOKIE_SECURE: bool.optional(),
    COOKIE_DOMAIN: z.string().optional(),

    EMAIL_PROVIDER: z.enum(['dev', 'smtp', 'console']).default('dev'),
    EMAIL_FROM: z.string().default('NEXUS <no-reply@nexus.local>'),
    SMTP_URL: z.string().optional(),

    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('./storage'),
    S3_BUCKET: z.string().optional(),
    S3_REGION: z.string().optional(),
    S3_ENDPOINT: z.string().optional(),

    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    /** Enables the local "dev" OAuth provider (never in production). */
    OAUTH_DEV_PROVIDER: bool.default(false),

    GRAPHQL_INTROSPECTION: bool.optional(),
    GRAPHQL_MAX_DEPTH: z.coerce.number().int().min(2).max(30).default(10),
    GRAPHQL_MAX_COST: z.coerce.number().int().min(100).default(5000),

    RATE_LIMIT_ENABLED: bool.default(true),
    /** WebSocket ping interval; sockets missing two pongs are closed (shortened in tests). */
    WS_HEARTBEAT_INTERVAL_MS: z.coerce.number().int().min(50).max(300_000).default(25_000),
    /** Periodic re-authorization of every WebSocket subscription. */
    WS_REVALIDATE_INTERVAL_MS: z.coerce.number().int().min(1_000).default(300_000),
    METRICS_TOKEN: z.string().optional(),
    /** Seconds-scale readiness drain before closing on SIGTERM (defaults: 5 s in production, 0 otherwise). */
    SHUTDOWN_DRAIN_MS: z.coerce.number().int().min(0).max(60_000).optional(),
    /** Allow webhooks to private/loopback addresses (local development and tests only). */
    WEBHOOKS_ALLOW_PRIVATE_URLS: bool.default(false),
    /**
     * Expose /api/v1/dev/* (unauthenticated email previews, i.e. every reset / magic-link token).
     * Opt-in outside tests (a forgotten NODE_ENV must not publish them); forced off in production.
     */
    DEV_ROUTES: bool.optional(),
    /** Execution budget per automation rule (runs per minute); excess runs are skipped. */
    AUTOMATION_RUNS_PER_MINUTE: z.coerce.number().int().min(1).max(10_000).default(60),
    /** Consecutive failed runs after which the engine disables a rule. */
    AUTOMATION_FAILURE_DISABLE_THRESHOLD: z.coerce.number().int().min(1).max(1_000).default(5),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      for (const key of ['JWT_SECRET', 'ENCRYPTION_KEY'] as const) {
        if (isWeakSecret(env[key])) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} looks like a placeholder or low-entropy value; generate one with: openssl rand -hex 32`,
          });
        }
      }
      if (env.OAUTH_DEV_PROVIDER) {
        ctx.addIssue({
          code: 'custom',
          path: ['OAUTH_DEV_PROVIDER'],
          message: 'Dev OAuth provider cannot be enabled in production',
        });
      }
      if (env.WEBHOOKS_ALLOW_PRIVATE_URLS) {
        ctx.addIssue({
          code: 'custom',
          path: ['WEBHOOKS_ALLOW_PRIVATE_URLS'],
          message: 'Private webhook URLs cannot be allowed in production',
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
    if (env.STORAGE_DRIVER === 's3' && !env.S3_BUCKET) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_BUCKET'],
        message: 'S3_BUCKET is required for the s3 driver',
      });
    }
  })
  .transform((env) => {
    const isProd = env.NODE_ENV === 'production';
    return {
      ...env,
      isProd,
      isTest: env.NODE_ENV === 'test',
      cookieSecure: env.COOKIE_SECURE ?? env.APP_URL.startsWith('https://'),
      graphqlIntrospection: env.GRAPHQL_INTROSPECTION ?? !isProd,
      SHUTDOWN_DRAIN_MS: env.SHUTDOWN_DRAIN_MS ?? (isProd ? 5_000 : 0),
      devRoutes: isProd ? false : (env.DEV_ROUTES ?? env.NODE_ENV === 'test'),
      corsOrigins: [
        new URL(env.APP_URL).origin,
        ...env.CORS_ORIGINS.split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ],
    };
  });

export type Env = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration:\n  - ${problems.join('\n  - ')}`);
    this.name = 'EnvValidationError';
  }
}

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    // Only paths and messages — never the offending (possibly secret) values.
    throw new EnvValidationError(
      result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
    );
  }
  return result.data;
}
