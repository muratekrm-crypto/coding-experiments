import type { Redis } from 'ioredis';

/**
 * Rate limiting abstraction. Fixed-window counters keyed by (rule name, subject).
 *
 * RedisRateLimiter is shared across instances (atomic INCR + PEXPIRE in a Lua script).
 * If Redis is unavailable the limiter falls back to a per-process MemoryRateLimiter instead of
 * failing open entirely: protection degrades to per-instance limits, requests keep flowing.
 */
export interface RateLimitRule {
  /** Rule name, part of the key, e.g. "auth:login:ip". */
  name: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Milliseconds until the current window resets. */
  resetMs: number;
  limit: number;
}

export interface RateLimiter {
  consume(rule: RateLimitRule, subject: string, cost?: number): Promise<RateLimitResult>;
  reset(rule: RateLimitRule, subject: string): Promise<void>;
}

export class MemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();
  constructor(private readonly now: () => number = Date.now) {}

  async consume(rule: RateLimitRule, subject: string, cost = 1): Promise<RateLimitResult> {
    const key = `${rule.name}:${subject}`;
    const t = this.now();
    let w = this.windows.get(key);
    if (!w || w.resetAt <= t) {
      w = { count: 0, resetAt: t + rule.windowMs };
      this.windows.set(key, w);
    }
    w.count += cost;
    if (this.windows.size > 50_000) this.sweep(t);
    return {
      allowed: w.count <= rule.limit,
      remaining: Math.max(0, rule.limit - w.count),
      resetMs: w.resetAt - t,
      limit: rule.limit,
    };
  }

  async reset(rule: RateLimitRule, subject: string): Promise<void> {
    this.windows.delete(`${rule.name}:${subject}`);
  }

  private sweep(t: number): void {
    for (const [k, w] of this.windows) if (w.resetAt <= t) this.windows.delete(k);
  }
}

const CONSUME_SCRIPT = `
local current = redis.call('INCRBY', KEYS[1], ARGV[1])
if current == tonumber(ARGV[1]) then
  redis.call('PEXPIRE', KEYS[1], ARGV[2])
end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[2])
  ttl = tonumber(ARGV[2])
end
return { current, ttl }
`;

export class RedisRateLimiter implements RateLimiter {
  private readonly fallback = new MemoryRateLimiter();

  constructor(
    private readonly redis: Redis,
    private readonly onError: (err: unknown) => void = () => undefined,
  ) {}

  async consume(rule: RateLimitRule, subject: string, cost = 1): Promise<RateLimitResult> {
    if (this.redis.status !== 'ready') return this.fallback.consume(rule, subject, cost);
    try {
      const [count, ttl] = (await this.redis.eval(
        CONSUME_SCRIPT,
        1,
        `rl:${rule.name}:${subject}`,
        String(cost),
        String(rule.windowMs),
      )) as [number, number];
      return {
        allowed: count <= rule.limit,
        remaining: Math.max(0, rule.limit - count),
        resetMs: ttl,
        limit: rule.limit,
      };
    } catch (err) {
      this.onError(err);
      return this.fallback.consume(rule, subject, cost);
    }
  }

  async reset(rule: RateLimitRule, subject: string): Promise<void> {
    await this.fallback.reset(rule, subject);
    try {
      await this.redis.del(`rl:${rule.name}:${subject}`);
    } catch (err) {
      this.onError(err);
    }
  }
}

/** Disabled limiter (RATE_LIMIT_ENABLED=false) — still reports a result so callers stay uniform. */
export class NoopRateLimiter implements RateLimiter {
  async consume(rule: RateLimitRule): Promise<RateLimitResult> {
    return { allowed: true, remaining: rule.limit, resetMs: rule.windowMs, limit: rule.limit };
  }
  async reset(): Promise<void> {}
}

const MIN = 60_000;
const HOUR = 60 * MIN;

/** Central catalogue of rate-limit rules (documented in docs/security-threat-model.md). */
export const RATE_LIMITS = {
  loginIp: { name: 'auth:login:ip', limit: 20, windowMs: 5 * MIN },
  loginAccount: { name: 'auth:login:account', limit: 8, windowMs: 15 * MIN },
  registerIp: { name: 'auth:register:ip', limit: 10, windowMs: HOUR },
  refreshSession: { name: 'auth:refresh:session', limit: 60, windowMs: 5 * MIN },
  emailLinkAccount: { name: 'auth:email-link:account', limit: 5, windowMs: HOUR },
  emailLinkIp: { name: 'auth:email-link:ip', limit: 20, windowMs: HOUR },
  tokenVerifyIp: { name: 'auth:token-verify:ip', limit: 30, windowMs: 15 * MIN },
  passwordChangeUser: { name: 'auth:password-change:user', limit: 5, windowMs: 15 * MIN },
  /** Re-authentication with the current password for sensitive org actions (ownership transfer). */
  passwordConfirmUser: { name: 'auth:password-confirm:user', limit: 10, windowMs: 15 * MIN },
  inviteOrg: { name: 'org:invite', limit: 50, windowMs: HOUR },
  inviteAcceptIp: { name: 'org:invite-accept:ip', limit: 30, windowMs: 15 * MIN },
  search: { name: 'search:user', limit: 60, windowMs: MIN },
  api: { name: 'api:principal', limit: 1200, windowMs: MIN },
  apiAnonymousIp: { name: 'api:anon:ip', limit: 300, windowMs: MIN },
  webhookTest: { name: 'webhook:test:org', limit: 10, windowMs: MIN },
  /** Inbound integration webhooks (GitHub, email), keyed by integration id. */
  integrationInbound: { name: 'integration:inbound', limit: 120, windowMs: MIN },
  wsConnectUser: { name: 'ws:connect:user', limit: 30, windowMs: MIN },
  wsMessage: { name: 'ws:message:conn', limit: 300, windowMs: 10_000 },
  upload: { name: 'upload:user', limit: 60, windowMs: 10 * MIN },
  messagePost: { name: 'chat:post:user', limit: 120, windowMs: MIN },
  graphql: { name: 'graphql:principal', limit: 600, windowMs: MIN },
  /** GraphQL query cost budget per principal (each request consumes its estimated cost). */
  graphqlCost: { name: 'graphql:cost:principal', limit: 60_000, windowMs: MIN },
  documentContent: { name: 'documents:content:principal', limit: 120, windowMs: MIN },
  /** Automation dry runs (simulated in a rolled-back transaction), per organization. */
  automationTest: { name: 'automation:test:org', limit: 30, windowMs: MIN },
  /**
   * Execution budget per automation rule (keyed by automation id). The limit is overridden by
   * AUTOMATION_RUNS_PER_MINUTE; enforced by the engine even when HTTP rate limiting is off.
   */
  automationRuns: { name: 'automation:runs', limit: 60, windowMs: MIN },
} as const satisfies Record<string, RateLimitRule>;
