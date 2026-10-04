import { describe, expect, it } from 'vitest';
import { EnvValidationError, isWeakSecret, loadEnv } from './env';

const strong = 'f3a9c1e07b5d42e8a6c9b1d03e7f5a2c4b8d6e1f0a3c5e7b9d2f4a6c8e0b1d3f';
const base = {
  DATABASE_URL: 'postgres://u:p@db:5432/nexus',
  APP_URL: 'https://app.example.org',
  JWT_SECRET: 'K7v2Qp9xR4mZ8wT1nB6yH3jL5sD0fG2aC9eU4iO7',
  ENCRYPTION_KEY: strong,
};

describe('isWeakSecret', () => {
  it.each([
    'dev-only-jwt-secret-change-me-0123456789abcdef',
    'compose-dev-jwt-secret-change-me-0123456789abcdef',
    'ci-only-jwt-secret-0123456789abcdef0123456789',
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
    'a'.repeat(64),
    'abababababababababababababababababababab',
  ])('rejects %s', (v) => expect(isWeakSecret(v)).toBe(true));

  it('accepts random values', () => {
    expect(isWeakSecret(strong)).toBe(false);
    expect(isWeakSecret(base.JWT_SECRET)).toBe(false);
  });
});

describe('dev routes (security review SR-10)', () => {
  it('are opt-in outside tests: a deployment that forgets NODE_ENV does not expose them', () => {
    expect(loadEnv({ ...base }).devRoutes).toBe(false); // NODE_ENV defaults to development
    expect(loadEnv({ ...base, NODE_ENV: 'development' }).devRoutes).toBe(false);
    expect(loadEnv({ ...base, NODE_ENV: 'development', DEV_ROUTES: 'true' }).devRoutes).toBe(true);
    expect(loadEnv({ ...base, NODE_ENV: 'test' }).devRoutes).toBe(true);
    expect(loadEnv({ ...base, NODE_ENV: 'test', DEV_ROUTES: 'false' }).devRoutes).toBe(false);
  });
});

describe('loadEnv (production)', () => {
  it('accepts a strong production configuration', () => {
    const env = loadEnv({ ...base, NODE_ENV: 'production' });
    expect(env.isProd).toBe(true);
    expect(env.devRoutes).toBe(false);
    expect(env.cookieSecure).toBe(true);
    expect(env.graphqlIntrospection).toBe(false);
  });

  it('rejects placeholder secrets and dev-only switches, naming fields but never values', () => {
    let error: unknown;
    try {
      loadEnv({
        ...base,
        NODE_ENV: 'production',
        JWT_SECRET: 'dev-only-jwt-secret-change-me-0123456789abcdef',
        ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        OAUTH_DEV_PROVIDER: 'true',
        WEBHOOKS_ALLOW_PRIVATE_URLS: 'true',
        EMAIL_PROVIDER: 'smtp',
      });
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(EnvValidationError);
    const problems = (error as EnvValidationError).problems;
    expect(problems.map((p) => p.split(':')[0])).toEqual([
      'JWT_SECRET',
      'ENCRYPTION_KEY',
      'OAUTH_DEV_PROVIDER',
      'WEBHOOKS_ALLOW_PRIVATE_URLS',
      'SMTP_URL',
    ]);
    expect((error as Error).message).not.toContain('change-me-0123');
  });

  it('allows development placeholders outside production', () => {
    expect(() =>
      loadEnv({ ...base, JWT_SECRET: 'dev-only-jwt-secret-change-me-0123456789abcdef' }),
    ).not.toThrow();
  });
});
